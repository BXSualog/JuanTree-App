#!/usr/bin/env python3
"""Prepare stratified train/val/test splits from raw downloads."""

from __future__ import annotations

import argparse
import json
import random
import shutil
import sys
from pathlib import Path

import imagehash
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import (  # noqa: E402
    DISEASE_CLASSES,
    DISEASE_MULTILABEL_KEYS,
    MANIFESTS_ROOT,
    PROCESSED_ROOT,
    RAW_ROOT,
    SPECIES_A2_CLASSES,
)
from aquillarai_ml.dataset import write_manifest  # noqa: E402

SPLITS = ("train", "val", "test")
SPLIT_RATIO = (0.7, 0.15, 0.15)


def _hash_dedupe(paths: list[Path]) -> list[Path]:
    seen: set[str] = set()
    kept: list[Path] = []
    for path in paths:
        try:
            h = str(imagehash.phash(Image.open(path)))
        except OSError:
            continue
        if h in seen:
            continue
        seen.add(h)
        kept.append(path)
    return kept


def _assign_split(index: int, total: int) -> str:
    train_end = int(total * SPLIT_RATIO[0])
    val_end = train_end + int(total * SPLIT_RATIO[1])
    if index < train_end:
        return "train"
    if index < val_end:
        return "val"
    return "test"


def prepare_species_from_raw() -> int:
    inat_dir = RAW_ROOT / "inaturalist"
    if not inat_dir.exists():
        return 0

    count = 0
    for class_name in SPECIES_A2_CLASSES + ["other_tree"]:
        src_dir = inat_dir / class_name
        if not src_dir.is_dir():
            continue
        paths = _hash_dedupe(sorted(src_dir.glob("*.*")))
        random.shuffle(paths)
        for i, src in enumerate(paths):
            split = _assign_split(i, len(paths))
            dest_dir = PROCESSED_ROOT / "species" / split / class_name
            dest_dir.mkdir(parents=True, exist_ok=True)
            dest = dest_dir / src.name
            if not dest.exists():
                shutil.copy2(src, dest)
            count += 1
    return count


def prepare_disease_from_raw() -> int:
    pv_dir = RAW_ROOT / "plantvillage"
    if not pv_dir.exists():
        return 0

    disease_rows: list[dict] = []
    for symptom in DISEASE_CLASSES:
        folder = pv_dir / symptom
        if not folder.is_dir():
            continue
        paths = _hash_dedupe(sorted(folder.glob("*.*")))
        random.shuffle(paths)
        for i, src in enumerate(paths):
            split = _assign_split(i, len(paths))
            dest_dir = PROCESSED_ROOT / "disease" / split / symptom
            dest_dir.mkdir(parents=True, exist_ok=True)
            dest = dest_dir / src.name
            if not dest.exists():
                shutil.copy2(src, dest)
            labels = {key: 0 for key in DISEASE_MULTILABEL_KEYS}
            if symptom == "healthy":
                pass
            elif symptom in DISEASE_MULTILABEL_KEYS:
                labels[symptom] = 1
            disease_rows.append(
                {
                    "filepath": str(dest.resolve()),
                    "split": split,
                    **labels,
                    "source": "plantvillage",
                }
            )

    for split in SPLITS:
        split_rows = [r for r in disease_rows if r["split"] == split]
        write_manifest(split_rows, MANIFESTS_ROOT / f"disease_{split}.csv")
    return len(disease_rows)


def prepare_disease_from_processed() -> int:
    """Build disease CSV manifests from processed/disease folders (synthetic bootstrap)."""
    disease_rows: list[dict] = []
    for split in SPLITS:
        root = PROCESSED_ROOT / "disease" / split
        if not root.exists():
            continue
        for symptom_dir in sorted(root.iterdir()):
            if not symptom_dir.is_dir():
                continue
            labels = {key: 0 for key in DISEASE_MULTILABEL_KEYS}
            if symptom_dir.name in DISEASE_MULTILABEL_KEYS:
                labels[symptom_dir.name] = 1
            for path in symptom_dir.glob("*.*"):
                if path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                    continue
                disease_rows.append(
                    {
                        "filepath": str(path.resolve()),
                        "split": split,
                        **labels,
                        "source": "processed",
                    }
                )
    if not disease_rows:
        return 0
    for split in SPLITS:
        split_rows = [r for r in disease_rows if r["split"] == split]
        write_manifest(split_rows, MANIFESTS_ROOT / f"disease_{split}.csv")
    return len(disease_rows)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    random.seed(args.seed)

    species_count = prepare_species_from_raw()
    disease_count = prepare_disease_from_raw()
    if disease_count == 0:
        disease_count = prepare_disease_from_processed()

    summary = {
        "species_images_copied": species_count,
        "disease_manifest_rows": disease_count,
        "processed_root": str(PROCESSED_ROOT),
    }
    out = MANIFESTS_ROOT / "prepare_summary.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
