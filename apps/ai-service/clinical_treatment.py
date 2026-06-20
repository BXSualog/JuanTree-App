"""
Clinically structured treatment guidance for Aquilaria malaccensis (agarwood).

Protocols follow integrated pest management (IPM): cultural and mechanical measures
first, biorational products second, synthetic pesticides only when severity warrants
and under plantation steward oversight. Aligns with APDD leaf disease/pest classes.

This module supports field decision-making; it does not replace diagnosis by a
qualified plant pathologist or licensed agronomist.
"""

from __future__ import annotations


def coerce_str_list(value: object) -> list[str]:
    """Normalize protocol/ML outputs to a list of strings."""
    if isinstance(value, (list, tuple)):
        return [str(item) for item in value if str(item).strip()]
    if isinstance(value, str) and value.strip():
        return [value]
    return []


CLINICAL_NOTE = (
    "Field guidance only — confirm diagnosis with your plantation steward or plant "
    "pathologist before applying pesticides. Follow product labels, PPE requirements, "
    "and pre-harvest intervals for Aquilaria plantations."
)

# Severity-graded steps: ordered clinical actions (cultural → chemical last).
TREATMENT_PROTOCOLS: dict[str, dict[str, dict[str, list[str] | str]]] = {
    "leaf_chlorosis": {
        "mild": {
            "headline": "Correct likely nutrition or early stress before chemical treatment.",
            "steps": [
                "Test soil pH (Aquilaria target 5.5–6.5); adjust with elemental sulfur or approved acidifier if above range.",
                "Check drainage and irrigation — avoid waterlogging at the root collar.",
                "If yellowing is patchy with green veins remaining, apply chelated iron (Fe-EDDHA) foliar spray per label.",
                "If uniform pale green, apply balanced slow-release NPK at steward-recommended rate for young Aquilaria.",
                "Re-scan foliage in 14–21 days to verify response.",
            ],
        },
        "moderate": {
            "headline": "Rule out mildew or virus; combine nutrition correction with canopy hygiene.",
            "steps": [
                "Prune crowded inner branches to improve airflow; switch to root-zone or drip irrigation (avoid wetting leaves).",
                "Remove and bag the most affected leaves; disinfect pruners (70% alcohol) between cuts.",
                "If powdery coating is present: apply sulfur or potassium bicarbonate per label when foliage is dry.",
                "If mosaic-like mottling is present: do not use fungicides — rogue affected shoots and control aphid vectors.",
                "Submit a leaf sample to your steward if symptoms spread within 7 days.",
            ],
        },
        "severe": {
            "headline": "Escalate — confirm pathogen vs deficiency before systemic treatment.",
            "steps": [
                "Isolate the tree section for monitoring; photograph progression for steward review.",
                "For confirmed downy mildew (plant pathologist): copper hydroxide or mancozeb protectant per label; rotate modes of action.",
                "For suspected viral mosaic: no curative treatment — remove severely affected material and do not propagate from this stock.",
                "Correct confirmed nutrient deficiency (Fe, N, Mg) before any fungicide program.",
                "Do not combine copper fungicides with horticultural oils within 14 days.",
            ],
        },
    },
    "leaf_necrosis": {
        "mild": {
            "headline": "Sanitation and moisture management for early leaf spot / anthracnose.",
            "steps": [
                "Remove individual spotted or necrotic leaves; bag and destroy — do not compost near plantation.",
                "Disinfect pruning tools with 70% alcohol between trees.",
                "Avoid overhead irrigation; maintain mulch to reduce soil splash onto lower leaves.",
                "Monitor weekly; re-scan if lesions increase on new growth.",
            ],
        },
        "moderate": {
            "headline": "Active fungal spot management (anthracnose / brown-black spot complex).",
            "steps": [
                "Strip affected leaves within reach; improve canopy airflow through selective thinning.",
                "When foliage is dry, apply copper hydroxide or basic copper sulfate at label rate (APDD anthracnose/spot class).",
                "Repeat at label interval (typically 7–14 days) for up to two applications unless steward directs otherwise.",
                "Keep nitrogen moderate — excess N can worsen fungal leaf spot on Aquilaria.",
            ],
        },
        "severe": {
            "headline": "Plantation escalation for spreading necrosis.",
            "steps": [
                "Mark tree for steward inspection; quarantine tools used on this tree until disinfected.",
                "If anthracnose confirmed: steward may authorize mancozeb or chlorothalonil per local registration and label.",
                "Remove heavily blighted shoots; destroy debris off-site.",
                "Do not inoculate for resin induction until active leaf infection is controlled.",
            ],
        },
    },
    "sooty_mold": {
        "mild": {
            "headline": "Control honeydew source — sooty mold clears without fungicide once pests are managed.",
            "steps": [
                "Inspect leaf undersides for scale, mealybug, or aphids (primary APDD pest drivers).",
                "Rinse leaves with plain water to reduce surface mold; allow to dry completely.",
                "Apply insecticidal soap or horticultural oil to pest colonies per label (evening application, avoid heat stress).",
                "Re-scan in 7–10 days — expect mold to flake off as honeydew stops.",
            ],
        },
        "moderate": {
            "headline": "Dual IPM: pest knockdown plus hygiene.",
            "steps": [
                "Treat sap-feeding pests first (soap/oil series 7 days apart, up to label maximum).",
                "Manually wipe thick sooty deposits from major leaves if feasible — mold is saprophytic, not systemic.",
                "Release or conserve natural enemies where plantation policy allows (lady beetles, parasitoid wasps).",
                "Do not apply fungicide as primary sooty mold treatment — it will not resolve without pest control.",
            ],
        },
        "severe": {
            "headline": "Heavy sooty mold usually indicates sustained pest infestation.",
            "steps": [
                "Steward review for systemic insecticide eligibility (e.g. approved soil drench for scale) — last resort after soap/oil failure.",
                "Prune severely coated terminal shoots if photosynthesis is blocked.",
                "Monitor adjacent trees — sooty mold and pests spread via crawlers and wind-blown honeydew.",
                "Resume normal Aquilaria nutrition only after pest population is suppressed.",
            ],
        },
    },
    "pest_damage": {
        "mild": {
            "headline": "Mechanical IPM for early pest detection (APDD pest classes).",
            "steps": [
                "Inspect leaf undersides and stem joints with magnification for scale, mealybug, mites, or webbing.",
                "Remove visible pests manually (cotton swab + 70% isopropyl alcohol for scale/mealybug).",
                "Install yellow sticky traps for flea beetles if chewing damage is present.",
                "Re-scan in 7 days; treat only if population increases.",
            ],
        },
        "moderate": {
            "headline": "Biorational pest control sequence.",
            "steps": [
                "Apply insecticidal soap or horticultural oil to full undersurface coverage; repeat at 7-day intervals per label.",
                "For spider mites: increase humidity at canopy level and consider approved miticide if stippling spreads.",
                "For scale: target crawler stage (early instar) — oils are most effective before waxy cover hardens.",
                "Record product, rate, and date for plantation compliance logs.",
            ],
        },
        "severe": {
            "headline": "Escalate under steward — avoid repeated same-class insecticides.",
            "steps": [
                "Steward may authorize plantation-registered systemic insecticide (e.g. acetamiprid or imidacloprid class) only per local law.",
                "Rotate insecticide mode of action to prevent resistance in scale and mealybug populations.",
                "Remove heavily infested branches; destroy off-site.",
                "Inspect neighboring Aquilaria — many APDD pests are colony-spread.",
            ],
        },
    },
    "canopy_sparse": {
        "mild": {
            "headline": "Address agronomic stress before disease chemicals.",
            "steps": [
                "Verify soil moisture at 15–20 cm depth — Aquilaria tolerates brief dry spells but not chronic waterlogging.",
                "Apply organic mulch 5–8 cm deep, keeping mulch off the trunk collar.",
                "Review shade level — young Aquilaria often needs 50–70% shade in establishment phase.",
                "Re-measure canopy in 30 days.",
            ],
        },
        "moderate": {
            "headline": "Investigate root and nutrient limits to vigor.",
            "steps": [
                "Check for stem borer entry holes or root collar damage.",
                "Submit soil sample for N, P, K, and pH; amend per steward soil report.",
                "Selective light pruning to redirect energy — avoid heavy defoliation in stress period.",
                "Rule out repeated herbicide drift or compaction from machinery.",
            ],
        },
        "severe": {
            "headline": "Tree vigor critically low — steward assessment required.",
            "steps": [
                "Steward to assess root rot (Phytophthora risk in poorly drained sites) — fungicide only if lab-confirmed.",
                "Consider rescue irrigation schedule; do not over-water as compensatory response.",
                "Document for replanting decision if >50% canopy loss persists beyond one flush cycle.",
                "Do not proceed with resin inoculation until vigor stabilizes.",
            ],
        },
    },
    "stem_borer_damage": {
        "mild": {
            "headline": "Monitor bore holes — early detection limits spread in young Aquilaria.",
            "steps": [
                "Inspect trunk and branches for entry holes, frass, or wilting terminals.",
                "Mark affected trees; avoid wounding healthy bark during inspection.",
                "Install plantation-approved pheromone traps if species ID confirms borer activity.",
                "Re-inspect in 14 days.",
            ],
        },
        "moderate": {
            "headline": "Physical intervention for active stem borer infestation.",
            "steps": [
                "Prune and destroy infested branches below the lowest visible entry hole when feasible.",
                "Insert fine wire to extract larvae only if steward protocol allows — avoid cambium damage.",
                "Apply trunk wound dressing to accidental cuts; do not apply foliar insecticide to resin trees without approval.",
            ],
        },
        "severe": {
            "headline": "Remove or escalate — heavy borer load threatens tree survival.",
            "steps": [
                "Steward decision: remove saplings with multiple active galleries.",
                "For retained trees, steward-authorized trunk injection only with locally registered product.",
                "Do not schedule resin inoculation until borer activity is resolved.",
            ],
        },
    },
    "inoculation_site_infection": {
        "mild": {
            "headline": "Wound monitoring after resin induction.",
            "steps": [
                "Photograph site; note oozing, discoloration, or softening of surrounding bark.",
                "Clean tools with 70% alcohol before and after handling the wound.",
                "Keep site dry; avoid irrigation splash on the wound for 48 hours.",
            ],
        },
        "moderate": {
            "headline": "Prevent secondary infection at inoculation wound.",
            "steps": [
                "Debride only necrotic bark margin if steward protocol permits; do not enlarge healthy callus.",
                "Apply approved wound sealant or copper protectant per plantation inoculation SOP.",
                "Delay additional inoculation passes until margins are dry and callusing.",
            ],
        },
        "severe": {
            "headline": "Escalate — spreading necrosis from inoculation site.",
            "steps": [
                "Stop further induction on this tree; isolate tools used on this site.",
                "Steward to assess for cambial necrosis or Phytophthora — lab culture if available.",
                "Document for protocol review; do not harvest resin from compromised zone until cleared.",
            ],
        },
    },
}

