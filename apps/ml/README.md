# AquillarAi ML Training — Dr Juan / Plant Doctor

Aquilaria-first species and disease model training for the Plant Doctor AI service.

## Layout

```
apps/ml/
  configs/           YAML training configs
  aquillarai_ml/            Shared Python modules
  scripts/           Download, prepare, train, evaluate, export
  data/              Raw + processed datasets (gitignored contents)
  models/            Exported ONNX/TFLite artifacts + manifest.json
  reports/           Evaluation metrics JSON
```

## Quick start

```bash
cd apps/ml
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt

# 1. Download public images (iNaturalist + PlantVillage symptom transfer)
python scripts/download_inaturalist.py
python scripts/download_plantvillage.py

# 2. Prepare train/val/test splits
python scripts/prepare_datasets.py

# 3. Train species (A1: Aquilaria vs other, A2: 4-species)
python scripts/train_species.py --stage a1
python scripts/train_species.py --stage a2

# 4. Train multi-label disease model
python scripts/train_disease.py

# 4b. (Recommended) Retrain on real Aquilaria APDD leaf diseases + pest_damage head
python scripts/download_agarwood_apdd.py --info
# Extract agarwood_leaves.zip → data/raw/agarwood_apdd/
python scripts/prepare_agarwood_apdd.py
python scripts/train_disease.py --config configs/disease_agarwood.yaml

# 4c. Merge admin-labeled plantation scans (species + diseases)
python scripts/retrain_from_labels.py --exports-dir data/labeled_exports

# 5. Export ONNX (ai-service) + TFLite (mobile gate)
python scripts/export_models.py
```

Copy exported ONNX files to `apps/ai-service/models/` and TFLite to
`apps/mobile/assets/ml/`.

## Agarwood-first datasets & tree parts

See [`docs/AGARWOOD_DATASETS.md`](docs/AGARWOOD_DATASETS.md) for the full catalog.

**Priority:** APDD (Zenodo) for real Aquilaria leaf diseases, then iNaturalist part-tagged photos.

```bash
# Tree part classifier (leaf, bark, trunk, wood, …)
python scripts/download_inaturalist_parts.py --max-per-part 200
python scripts/prepare_tree_parts.py
python scripts/train_tree_part.py
python scripts/export_models.py

# Real Aquilaria leaf disease (26 GB — download manually from Zenodo 14842100)
python scripts/download_agarwood_apdd.py --info
python scripts/prepare_agarwood_apdd.py
python scripts/train_disease.py --config configs/disease_agarwood.yaml
python scripts/export_models.py
```

## Targets

| Model | Metric | Target |
|-------|--------|--------|
| Species A1 | Val accuracy | ≥ 90% |
| Species A2 | Val accuracy | ≥ 80% |
| Disease | Per-class F1 | ≥ 0.70 |

See `documentation/roadmap.txt` for Aquilaria-first Tree Doctor strategy.
