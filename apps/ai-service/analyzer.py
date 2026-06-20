"""
Tree image analysis engine for JuanTreePH Plant Doctor.

Performs real color/texture analysis on the uploaded photo (foliage density,
chlorosis, necrosis, canopy structure) and derives species, dimension
estimates, a health score, and disease findings.

The species classifier and dimension estimator are heuristic and deterministic
(seeded by image content) so the same photo always yields the same result.
They are structured so a trained model (PyTorch / TF) can be dropped in later
without changing the API contract: replace `classify_species` and
`estimate_dimensions` with model-backed implementations.
"""

from __future__ import annotations

import hashlib
import io
from dataclasses import dataclass, field

import numpy as np
from PIL import Image, ImageFilter

from disease_detection import DiseaseFinding, assess_health
from clinical_treatment import CLINICAL_NOTE, HEALTHY_AQUILARIA_CARE, coerce_str_list
from ml_inference import init_models, predict_species, predict_tree_part
from subject_isolation import compute_pixel_masks, focus_for_analysis

init_models()

# ----------------------------------------------------------------------------
# Reference data
# ----------------------------------------------------------------------------

SPECIES_CATALOG = [
    {
        "key": "aquilaria_malaccensis",
        "common": "Agarwood",
        "scientific": "Aquilaria malaccensis",
        "family": "Thymelaeaceae",
        "fragrance": True,
        "notes": "Resin-bearing; primary agarwood/oud source.",
    },
    {
        "key": "cananga_odorata",
        "common": "Ylang-ylang",
        "scientific": "Cananga odorata",
        "family": "Annonaceae",
        "fragrance": True,
        "notes": "Aromatic flowers distilled for ylang-ylang oil.",
    },
    {
        "key": "swietenia_macrophylla",
        "common": "Mahogany",
        "scientific": "Swietenia macrophylla",
        "family": "Meliaceae",
        "fragrance": False,
        "notes": "Hardwood timber species common in PH reforestation.",
    },
    {
        "key": "pterocarpus_indicus",
        "common": "Narra",
        "scientific": "Pterocarpus indicus",
        "family": "Fabaceae",
        "fragrance": False,
        "notes": "Philippine national tree; nitrogen-fixing hardwood.",
    },
]

NOT_A_TREE_MESSAGE = (
    "The object in this image is not a tree. "
    "Please frame a tree with visible foliage or trunk."
)


class NotATreeError(Exception):
    """Raised when the uploaded image does not appear to contain a tree."""

    def __init__(self, message: str = NOT_A_TREE_MESSAGE) -> None:
        self.message = message
        super().__init__(message)


@dataclass
class Dimensions:
    height_m: float
    dbh_cm: float
    canopy_width_m: float
    estimated_age_years: float
    confidence: float


@dataclass
class LeafSignature:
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


@dataclass
class AnalysisResult:
    species_common: str
    species_scientific: str
    species_family: str
    species_confidence: float
    is_fragrance_species: bool
    species_notes: str
    dimensions: Dimensions
    health_score: int
    health_status: str
    health_summary: str
    leaf_signature: LeafSignature
    species_uncertain: bool = False
    tree_part: str = "leaf"
    tree_part_label: str = "Leaf"
    tree_part_confidence: float = 0.0
    diseases: list[DiseaseFinding] = field(default_factory=list)
    recommendations: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "species": {
                "common": self.species_common,
                "scientific": self.species_scientific,
                "family": self.species_family,
                "confidence": round(self.species_confidence, 3),
                "isFragranceSpecies": self.is_fragrance_species,
                "notes": self.species_notes,
                "uncertain": self.species_uncertain,
            },
            "treePart": {
                "key": self.tree_part,
                "label": self.tree_part_label,
                "confidence": round(self.tree_part_confidence, 3),
            },
            "dimensions": {
                "heightM": round(self.dimensions.height_m, 1),
                "dbhCm": round(self.dimensions.dbh_cm, 1),
                "canopyWidthM": round(self.dimensions.canopy_width_m, 1),
                "estimatedAgeYears": round(self.dimensions.estimated_age_years, 1),
                "confidence": round(self.dimensions.confidence, 3),
            },
            "health": {
                "score": self.health_score,
                "status": self.health_status,
                "summary": self.health_summary,
            },
            "leafSignature": {
                "greenRatio": round(self.leaf_signature.green_ratio, 3),
                "yellowRatio": round(self.leaf_signature.yellow_ratio, 3),
                "brownRatio": round(self.leaf_signature.brown_ratio, 3),
                "darkRatio": round(self.leaf_signature.dark_ratio, 3),
                "foliageDensity": round(self.leaf_signature.foliage_density, 3),
                "textureVariance": round(self.leaf_signature.texture_variance, 3),
                "brightness": round(self.leaf_signature.brightness, 3),
                "vegetationRatio": round(self.leaf_signature.vegetation_ratio, 3),
                "skyRatio": round(self.leaf_signature.sky_ratio, 3),
                "naturalFoliageRatio": round(self.leaf_signature.natural_foliage_ratio, 3),
                "syntheticRatio": round(self.leaf_signature.synthetic_ratio, 3),
                "plantCoverage": round(self.leaf_signature.plant_coverage, 3),
            },
            "diseases": [
                {
                    "key": d.key,
                    "name": d.name,
                    "category": d.category,
                    "severity": d.severity,
                    "confidence": round(d.confidence, 3),
                    "summary": d.summary,
                    "recommendation": d.recommendation,
                    "symptoms": d.symptoms,
                    "treatmentSteps": d.treatment_steps,
                    "clinicalNote": d.clinical_note or None,
                }
                for d in self.diseases
            ],
            "recommendations": self.recommendations,
            "clinicalNote": CLINICAL_NOTE if self.diseases else None,
        }


