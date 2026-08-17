#!/usr/bin/env python3
"""
Download or document the Agarwood APDD dataset (Zenodo 14842100).

The full zip is ~26 GB. Default mode prints info and writes a manifest.
Use --download to fetch (requires stable connection and disk space).
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import (  # noqa: E402
    AGARWOOD_APDD_DOI,
    AGARWOOD_APDD_ZENODO_RECORD,
    AGARWOOD_APDD_ZIP,
    RAW_ROOT,
)

ZENODO_API = f"https://zenodo.org/api/records/{AGARWOOD_APDD_ZENODO_RECORD}"


def fetch_record() -> dict:
    resp = requests.get(ZENODO_API, timeout=60)
    resp.raise_for_status()
    return resp.json()


def main() -> None:
    parser = argparse.ArgumentParser(description="Agarwood APDD (Zenodo) downloader")
    parser.add_argument("--info", action="store_true", help="Print dataset info (default)")
    parser.add_argument("--download", action="store_true", help="Download agarwood_leaves.zip")
    parser.add_argument(
        "--output-dir",
        type=str,
        default=str(RAW_ROOT / "agarwood_apdd"),
        help="Directory for zip / extracted files",
    )
    args = parser.parse_args()

    record = fetch_record()
    files = record.get("files", [])
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    manifest = {
        "title": record["metadata"]["title"],
        "doi": AGARWOOD_APDD_DOI,
        "license": record["metadata"]["license"]["id"],
        "description": record["metadata"]["description"][:500],
        "zenodo_url": f"https://zenodo.org/records/{AGARWOOD_APDD_ZENODO_RECORD}",
        "mendeley_pests_url": "https://data.mendeley.com/datasets/8f8wtr9zwn",
        "data_paper": "https://pmc.ncbi.nlm.nih.gov/articles/PMC12662004/",
        "files": [
            {
                "name": f["key"],
                "size_bytes": f["size"],
                "size_gb": round(f["size"] / 1e9, 2),
                "download_url": f["links"]["self"],
            }
            for f in files
        ],
        "classes_14": [
            "Healthy",
            "Downy mildew",
            "Anthracnose",
            "Black spots",
            "Powdery mildew",
            "Translucent lesions",
            "Brown spots",
            "Mosaic Viruses",
            "Sooty mold",
            "Spider and Webs",
            "Scale Insects",
            "Mealybugs",
            "Flea Beetles",
            "Brown Clumps",
        ],
        "tree_part": "leaf",
        "species": "Aquilaria malaccensis",
        "extract_instructions": (
            f"Extract {AGARWOOD_APDD_ZIP} into {out_dir} then run: "
            "python scripts/prepare_agarwood_apdd.py"
        ),
    }

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(manifest, indent=2))

    if not args.download:
        print("\nNote: Full zip is ~26 GB. Download manually from Zenodo or run with --download.")
        return

    zip_meta = next((f for f in files if f["key"] == AGARWOOD_APDD_ZIP), None)
    if not zip_meta:
        print("agarwood_leaves.zip not found in Zenodo record.")
        sys.exit(1)

    dest = out_dir / AGARWOOD_APDD_ZIP
    if dest.exists():
        print(f"Already exists: {dest}")
        return

    url = zip_meta["links"]["self"]
    print(f"Downloading {url} ({manifest['files'][0]['size_gb']} GB)…")
    with requests.get(url, stream=True, timeout=600) as resp:
        resp.raise_for_status()
        with dest.open("wb") as f:
            for chunk in resp.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    f.write(chunk)
    print(f"Saved to {dest}")


if __name__ == "__main__":
    main()
