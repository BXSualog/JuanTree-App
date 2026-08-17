#!/usr/bin/env python3
"""Export admin-labeled scans from API DB into training manifests for retraining."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import DISEASE_MULTILABEL_KEYS, MANIFESTS_ROOT, PROCESSED_ROOT  # noqa: E402
from aquillarai_ml.dataset import write_manifest  # noqa: E402


def _normalize_disease_keys(raw: object) -> list[str]:
    if not isinstance(raw, list):
        return []
    keys: list[str] = []
    for item in raw:
        if isinstance(item, str) and item in DISEASE_MULTILABEL_KEYS:
            keys.append(item)
    return keys


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--exports-dir",
        type=str,
        default=str(ROOT / "data" / "labeled_exports"),
        help="Directory of JSON exports from admin labeling UI / API",
    )
    args = parser.parse_args()

    exports_dir = Path(args.exports_dir)
    if not exports_dir.exists():
        print(f"No exports at {exports_dir}. Export confirmed scans from admin first.")
        return

    species_rows: list[dict] = []
    disease_rows: list[dict] = []

    for path in exports_dir.glob("*.json"):
        payload = json.loads(path.read_text(encoding="utf-8"))
        species = payload.get("confirmedSpecies") or payload.get("speciesScientific")
        photo = payload.get("foliagePhotoUrl") or payload.get("filepath")
        if not photo:
            continue

        if species:
            species_rows.append(
                {
                    "filepath": photo,
                    "label": str(species).replace(" ", "_").lower(),
                    "source": "plantation_labeled",
                }
            )

        disease_keys = _normalize_disease_keys(payload.get("confirmedDiseases"))
        if disease_keys:
            row = {"filepath": photo, "source": "plantation_labeled"}
            for key in DISEASE_MULTILABEL_KEYS:
                row[key] = 1 if key in disease_keys else 0
            disease_rows.append(row)

    if species_rows:
        out = MANIFESTS_ROOT / "plantation_species.csv"
        write_manifest(species_rows, out)
        print(f"Wrote {len(species_rows)} labeled species rows to {out}")
        print("Run: python scripts/prepare_datasets.py && python scripts/train_species.py --stage a1")
    else:
        print("No labeled species rows found.")

    if disease_rows:
        out = MANIFESTS_ROOT / "plantation_disease.csv"
        write_manifest(disease_rows, out)
        print(f"Wrote {len(disease_rows)} labeled disease rows to {out}")
        print(
            "Run: python scripts/prepare_agarwood_apdd.py (if APDD present) && "
            "python scripts/train_disease.py --config configs/disease_agarwood.yaml"
        )
    else:
        print("No labeled disease rows found.")


if __name__ == "__main__":
    main()
