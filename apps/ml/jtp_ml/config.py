from __future__ import annotations

from pathlib import Path

ML_ROOT = Path(__file__).resolve().parents[1]
DATA_ROOT = ML_ROOT / "data"
RAW_ROOT = DATA_ROOT / "raw"
PROCESSED_ROOT = DATA_ROOT / "processed"
MANIFESTS_ROOT = DATA_ROOT / "manifests"
MODELS_ROOT = ML_ROOT / "models"
REPORTS_ROOT = ML_ROOT / "reports"
AI_SERVICE_MODELS = ML_ROOT.parent / "ai-service" / "models"
MOBILE_ML_ASSETS = ML_ROOT.parent / "mobile" / "assets" / "ml"

IMAGE_SIZE = 224
BATCH_SIZE = 32
NUM_WORKERS = 0

SPECIES_A1_CLASSES = ["aquilaria_malaccensis", "other_tree"]
SPECIES_A2_CLASSES = [
    "aquilaria_malaccensis",
    "cananga_odorata",
    "swietenia_macrophylla",
    "pterocarpus_indicus",
]

DISEASE_CLASSES = [
    "healthy",
    "leaf_chlorosis",
    "leaf_necrosis",
    "sooty_mold",
    "canopy_sparse",
]

DISEASE_MULTILABEL_KEYS = [
    "leaf_chlorosis",
    "leaf_necrosis",
    "sooty_mold",
    "canopy_sparse",
    "pest_damage",
]

INATURALIST_TAXA = {
    "aquilaria_malaccensis": "Aquilaria malaccensis",
    "cananga_odorata": "Cananga odorata",
    "swietenia_macrophylla": "Swietenia macrophylla",
    "pterocarpus_indicus": "Pterocarpus indicus",
    "other_tree": "Tree",
}

# Dr Juan tree-part detection (Aquilaria-first)
TREE_PART_CLASSES = [
    "leaf",
    "bark",
    "trunk",
    "wood",
    "flower",
    "fruit",
    "canopy",
    "other",
]

# Keyword hints for iNaturalist description / annotation text → tree part
PART_KEYWORDS: dict[str, list[str]] = {
    "leaf": ["leaf", "leaves", "foliage", "lamina", "chlorosis", "blight"],
    "bark": ["bark", "trunk bark", "stem bark", "cortex", "inoculation", "wound"],
    "trunk": ["trunk", "stem", "bole", "dbh"],
    "wood": ["wood", "timber", "sapwood", "heartwood", "log", "lumber", "resin wood"],
    "flower": ["flower", "bloom", "inflorescence"],
    "fruit": ["fruit", "seed", "capsule", "pod"],
    "canopy": ["canopy", "crown", "tree", "whole tree", "habit"],
}

# Agarwood APDD (Zenodo) — https://zenodo.org/records/14842100
AGARWOOD_APDD_ZENODO_RECORD = "14842100"
AGARWOOD_APDD_ZIP = "agarwood_leaves.zip"
AGARWOOD_APDD_DOI = "10.5281/zenodo.14842100"

# Map APDD folder names → Dr Juan disease keys
APDD_TO_DISEASE_KEY: dict[str, str] = {
    "healthy": "healthy",
    "healthy leaf": "healthy",
    "healthy class": "healthy",
    "sooty mold": "sooty_mold",
    "sooty_mold": "sooty_mold",
    "anthracnose": "leaf_necrosis",
    "black spots": "leaf_necrosis",
    "black_spots": "leaf_necrosis",
    "brown spots": "leaf_necrosis",
    "brown_spots": "leaf_necrosis",
    "downy mildew": "leaf_chlorosis",
    "downy_mildew": "leaf_chlorosis",
    "powdery mildew": "leaf_chlorosis",
    "powdery_mildew": "leaf_chlorosis",
    "mosaic viruses": "leaf_chlorosis",
    "mosaic_viruses": "leaf_chlorosis",
    "translucent lesions": "leaf_chlorosis",
    "translucent_lesions": "leaf_chlorosis",
    "spider and webs": "pest_damage",
    "spider_and_webs": "pest_damage",
    "scale insects": "pest_damage",
    "scale_insects": "pest_damage",
    "mealybugs": "pest_damage",
    "flea beetles": "pest_damage",
    "flea_beetles": "pest_damage",
    "brown clumps": "pest_damage",
    "brown_clumps": "pest_damage",
}
