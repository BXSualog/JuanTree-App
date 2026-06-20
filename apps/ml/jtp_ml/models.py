from __future__ import annotations

import torch
import torch.nn as nn
from torchvision import models


def build_classifier(num_classes: int, pretrained: bool = True) -> nn.Module:
    weights = models.MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
    backbone = models.mobilenet_v3_small(weights=weights)
    in_features = backbone.classifier[3].in_features
    backbone.classifier[3] = nn.Linear(in_features, num_classes)
    return backbone


def build_multilabel_classifier(num_labels: int, pretrained: bool = True) -> nn.Module:
    weights = models.MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
    backbone = models.mobilenet_v3_small(weights=weights)
    in_features = backbone.classifier[3].in_features
    backbone.classifier[3] = nn.Linear(in_features, num_labels)
    return backbone


def build_tree_gate(num_classes: int = 2) -> nn.Module:
    """Lightweight binary gate: tree vs not_tree."""
    return build_classifier(num_classes, pretrained=True)