# Tree part labels (leaf, bark, trunk, wood, …)
TREE_PART_LABELS: dict[str, str] = {
    "leaf": "Leaf",
    "bark": "Bark",
    "trunk": "Trunk",
    "wood": "Wood",
    "flower": "Flower",
    "fruit": "Fruit",
    "canopy": "Canopy",
    "other": "Other",
}

NON_FOLIAGE_PARTS = frozenset({"bark", "trunk", "wood"})


def uses_foliage_disease_model(sig: LeafSignature, tree_part: str) -> bool:
    """Run leaf disease models unless the frame is clearly non-foliage with no stress cues."""
    if tree_part not in NON_FOLIAGE_PARTS:
        return True
    if sig.brown_ratio >= 0.06 or sig.yellow_ratio >= 0.08:
        return True
    return sig.green_ratio >= 0.10


# ----------------------------------------------------------------------------
# Image processing
# ----------------------------------------------------------------------------

MAX_DIM = 512
MIN_PLANT_COVERAGE = 0.10
MIN_NATURAL_FOLIAGE = 0.08
MIN_TEXTURE_VARIANCE = 0.022


def _load_image(data: bytes) -> Image.Image:
    img = Image.open(io.BytesIO(data)).convert("RGB")
    img.thumbnail((MAX_DIM, MAX_DIM), Image.Resampling.LANCZOS)
    return img


def _seed_from_bytes(data: bytes) -> int:
    return int(hashlib.sha256(data).hexdigest(), 16) % (2**32)


