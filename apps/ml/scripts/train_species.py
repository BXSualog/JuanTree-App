#!/usr/bin/env python3
"""Fine-tune species classifier (A1: Aquilaria vs other, A2: 4-species)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import torch
import torch.nn as nn
import yaml
from torch.utils.data import DataLoader, ConcatDataset

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import (  # noqa: E402
    BATCH_SIZE,
    MODELS_ROOT,
    PROCESSED_ROOT,
    REPORTS_ROOT,
    SPECIES_A1_CLASSES,
    SPECIES_A2_CLASSES,
)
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


def _load_split(stage: str, split: str, class_names: list[str], transform):
    root = PROCESSED_ROOT / "species" / split
    if stage == "a1":
        datasets = []
        for name in class_names:
            ds = SpeciesFolderDataset(root, [name], transform=transform)
            if len(ds) > 0:
                datasets.append(ds)
        if not datasets:
            return SpeciesFolderDataset(root, class_names, transform=transform)
        return ConcatDataset(datasets)
    return SpeciesFolderDataset(root, class_names, transform=transform)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--stage", choices=["a1", "a2"], default="a1")
    parser.add_argument("--config", type=str, default=None)
    args = parser.parse_args()

    config_path = args.config or ROOT / "configs" / f"species_{args.stage}.yaml"
    with Path(config_path).open(encoding="utf-8") as f:
        cfg = yaml.safe_load(f)

    class_names = SPECIES_A1_CLASSES if args.stage == "a1" else SPECIES_A2_CLASSES
    set_seed(42)
    device = get_device()
    print(f"Training species {args.stage} on {device} — classes: {class_names}")

    train_ds = _load_split(args.stage, "train", class_names, train_transforms())
    val_ds = _load_split(args.stage, "val", class_names, eval_transforms())
    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

    if len(train_ds) == 0:
        print("No training data. Run bootstrap_synthetic.py or download_inaturalist.py first.")
        sys.exit(1)

    model = build_classifier(len(class_names)).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=cfg["lr"])

    best_acc = 0.0
    patience = 0
    ckpt_name = f"species_{args.stage}.pt"

    for epoch in range(cfg["epochs"]):
        if epoch == cfg.get("freeze_epochs", 3):
            for param in model.features.parameters():
                param.requires_grad = True

        loss = train_one_epoch(model, train_loader, criterion, optimizer, device)
        metrics = evaluate_classifier(model, val_loader, device, class_names)
        acc = metrics["accuracy"]
        print(f"Epoch {epoch + 1}/{cfg['epochs']} loss={loss:.4f} val_acc={acc:.4f}")

        if acc > best_acc:
            best_acc = acc
            patience = 0
            save_checkpoint(
                MODELS_ROOT / ckpt_name,
                model,
                class_names,
                {"accuracy": acc, "stage": args.stage},
            )
        else:
            patience += 1
            if patience >= cfg.get("early_stop_patience", 5):
                print("Early stopping.")
                break

    save_report(
        REPORTS_ROOT / f"species_{args.stage}_report.json",
        {"best_val_accuracy": best_acc, "classes": class_names, "stage": args.stage},
    )
    print(f"Best val accuracy: {best_acc:.4f} — checkpoint: {MODELS_ROOT / ckpt_name}")


if __name__ == "__main__":
    main()
