"""
ONNX model inference for Plant Doctor species and disease detection.

Loads exported models from apps/ai-service/models/ when present.
Falls back to None so analyzer.py can use heuristics.
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image

from subject_isolation import focus_for_analysis

MODELS_DIR = Path(__file__).resolve().parent / "models"
IMAGE_SIZE = 224
ML_CONFIDENCE_MIN = float(os.getenv("ML_CONFIDENCE_MIN", "0.55"))

SPECIES_KEY_TO_CATALOG = {
    "aquilaria_malaccensis": "aquilaria_malaccensis",
    "cananga_odorata": "cananga_odorata",
    "swietenia_macrophylla": "swietenia_macrophylla",
    "pterocarpus_indicus": "pterocarpus_indicus",
    "other_tree": None,
}


@dataclass
class ModelBundle:
    name: str
    session: object
    class_names: list[str]
    version: str


_species_a2: ModelBundle | None = None
_species_a1: ModelBundle | None = None
_disease: ModelBundle | None = None
_tree_part: ModelBundle | None = None
_manifest: dict | None = None
_cached_disease_manifest_keys: list[str] | None = None


def _load_disease_manifest_keys() -> list[str]:
    """Expected disease head keys from disease_multilabel.json (may exceed deployed ONNX outputs)."""
    global _cached_disease_manifest_keys
    if _cached_disease_manifest_keys is not None:
        return _cached_disease_manifest_keys

    meta_path = MODELS_DIR / "disease_multilabel.json"
    if meta_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        _cached_disease_manifest_keys = list(meta.get("class_names") or [])
    else:
        _cached_disease_manifest_keys = []
    return _cached_disease_manifest_keys


def _load_manifest() -> dict:
    global _manifest
    if _manifest is not None:
        return _manifest
    path = MODELS_DIR / "manifest.json"
    if path.exists():
        _manifest = json.loads(path.read_text(encoding="utf-8"))
    else:
        _manifest = {"version": "0.0.0", "models": {}}
    return _manifest


def get_model_info() -> dict:
    manifest = _load_manifest()
    return {
        "version": manifest.get("version", "0.0.0"),
        "species_a1_loaded": _species_a1 is not None,
        "species_a2_loaded": _species_a2 is not None,
        "disease_loaded": _disease is not None,
        "tree_part_loaded": _tree_part is not None,
        "confidence_min": ML_CONFIDENCE_MIN,
        "models_dir": str(MODELS_DIR),
    }


def _load_onnx(name: str, onnx_file: str) -> ModelBundle | None:
    try:
        import onnxruntime as ort
    except ImportError:
        return None

    onnx_path = MODELS_DIR / onnx_file
    meta_path = MODELS_DIR / f"{Path(onnx_file).stem}.json"
    if not onnx_path.exists():
        return None

    class_names: list[str] = []
    if meta_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        class_names = meta.get("class_names") or meta.get("labels") or []

    session = ort.InferenceSession(
        str(onnx_path),
        providers=["CPUExecutionProvider"],
    )
    manifest = _load_manifest()
    version = manifest.get("version", "0.0.0")
    return ModelBundle(name=name, session=session, class_names=class_names, version=version)


def init_models() -> None:
    global _species_a1, _species_a2, _disease, _tree_part

    species_a1_path = os.getenv("SPECIES_A1_MODEL_PATH", "species_a1.onnx")
    species_a2_path = os.getenv("SPECIES_A2_MODEL_PATH", "species_a2.onnx")
    disease_path = os.getenv("DISEASE_MODEL_PATH", "disease_multilabel.onnx")
    tree_part_path = os.getenv("TREE_PART_MODEL_PATH", "tree_part.onnx")

    _species_a1 = _load_onnx("species_a1", species_a1_path)
    _species_a2 = _load_onnx("species_a2", species_a2_path)
    _disease = _load_onnx("disease", disease_path)
    _tree_part = _load_onnx("tree_part", tree_part_path)


def _preprocess(img: Image.Image) -> np.ndarray:
    img = img.convert("RGB").resize((IMAGE_SIZE, IMAGE_SIZE), Image.Resampling.BILINEAR)
    arr = np.asarray(img, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    arr = (arr - mean) / std
    arr = np.transpose(arr, (2, 0, 1))
    return np.expand_dims(arr, axis=0).astype(np.float32)


def _softmax(logits: np.ndarray) -> np.ndarray:
    exp = np.exp(logits - np.max(logits, axis=-1, keepdims=True))
    return exp / np.sum(exp, axis=-1, keepdims=True)


def _sigmoid(logits: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-logits))


def _focus_subject(img: Image.Image) -> Image.Image:
    """Crop to the main tree and remove background before model inference."""
    focused, _ = focus_for_analysis(img)
    return focused


def foliage_crop(img: Image.Image, plant_coverage: float = 0.5) -> Image.Image:
    """Tighten crop around the main subject before model input."""
    img = _focus_subject(img)
    w, h = img.size
    if plant_coverage >= 0.25:
        crop_scale = 0.90
    else:
        crop_scale = 0.95
    cw, ch = int(w * crop_scale), int(h * crop_scale)
    left = (w - cw) // 2
    top = (h - ch) // 2
    return img.crop((left, top, left + cw, top + ch))


def _infer_species_probs(
    bundle: ModelBundle,
    img: Image.Image,
    sig,
) -> tuple[np.ndarray, list[str]]:
    crop = foliage_crop(img, getattr(sig, "plant_coverage", 0.5))
    tensor = _preprocess(crop)
    input_name = bundle.session.get_inputs()[0].name
    logits = bundle.session.run(None, {input_name: tensor})[0][0]
    probs = _softmax(logits.reshape(1, -1))[0]
    return probs, bundle.class_names


def _catalog_entry(species_catalog: list[dict], key: str) -> dict:
    return next(s for s in species_catalog if s["key"] == key)


def _aquilaria_a1_confidence(
    img: Image.Image,
    sig,
    bark_img: Image.Image | None = None,
) -> float:
    """Best Aquilaria score from the A1 specialist across foliage and optional bark."""
    if _species_a1 is None:
        return 0.0

    best = 0.0
    for frame in (img, bark_img):
        if frame is None:
            continue
        probs, names = _infer_species_probs(_species_a1, frame, sig)
        if "aquilaria_malaccensis" not in names:
            continue
        idx = names.index("aquilaria_malaccensis")
        best = max(best, float(probs[idx]))
    return best


def predict_species(
    img: Image.Image,
    sig,
    species_catalog: list[dict],
    bark_img: Image.Image | None = None,
) -> tuple[dict | None, float, bool]:
    """
    Returns (species_entry, confidence, is_uncertain).

    Aquilaria-first cascade:
    1. A1 specialist scores on foliage and optional bark.
    2. A2 multi-species with known cananga/Aquilaria disambiguation rules.
    """
    if _species_a1 is None and _species_a2 is None:
        return None, 0.0, False

    a1_aq = _aquilaria_a1_confidence(img, sig, bark_img)

    if _species_a2 is not None:
        probs, names = _infer_species_probs(_species_a2, img, sig)
        idx = int(np.argmax(probs))
        a2_top = names[idx] if idx < len(names) else names[0]
        a2_conf = float(probs[idx])
        a2_aq = float(probs[names.index("aquilaria_malaccensis")]) if "aquilaria_malaccensis" in names else 0.0

        if a2_top == "cananga_odorata":
            # A2 often mislabels Aquilaria as ylang-ylang with ~0 Aquilaria logit.
            if a2_conf >= 0.85 and a2_aq <= 0.10 and a1_aq >= ML_CONFIDENCE_MIN:
                return _catalog_entry(species_catalog, "aquilaria_malaccensis"), a1_aq, False

            if a2_conf >= 0.70 and a1_aq < 0.82:
                return _catalog_entry(species_catalog, "cananga_odorata"), a2_conf, False

            if a1_aq >= ML_CONFIDENCE_MIN and a2_aq <= 0.15:
                return (
                    _catalog_entry(species_catalog, "aquilaria_malaccensis"),
                    a1_aq,
                    a1_aq < 0.75,
                )

        if a2_conf >= ML_CONFIDENCE_MIN:
            catalog_key = SPECIES_KEY_TO_CATALOG.get(a2_top)
            if catalog_key:
                return _catalog_entry(species_catalog, catalog_key), a2_conf, False
            return None, a2_conf, True

        return None, max(a2_conf, a1_aq), True

    if _species_a1 is not None:
        probs, names = _infer_species_probs(_species_a1, img, sig)
        idx = int(np.argmax(probs))
        confidence = float(probs[idx])
        class_name = names[idx] if idx < len(names) else names[0]

        if confidence < ML_CONFIDENCE_MIN:
            return None, confidence, True

        if class_name == "aquilaria_malaccensis":
            return _catalog_entry(species_catalog, "aquilaria_malaccensis"), confidence, False
        if class_name == "other_tree":
            return (
                _catalog_entry(species_catalog, "swietenia_macrophylla"),
                confidence * 0.7,
                False,
            )

    return None, 0.0, False


def predict_disease_probs(img: Image.Image, sig) -> dict[str, float] | None:
    if _disease is None:
        return None

    crop = foliage_crop(img, getattr(sig, "plant_coverage", 0.5))
    tensor = _preprocess(crop)
    input_name = _disease.session.get_inputs()[0].name
    logits = _disease.session.run(None, {input_name: tensor})[0][0]
    probs = _sigmoid(logits)

    model_probs: dict[str, float] = {}
    for i, key in enumerate(_disease.class_names):
        if i < len(probs):
            model_probs[key] = float(probs[i])

    manifest_keys = _load_disease_manifest_keys()
    target_keys = manifest_keys or list(_disease.class_names)
    result: dict[str, float] = {}
    for key in target_keys:
        result[key] = model_probs.get(key, 0.0)
    return result


def predict_tree_part(img: Image.Image) -> tuple[str, float] | None:
    """Returns (part_key, confidence) e.g. leaf, bark, trunk."""
    if _tree_part is None:
        return None

    tensor = _preprocess(_focus_subject(img))
    input_name = _tree_part.session.get_inputs()[0].name
    logits = _tree_part.session.run(None, {input_name: tensor})[0][0]
    probs = _softmax(logits.reshape(1, -1))[0]
    idx = int(np.argmax(probs))
    confidence = float(probs[idx])
    class_name = (
        _tree_part.class_names[idx] if idx < len(_tree_part.class_names) else "other"
    )
    return class_name, confidence


def predict_tree_gate(img: Image.Image) -> tuple[bool, float]:
    """Returns (is_tree, confidence). Uses species_a1 when loaded."""
    if _species_a1 is None:
        return True, 0.0

    tensor = _preprocess(_focus_subject(img))
    input_name = _species_a1.session.get_inputs()[0].name
    logits = _species_a1.session.run(None, {input_name: tensor})[0][0]
    probs = _softmax(logits.reshape(1, -1))[0]
    names = _species_a1.class_names
    if "aquilaria_malaccensis" in names:
        tree_idx = names.index("aquilaria_malaccensis")
        other_idx = names.index("other_tree") if "other_tree" in names else 1 - tree_idx
        is_tree = probs[tree_idx] >= probs[other_idx]
        return is_tree, float(max(probs[tree_idx], probs[other_idx]))
    is_tree = float(probs[0]) >= 0.5
    return is_tree, float(max(probs))