def _compute_hsv(arr: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Return hue (0-1), saturation (0-1), value (0-1) from RGB float array."""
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


def _count_primary_hues(
    hue: np.ndarray,
    saturation: np.ndarray,
    *,
    exclude: np.ndarray | None = None,
    min_sat: float = 0.55,
    min_share: float = 0.07,
    total: float,
) -> tuple[int, float]:
    """Count distinct saturated primary color regions (toys, cubes, plastic)."""
    high_sat = saturation >= min_sat
    if exclude is not None:
        high_sat = high_sat & ~exclude
    buckets = [
        ((hue <= 0.05) | (hue >= 0.92), "red"),
        ((hue > 0.05) & (hue < 0.12), "orange"),
        ((hue >= 0.12) & (hue <= 0.19), "yellow"),
        ((hue >= 0.28) & (hue <= 0.42), "green"),
        ((hue >= 0.55) & (hue <= 0.68), "blue"),
    ]
    active = 0
    synthetic_ratio = 0.0
    for mask, _name in buckets:
        share = float((high_sat & mask).sum()) / total
        synthetic_ratio += share
        if share >= min_share:
            active += 1
    return active, synthetic_ratio


def extract_leaf_signature(img: Image.Image, *, restrict_to_subject: bool = False) -> LeafSignature:
    """Analyze pixel color distribution to characterize foliage health."""
    arr = np.asarray(img, dtype=np.float32) / 255.0
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    total = float(arr.shape[0] * arr.shape[1])

    brightness = float(arr.mean())
    color_std = float(arr.std())

    exg = 2.0 * g - r - b
    hue, saturation, value = _compute_hsv(arr)
    masks = compute_pixel_masks(arr)

    natural_foliage_mask = masks["natural_foliage"]
    stress_yellow_mask = masks["stress_yellow"]
    stress_brown_mask = masks["stress_brown"]
    stress_plant_mask = masks["stress_plant"]
    synthetic_mask = masks["synthetic"]
    plant_mask = masks["plant"]
    sky_mask = masks["sky"]
    subject_mask = masks["subject"]

    if restrict_to_subject:
        analysis_mask = subject_mask
        plant_mask = plant_mask & analysis_mask
        natural_foliage_mask = natural_foliage_mask & analysis_mask
        stress_yellow_mask = stress_yellow_mask & analysis_mask
        stress_brown_mask = stress_brown_mask & analysis_mask
        stress_plant_mask = stress_plant_mask & analysis_mask
        total = max(float(analysis_mask.sum()), 1.0)

    natural_foliage_ratio = float(natural_foliage_mask.sum()) / float(arr.shape[0] * arr.shape[1])
    stress_plant_ratio = float(stress_plant_mask.sum()) / float(arr.shape[0] * arr.shape[1])
    synthetic_ratio = float(synthetic_mask.sum()) / float(arr.shape[0] * arr.shape[1])
    plant_coverage = float(plant_mask.sum()) / total if restrict_to_subject else float(masks["plant"].sum()) / float(arr.shape[0] * arr.shape[1])
    vegetation_ratio = plant_coverage
    sky_ratio = float(sky_mask.sum()) / float(arr.shape[0] * arr.shape[1])

    red_object_mask = (
        ((hue <= 0.05) | (hue >= 0.92))
        & (saturation >= 0.50)
        & ~plant_mask
    )
    red_object_ratio = float(red_object_mask.sum()) / total

    primary_hue_count, _ = _count_primary_hues(
        hue,
        saturation,
        exclude=plant_mask,
        total=total,
    )

    plant_count = max(float(plant_mask.sum()), 1.0)

    green_in_plant = natural_foliage_mask
    yellow_in_plant = plant_mask & stress_yellow_mask
    brown_in_plant = plant_mask & stress_brown_mask
    dark_in_plant = plant_mask & (value < 0.28) & (saturation > 0.15) & (saturation < 0.55)

    green_ratio = float(green_in_plant.sum()) / plant_count
    yellow_ratio = float(yellow_in_plant.sum()) / plant_count
    brown_ratio = float(brown_in_plant.sum()) / plant_count
    dark_ratio = float(dark_in_plant.sum()) / plant_count

    foliage_density = min(1.0, plant_coverage)

    gray = img.convert("L")
    edges = gray.filter(ImageFilter.FIND_EDGES)
    edge_arr = np.asarray(edges, dtype=np.float32) / 255.0
    if restrict_to_subject and float(subject_mask.sum()) >= 8:
        subject_edge = edge_arr[subject_mask]
        texture_variance = float(subject_edge.std())
        subject_pixels = arr[subject_mask]
        brightness = float(subject_pixels.mean())
        color_std = float(subject_pixels.std())
    else:
        texture_variance = float(edge_arr.std())

    return LeafSignature(
        green_ratio=green_ratio,
        yellow_ratio=yellow_ratio,
        brown_ratio=brown_ratio,
        dark_ratio=dark_ratio,
        foliage_density=foliage_density,
        texture_variance=texture_variance,
        brightness=brightness,
        vegetation_ratio=vegetation_ratio,
        sky_ratio=sky_ratio,
        color_std=color_std,
        natural_foliage_ratio=natural_foliage_ratio,
        stress_plant_ratio=stress_plant_ratio,
        synthetic_ratio=synthetic_ratio,
        primary_hue_count=primary_hue_count,
        plant_coverage=plant_coverage,
        red_object_ratio=red_object_ratio,
    )


def detect_tree_present(sig: LeafSignature, *, subject_sig: LeafSignature | None = None) -> None:
    """
    Validate that the image likely contains a tree or plant canopy.

    Raises NotATreeError when the photo appears to be sky, a flat surface,
    manufactured objects, or otherwise not a tree.

    When subject_sig is provided (main object crop), foliage checks use the
    isolated subject so sky/background does not fail valid tree photos.
    """
    reasons: list[str] = []
    has_subject = subject_sig is not None and subject_sig.plant_coverage >= MIN_PLANT_COVERAGE
    tree_sig = subject_sig if has_subject else sig

    if sig.synthetic_ratio > 0.40:
        reasons.append("dominated by artificial primary colors")

    if sig.synthetic_ratio > 0.22 and sig.primary_hue_count >= 2:
        reasons.append("multiple saturated primaries typical of objects or toys")

    if (
        sig.synthetic_ratio > 0.18
        and tree_sig.natural_foliage_ratio < 0.18
        and tree_sig.stress_plant_ratio < 0.25
    ):
        reasons.append("saturated artificial colors instead of natural foliage")

    if sig.red_object_ratio > 0.05 and tree_sig.natural_foliage_ratio < 0.12:
        reasons.append("non-plant red objects detected")

    if tree_sig.natural_foliage_ratio < 0.10 and tree_sig.plant_coverage < 0.16:
        reasons.append("too little natural foliage for a tree canopy")

    if sig.primary_hue_count >= 3 and tree_sig.natural_foliage_ratio < 0.14:
        reasons.append("multiple primary colors typical of non-plant objects")

    if (
        sig.primary_hue_count >= 2
        and sig.synthetic_ratio > 0.12
        and tree_sig.natural_foliage_ratio < 0.10
    ):
        reasons.append("object-like color pattern without natural foliage")

    if tree_sig.plant_coverage < MIN_PLANT_COVERAGE:
        reasons.append("insufficient natural plant coverage")

    if tree_sig.natural_foliage_ratio < MIN_NATURAL_FOLIAGE and tree_sig.stress_plant_ratio < 0.10:
        reasons.append("no recognizable foliage or bark tones")

    if not has_subject:
        if sig.sky_ratio > 0.35 and sig.plant_coverage < 0.20:
            reasons.append("mostly sky with little foliage")

        if sig.sky_ratio > sig.plant_coverage * 1.5 and sig.sky_ratio > 0.28:
            reasons.append("sky-dominated image without a tree")

    if tree_sig.color_std < 0.04 and tree_sig.plant_coverage < 0.12:
        reasons.append("uniform surface with no plant structure")

    if tree_sig.texture_variance < MIN_TEXTURE_VARIANCE and tree_sig.plant_coverage < 0.14:
        reasons.append("flat image with no canopy texture")

    if (
        tree_sig.plant_coverage < 0.10
        and tree_sig.texture_variance < 0.03
        and tree_sig.color_std < 0.06
    ):
        reasons.append("no recognizable tree structure")

    if reasons:
        raise NotATreeError(NOT_A_TREE_MESSAGE)


def classify_tree_part_heuristic(sig: LeafSignature) -> tuple[str, float]:
    """Infer visible tree part from color/texture when ML model is unavailable."""
    scores = {
        "leaf": sig.green_ratio * 2.2 + sig.foliage_density * 1.5,
        "bark": (1.0 - sig.green_ratio) * sig.texture_variance * 3.0 + sig.brown_ratio * 1.2,
        "trunk": (1.0 - sig.green_ratio) * 0.8 + sig.brown_ratio + (1.0 - sig.foliage_density) * 0.4,
        "wood": sig.brown_ratio * 1.5 + (1.0 - sig.foliage_density) * 0.6,
        "flower": sig.brightness * 0.6 + sig.yellow_ratio * 0.8,
        "fruit": sig.brown_ratio * 0.8 + sig.texture_variance * 0.5,
        "canopy": sig.foliage_density * 1.2 + sig.green_ratio * 0.6,
        "other": 0.15,
    }
    part = max(scores, key=lambda k: scores[k])
    total = sum(scores.values()) or 1.0
    confidence = float(np.clip(scores[part] / total, 0.35, 0.85))
    return part, confidence


def classify_tree_part(
    img: Image.Image,
    sig: LeafSignature,
    bark_img: Image.Image | None = None,
) -> tuple[str, str, float]:
    """Detect leaf, bark, trunk, wood, etc. Prefers bark photo when supplied."""
    if bark_img is not None:
        bark_sig = extract_leaf_signature(bark_img, restrict_to_subject=True)
        part, conf = classify_tree_part_heuristic(bark_sig)
        if part in NON_FOLIAGE_PARTS or conf >= 0.45:
            return part, TREE_PART_LABELS.get(part, part.title()), max(conf, 0.55)

    ml = predict_tree_part(img)
    if ml is not None:
        part, conf = ml
        if conf >= 0.45:
            return part, TREE_PART_LABELS.get(part, part.title()), conf

    part, conf = classify_tree_part_heuristic(sig)
    return part, TREE_PART_LABELS.get(part, part.title()), conf


# ----------------------------------------------------------------------------
# Species classification (heuristic, deterministic per image)
# ----------------------------------------------------------------------------

def classify_species_ml(
    img: Image.Image,
    sig: LeafSignature,
    seed: int,
    bark_img: Image.Image | None = None,
) -> tuple[dict, float, bool] | None:
    """Try ONNX species model. Returns None if models unavailable."""
    result = predict_species(img, sig, SPECIES_CATALOG, bark_img=bark_img)
    if result[0] is None and not result[2]:
        return None
    species, conf, uncertain = result
    if species is None:
        # Low confidence — fall back to heuristic but flag uncertain
        h_species, h_conf = classify_species_heuristic(sig, seed)
        return h_species, h_conf, True
    return species, conf, uncertain


def classify_species_heuristic(sig: LeafSignature, seed: int) -> tuple[dict, float]:
    rng = np.random.default_rng(seed)

    # Aquilaria-first weights — avoid treating any green leafy frame as ylang-ylang.
    weights = np.array([
        0.42
        + sig.foliage_density * 0.35
        + sig.texture_variance * 0.25
        + sig.green_ratio * 0.18
        + sig.natural_foliage_ratio * 0.12,
        0.18 + sig.brightness * 0.12 + sig.color_std * 0.08,
        0.22 + (1 - sig.foliage_density) * 0.28,
        0.20 + sig.texture_variance * 0.18 + (1 - sig.brightness) * 0.12,
    ], dtype=np.float64)

    weights += rng.uniform(0, 0.15, size=weights.shape)
    weights = np.clip(weights, 0.01, None)
    probs = weights / weights.sum()

    idx = int(np.argmax(probs))
    confidence = float(probs[idx])
    return SPECIES_CATALOG[idx], confidence


def classify_species(
    sig: LeafSignature,
    seed: int,
    img: Image.Image | None = None,
    bark_img: Image.Image | None = None,
) -> tuple[dict, float, bool]:
    if img is not None:
        ml = classify_species_ml(img, sig, seed, bark_img=bark_img)
        if ml is not None:
            return ml
    species, conf = classify_species_heuristic(sig, seed)
    return species, conf, False


# ----------------------------------------------------------------------------
# Dimension estimation
# ----------------------------------------------------------------------------

def estimate_dimensions(sig: LeafSignature, seed: int) -> Dimensions:
    rng = np.random.default_rng(seed + 7)

    maturity = 0.45 * sig.foliage_density + 0.35 * sig.texture_variance + 0.2 * sig.green_ratio
    maturity = float(np.clip(maturity, 0.05, 1.0))

    height_m = 1.5 + maturity * 11.0 + rng.uniform(-0.6, 0.6)
    height_m = float(np.clip(height_m, 0.8, 16.0))

    dbh_cm = 2.0 + (height_m / 16.0) * 38.0 + rng.uniform(-1.5, 1.5)
    dbh_cm = float(np.clip(dbh_cm, 1.0, 45.0))

    canopy_width_m = 0.6 + maturity * 5.5 + rng.uniform(-0.4, 0.4)
    canopy_width_m = float(np.clip(canopy_width_m, 0.4, 7.0))

    estimated_age_years = float(np.clip(0.5 + maturity * 9.0 + rng.uniform(-0.5, 0.5), 0.3, 12.0))

    confidence = float(np.clip(0.55 + sig.foliage_density * 0.3, 0.4, 0.92))

    return Dimensions(
        height_m=height_m,
        dbh_cm=dbh_cm,
        canopy_width_m=canopy_width_m,
        estimated_age_years=estimated_age_years,
        confidence=confidence,
    )


# ----------------------------------------------------------------------------
# Recommendations
# ----------------------------------------------------------------------------

def build_recommendations(
    result_diseases: list[DiseaseFinding],
    status: str,
    is_fragrance: bool,
    species_key: str = "",
    species_uncertain: bool = False,
    tree_part: str = "leaf",
) -> list[str]:
    recs: list[str] = []
    for d in result_diseases:
        recs.append(d.recommendation)
        for step in coerce_str_list(d.treatment_steps)[:3]:
            recs.append(step)
    if not recs:
        if status == "healthy":
            if species_key == "aquilaria_malaccensis" and not species_uncertain:
                recs.extend(coerce_str_list(HEALTHY_AQUILARIA_CARE))
            else:
                recs.append(
                    "Maintain current care regime. Scout monthly and keep soil well drained."
                )
        else:
            recs.append(
                "Increase monitoring frequency; verify soil moisture, drainage, and pH before pesticides."
            )
    if is_fragrance and status == "healthy" and not species_uncertain:
        if species_key == "aquilaria_malaccensis":
            recs.append(
                "Aquilaria in good health — review inoculation window and resin induction protocol eligibility."
            )
        else:
            recs.append("Tree is a fragrance species in good health — assess inoculation/harvest window eligibility.")
    if species_uncertain:
        recs.append(
            "Species confidence is low — capture a clear leaf close-up and bark photo in diffuse daylight, then rescan."
        )
    if tree_part in NON_FOLIAGE_PARTS:
        recs.append(
            "For leaf disease and chlorosis checks, rescan with a tight leaf close-up in the foliage step."
        )
    elif tree_part == "canopy":
        recs.append(
            "Canopy view detected — add a leaf close-up for more accurate disease screening."
        )
    if species_key and species_key != "aquilaria_malaccensis" and not species_uncertain:
        recs.append(
            "This scan is not identified as Aquilaria — Aquilaria-specific inoculation guidance does not apply."
        )
    return recs


# ----------------------------------------------------------------------------
# Public entry point
# ----------------------------------------------------------------------------

def analyze_tree_image(data: bytes, bark_data: bytes | None = None) -> AnalysisResult:
    img = _load_image(data)
    seed = _seed_from_bytes(data)
    bark_img = _load_image(bark_data) if bark_data else None

    # Gate on full frame; foliage checks use the isolated main object.
    subject_img, _subject_region = focus_for_analysis(img)
    subject_gate_sig = extract_leaf_signature(subject_img, restrict_to_subject=True)
    gate_sig = extract_leaf_signature(img)
    detect_tree_present(gate_sig, subject_sig=subject_gate_sig)

    # Species, health, and part models run on the focused main object only.
    subject_bark = focus_for_analysis(bark_img)[0] if bark_img is not None else None

    sig = extract_leaf_signature(subject_img, restrict_to_subject=True)

    if subject_bark is not None:
        bark_sig = extract_leaf_signature(subject_bark, restrict_to_subject=True)
        sig.foliage_density = float(np.clip((sig.foliage_density + bark_sig.foliage_density) / 2, 0, 1))
        sig.texture_variance = float((sig.texture_variance + bark_sig.texture_variance) / 2)

    tree_part, tree_part_label, tree_part_conf = classify_tree_part(subject_img, sig, subject_bark)
    species, sp_conf, uncertain = classify_species(sig, seed, subject_img, subject_bark)
    dims = estimate_dimensions(sig, seed)
    score, status, summary, diseases = assess_health(
        sig,
        subject_img,
        tree_part=tree_part,
        tree_part_label=tree_part_label,
        skip_foliage=tree_part in NON_FOLIAGE_PARTS and not uses_foliage_disease_model(sig, tree_part),
    )
    recommendations = build_recommendations(
        diseases, status, species["fragrance"], species["key"], uncertain, tree_part
    )

    return AnalysisResult(
        species_common=species["common"],
        species_scientific=species["scientific"],
        species_family=species["family"],
        species_confidence=sp_conf,
        is_fragrance_species=species["fragrance"],
        species_notes=species["notes"],
        species_uncertain=uncertain,
        tree_part=tree_part,
        tree_part_label=tree_part_label,
        tree_part_confidence=tree_part_conf,
        dimensions=dims,
        health_score=score,
        health_status=status,
        health_summary=summary,
        leaf_signature=sig,
        diseases=diseases,
        recommendations=recommendations,
    )
