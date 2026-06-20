"""Smoke and unit tests for the tree image analyzer."""

import io
import json
import sys

import numpy as np
from PIL import Image

from analyzer import NotATreeError, analyze_tree_image, detect_tree_present, extract_leaf_signature


def make_image(rgb: tuple[int, int, int], noise: int = 30, size: int = 256) -> bytes:
    base = np.zeros((size, size, 3), dtype=np.uint8)
    base[:] = rgb
    n = np.random.default_rng(1).integers(-noise, noise, base.shape, dtype=np.int16)
    arr = np.clip(base.astype(np.int16) + n, 0, 255).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG")
    return buf.getvalue()


def load_sig(rgb: tuple[int, int, int]):
    img = Image.open(io.BytesIO(make_image(rgb))).convert("RGB")
    return extract_leaf_signature(img)


def test_healthy_green_passes_gate():
    sig = load_sig((40, 140, 50))
    detect_tree_present(sig)
    result = analyze_tree_image(make_image((40, 140, 50)))
    assert result.health_score >= 75, f"expected healthy score, got {result.health_score}"
    assert result.health_status == "healthy"


def test_yellow_chlorosis_passes_with_disease():
    result = analyze_tree_image(make_image((170, 170, 40)))
    assert any(d.key == "leaf_chlorosis" for d in result.diseases)


def test_brown_necrosis_passes_with_disease():
    result = analyze_tree_image(make_image((110, 70, 40)))
    assert any(d.key == "leaf_necrosis" for d in result.diseases)


def test_blue_sky_rejected():
    try:
        analyze_tree_image(make_image((100, 180, 255), noise=10))
        raise AssertionError("blue sky should be rejected")
    except NotATreeError:
        pass


def test_gray_wall_rejected():
    try:
        analyze_tree_image(make_image((128, 128, 128), noise=5))
        raise AssertionError("gray wall should be rejected")
    except NotATreeError:
        pass


def test_solid_red_rejected():
    try:
        analyze_tree_image(make_image((200, 50, 50), noise=5))
        raise AssertionError("solid red should be rejected")
    except NotATreeError:
        pass


