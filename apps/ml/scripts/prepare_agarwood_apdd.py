#!/usr/bin/env python3
"""Prepare Agarwood APDD folders into Dr Juan disease + tree-part datasets."""

from __future__ import annotations

import argparse
import json
import random
import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import (  # noqa: E402
    APDD_TO_DISEASE_KEY,
    AGARWOOD_APDD_ZIP,
    MANIFESTS_ROOT,
    PROCESSED_ROOT,
    RAW_ROOT,
)
from aquillarai_ml.dataset import write_manifest  # noqa: E402

SPLITS = ("train", "val", "test")
SPLIT_RATIO = (0.7, 0.15, 0.15)


def _normalize_folder(name: str) -> str:
    return name.lower().strip().replace("-", " ").replace("_", " ")


def _assign_split(index: int, total: int) -> str:
    train_end = int(total * SPLIT_RATIO[0])
    val_end = train_end + int(total * SPLIT_RATIO[1])
    if index < train_end:
        return "train"
    if index < val_end:
        return "val"
    return "test"


def _find_class_dirs(root: Path) -> list[Path]:
    dirs: list[Path] = []
    for path in root.rglob("*"):
        if not path.is_dir():
            continue
        if any(path.glob("*.jpg")) or any(path.glob("*.jpeg")) or any(path.glob("*.png")):
            if path.name.lower() in {"train", "val", "test", "training", "validation", "testing"}:
                continue
            dirs.append(path)
    # Prefer leaf-level folders (contain images directly)
    dirs.sort(key=lambda p: len(list(p.glob("*.*"))), reverse=True)
    seen: set[str] = set()
    unique: list[Path] = []
    for d in dirs:
        key = _normalize_folder(d.name)
        if key in seen:
            continue
        seen.add(key)
        unique.append(d)
    return unique


def _extract_if_needed(raw_dir: Path) -> Path:
    zip_path = raw_dir / AGARWOOD_APDD_ZIP
    extract_dir = raw_dir / "extracted"
    if extract_dir.exists() and any(extract_dir.rglob("*.jpg")):
        return extract_dir
    if not zip_path.exists():
        raise FileNotFoundError(
            f"Missing {zip_path}. Run download_agarwood_apdd.py --info and extract manually from Zenodo."
        )
    print(f"Extracting {zip_path} (this may take a while)…")
    with zipfile.ZipFile(zip_path) as zf:
        zf.extractall(extract_dir)
    return extract_dir


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw-dir", type=str, default=str(RAW_ROOT / "agarwood_apdd"))
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    random.seed(args.seed)
    raw_dir = Path(args.raw_dir)
    source_root = raw_dir / "extracted"
    if not source_root.exists():
        try:
            source_root = _extract_if_needed(raw_dir)
        except FileNotFoundError as exc:
            print(exc)
            print("Place extracted APDD folders under data/raw/agarwood_apdd/extracted/")
            sys.exit(1)

    class_dirs = _find_class_dirs(source_root)
    if not class_dirs:
        print(f"No class folders with images under {source_root}")
        sys.exit(1)

    disease_rows: list[dict] = []
    part_rows: list[dict] = []
    stats: dict[str, int] = {}

    for class_dir in class_dirs:
        folder_key = _normalize_folder(class_dir.name)
        disease_key = APDD_TO_DISEASE_KEY.get(folder_key, APDD_TO_DISEASE_KEY.get(class_dir.name.lower(), "leaf_necrosis"))
        images = sorted(
            p
            for p in class_dir.glob("*.*")
            if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
        )
        random.shuffle(images)
        stats[class_dir.name] = len(images)

        for i, src in enumerate(images):
            split = _assign_split(i, len(images))
            # Disease layout
            dest = PROCESSED_ROOT / "disease" / split / disease_key / f"apdd_{src.name}"
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists():
                shutil.copy2(src, dest)
            labels = {k: 0 for k in ["leaf_chlorosis", "leaf_necrosis", "sooty_mold", "canopy_sparse"]}
            if disease_key in labels:
                labels[disease_key] = 1
            disease_rows.append({"filepath": str(dest.resolve()), "split": split, **labels, "source": "agarwood_apdd", "apdd_class": class_dir.name})

            # Tree part — APDD is all leaf
            part_dest = PROCESSED_ROOT / "tree_parts" / split / "leaf" / f"apdd_{src.name}"
            part_dest.parent.mkdir(parents=True, exist_ok=True)
            if not part_dest.exists():
                shutil.copy2(src, part_dest)
            part_rows.append(
                {
                    "filepath": str(part_dest.resolve()),
                    "split": split,
                    "part": "leaf",
                    "species": "aquilaria_malaccensis",
                    "source": "agarwood_apdd",
                }
            )

    for split in SPLITS:
        write_manifest(
            [r for r in disease_rows if r["split"] == split],
            MANIFESTS_ROOT / f"disease_{split}.csv",
        )
        write_manifest(
            [r for r in part_rows if r["split"] == split],
            MANIFESTS_ROOT / f"tree_parts_{split}.csv",
        )

    summary = {
        "source": "agarwood_apdd",
        "classes_found": stats,
        "total_images": sum(stats.values()),
        "tree_part": "leaf",
    }
    (MANIFESTS_ROOT / "agarwood_apdd_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
