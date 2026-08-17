#!/usr/bin/env python3
"""Build train/val/test splits for tree-part classification."""

from __future__ import annotations

import argparse
import json
import random
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import MANIFESTS_ROOT, PROCESSED_ROOT, RAW_ROOT, TREE_PART_CLASSES  # noqa: E402
from aquillarai_ml.dataset import write_manifest  # noqa: E402

SPLITS = ("train", "val", "test")
SPLIT_RATIO = (0.7, 0.15, 0.15)
MIN_PER_PART = 40


def _synthetic_part_image(part: str, seed: int) -> Image.Image:
    rng = np.random.default_rng(seed)
    w, h = 224, 224
    if part == "leaf":
        base = rng.integers(30, 55, 3, dtype=np.uint8)
        base[0] = np.clip(base[0] - 10, 0, 255)
        arr = np.clip(base + rng.integers(-20, 20, (h, w, 3)), 0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
        draw = ImageDraw.Draw(img)
        for _ in range(rng.integers(8, 16)):
            x0, y0 = rng.integers(0, w - 30, 2)
            shade = tuple(int(c) for c in rng.integers(40, 120, 3))
            draw.ellipse([x0, y0, x0 + 28, y0 + 18], fill=shade)
    elif part == "bark":
        base = (95, 70, 45)
        arr = np.clip(
            np.array(base, dtype=np.int16)
            + rng.integers(-25, 25, (h, w, 3)),
            0,
            255,
        ).astype(np.uint8)
        img = Image.fromarray(arr)
        draw = ImageDraw.Draw(img)
        for _ in range(rng.integers(12, 24)):
            x = int(rng.integers(0, w))
            draw.line([(x, 0), (x, h)], fill=(70, 50, 30), width=rng.integers(1, 3))
    elif part == "trunk":
        arr = np.full((h, w, 3), (88, 62, 38), dtype=np.uint8)
        arr[:, : w // 3] = (45, 95, 55)
        arr = np.clip(arr.astype(np.int16) + rng.integers(-15, 15, arr.shape), 0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
    elif part == "wood":
        arr = np.clip(
            np.array([120, 85, 50], dtype=np.int16) + rng.integers(-18, 18, (h, w, 3)),
            0,
            255,
        ).astype(np.uint8)
        img = Image.fromarray(arr)
    elif part == "flower":
        arr = np.full((h, w, 3), (40, 90, 50), dtype=np.uint8)
        img = Image.fromarray(arr)
        draw = ImageDraw.Draw(img)
        for _ in range(rng.integers(5, 10)):
            x, y = rng.integers(40, w - 40, 2)
            draw.ellipse([x, y, x + 12, y + 12], fill=(240, 230, 120))
    elif part == "fruit":
        arr = np.full((h, w, 3), (45, 85, 48), dtype=np.uint8)
        img = Image.fromarray(arr)
        draw = ImageDraw.Draw(img)
        for _ in range(rng.integers(4, 8)):
            x, y = rng.integers(30, w - 30, 2)
            draw.ellipse([x, y, x + 18, y + 22], fill=(130, 70, 35))
    else:
        base = rng.integers(35, 90, 3, dtype=np.uint8)
        arr = np.clip(base + rng.integers(-25, 25, (h, w, 3)), 0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
        draw = ImageDraw.Draw(img)
        for _ in range(rng.integers(20, 35)):
            x0, y0 = rng.integers(0, w - 20, 2)
            shade = tuple(int(c) for c in rng.integers(30, 110, 3))
            draw.ellipse([x0, y0, x0 + 20, y0 + 16], fill=shade)
    return img.filter(ImageFilter.GaussianBlur(radius=0.5))


def _bootstrap_part(part: str, existing: int, dest_root: Path, seed: int) -> list[Path]:
    created: list[Path] = []
    need = max(0, MIN_PER_PART - existing)
    if need == 0:
        return created
    rng = random.Random(seed + hash(part) % 10000)
    for i in range(need):
        split = SPLITS[i % len(SPLITS)]
        img = _synthetic_part_image(part, seed + i * 17 + hash(part) % 999)
        dest = dest_root / split / part / f"bootstrap_{part}_{i:04d}.jpg"
        dest.parent.mkdir(parents=True, exist_ok=True)
        img.save(dest, quality=90)
        created.append(dest)
    return created


def _assign_split(index: int, total: int) -> str:
    train_end = int(total * SPLIT_RATIO[0])
    val_end = train_end + int(total * SPLIT_RATIO[1])
    if index < train_end:
        return "train"
    if index < val_end:
        return "val"
    return "test"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    random.seed(args.seed)

    src_root = RAW_ROOT / "inaturalist_parts" / "aquilaria_malaccensis"
    if not src_root.exists():
        print("Run download_inaturalist_parts.py first.")
        sys.exit(1)

    rows: list[dict] = []
    stats: dict[str, int] = {}

    for part in TREE_PART_CLASSES:
        part_dir = src_root / part
        if not part_dir.is_dir():
            continue
        images = sorted(p for p in part_dir.glob("*.*") if p.suffix.lower() in {".jpg", ".jpeg", ".png"})
        random.shuffle(images)
        stats[part] = len(images)
        for i, src in enumerate(images):
            split = _assign_split(i, len(images))
            dest = PROCESSED_ROOT / "tree_parts" / split / part / src.name
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists():
                shutil.copy2(src, dest)
            rows.append(
                {
                    "filepath": str(dest.resolve()),
                    "split": split,
                    "part": part,
                    "species": "aquilaria_malaccensis",
                    "source": "inaturalist_parts",
                }
            )

    # Supplement canopy from general iNaturalist Aquilaria download
    general_dir = RAW_ROOT / "inaturalist" / "aquilaria_malaccensis"
    if general_dir.is_dir():
        extras = sorted(p for p in general_dir.glob("*.*") if p.suffix.lower() in {".jpg", ".jpeg", ".png"})
        random.shuffle(extras)
        for i, src in enumerate(extras[:80]):
            split = _assign_split(i, min(len(extras), 80))
            dest = PROCESSED_ROOT / "tree_parts" / split / "canopy" / f"inat_{src.name}"
            if not dest.exists():
                shutil.copy2(src, dest)
            rows.append(
                {
                    "filepath": str(dest.resolve()),
                    "split": split,
                    "part": "canopy",
                    "species": "aquilaria_malaccensis",
                    "source": "inaturalist",
                }
            )
        stats["canopy"] = stats.get("canopy", 0) + min(len(extras), 80)

    # Bootstrap sparse classes so training can run before more field data arrives
    for part in TREE_PART_CLASSES:
        existing = stats.get(part, 0)
        for dest in _bootstrap_part(part, existing, PROCESSED_ROOT / "tree_parts", args.seed):
            split = dest.parent.parent.name
            rows.append(
                {
                    "filepath": str(dest.resolve()),
                    "split": split,
                    "part": part,
                    "species": "aquilaria_malaccensis",
                    "source": "bootstrap_synthetic",
                }
            )
        stats[part] = stats.get(part, 0) + max(0, MIN_PER_PART - existing)

    for split in SPLITS:
        write_manifest(
            [r for r in rows if r["split"] == split],
            MANIFESTS_ROOT / f"tree_parts_{split}.csv",
        )

    summary = {"total": len(rows), "by_part": stats}
    (MANIFESTS_ROOT / "tree_parts_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