HEALTHY_AQUILARIA_CARE = [
    "Maintain soil pH 5.5–6.5, good drainage, and partial shade for young trees per plantation plan.",
    "Scout monthly for APDD-class pests (scale, mealybug, sooty mold) on leaf undersides.",
    "Disinfect pruning tools between trees; avoid unnecessary trunk wounding outside inoculation protocol.",
]


def build_clinical_treatment(disease_key: str, severity: str) -> dict[str, str | list[str]]:
    """Return headline recommendation, ordered treatment steps, and clinical note."""
    sev = severity if severity in ("mild", "moderate", "severe") else "mild"
    protocol = TREATMENT_PROTOCOLS.get(disease_key, {}).get(sev)
    if not protocol:
        protocol = TREATMENT_PROTOCOLS.get(disease_key, {}).get("mild", {
            "headline": "Monitor and consult your plantation steward.",
            "steps": ["Re-scan with a clear leaf close-up in 7–14 days."],
        })

    steps = coerce_str_list(protocol.get("steps", []))
    return {
        "recommendation": str(protocol["headline"]),
        "treatment_steps": steps,
        "clinical_note": CLINICAL_NOTE,
    }


def format_treatment_for_display(treatment: dict[str, str | list[str]]) -> str:
    """Single string for legacy recommendation fields."""
    steps = coerce_str_list(treatment.get("treatment_steps"))
    if not steps:
        return str(treatment.get("recommendation", ""))
    numbered = " ".join(f"{i + 1}) {step}" for i, step in enumerate(steps[:4]))
    headline = treatment.get("recommendation", "")
    return f"{headline} {numbered}".strip()
