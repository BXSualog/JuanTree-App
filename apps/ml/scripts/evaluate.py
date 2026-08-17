#!/usr/bin/env python3
"""Evaluate saved checkpoints and write reports."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import torch
from torch.utils.data import DataLoader

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import BATCH_SIZE, MODELS_ROOT, PROCESSED_ROOT, REPORTS_ROOT  # noqa: E402
from aquillarai_ml.dataset import DiseaseMultilabelDataset, SpeciesFolderDataset  # noqa: E402
from aquillarai_ml.models import build_classifier, build_multilabel_classifier  # noqa: E402
from aquillarai_ml.train_utils import evaluate_classifier, evaluate_multilabel, get_device  # noqa: E402
from aquillarai_ml.transforms import eval_transforms  # noqa: E402


def eval_species(stage: str, device) -> dict:
    ckpt_path = MODELS_ROOT / f"species_{stage}.pt"
    if not ckpt_path.exists():
        return {"error": f"missing {ckpt_path}"}
    ckpt = torch.load(ckpt_path, map_location=device, weights_only=False)
    class_names: list[str] = ckpt["class_names"]
    model = build_classifier(len(class_names), pretrained=False)
    model.load_state_dict(ckpt["state_dict"])
    model.to(device)
    val_ds = SpeciesFolderDataset(
        PROCESSED_ROOT / "species" / "val", class_names, transform=eval_transforms()
    )
    loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False)
    return evaluate_classifier(model, loader, device, class_names)


def eval_disease(device) -> dict:
    ckpt_path = MODELS_ROOT / "disease_multilabel.pt"
    if not ckpt_path.exists():
        return {"error": f"missing {ckpt_path}"}
    ckpt = torch.load(ckpt_path, map_location=device, weights_only=False)
    labels: list[str] = ckpt["class_names"]
    model = build_multilabel_classifier(len(labels), pretrained=False)
    model.load_state_dict(ckpt["state_dict"])
    model.to(device)
    manifest = ROOT / "data" / "manifests" / "disease_val.csv"
    if not manifest.exists():
        return {"error": "missing disease_val.csv manifest"}
    val_ds = DiseaseMultilabelDataset(manifest, transform=eval_transforms())
    loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False)
    return evaluate_multilabel(model, loader, device, labels)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", choices=["species_a1", "species_a2", "disease", "all"], default="all")
    args = parser.parse_args()

    device = get_device()
    report: dict = {}

    if args.target in ("species_a1", "all"):
        report["species_a1"] = eval_species("a1", device)
    if args.target in ("species_a2", "all"):
        report["species_a2"] = eval_species("a2", device)
    if args.target in ("disease", "all"):
        report["disease"] = eval_disease(device)

    out = REPORTS_ROOT / "evaluation_summary.json"
    out.parent.mkdir(parents=True, exist_ok=True)

    def _sanitize(obj):
        if isinstance(obj, dict):
            return {k: _sanitize(v) for k, v in obj.items() if k not in ("preds", "targets")}
        return obj

    out.write_text(json.dumps(_sanitize(report), indent=2, default=str), encoding="utf-8")
    print(out.read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()
