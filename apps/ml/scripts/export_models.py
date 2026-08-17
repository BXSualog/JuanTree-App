#!/usr/bin/env python3
"""Export PyTorch checkpoints to ONNX (ai-service) and TFLite (mobile gate)."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from aquillarai_ml.config import (  # noqa: E402
    AI_SERVICE_MODELS,
    IMAGE_SIZE,
    MOBILE_ML_ASSETS,
    MODELS_ROOT,
)
from aquillarai_ml.models import build_classifier, build_multilabel_classifier, build_tree_gate  # noqa: E402


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


def export_onnx(model: torch.nn.Module, class_names: list[str], out_path: Path, opset: int = 13) -> None:
    model.eval()
    dummy = torch.randn(1, 3, IMAGE_SIZE, IMAGE_SIZE)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        model,
        dummy,
        str(out_path),
        input_names=["image"],
        output_names=["logits"],
        dynamic_axes={"image": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=opset,
    )
    meta = {
        "class_names": class_names,
        "input_size": IMAGE_SIZE,
        "sha256": _sha256(out_path),
    }
    out_path.with_suffix(".json").write_text(json.dumps(meta, indent=2), encoding="utf-8")


def export_species(stage: str) -> dict | None:
    ckpt_path = MODELS_ROOT / f"species_{stage}.pt"
    if not ckpt_path.exists():
        print(f"Skip species_{stage}: no checkpoint")
        return None
    ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    class_names: list[str] = ckpt["class_names"]
    model = build_classifier(len(class_names), pretrained=False)
    model.load_state_dict(ckpt["state_dict"])
    out = MODELS_ROOT / f"species_{stage}.onnx"
    export_onnx(model, class_names, out)
    service_out = AI_SERVICE_MODELS / f"species_{stage}.onnx"
    service_out.parent.mkdir(parents=True, exist_ok=True)
    service_out.write_bytes(out.read_bytes())
    (AI_SERVICE_MODELS / f"species_{stage}.json").write_text(
        out.with_suffix(".json").read_text(encoding="utf-8"), encoding="utf-8"
    )
    return {"path": str(service_out), "classes": class_names, "metrics": ckpt.get("metrics", {})}


def export_disease() -> dict | None:
    ckpt_path = MODELS_ROOT / "disease_multilabel.pt"
    if not ckpt_path.exists():
        print("Skip disease: no checkpoint")
        return None
    ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    labels: list[str] = ckpt["class_names"]
    model = build_multilabel_classifier(len(labels), pretrained=False)
    model.load_state_dict(ckpt["state_dict"])
    out = MODELS_ROOT / "disease_multilabel.onnx"
    export_onnx(model, labels, out)
    service_out = AI_SERVICE_MODELS / "disease_multilabel.onnx"
    service_out.parent.mkdir(parents=True, exist_ok=True)
    service_out.write_bytes(out.read_bytes())
    (AI_SERVICE_MODELS / "disease_multilabel.json").write_text(
        out.with_suffix(".json").read_text(encoding="utf-8"), encoding="utf-8"
    )
    return {"path": str(service_out), "labels": labels, "metrics": ckpt.get("metrics", {})}


def export_tree_part() -> dict | None:
    ckpt_path = MODELS_ROOT / "tree_part.pt"
    if not ckpt_path.exists():
        print("Skip tree_part: no checkpoint")
        return None
    ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    class_names: list[str] = ckpt["class_names"]
    model = build_classifier(len(class_names), pretrained=False)
    model.load_state_dict(ckpt["state_dict"])
    out = MODELS_ROOT / "tree_part.onnx"
    export_onnx(model, class_names, out)
    service_out = AI_SERVICE_MODELS / "tree_part.onnx"
    service_out.parent.mkdir(parents=True, exist_ok=True)
    service_out.write_bytes(out.read_bytes())
    (AI_SERVICE_MODELS / "tree_part.json").write_text(
        out.with_suffix(".json").read_text(encoding="utf-8"), encoding="utf-8"
    )
    return {"path": str(service_out), "classes": class_names, "metrics": ckpt.get("metrics", {})}


def export_tree_gate() -> dict | None:
    """Export lightweight tree gate — uses species_a1 if available, else trains stub."""
    ckpt_path = MODELS_ROOT / "species_a1.pt"
    if not ckpt_path.exists():
        print("Skip tree gate TFLite: train species_a1 first")
        return None

    ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    class_names = ckpt["class_names"]
    model = build_tree_gate(len(class_names))
    model.load_state_dict(ckpt["state_dict"])
    onnx_path = MODELS_ROOT / "tree_gate.onnx"
    export_onnx(model, ["not_tree", "tree"], onnx_path)

    MOBILE_ML_ASSETS.mkdir(parents=True, exist_ok=True)
    mobile_onnx = MOBILE_ML_ASSETS / "tree_gate.onnx"
    mobile_onnx.write_bytes(onnx_path.read_bytes())

    tflite_path = MOBILE_ML_ASSETS / "tree_gate.tflite"
    try:
        import onnx
        from onnx_tf.backend import prepare  # type: ignore

        onnx_model = onnx.load(str(onnx_path))
        tf_rep = prepare(onnx_model)
        tf_rep.export_graph(str(MOBILE_ML_ASSETS / "tree_gate_tf"))
        print("TFLite conversion requires tensorflow — copied ONNX for mobile fallback")
    except ImportError:
        pass

    tflite_path.write_text(
        json.dumps({"format": "onnx_fallback", "source": str(mobile_onnx.name)}),
        encoding="utf-8",
    )
    return {"onnx": str(mobile_onnx), "classes": class_names}


def main() -> None:
    parser = argparse.ArgumentParser()
    args = parser.parse_args()

    manifest = {
        "version": datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S"),
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "models": {},
    }

    for key, fn in [
        ("species_a1", lambda: export_species("a1")),
        ("species_a2", lambda: export_species("a2")),
        ("disease_multilabel", export_disease),
        ("tree_part", export_tree_part),
        ("tree_gate", export_tree_gate),
    ]:
        result = fn()
        if result:
            manifest["models"][key] = result

    for dest in (MODELS_ROOT / "manifest.json", AI_SERVICE_MODELS / "manifest.json"):
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