def make_multicolor_blocks() -> bytes:
    """Rubik's-cube-like saturated color blocks."""
    arr = np.full((256, 256, 3), 180, dtype=np.uint8)
    blocks = [(220, 45, 45), (230, 200, 35), (40, 170, 45), (230, 110, 25)]
    for i, color in enumerate(blocks):
        y0 = (i // 2) * 128
        x0 = (i % 2) * 128
        arr[y0 : y0 + 128, x0 : x0 + 128] = color
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG")
    return buf.getvalue()


def test_multicolor_object_rejected():
    try:
        analyze_tree_image(make_multicolor_blocks())
        raise AssertionError("multicolor object should be rejected")
    except NotATreeError:
        pass


def make_tree_on_sky_background() -> bytes:
    """Tree foliage in center with blue sky border — background should be ignored."""
    arr = np.full((256, 256, 3), (100, 180, 255), dtype=np.uint8)
    rng = np.random.default_rng(2)
    center = arr[72:184, 72:184].astype(np.int16)
    center[:] = (40, 140, 50)
    center += rng.integers(-25, 25, center.shape)
    arr[72:184, 72:184] = np.clip(center, 0, 255).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG")
    return buf.getvalue()


def test_subject_isolation_ignores_sky_background():
    result = analyze_tree_image(make_tree_on_sky_background())
    assert result.health_score >= 75, f"expected healthy tree center, got {result.health_score}"
    assert result.health_status == "healthy"


def make_tree_with_background_distraction() -> bytes:
    """Healthy tree center with sky and a red object — distractions should be ignored."""
    arr = np.full((256, 256, 3), (100, 180, 255), dtype=np.uint8)
    rng = np.random.default_rng(3)
    center = arr[72:184, 72:184].astype(np.int16)
    center[:] = (40, 140, 50)
    center += rng.integers(-25, 25, center.shape)
    arr[72:184, 72:184] = np.clip(center, 0, 255).astype(np.uint8)
    arr[200:248, 200:248] = (220, 45, 45)
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG")
    return buf.getvalue()


def test_subject_isolation_ignores_background_distractions():
    result = analyze_tree_image(make_tree_with_background_distraction())
    assert result.health_score >= 75, f"expected healthy tree, got {result.health_score}"
    assert result.health_status == "healthy"
    assert result.diseases == [], f"background object caused false diseases: {result.diseases}"


def test_healthy_green_has_no_diseases():
    result = analyze_tree_image(make_image((40, 140, 50)))
    assert result.diseases == [], f"expected no diseases, got {[d.key for d in result.diseases]}"


def test_chlorosis_not_necrosis():
    result = analyze_tree_image(make_image((170, 170, 40)))
    keys = [d.key for d in result.diseases]
    assert "leaf_chlorosis" in keys
    assert "leaf_necrosis" not in keys


def test_necrosis_not_chlorosis():
    result = analyze_tree_image(make_image((110, 70, 40)))
    keys = [d.key for d in result.diseases]
    assert "leaf_necrosis" in keys
    assert "leaf_chlorosis" not in keys


def test_disease_has_symptoms():
    result = analyze_tree_image(make_image((170, 170, 40)))
    chlorosis = next(d for d in result.diseases if d.key == "leaf_chlorosis")
    assert len(chlorosis.symptoms) >= 1
    payload = result.to_dict()
    assert payload["diseases"][0]["symptoms"]


def test_clinical_treatment_steps_present():
    result = analyze_tree_image(make_image((170, 170, 40)))
    chlorosis = next(d for d in result.diseases if d.key == "leaf_chlorosis")
    assert len(chlorosis.treatment_steps) >= 3
    assert chlorosis.clinical_note
    payload = result.to_dict()
    assert payload["diseases"][0]["treatmentSteps"]
    assert payload["clinicalNote"]


def test_sooty_mold_treatment_targets_pests_first():
    from clinical_treatment import build_clinical_treatment

    tx = build_clinical_treatment("sooty_mold", "mild")
    steps = " ".join(tx["treatment_steps"])  # type: ignore[arg-type]
    assert "honeydew" in steps.lower() or "pest" in steps.lower()
    assert "fungicide as primary" not in steps.lower()


def test_json_serializable():
    result = analyze_tree_image(make_image((40, 140, 50))).to_dict()
    json.dumps(result)
    assert "vegetationRatio" in result["leafSignature"]
    assert "skyRatio" in result["leafSignature"]


def run_all() -> None:
    tests = [
        test_healthy_green_passes_gate,
        test_yellow_chlorosis_passes_with_disease,
        test_brown_necrosis_passes_with_disease,
        test_healthy_green_has_no_diseases,
        test_chlorosis_not_necrosis,
        test_necrosis_not_chlorosis,
        test_disease_has_symptoms,
        test_clinical_treatment_steps_present,
        test_sooty_mold_treatment_targets_pests_first,
        test_blue_sky_rejected,
        test_gray_wall_rejected,
        test_solid_red_rejected,
        test_multicolor_object_rejected,
        test_subject_isolation_ignores_sky_background,
        test_subject_isolation_ignores_background_distractions,
        test_json_serializable,
    ]
    for test in tests:
        test()
        print(f"  OK  {test.__name__}")
    print(f"\nAll {len(tests)} tests passed.")


if __name__ == "__main__":
    cases = [
        ("Healthy green foliage", (40, 140, 50), False),
        ("Yellowing (chlorosis)", (170, 170, 40), False),
        ("Brown necrosis", (110, 70, 40), False),
        ("Blue sky", (100, 180, 255), True),
        ("Gray wall", (128, 128, 128), True),
        ("Solid red", (200, 50, 50), True),
    ]
    for label, rgb, should_fail in cases:
        print(f"\n=== {label} (rgb={rgb}) ===")
        try:
            result = analyze_tree_image(make_image(rgb)).to_dict()
            if should_fail:
                print("UNEXPECTED PASS")
                sys.exit(1)
            print(f"Species : {result['species']['common']}")
            print(f"Health  : {result['health']['score']} [{result['health']['status']}]")
            print(f"Disease : {[d['name'] + ':' + d['severity'] for d in result['diseases']]}")
        except NotATreeError as exc:
            if should_fail:
                print(f"Rejected (expected): {exc.message}")
            else:
                print(f"UNEXPECTED REJECT: {exc.message}")
                sys.exit(1)

    print("\n--- Unit tests ---")
    run_all()
