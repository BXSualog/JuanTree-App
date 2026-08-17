"""
AquillarAi Plant Doctor — AI analysis service.

FastAPI microservice that accepts a tree photo and returns a structured
diagnosis: species, dimension estimates, health score, and disease findings.

Run locally:
    pip install -r requirements.txt
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from analyzer import NotATreeError, analyze_tree_image, extract_leaf_signature, detect_tree_present, _load_image
from subject_isolation import focus_for_analysis
from ml_inference import get_model_info, init_models, predict_tree_gate

init_models()

app = FastAPI(
    title="AquillarAi Plant Doctor AI",
    description="Tree image analysis: species, dimensions, health, and disease detection.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_UPLOAD_BYTES = 12 * 1024 * 1024  # 12 MB
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


@app.get("/health")
def health() -> dict:
    info = get_model_info()
    return {"status": "ok", "service": "plant-doctor-ai", "ml": info}


@app.post("/analyze/gate")
async def analyze_gate(image: UploadFile = File(...)) -> dict:
    """Lightweight on-device/server gate: tree presence + quality hints."""
    if image.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=415, detail="Unsupported image type.")

    data = await image.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty image upload.")

    img = _load_image(data)
    gate_sig = extract_leaf_signature(img)
    subject_img, _ = focus_for_analysis(img)
    subject_sig = extract_leaf_signature(subject_img, restrict_to_subject=True)

    quality_issues: list[str] = []
    if subject_sig.brightness < 0.12:
        quality_issues.append("Image is too dark — use diffuse daylight.")
    if subject_sig.brightness > 0.92:
        quality_issues.append("Image is overexposed — avoid direct sun glare.")
    if subject_sig.texture_variance < 0.018:
        quality_issues.append("Image appears blurry — hold steady and refocus.")

    try:
        detect_tree_present(gate_sig, subject_sig=subject_sig)
        is_tree = True
        gate_confidence = 0.85
    except NotATreeError as exc:
        is_tree = False
        gate_confidence = 0.2
        ml_tree, ml_conf = predict_tree_gate(subject_img)
        if ml_conf > 0.55:
            is_tree = ml_tree
            gate_confidence = ml_conf

    return {
        "isTree": is_tree,
        "confidence": round(gate_confidence, 3),
        "qualityIssues": quality_issues,
        "passed": is_tree and len(quality_issues) == 0,
    }


@app.post("/analyze/tree")
async def analyze_tree(
    image: UploadFile = File(...),
    bark_image: UploadFile | None = File(None),
) -> dict:
    if image.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported image type: {image.content_type}. Use JPEG, PNG, or WebP.",
        )

    data = await image.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty image upload.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 12 MB limit.")

    bark_data = None
    if bark_image and bark_image.content_type in ALLOWED_CONTENT_TYPES:
        bark_data = await bark_image.read()

    try:
        result = analyze_tree_image(data, bark_data=bark_data)
    except NotATreeError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "NOT_A_TREE",
                "message": exc.message,
            },
        ) from exc
    except Exception as exc:  # noqa: BLE001 — surface a clean client error
        raise HTTPException(status_code=422, detail=f"Could not analyze image: {exc}") from exc

    return result.to_dict()
