#!/usr/bin/env python3
"""Train Aquilaria tree-part classifier (leaf, bark, trunk, wood, …)."""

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

from aquillarai_ml.config import BATCH_SIZE, MODELS_ROOT, PROCESSED_ROOT, REPORTS_ROOT, TREE_PART_CLASSES  # noqa: E402
from aquillarai_ml.dataset import SpeciesFolderDataset  # noqa: E402
from aquillarai_ml.models import build_classifier  # noqa: E402
from aquillarai_ml.train_utils import (  # noqa: E402
    evaluate_classifier,
    get_device,
    save_checkpoint,
    save_report,
    set_seed,
    train_one_epoch,
)
from aquillarai_ml.transforms import eval_transforms, train_transforms  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", type=str, default=str(ROOT / "configs" / "tree_part.yaml"))
    args = parser.parse_args()

    with Path(args.config).open(encoding="utf-8") as f:
        cfg = yaml.safe_load(f)

    set_seed(42)
    device = get_device()
    print(f"Training tree-part model on {device} — classes: {TREE_PART_CLASSES}")

    train_ds = SpeciesFolderDataset(
        PROCESSED_ROOT / "tree_parts" / "train", TREE_PART_CLASSES, transform=train_transforms()
    )
    val_ds = SpeciesFolderDataset(
        PROCESSED_ROOT / "tree_parts" / "val", TREE_PART_CLASSES, transform=eval_transforms()
    )

    if len(train_ds) == 0:
        print("No tree-part training data. Run download_inaturalist_parts.py + prepare_tree_parts.py")
        sys.exit(1)

    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

    model = build_classifier(len(TREE_PART_CLASSES)).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=cfg["lr"])

    best_acc = 0.0
    patience = 0
    ckpt_name = "tree_part.pt"

    for epoch in range(cfg["epochs"]):
        loss = train_one_epoch(model, train_loader, criterion, optimizer, device)
        metrics = evaluate_classifier(model, val_loader, device, TREE_PART_CLASSES)
        acc = metrics["accuracy"]
        print(f"Epoch {epoch + 1}/{cfg['epochs']} loss={loss:.4f} val_acc={acc:.4f}")

        if acc > best_acc:
            best_acc = acc
            patience = 0
            save_checkpoint(
                MODELS_ROOT / ckpt_name,
                model,
                TREE_PART_CLASSES,
                {"accuracy": acc},
            )
        else:
            patience += 1
            if patience >= cfg.get("early_stop_patience", 5):
                break

    save_report(REPORTS_ROOT / "tree_part_report.json", {"best_val_accuracy": best_acc, "classes": TREE_PART_CLASSES})
    print(f"Best val accuracy: {best_acc:.4f}")


if __name__ == "__main__":
    main()
