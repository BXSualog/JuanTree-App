#!/usr/bin/env python3
"""Generate synthetic bootstrap images when public downloads are sparse."""

from __future__ import annotations

import argparse
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import PROCESSED_ROOT, SPECIES_A1_CLASSES, SPECIES_A2_CLASSES  # noqa: E402


def _noise(w: int, h: int, base: tuple[int, int, int], spread: int = 40) -> Image.Image:
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    for c in range(3):
        arr[:, :, c] = np.clip(
            base[c] + np.random.randint(-spread, spread, (h, w)), 0, 255
        )
    return Image.fromarray(arr)


def _foliage_patch(img: Image.Image, color: tuple[int, int, int], count: int) -> None:
    draw = ImageDraw.Draw(img)
    w, h = img.size
    for _ in range(count):
        x0 = random.randint(0, w - 40)
        y0 = random.randint(0, h - 40)
        x1 = x0 + random.randint(20, 80)
        y1 = y0 + random.randint(20, 80)
        shade = tuple(np.clip(c + random.randint(-25, 25), 0, 255) for c in color)
        draw.ellipse([x0, y0, x1, y1], fill=shade)


def make_tree_image(profile: str) -> Image.Image:
    w, h = 256, 256
    if profile == "aquilaria":
        base = (34, 72, 48)
        leaf = (52, 110, 68)
        img = _noise(w, h, base, 30)
        _foliage_patch(img, leaf, random.randint(35, 55))
    elif profile == "ylang":
        base = (40, 85, 55)
        leaf = (70, 130, 75)
        img = _noise(w, h, base, 35)
        _foliage_patch(img, leaf, random.randint(40, 60))
    elif profile == "mahogany":
        base = (45, 70, 40)
        leaf = (60, 95, 50)
        img = _noise(w, h, base, 25)
        _foliage_patch(img, leaf, random.randint(25, 40))
    elif profile == "narra":
        base = (38, 78, 42)
        leaf = (55, 105, 60)
        img = _noise(w, h, base, 28)
        _foliage_patch(img, leaf, random.randint(30, 45))
    elif profile == "other_tree":
        base = (50, 80, 45)
        leaf = (65, 100, 55)
        img = _noise(w, h, base, 32)
        _foliage_patch(img, leaf, random.randint(20, 35))
    elif profile == "sky":
        img = _noise(w, h, (120, 170, 220), 20)
    elif profile == "not_tree":
        img = Image.new("RGB", (w, h), (200, 50, 50))
        draw = ImageDraw.Draw(img)
        draw.rectangle([40, 40, 200, 200], fill=(50, 100, 220))
    else:
        img = _noise(w, h, (80, 80, 80), 10)
    return img.filter(ImageFilter.GaussianBlur(radius=0.6))


def make_disease_image(kind: str) -> Image.Image:
    img = make_tree_image("aquilaria")
    arr = np.asarray(img, dtype=np.float32)
    if kind == "chlorosis":
        mask = np.random.rand(*arr.shape[:2]) > 0.5
        arr[mask, 0] = np.clip(arr[mask, 0] + 60, 0, 255)
        arr[mask, 1] = np.clip(arr[mask, 1] + 40, 0, 255)
    elif kind == "necrosis":
        mask = np.random.rand(*arr.shape[:2]) > 0.55
        arr[mask] = [90, 45, 30]
    elif kind == "mold":
        mask = np.random.rand(*arr.shape[:2]) > 0.6
        arr[mask] *= 0.35
    elif kind == "sparse":
        arr *= 0.45
    return Image.fromarray(arr.astype(np.uint8))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--per-class", type=int, default=80)
    args = parser.parse_args()

    random.seed(42)
    np.random.seed(42)

    profiles_a2 = {
        "aquilaria_malaccensis": "aquilaria",
        "cananga_odorata": "ylang",
        "swietenia_macrophylla": "mahogany",
        "pterocarpus_indicus": "narra",
    }

    for split in ("train", "val", "test"):
        ratio = {"train": 0.7, "val": 0.15, "test": 0.15}[split]
        n = max(10, int(args.per_class * ratio))

        for class_name, profile in profiles_a2.items():
            folder = PROCESSED_ROOT / "species" / split / class_name
            folder.mkdir(parents=True, exist_ok=True)
            for i in range(n):
                img = make_tree_image(profile)
                img.save(folder / f"synth_{i:04d}.jpg", quality=85)

        other_n = max(10, int(args.per_class * ratio))
        other_folder = PROCESSED_ROOT / "species" / split / "other_tree"
        other_folder.mkdir(parents=True, exist_ok=True)
        for i in range(other_n // 2):
            make_tree_image("other_tree").save(other_folder / f"tree_{i:04d}.jpg", quality=85)
            make_tree_image("sky").save(other_folder / f"sky_{i:04d}.jpg", quality=85)
            make_tree_image("not_tree").save(other_folder / f"nontree_{i:04d}.jpg", quality=85)

    for split in ("train", "val", "test"):
        ratio = {"train": 0.7, "val": 0.15, "test": 0.15}[split]
        n = max(8, int(args.per_class * ratio * 0.5))
        for folder in ("healthy", "leaf_chlorosis", "leaf_necrosis", "sooty_mold", "canopy_sparse"):
            dest_dir = PROCESSED_ROOT / "disease" / split / folder
            dest_dir.mkdir(parents=True, exist_ok=True)
            for i in range(n):
                if folder == "healthy":
                    make_tree_image("aquilaria").save(dest_dir / f"h_{i:04d}.jpg", quality=85)
                elif folder == "leaf_chlorosis":
                    make_disease_image("chlorosis").save(dest_dir / f"d_{i:04d}.jpg", quality=85)
                elif folder == "leaf_necrosis":
                    make_disease_image("necrosis").save(dest_dir / f"d_{i:04d}.jpg", quality=85)
                elif folder == "sooty_mold":
                    make_disease_image("mold").save(dest_dir / f"d_{i:04d}.jpg", quality=85)
                else:
                    make_disease_image("sparse").save(dest_dir / f"d_{i:04d}.jpg", quality=85)

    print(f"Synthetic species dataset written to {PROCESSED_ROOT / 'species'}")
    print(f"Synthetic disease dataset written to {PROCESSED_ROOT / 'disease'}")


if __name__ == "__main__":
    main()
