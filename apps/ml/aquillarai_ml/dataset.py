from __future__ import annotations

import csv
from pathlib import Path

import pandas as pd
import torch
from PIL import Image
from torch.utils.data import Dataset

from aquillarai_ml.config import DISEASE_MULTILABEL_KEYS


class SpeciesFolderDataset(Dataset):
    def __init__(self, root: Path, class_names: list[str], transform=None) -> None:
        self.root = root
        self.class_names = class_names
        self.transform = transform
        self.samples: list[tuple[Path, int]] = []
        for idx, name in enumerate(class_names):
            folder = root / name
            if not folder.is_dir():
                continue
            for path in sorted(folder.glob("*")):
                if path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                    self.samples.append((path, idx))

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, index: int):
        path, label = self.samples[index]
        img = Image.open(path).convert("RGB")
        if self.transform:
            img = self.transform(img)
        return img, label


class DiseaseMultilabelDataset(Dataset):
    """CSV columns: filepath, leaf_chlorosis, leaf_necrosis, sooty_mold, canopy_sparse (0/1)."""

    def __init__(self, manifest: Path, transform=None) -> None:
        self.transform = transform
        self.rows = pd.read_csv(manifest).to_dict("records")

    def __len__(self) -> int:
        return len(self.rows)

    def __getitem__(self, index: int):
        row = self.rows[index]
        img = Image.open(row["filepath"]).convert("RGB")
        if self.transform:
            img = self.transform(img)
        labels = torch.tensor(
            [float(row[key]) for key in DISEASE_MULTILABEL_KEYS],
            dtype=torch.float32,
        )
        return img, labels


def load_manifest(manifest_path: Path) -> list[dict]:
    with manifest_path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_manifest(rows: list[dict], manifest_path: Path) -> None:
    if not rows:
        return
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    with manifest_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
