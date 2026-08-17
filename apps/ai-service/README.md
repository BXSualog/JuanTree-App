# AquillarAi — Plant Doctor AI Service

Python (FastAPI) microservice that analyzes a tree photo and returns a
structured diagnosis used by the mobile **Dr Juan / Tree Scan** flow.

## What it returns

For an uploaded image it produces:

- **Species** — common + scientific name, family, confidence, whether it's a fragrance species
- **Dimensions** — height (m), DBH (cm), canopy width (m), estimated age (yr)
- **Health** — 0–100 score, status (`healthy` / `monitoring` / `at_risk`), summary
- **Diseases** — detected conditions with severity, confidence, and a recommendation
- **Leaf signature** — raw color/texture features the assessment is based on

When ONNX models are present in `models/`, species and disease detection use
trained MobileNet classifiers (Aquilaria-first). Otherwise heuristics are used.

## Model environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `SPECIES_A1_MODEL_PATH` | `species_a1.onnx` | Aquilaria vs other |
| `SPECIES_A2_MODEL_PATH` | `species_a2.onnx` | 4-species PH catalog |
| `DISEASE_MODEL_PATH` | `disease_multilabel.onnx` | Symptom multi-label head |
| `ML_CONFIDENCE_MIN` | `0.55` | Below this → `species.uncertain` |

Train and export models from [`../ml/`](../ml/README.md).

## Run

```bash
cd apps/ai-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## Endpoints

### `GET /health`
Liveness + loaded ML model versions.

### `POST /analyze/gate`
Fast tree/quality gate (also used for hybrid mobile pre-check).

### `POST /analyze/tree`
Multipart form upload.

| field | type | notes |
|-------|------|-------|
| `image` | file | Foliage/canopy photo (required) |
| `bark_image` | file | Optional bark photo for two-step Aquilaria confirmation |

## Connecting the mobile app

Set `EXPO_PUBLIC_AI_URL` to the LAN host on port `8000` when testing on device.
