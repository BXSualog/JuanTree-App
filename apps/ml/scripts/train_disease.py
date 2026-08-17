#!/usr/bin/env python3
"""Train multi-label disease / stress symptom classifier."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import torch
import torch.nn as nn
import yaml
from torch.utils.data import DataLoader

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import (  # noqa: E402
    BATCH_SIZE,
    DISEASE_MULTILABEL_KEYS,
    MANIFESTS_ROOT,
    MODELS_ROOT,
    PROCESSED_ROOT,
    REPORTS_ROOT,
)
from aquillarai_ml.dataset import DiseaseMultilabelDataset, SpeciesFolderDataset  # noqa: E402
from aquillarai_ml.models import build_multilabel_classifier  # noqa: E402
from aquillarai_ml.train_utils import (  # noqa: E402
    evaluate_multilabel,
    get_device,
    save_checkpoint,
    save_report,
    set_seed,
    train_one_epoch,
)
from aquillarai_ml.transforms import eval_transforms, train_transforms  # noqa: E402


def _build_from_folders(split: str, transform):
    """Fallback when CSV manifests are missing — single-label folders."""
    root = PROCESSED_ROOT / "disease" / split
    rows = []
    for symptom_dir in sorted(root.iterdir()) if root.exists() else []:
        if not symptom_dir.is_dir():
            continue
        for path in symptom_dir.glob("*.*"):
            if path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                continue
            labels = {k: 0 for k in DISEASE_MULTILABEL_KEYS}
            if symptom_dir.name in DISEASE_MULTILABEL_KEYS:
                labels[symptom_dir.name] = 1
            rows.append({"filepath": str(path.resolve()), **labels})
    if not rows:
        return None
    import pandas as pd

    manifest = MANIFESTS_ROOT / f"disease_{split}_auto.csv"
    pd.DataFrame(rows).to_csv(manifest, index=False)
    return DiseaseMultilabelDataset(manifest, transform=transform)


def _load_disease(split: str, transform):
    manifest = MANIFESTS_ROOT / f"disease_{split}.csv"
    if manifest.exists():
        return DiseaseMultilabelDataset(manifest, transform=transform)
    return _build_from_folders(split, transform)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", type=str, default=str(ROOT / "configs" / "disease.yaml"))
    args = parser.parse_args()

    with Path(args.config).open(encoding="utf-8") as f:
        cfg = yaml.safe_load(f)

    set_seed(42)
    device = get_device()
    print(f"Training disease model on {device}")

    train_ds = _load_disease("train", train_transforms())
    val_ds = _load_disease("val", eval_transforms())
    if train_ds is None or len(train_ds) == 0:
        print("No disease training data. Run download_plantvillage.py + prepare_datasets.py")
        sys.exit(1)

    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

    model = build_multilabel_classifier(len(DISEASE_MULTILABEL_KEYS)).to(device)
    pos_counts = torch.ones(len(DISEASE_MULTILABEL_KEYS))
    criterion = nn.BCEWithLogitsLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=cfg["lr"])

    best_f1 = 0.0
    patience = 0
    ckpt_name = "disease_multilabel.pt"

    for epoch in range(cfg["epochs"]):
        loss = train_one_epoch(model, train_loader, criterion, optimizer, device)
        metrics = evaluate_multilabel(model, val_loader, device, DISEASE_MULTILABEL_KEYS)
        mean_f1 = metrics["mean_f1"]
        print(f"Epoch {epoch + 1}/{cfg['epochs']} loss={loss:.4f} mean_f1={mean_f1:.4f}")

        if mean_f1 > best_f1:
            best_f1 = mean_f1
            patience = 0
            save_checkpoint(
                MODELS_ROOT / ckpt_name,
                model,
                DISEASE_MULTILABEL_KEYS,
                {"mean_f1": mean_f1, "f1_per_class": metrics["f1_per_class"]},
            )
        else:
            patience += 1
            if patience >= cfg.get("early_stop_patience", 5):
                break

    save_report(
        REPORTS_ROOT / "disease_report.json",
        {"best_mean_f1": best_f1, "labels": DISEASE_MULTILABEL_KEYS},
    )
    print(f"Best mean F1: {best_f1:.4f}")


if __name__ == "__main__":
    main()
