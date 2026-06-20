"""
Isolate the main tree subject in a photo before analysis.

Uses color/texture masks (foliage, bark, trunk) and largest connected component
to crop away sky, walls, and other background clutter.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from PIL import Image


@dataclass(frozen=True)
class SubjectRegion:
    box: tuple[int, int, int, int]  # left, top, right, bottom
    coverage: float
    used_full_frame: bool


def _compute_hsv(arr: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    maxc = np.max(arr, axis=-1)
    minc = np.min(arr, axis=-1)
    delta = maxc - minc

    value = maxc
    saturation = np.zeros_like(maxc)
    np.divide(delta, maxc, out=saturation, where=maxc > 1e-6)

    hue = np.zeros_like(maxc)
    mask = delta > 1e-6

    rc = np.zeros_like(maxc)
    gc = np.zeros_like(maxc)
    bc = np.zeros_like(maxc)
    np.divide(maxc - r, delta, out=rc, where=mask)
    np.divide(maxc - g, delta, out=gc, where=mask)
    np.divide(maxc - b, delta, out=bc, where=mask)

    r_is_max = mask & (maxc == r)
    g_is_max = mask & (maxc == g)
    b_is_max = mask & (maxc == b)

    hue = np.where(r_is_max, (bc - gc) % 6.0, hue)
    hue = np.where(g_is_max, 2.0 + rc - bc, hue)
    hue = np.where(b_is_max, 4.0 + gc - rc, hue)
    hue = (hue / 6.0) % 1.0

    return hue, saturation, value


def compute_pixel_masks(arr: np.ndarray) -> dict[str, np.ndarray]:
    """Build foliage, bark, sky, and subject masks from an RGB float array."""
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    exg = 2.0 * g - r - b
    hue, saturation, value = _compute_hsv(arr)

    natural_foliage_mask = (
        (hue >= 0.20)
        & (hue <= 0.42)
        & (saturation >= 0.12)
        & (saturation <= 0.78)
        & (value >= 0.12)
        & (value <= 0.92)
        & (exg > 0.10)
        & (g > r)
        & (g > b)
    )

    stress_yellow_mask = (
        (hue >= 0.10)
        & (hue <= 0.18)
        & (saturation >= 0.10)
        & (saturation <= 0.82)
        & (value >= 0.18)
        & (value <= 0.92)
        & (r > 0.30)
        & (g > 0.28)
        & (b < 0.48)
        & (np.abs(r - g) < 0.20)
    )
    stress_brown_mask = (
        (hue >= 0.03)
        & (hue <= 0.11)
        & (saturation >= 0.08)
        & (saturation <= 0.62)
        & (value >= 0.12)
        & (value <= 0.78)
        & (r > 0.22)
        & (g > 0.12)
        & (g < 0.46)
        & (b < 0.36)
        & (r > g)
    )
    stress_plant_mask = stress_yellow_mask | stress_brown_mask

    primary_hue_mask = (
        ((hue <= 0.05) | (hue >= 0.92))
        | ((hue > 0.05) & (hue < 0.12))
        | ((hue >= 0.12) & (hue <= 0.19))
        | ((hue >= 0.28) & (hue <= 0.42))
        | ((hue >= 0.55) & (hue <= 0.68))
    )
    synthetic_mask = (
        (saturation >= 0.68)
        & primary_hue_mask
        & ~natural_foliage_mask
        & ~stress_plant_mask
    )

    plant_mask = natural_foliage_mask | stress_plant_mask

    sky_mask = (b > 0.45) & (b > r + 0.06) & (b > g + 0.02)

    bark_trunk_mask = (
        (hue >= 0.02)
        & (hue <= 0.13)
        & (saturation >= 0.05)
        & (saturation <= 0.58)
        & (value >= 0.08)
        & (value <= 0.72)
        & (r > g * 0.82)
        & (r > b)
        & ~sky_mask
    )

    neutral_background_mask = (saturation < 0.07) & (value > 0.52)

    subject_mask = (plant_mask | bark_trunk_mask) & ~sky_mask & ~synthetic_mask & ~neutral_background_mask

    return {
        "natural_foliage": natural_foliage_mask,
        "stress_plant": stress_plant_mask,
        "plant": plant_mask,
        "bark_trunk": bark_trunk_mask,
        "sky": sky_mask,
        "synthetic": synthetic_mask,
        "neutral_background": neutral_background_mask,
        "subject": subject_mask,
        "stress_yellow": stress_yellow_mask,
        "stress_brown": stress_brown_mask,
    }


def _largest_component_bbox(mask: np.ndarray) -> tuple[int, int, int, int] | None:
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    best_size = 0
    best_bbox: tuple[int, int, int, int] | None = None

    for y in range(h):
        for x in range(w):
            if not mask[y, x] or visited[y, x]:
                continue
            stack = [(y, x)]
            visited[y, x] = True
            ys: list[int] = []
            xs: list[int] = []
            while stack:
                cy, cx = stack.pop()
                ys.append(cy)
                xs.append(cx)
                if cy > 0 and mask[cy - 1, cx] and not visited[cy - 1, cx]:
                    visited[cy - 1, cx] = True
                    stack.append((cy - 1, cx))
                if cy + 1 < h and mask[cy + 1, cx] and not visited[cy + 1, cx]:
                    visited[cy + 1, cx] = True
                    stack.append((cy + 1, cx))
                if cx > 0 and mask[cy, cx - 1] and not visited[cy, cx - 1]:
                    visited[cy, cx - 1] = True
                    stack.append((cy, cx - 1))
                if cx + 1 < w and mask[cy, cx + 1] and not visited[cy, cx + 1]:
                    visited[cy, cx + 1] = True
                    stack.append((cy, cx + 1))
            size = len(ys)
            if size > best_size:
                best_size = size
                best_bbox = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)

    return best_bbox


def subject_bbox(mask: np.ndarray, *, min_share: float = 0.025) -> tuple[int, int, int, int] | None:
    h, w = mask.shape
    if mask.sum() < min_share * h * w:
        return None

    step = max(1, max(h, w) // 128)
    small = mask[::step, ::step]
    bbox = _largest_component_bbox(small)
    if bbox is None:
        return None

    x0, y0, x1, y1 = bbox
    x0 *= step
    y0 *= step
    x1 = min(w, x1 * step)
    y1 = min(h, y1 * step)

    pad_x = max(4, int((x1 - x0) * 0.08))
    pad_y = max(4, int((y1 - y0) * 0.08))
    return (
        max(0, x0 - pad_x),
        max(0, y0 - pad_y),
        min(w, x1 + pad_x),
        min(h, y1 + pad_y),
    )


def isolate_main_subject(img: Image.Image) -> tuple[Image.Image, SubjectRegion]:
    """
    Crop to the largest tree-like region (foliage or bark/trunk).
    Falls back to the full frame when no confident subject is found.
    """
    w, h = img.size
    arr = np.asarray(img, dtype=np.float32) / 255.0
    masks = compute_pixel_masks(arr)
    subject_mask = masks["subject"]

    bbox = subject_bbox(subject_mask)
    coverage = float(subject_mask.sum()) / float(h * w)

    if bbox is None:
        return img, SubjectRegion(box=(0, 0, w, h), coverage=coverage, used_full_frame=True)

    left, top, right, bottom = bbox
    crop_w, crop_h = right - left, bottom - top
    if crop_w < 24 or crop_h < 24:
        return img, SubjectRegion(box=(0, 0, w, h), coverage=coverage, used_full_frame=True)

    # Skip tiny crops that would not help (subject already fills the frame).
    if crop_w >= w * 0.92 and crop_h >= h * 0.92:
        return img, SubjectRegion(box=(0, 0, w, h), coverage=coverage, used_full_frame=True)

    return img.crop(bbox), SubjectRegion(box=bbox, coverage=coverage, used_full_frame=False)


def neutralize_background(img: Image.Image, *, min_subject_share: float = 0.02) -> Image.Image:
    """
    Replace sky, walls, and other non-tree pixels with the mean subject color.

    Keeps ML models and spatial symptom metrics from being skewed by background
    clutter that remains inside the crop bounding box.
    """
    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    masks = compute_pixel_masks(arr)
    subject = masks["subject"]
    share = float(subject.sum()) / float(subject.size)
    if share < min_subject_share:
        return img

    mean_color = arr[subject].mean(axis=0)
    out = arr.copy()
    out[~subject] = mean_color
    return Image.fromarray(np.clip(out * 255.0, 0, 255).astype(np.uint8))


def focus_for_analysis(img: Image.Image) -> tuple[Image.Image, SubjectRegion]:
    """Crop to the main tree region and neutralize remaining background pixels."""
    cropped, region = isolate_main_subject(img)
    return neutralize_background(cropped), region
