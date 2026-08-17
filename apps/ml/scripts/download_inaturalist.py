#!/usr/bin/env python3
"""Download species images from iNaturalist API (public, CC-licensed)."""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import INATURALIST_TAXA, RAW_ROOT  # noqa: E402

API = "https://api.inaturalist.org/v1/observations"
PER_PAGE = 100
MAX_PAGES = 8


def fetch_taxon(taxon_key: str, taxon_name: str, max_images: int) -> list[dict]:
    rows: list[dict] = []
    page = 1
    while len(rows) < max_images and page <= MAX_PAGES:
        params = {
            "taxon_name": taxon_name,
            "photos": "true",
            "quality_grade": "research,needs_id",
            "per_page": PER_PAGE,
            "page": page,
            "order_by": "votes",
        }
        resp = requests.get(API, params=params, timeout=60)
        resp.raise_for_status()
        results = resp.json().get("results", [])
        if not results:
            break
        for obs in results:
            photos = obs.get("photos") or []
            if not photos:
                continue
            photo = photos[0]
            url = photo.get("url", "").replace("/square.", "/medium.")
            if not url:
                continue
            license_code = photo.get("license_code") or obs.get("license_code") or "unknown"
            rows.append(
                {
                    "taxon_key": taxon_key,
                    "taxon_name": taxon_name,
                    "observation_id": obs.get("id"),
                    "photo_id": photo.get("id"),
                    "url": url,
                    "license": license_code,
                    "source": "inaturalist",
                }
            )
            if len(rows) >= max_images:
                break
        page += 1
        time.sleep(0.4)
    return rows


def download_file(url: str, dest: Path) -> bool:
    try:
        resp = requests.get(url, timeout=90)
        resp.raise_for_status()
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(resp.content)
        return True
    except requests.RequestException:
        return False


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--max-per-taxon", type=int, default=120)
    parser.add_argument("--taxa", nargs="*", default=list(INATURALIST_TAXA.keys()))
    args = parser.parse_args()

    manifest_rows: list[dict] = []
    out_dir = RAW_ROOT / "inaturalist"
    out_dir.mkdir(parents=True, exist_ok=True)

    for key in args.taxa:
        taxon_name = INATURALIST_TAXA.get(key)
        if not taxon_name:
            continue
        print(f"Fetching {key} ({taxon_name})…")
        meta = fetch_taxon(key, taxon_name, args.max_per_taxon)
        taxon_dir = out_dir / key
        taxon_dir.mkdir(parents=True, exist_ok=True)
        downloaded = 0
        for i, row in enumerate(meta):
            ext = ".jpg"
            filename = f"{row['observation_id']}_{row['photo_id']}{ext}"
            dest = taxon_dir / filename
            if dest.exists() or download_file(row["url"], dest):
                downloaded += 1
                manifest_rows.append({**row, "filepath": str(dest.relative_to(ROOT))})
            if (i + 1) % 20 == 0:
                print(f"  {key}: {downloaded}/{len(meta)}")
            time.sleep(0.15)
        print(f"  {key}: saved {downloaded} images")

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest_rows, indent=2), encoding="utf-8")
    print(f"Wrote {len(manifest_rows)} entries to {manifest_path}")


if __name__ == "__main__":
    main()
