# Agarwood (Aquilaria) — Public Dataset Catalog for Dr Juan

Priority order for AquillarAi: **real Aquilaria leaf disease data first**, then **part-tagged field photos** (leaf, bark, trunk, wood), then comparator species.

## Tier 1 — Agarwood-specific (use these first)

| Dataset | Size | Parts covered | License | Download |
|---------|------|---------------|---------|----------|
| **APDD — Agarwood Pest & Disease (Zenodo)** | 5,472 images (~26 GB zip) | **Leaf** (14 classes: 9 diseases + 5 pests + healthy) | CC BY 4.0 | [Zenodo 14842100](https://zenodo.org/records/14842100) · DOI `10.5281/zenodo.14842100` |
| **APDD — Pest subset (Mendeley)** | 1,071 images | **Leaf** (5 pest classes) | CC BY 4.0 | [Mendeley 8f8wtr9zwn](https://data.mendeley.com/datasets/8f8wtr9zwn) |
| **Data paper (methods + class list)** | — | Leaf | Open access | [PMC12662004](https://pmc.ncbi.nlm.nih.gov/articles/PMC12662004/) |
| **AgarwoodNet model paper** | — | Leaf | — | [Scientific Reports 2025](https://www.nature.org/articles/s41598-025-90487-1) |

**APDD disease classes (map to Dr Juan):**

| APDD folder | Dr Juan key | Notes |
|-------------|-------------|-------|
| Healthy | `healthy` | Gold-standard Aquilaria healthy leaf |
| Sooty mold | `sooty_mold` | Direct match |
| Anthracnose, Black spots, Brown spots | `leaf_necrosis` | Fungal / lesion symptoms |
| Downy mildew, Powdery mildew, Mosaic Viruses, Translucent lesions | `leaf_chlorosis` | Stress / discoloration proxy |
| Spider and Webs, Scale Insects, Mealybugs, Flea Beetles, Brown Clumps | `pest_damage` | Future class; flag for steward review |

**Capture sites:** Batong, Benutan, Bukit Silat — Brunei Darussalam (`Aquilaria malaccensis` plantations).

### Download in this repo

```bash
cd apps/ml
.venv\Scripts\activate

# Info only (26 GB — manual download recommended)
python scripts/download_agarwood_apdd.py --info

# After extracting agarwood_leaves.zip to data/raw/agarwood_apdd/
python scripts/prepare_agarwood_apdd.py

# Retrain disease model on real Aquilaria leaves
python scripts/train_disease.py --config configs/disease_agarwood.yaml
python scripts/export_models.py
```

---

## Tier 2 — Agarwood tree parts (leaf, bark, trunk, wood)

No large public **Aquilaria bark-only** ML dataset exists today. Strategy:

| Source | Parts | How we use it |
|--------|-------|---------------|
| **iNaturalist `Aquilaria malaccensis`** | Leaf, bark, trunk, flower, fruit (from annotations + keywords) | `download_inaturalist_parts.py` |
| **iNaturalist `Aquilaria` genus** | Mixed parts | Extra volume; filter to `malaccensis` where possible |
| **GBIF occurrences + media** | Field photos with metadata | `download_gbif_aquilaria.py` (optional) |
| **BarkVisionAI** | **Bark only** — 13 Indian tree species (no Aquilaria) | Transfer learning for bark *texture* gate, not species ID |
| **AquillarAi field scans** | All parts | Admin labeling in Dr Juan Scans (best long-term) |

**Tree part classes (Dr Juan):**

`leaf` · `bark` · `trunk` · `wood` · `flower` · `fruit` · `canopy` · `other`

```bash
python scripts/download_inaturalist_parts.py --max-per-part 200
python scripts/prepare_tree_parts.py
python scripts/train_tree_part.py
python scripts/export_models.py
```

---

## Tier 3 — Symptom transfer (non-Aquilaria, already wired)

| Source | Use |
|--------|-----|
| PlantVillage | General chlorosis / blight / mold appearance |
| Synthetic bootstrap | Offline dev when downloads unavailable |

---

## Tier 4 — Comparator PH species (species A2 model)

| Taxon | Source |
|-------|--------|
| Cananga odorata | iNaturalist |
| Swietenia macrophylla | iNaturalist |
| Pterocarpus indicus | iNaturalist |

Script: `download_inaturalist.py`

---

## Recommended training order

1. **Extract APDD** → train Aquilaria **leaf disease** model (replace PlantVillage-only bootstrap).
2. **download_inaturalist_parts.py** → train **tree part** classifier (leaf vs bark vs trunk).
3. Combine: part gate routes photo to species/disease/inoculation modules.
4. Label plantation photos in admin → `retrain_from_labels.py`.

---

## Citations (required for publications)

- Wasswa et al., APDD dataset, Zenodo, `10.5281/zenodo.14842100`, CC BY 4.0.
- iNaturalist: `https://www.inaturalist.org` · GBIF DOI `10.15468/ab3s5x` for research-grade exports.
