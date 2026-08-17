#!/usr/bin/env python3
"""Download PlantVillage images for symptom transfer learning."""

from __future__ import annotations

import argparse
import json
import sys
import zipfile
from io import BytesIO
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import RAW_ROOT  # noqa: E402

# Public GitHub mirror of PlantVillage color dataset (subset)
PLANTVILLAGE_ZIP = (
    "https://github.com/spMohanty/PlantVillage-Dataset/raw/master/"
    "raw/color.zip"
)

SYMPTOM_MAP = {
    "Tomato___YellowLeaf_Curl_Virus": "leaf_chlorosis",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus": "leaf_chlorosis",
    "Tomato___Early_blight": "leaf_necrosis",
    "Tomato___Late_blight": "leaf_necrosis",
    "Tomato___Septoria_leaf_spot": "leaf_necrosis",
    "Apple___Apple_scab": "leaf_necrosis",
    "Cherry___Powdery_mildew": "sooty_mold",
    "Grape___Esca_(Black_Measles)": "sooty_mold",
    "Tomato___healthy": "healthy",
    "Potato___healthy": "healthy",
    "Apple___healthy": "healthy",
}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--skip-download", action="store_true")
    args = parser.parse_args()

    out_dir = RAW_ROOT / "plantvillage"
    out_dir.mkdir(parents=True, exist_ok=True)
    zip_path = out_dir / "color.zip"

    if not args.skip_download and not zip_path.exists():
        print("Downloading PlantVillage color.zip (may take several minutes)…")
        resp = requests.get(PLANTVILLAGE_ZIP, timeout=600, stream=True)
        resp.raise_for_status()
        zip_path.write_bytes(resp.content)

    if not zip_path.exists():
        print("No PlantVillage zip found. Run without --skip-download.")
        return

    print("Extracting symptom-mapped classes…")
    manifest: list[dict] = []
    with zipfile.ZipFile(zip_path) as zf:
        for name in zf.namelist():
            if not name.lower().endswith((".jpg", ".jpeg", ".png")):
                continue
            parts = Path(name).parts
            if len(parts) < 2:
                continue
            class_folder = parts[-2]
            symptom = SYMPTOM_MAP.get(class_folder)
            if not symptom:
                continue
            data = zf.read(name)
            dest_name = f"{class_folder}_{Path(name).name}"
            dest = out_dir / symptom / dest_name
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists():
                dest.write_bytes(data)
            manifest.append(
                {
                    "filepath": str(dest.relative_to(ROOT)),
                    "symptom": symptom,
                    "source_class": class_folder,
                    "source": "plantvillage",
                }
            )

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Extracted {len(manifest)} images to {out_dir}")


if __name__ == "__main__":
    main()
