from __future__ import annotations

import json
import random
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from sklearn.metrics import classification_report, f1_score
from torch.utils.data import DataLoader


def set_seed(seed: int = 42) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def get_device() -> torch.device:
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def train_one_epoch(
    model: nn.Module,
    loader: DataLoader,
    criterion: nn.Module,
    optimizer: torch.optim.Optimizer,
    device: torch.device,
) -> float:
    model.train()
    total_loss = 0.0
    count = 0
    for images, labels in loader:
        images = images.to(device)
        labels = labels.to(device)
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        total_loss += loss.item() * images.size(0)
        count += images.size(0)
    return total_loss / max(count, 1)


@torch.no_grad()
def evaluate_classifier(
    model: nn.Module,
    loader: DataLoader,
    device: torch.device,
    class_names: list[str],
) -> dict:
    model.eval()
    preds: list[int] = []
    targets: list[int] = []
    for images, labels in loader:
        images = images.to(device)
        outputs = model(images.to(device))
        pred = outputs.argmax(dim=1).cpu().tolist()
        preds.extend(pred)
        targets.extend(labels.tolist())
    report = classification_report(
        targets,
        preds,
        target_names=class_names,
        labels=list(range(len(class_names))),
        output_dict=True,
        zero_division=0,
    )
    accuracy = report["accuracy"]
    return {"accuracy": accuracy, "report": report, "preds": preds, "targets": targets}


@torch.no_grad()
def evaluate_multilabel(
    model: nn.Module,
    loader: DataLoader,
    device: torch.device,
    label_names: list[str],
    thresholds: list[float] | None = None,
) -> dict:
    model.eval()
    all_probs: list[np.ndarray] = []
    all_targets: list[np.ndarray] = []
    for images, labels in loader:
        images = images.to(device)
        logits = model(images)
        probs = torch.sigmoid(logits).cpu().numpy()
        all_probs.append(probs)
        all_targets.append(labels.numpy())
    probs_arr = np.vstack(all_probs)
    targets_arr = np.vstack(all_targets)

    if thresholds is None:
        thresholds = [0.5] * len(label_names)

    f1s = {}
    for i, name in enumerate(label_names):
        pred = (probs_arr[:, i] >= thresholds[i]).astype(int)
        f1s[name] = float(f1_score(targets_arr[:, i], pred, zero_division=0))

    return {
        "f1_per_class": f1s,
        "mean_f1": float(np.mean(list(f1s.values()))),
        "thresholds": thresholds,
    }


def save_checkpoint(
    path: Path,
    model: nn.Module,
    class_names: list[str],
    metrics: dict,
    extra: dict | None = None,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "state_dict": model.state_dict(),
        "class_names": class_names,
        "metrics": metrics,
        "extra": extra or {},
    }
    torch.save(payload, path)


def save_report(report_path: Path, data: dict) -> None:
    report_path.parent.mkdir(parents=True, exist_ok=True)
    with report_path.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
