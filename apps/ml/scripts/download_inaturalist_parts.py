#!/usr/bin/env python3
"""
Download Aquilaria malaccensis images tagged by tree part (leaf, bark, trunk, etc.).

Uses iNaturalist observation text + photo metadata heuristics. Research-grade
observations are preferred when enough volume exists.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import PART_KEYWORDS, RAW_ROOT, TREE_PART_CLASSES  # noqa: E402

API = "https://api.inaturalist.org/v1/observations"
TAXON = "Aquilaria malaccensis"


def infer_part(text: str) -> str:
    lowered = text.lower()
    # "agarwood" falsely matches the "wood" part keyword
    lowered = re.sub(r"agar\s*wood", "agarwood", lowered)
    lowered = lowered.replace("agarwood", "")
    scores: dict[str, int] = {part: 0 for part in TREE_PART_CLASSES}
    for part, keywords in PART_KEYWORDS.items():
        for kw in keywords:
            if len(kw) <= 4:
                scores[part] += len(re.findall(rf"\b{re.escape(kw)}\b", lowered))
            elif kw in lowered:
                scores[part] += 1
    best = max(scores, key=lambda k: scores[k])
    if scores[best] == 0:
        return "canopy"
    return best


def fetch_observations(max_total: int, quality: str) -> list[dict]:
    rows: list[dict] = []
    page = 1
    while len(rows) < max_total and page <= 30:
        params = {
            "taxon_name": TAXON,
            "photos": "true",
            "quality_grade": quality,
            "per_page": 100,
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
            text_blob = " ".join(
                filter(
                    None,
                    [
                        obs.get("description") or "",
                        obs.get("species_guess") or "",
                        obs.get("place_guess") or "",
                        " ".join(t.get("preferred_common_name") or "" for t in [obs.get("taxon") or {}]),
                    ],
                )
            )
            part = infer_part(text_blob)
            for idx, photo in enumerate(photos):
                url = photo.get("url", "").replace("/square.", "/medium.")
                if not url:
                    continue
                rows.append(
                    {
                        "observation_id": obs.get("id"),
                        "photo_id": photo.get("id"),
                        "photo_index": idx,
                        "url": url,
                        "part": part,
                        "quality_grade": obs.get("quality_grade"),
                        "license": photo.get("license_code") or obs.get("license_code") or "unknown",
                        "text_hint": text_blob[:200],
                        "source": "inaturalist_parts",
                        "species": TAXON,
                    }
                )
                if len(rows) >= max_total:
                    break
        page += 1
        time.sleep(0.35)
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
    parser.add_argument("--max-total", type=int, default=400)
    parser.add_argument("--max-per-part", type=int, default=120)
    parser.add_argument("--quality", default="research,needs_id")
    args = parser.parse_args()

    out_dir = RAW_ROOT / "inaturalist_parts" / "aquilaria_malaccensis"
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"Fetching iNaturalist observations for {TAXON}…")
    meta = fetch_observations(args.max_total, args.quality)

    part_counts: dict[str, int] = {p: 0 for p in TREE_PART_CLASSES}
    manifest: list[dict] = []

    for row in meta:
        part = row["part"]
        if part_counts[part] >= args.max_per_part:
            continue
        filename = f"{row['observation_id']}_{row['photo_id']}.jpg"
        dest = out_dir / part / filename
        if dest.exists() or download_file(row["url"], dest):
            part_counts[part] += 1
            manifest.append({**row, "filepath": str(dest.relative_to(ROOT))})
        time.sleep(0.12)

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    summary = {
        "taxon": TAXON,
        "downloaded": len(manifest),
        "by_part": part_counts,
        "manifest": str(manifest_path),
    }
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
