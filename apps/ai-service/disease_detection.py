"""
Precise foliage disease and symptom detection for Dr Juan / Aquilaria.

Combines subject-masked color signatures, spatial symptom patterns (spots,
patchy chlorosis, sooty film), and optional ML probabilities with calibrated
thresholds and mutual-exclusion rules to reduce false positives.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol

import numpy as np
from PIL import Image

from clinical_treatment import build_clinical_treatment, coerce_str_list
from ml_inference import predict_disease_probs
from subject_isolation import compute_pixel_masks

MIN_PLANT_COVERAGE = 0.10
MIN_TEXTURE_VARIANCE = 0.022

DISEASE_LIBRARY: list[dict] = [
    {
        "key": "leaf_chlorosis",
        "name": "Leaf Chlorosis",
        "category": "Nutrient / Pathogen stress",
        "summary": (
            "Yellowing of leaf tissue — consistent with iron/nitrogen deficiency, "
            "downy or powdery mildew, or viral mosaic on Aquilaria leaves (APDD classes)."
        ),
        "apdd_classes": ["Downy mildew", "Powdery mildew", "Mosaic viruses", "Translucent lesions"],
    },
    {
        "key": "leaf_necrosis",
        "name": "Leaf Necrosis / Spot Disease",
        "category": "Fungal / Bacterial",
        "summary": (
            "Brown or black dead tissue and discrete lesions — matches anthracnose and "
            "brown/black spot complexes recorded on Aquilaria malaccensis (APDD)."
        ),
        "apdd_classes": ["Anthracnose", "Black spots", "Brown spots"],
    },
    {
        "key": "sooty_mold",
        "name": "Sooty Mold",
        "category": "Fungal (secondary)",
        "summary": (
            "Dark matte film on leaf surface, typically following honeydew from "
            "sap-sucking pests on agarwood foliage."
        ),
        "apdd_classes": ["Sooty mold"],
    },
    {
        "key": "pest_damage",
        "name": "Pest Infestation Signs",
        "category": "Pest — Aquilaria",
        "summary": (
            "Indicators of sap-feeding or chewing pests — scale, mealybug, spider mite webs, "
            "or flea beetle damage on Aquilaria leaves (APDD pest classes)."
        ),
        "apdd_classes": ["Scale insects", "Mealybugs", "Spider and webs", "Flea beetles", "Brown clumps"],
    },
    {
        "key": "canopy_sparse",
        "name": "Canopy Thinning",
        "category": "Vigor",
        "summary": (
            "Low foliage density or visible defoliation — chronic water, root, or nutrient "
            "stress limiting Aquilaria vigor."
        ),
        "apdd_classes": [],
    },
    {
        "key": "stem_borer_damage",
        "name": "Stem Borer Damage",
        "category": "Pest — Aquilaria",
        "summary": "Entry holes, frass, or wilting shoots typical of stem borers in young Aquilaria.",
        "apdd_classes": [],
    },
    {
        "key": "root_stress",
        "name": "Root / Waterlogging Stress",
        "category": "Aquilaria agronomic",
        "summary": "Poor drainage or root compaction limiting resin tree vigor in lowland plantings.",
        "apdd_classes": [],
    },
    {
        "key": "inoculation_site_infection",
        "name": "Inoculation Site Infection",
        "category": "Post-inoculation — Aquilaria",
        "summary": "Discoloration, oozing, or necrosis around a resin induction wound.",
        "apdd_classes": [],
    },
]

DISEASE_THRESHOLDS: dict[str, dict[str, float]] = {
    "leaf_chlorosis": {"mild": 0.12, "moderate": 0.22, "severe": 0.38},
    "leaf_necrosis": {"mild": 0.10, "moderate": 0.20, "severe": 0.35},
    "sooty_mold": {"mild": 0.12, "moderate": 0.22, "severe": 0.36},
    "pest_damage": {"mild": 0.14, "moderate": 0.26, "severe": 0.40},
    "canopy_sparse": {"mild": 0.04, "moderate": 0.08, "severe": 0.14},
}

ML_CONFIRM = 0.55
ML_SOLO = 0.78


@dataclass
class DiseaseFinding:
    key: str
    name: str
    category: str
    severity: str
    confidence: float
    summary: str
    recommendation: str
    symptoms: list[str] = field(default_factory=list)
    treatment_steps: list[str] = field(default_factory=list)
    clinical_note: str = ""


class LeafSignature(Protocol):
    green_ratio: float
    yellow_ratio: float
    brown_ratio: float
    dark_ratio: float
    foliage_density: float
    texture_variance: float
    brightness: float
    vegetation_ratio: float
    sky_ratio: float
    color_std: float
    natural_foliage_ratio: float
    stress_plant_ratio: float
    synthetic_ratio: float
    primary_hue_count: int
    plant_coverage: float
    red_object_ratio: float


def _pct(ratio: float) -> int:
    return int(round(ratio * 100))


def _library_entry(key: str) -> dict:
    return next(x for x in DISEASE_LIBRARY if x["key"] == key)


def _severity_from_signal(signal: float, thresholds: dict[str, float]) -> str:
    if signal >= thresholds["severe"]:
        return "severe"
    if signal >= thresholds["moderate"]:
        return "moderate"
    if signal >= thresholds["mild"]:
        return "mild"
    return "none"


def _combined_signal(heuristic: float, ml_prob: float | None) -> float:
    if ml_prob is None:
        return heuristic
    if heuristic < 0.06 and ml_prob >= ML_SOLO:
        return ml_prob * 0.88
    if heuristic < 0.10 and ml_prob < ML_SOLO:
        return max(heuristic, ml_prob * 0.45)
    return 0.52 * heuristic + 0.48 * ml_prob


def _image_symptom_metrics(img: Image.Image) -> dict[str, float]:
    """Spatial patterns on the main tree subject — ignores background distractions."""
    arr = np.asarray(img, dtype=np.float32) / 255.0
    masks = compute_pixel_masks(arr)
    subject = masks["subject"]
    plant = masks["plant"] & subject
    stress_yellow = masks["stress_yellow"] & plant
    stress_brown = masks["stress_brown"] & plant
    dark_on_plant = plant & (arr.mean(axis=-1) < 0.28)

    h, w = arr.shape[:2]
    gh, gw = 8, 8
    yellow_cells: list[float] = []
    brown_cells: list[float] = []
    dark_cells: list[float] = []

    for i in range(gh):
        for j in range(gw):
            y0, y1 = i * h // gh, (i + 1) * h // gh
            x0, x1 = j * w // gw, (j + 1) * w // gw
            cell_plant = plant[y0:y1, x0:x1]
            count = float(cell_plant.sum())
            if count < 8:
                continue
            yellow_cells.append(float(stress_yellow[y0:y1, x0:x1].sum()) / count)
            brown_cells.append(float(stress_brown[y0:y1, x0:x1].sum()) / count)
            dark_cells.append(float(dark_on_plant[y0:y1, x0:x1].sum()) / count)

    patchy_chlorosis = float(np.std(yellow_cells)) * 2.2 + float(np.mean(yellow_cells)) * 0.35 if yellow_cells else 0.0
    spot_lesions = float(np.std(brown_cells)) * 2.8 + float(np.max(brown_cells)) * 0.45 if brown_cells else 0.0
    sooty_patches = float(np.mean(dark_cells)) * 1.4 + float(np.std(dark_cells)) * 1.8 if dark_cells else 0.0

    return {
        "patchy_chlorosis": float(np.clip(patchy_chlorosis, 0, 1)),
        "spot_lesions": float(np.clip(spot_lesions, 0, 1)),
        "sooty_patches": float(np.clip(sooty_patches, 0, 1)),
    }


def _build_heuristic_signals(sig: LeafSignature, spatial: dict[str, float]) -> dict[str, float]:
    canopy_deficit = max(0.0, 0.18 - sig.foliage_density)

    signals = {
        "leaf_chlorosis": float(
            np.clip(sig.yellow_ratio * 0.65 + spatial["patchy_chlorosis"] * 0.35, 0, 1)
        ),
        "leaf_necrosis": float(
            np.clip(sig.brown_ratio * 0.60 + spatial["spot_lesions"] * 0.40, 0, 1)
        ),
        "sooty_mold": float(
            np.clip(sig.dark_ratio * 0.55 + spatial["sooty_patches"] * 0.45, 0, 1)
        ),
        "canopy_sparse": float(np.clip(canopy_deficit * 2.2, 0, 1)),
        "pest_damage": float(
            np.clip(
                spatial["sooty_patches"] * 0.35
                + sig.dark_ratio * 0.25
                + max(0.0, sig.yellow_ratio - 0.05) * 0.20
                + spatial["spot_lesions"] * 0.15,
                0,
                1,
            )
        ),
    }

    # Mutual exclusion — prefer dominant symptom family
    y, b, m = signals["leaf_chlorosis"], signals["leaf_necrosis"], signals["sooty_mold"]
    if y > b * 1.35 and b < 0.18:
        signals["leaf_necrosis"] *= 0.30
    elif b > y * 1.25 and y < 0.20:
        signals["leaf_chlorosis"] *= 0.30
    if m < 0.14:
        signals["sooty_mold"] *= 0.50
        signals["pest_damage"] *= 0.65
    elif m >= 0.18 and signals["pest_damage"] < m:
        signals["pest_damage"] = max(signals["pest_damage"], m * 0.75)

    if sig.green_ratio >= 0.48 and y < 0.14 and b < 0.12:
        signals["leaf_chlorosis"] *= 0.40
        signals["leaf_necrosis"] *= 0.40

    return signals


def _chlorosis_symptoms(sig: LeafSignature, spatial: dict[str, float], severity: str) -> list[str]:
    symptoms: list[str] = []
    if sig.yellow_ratio >= 0.10:
        symptoms.append(f"Yellow tissue ~{_pct(sig.yellow_ratio)}% of analyzed foliage")
    if sig.green_ratio >= 0.25 and sig.yellow_ratio >= 0.10:
        symptoms.append("Green tissue still present — patchy or interveinal yellowing pattern")
    if spatial["patchy_chlorosis"] >= 0.12:
        symptoms.append("Uneven yellow patches across leaf surface (not uniform senescence)")
    if severity in ("moderate", "severe"):
        symptoms.append("Possible APDD match: downy/powdery mildew or mosaic-type discoloration")
    return symptoms or ["Early yellowing detected in visible foliage"]


def _necrosis_symptoms(sig: LeafSignature, spatial: dict[str, float], severity: str) -> list[str]:
    symptoms: list[str] = []
    if sig.brown_ratio >= 0.08:
        symptoms.append(f"Brown/necrotic tissue ~{_pct(sig.brown_ratio)}% of analyzed foliage")
    if spatial["spot_lesions"] >= 0.14:
        symptoms.append("Discrete brown or black spots — localized lesion pattern")
    elif severity != "mild":
        symptoms.append("Widespread browning or blight-type necrosis")
    if severity in ("moderate", "severe"):
        symptoms.append("Possible APDD match: anthracnose or brown/black spot complex")
    return symptoms or ["Necrotic tissue detected on foliage"]


def _sooty_symptoms(sig: LeafSignature, spatial: dict[str, float]) -> list[str]:
    symptoms: list[str] = []
    if sig.dark_ratio >= 0.10:
        symptoms.append(f"Darkened leaf surface ~{_pct(sig.dark_ratio)}% of analyzed foliage")
    if spatial["sooty_patches"] >= 0.10:
        symptoms.append("Matte dark patches consistent with sooty mold film")
    symptoms.append("Often secondary to sap-feeding pest honeydew")
    return symptoms


def _pest_symptoms(sig: LeafSignature, spatial: dict[str, float]) -> list[str]:
    symptoms: list[str] = []
    if spatial["sooty_patches"] >= 0.10:
        symptoms.append("Dark honeydew/sooty residue pattern — check for scale or mealybug")
    if sig.yellow_ratio >= 0.10 and sig.brown_ratio < 0.12:
        symptoms.append("Stippling or yellowing that may follow sap-feeding pests")
    if spatial["spot_lesions"] >= 0.12:
        symptoms.append("Localized feeding damage or pest frass clusters")
    symptoms.append("Confirm with magnified leaf underside inspection")
    return symptoms


def _canopy_symptoms(sig: LeafSignature) -> list[str]:
    return [
        f"Low foliage cover (~{_pct(sig.foliage_density)} density in frame)",
        f"Healthy green tissue ~{_pct(sig.green_ratio)}% of plant pixels",
        "May indicate chronic stress, defoliation, or off-season leaf drop",
    ]


def _symptoms_for(key: str, sig: LeafSignature, spatial: dict[str, float], severity: str) -> list[str]:
    if key == "leaf_chlorosis":
        return _chlorosis_symptoms(sig, spatial, severity)
    if key == "leaf_necrosis":
        return _necrosis_symptoms(sig, spatial, severity)
    if key == "sooty_mold":
        return _sooty_symptoms(sig, spatial)
    if key == "pest_damage":
        return _pest_symptoms(sig, spatial)
    if key == "canopy_sparse":
        return _canopy_symptoms(sig)
    return []


def _is_visually_healthy(sig: LeafSignature) -> bool:
    return (
        sig.green_ratio >= 0.48
        and sig.yellow_ratio < 0.10
        and sig.brown_ratio < 0.08
        and sig.dark_ratio < 0.10
        and sig.foliage_density >= 0.15
    )


def _compute_health_score(sig: LeafSignature, diseases: list[DiseaseFinding]) -> int:
    score = 100.0
    score -= sig.yellow_ratio * 90.0
    score -= sig.brown_ratio * 115.0
    score -= sig.dark_ratio * 70.0
    score -= max(0.0, (0.50 - sig.green_ratio)) * 45.0
    score -= max(0.0, (0.18 - sig.foliage_density)) * 75.0
    for d in diseases:
        if d.severity == "severe":
            score -= 18
        elif d.severity == "moderate":
            score -= 10
        elif d.severity == "mild":
            score -= 4
    return int(max(5, min(100, round(score))))


def _build_summary(sig: LeafSignature, status: str, diseases: list[DiseaseFinding]) -> str:
    if status == "healthy":
        return (
            f"Vigorous foliage — ~{_pct(sig.green_ratio)}% healthy green in analyzed area, "
            "no significant disease signs detected."
        )

    parts: list[str] = []
    for d in diseases:
        label = d.name.split("/")[0].strip()
        if d.symptoms:
            parts.append(f"{label} ({d.severity}): {d.symptoms[0]}")
        else:
            parts.append(f"{label} ({d.severity})")

    if status == "monitoring":
        prefix = "Early signs detected — "
        suffix = " Monitor weekly and capture a tighter leaf close-up if unsure."
    else:
        prefix = "Significant symptoms detected — "
        suffix = " Intervention recommended; confirm with plantation steward."

    if parts:
        return prefix + "; ".join(parts) + "." + suffix
    return prefix + "foliage stress indicators present." + suffix


def _detect_diseases(
    sig: LeafSignature,
    spatial: dict[str, float],
    ml_probs: dict[str, float] | None,
) -> list[DiseaseFinding]:
    if sig.plant_coverage < MIN_PLANT_COVERAGE:
        return []

    if _is_visually_healthy(sig) and not ml_probs:
        return []

    heuristics = _build_heuristic_signals(sig, spatial)
    detectable_keys = ["leaf_chlorosis", "leaf_necrosis", "sooty_mold", "pest_damage", "canopy_sparse"]
    findings: list[DiseaseFinding] = []

    for key in detectable_keys:
        h = heuristics[key]
        ml_p = ml_probs.get(key) if ml_probs else None

        signal = _combined_signal(h, ml_p)
        thresholds = DISEASE_THRESHOLDS[key]
        severity = _severity_from_signal(signal, thresholds)

        if severity == "none":
            continue

        # Require stronger evidence for moderate/severe
        if severity in ("moderate", "severe") and h < thresholds["mild"] * 0.85 and (ml_p or 0) < ML_SOLO:
            severity = "mild"
        if severity == "severe" and signal < thresholds["severe"] + 0.04:
            severity = "moderate"

        if _is_visually_healthy(sig) and severity == "mild" and signal < 0.22:
            continue

        entry = _library_entry(key)
        symptoms = _symptoms_for(key, sig, spatial, severity)
        treatment = build_clinical_treatment(key, severity)
        findings.append(
            DiseaseFinding(
                key=entry["key"],
                name=entry["name"],
                category=entry["category"],
                severity=severity,
                confidence=float(min(0.96, 0.42 + signal * 0.54)),
                summary=entry["summary"],
                recommendation=str(treatment["recommendation"]),
                symptoms=symptoms,
                treatment_steps=coerce_str_list(treatment.get("treatment_steps")),
                clinical_note=str(treatment["clinical_note"]),
            )
        )

    findings.sort(key=lambda d: d.confidence, reverse=True)
    return findings


def assess_health_non_foliage(sig: LeafSignature, tree_part: str, tree_part_label: str) -> tuple[int, str, str, list[DiseaseFinding]]:
    score = 72
    status = "monitoring"
    summary = (
        f"{tree_part_label} photo detected — leaf disease screening was not applied. "
        "Capture a clear leaf close-up for foliage health analysis."
    )
    if sig.texture_variance >= 0.04 and sig.brown_ratio >= 0.25:
        summary += " Visible surface irregularities noted — inspect for wounds or inoculation sites."
    return score, status, summary, []


def assess_health(
    sig: LeafSignature,
    img: Image.Image | None = None,
    tree_part: str = "leaf",
    tree_part_label: str = "Leaf",
    *,
    skip_foliage: bool = False,
) -> tuple[int, str, str, list[DiseaseFinding]]:
    if skip_foliage:
        return assess_health_non_foliage(sig, tree_part, tree_part_label)

    spatial = _image_symptom_metrics(img) if img is not None else {
        "patchy_chlorosis": 0.0,
        "spot_lesions": 0.0,
        "sooty_patches": 0.0,
    }

    ml_probs = None
    if img is not None and sig.plant_coverage >= MIN_PLANT_COVERAGE and sig.texture_variance >= MIN_TEXTURE_VARIANCE:
        ml_probs = predict_disease_probs(img, sig)

    diseases = _detect_diseases(sig, spatial, ml_probs)

    if _is_visually_healthy(sig) and not diseases:
        score = _compute_health_score(sig, [])
        return score, "healthy", _build_summary(sig, "healthy", []), []

    score = _compute_health_score(sig, diseases)
    has_severe = any(d.severity == "severe" for d in diseases)
    has_moderate = any(d.severity == "moderate" for d in diseases)

    if score >= 80 and not has_moderate and not has_severe and not diseases:
        status = "healthy"
    elif score >= 58 and not has_severe:
        status = "monitoring"
    else:
        status = "at_risk"

    summary = _build_summary(sig, status, diseases)
    return score, status, summary, diseases
