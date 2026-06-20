/**
 * Philippine native species reference catalog for Plant Doctor.
 * Bundled local assets load reliably offline in the field.
 */

import type { ImageSourcePropType } from "react-native";

export type PhotoSetCategory = "identification" | "health" | "inoculation";
export type PhotoTag =
  | "Leaf"
  | "Bark"
  | "Flower"
  | "Canopy"
  | "Healthy"
  | "Stress"
  | "Inoculation";

export interface ReferencePhoto {
  id: string;
  source: ImageSourcePropType;
  caption: string;
  idTip: string;
  category: PhotoSetCategory;
  tags: PhotoTag[];
}

export interface NativeSpeciesCatalog {
  id: string;
  common: string;
  /** Alternate common names (e.g. Ilang-ilang). */
  commonAliases?: string[];
  /** Genus + species — displayed in italics. */
  scientificName: string;
  /** Authority citation — displayed upright, not italicized. */
  scientificAuthor: string;
  family: string;
  wikipediaUrl: string;
  isFragranceSpecies: boolean;
  live: boolean;
  cropIntelligenceRoute?: string;
  heroSource: ImageSourcePropType;
  summaryTags: PhotoTag[];
  photos: ReferencePhoto[];
}

const ASSETS = {
  aquilaria: {
    hero: require("../assets/species/aquilaria/hero.jpg"),
    leafHealthy: require("../assets/species/aquilaria/leaf-healthy.jpg"),
    leafChlorosis: require("../assets/species/aquilaria/leaf-chlorosis.jpg"),
    bark: require("../assets/species/aquilaria/bark.jpg"),
    inoculation: require("../assets/species/aquilaria/inoculation.jpg"),
  },
  ylang: {
    hero: require("../assets/species/ylang/hero.jpg"),
    flower: require("../assets/species/ylang/flower.jpg"),
    leafHealthy: require("../assets/species/ylang/leaf-healthy.jpg"),
    leafChlorosis: require("../assets/species/ylang/leaf-chlorosis.jpg"),
  },
  mahogany: {
    hero: require("../assets/species/mahogany/hero.jpg"),
    leafHealthy: require("../assets/species/mahogany/leaf-healthy.jpg"),
    canopy: require("../assets/species/mahogany/canopy.jpg"),
    leafChlorosis: require("../assets/species/mahogany/leaf-chlorosis.jpg"),
  },
  narra: {
    hero: require("../assets/species/narra/hero.jpg"),
    leafHealthy: require("../assets/species/narra/leaf-healthy.jpg"),
    bark: require("../assets/species/narra/bark.jpg"),
    leafChlorosis: require("../assets/species/narra/leaf-chlorosis.jpg"),
  },
  vetiver: {
    hero: require("../assets/species/vetiver/hero.jpg"),
    leafHealthy: require("../assets/species/vetiver/leaf-healthy.jpg"),
  },
} as const;

export const NATIVE_SPECIES_CATALOG: NativeSpeciesCatalog[] = [
  {
    id: "aquilaria",
    common: "Agarwood",
    scientificName: "Aquilaria malaccensis",
    scientificAuthor: "Lam.",
    family: "Thymelaeaceae",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Aquilaria_malaccensis",
    isFragranceSpecies: true,
    live: true,
    cropIntelligenceRoute: "/(app)/species-aquilaria",
    heroSource: ASSETS.aquilaria.hero,
    summaryTags: ["Leaf", "Bark", "Healthy", "Inoculation"],
    photos: [
      {
        id: "hero",
        source: ASSETS.aquilaria.hero,
        caption: "Full tree — mature Agarwood in Philippine plantation",
        idTip: "Look for a slender crown and smooth grey-brown bark on young stems.",
        category: "identification",
        tags: ["Canopy", "Healthy"],
      },
      {
        id: "leaf-healthy",
        source: ASSETS.aquilaria.leafHealthy,
        caption: "Healthy leaf — full green, no interveinal yellowing",
        idTip: "Leaves are alternate, oblong, with a pointed tip and pale underside.",
        category: "identification",
        tags: ["Leaf", "Healthy"],
      },
      {
        id: "bark",
        source: ASSETS.aquilaria.bark,
        caption: "Bark texture — smooth to slightly fissured on mature trunk",
        idTip: "Inoculation sites appear as drilled wounds; resin darkens surrounding wood.",
        category: "identification",
        tags: ["Bark"],
      },
      {
        id: "leaf-chlorosis",
        source: ASSETS.aquilaria.leafChlorosis,
        caption: "Leaf chlorosis — yellowing between veins (stress indicator)",
        idTip: "Compare against healthy leaves; check soil pH and moisture if spreading.",
        category: "health",
        tags: ["Leaf", "Stress"],
      },
      {
        id: "inoculation",
        source: ASSETS.aquilaria.inoculation,
        caption: "Inoculation zone — wound site for resin induction",
        idTip: "Document drill depth and compound batch for traceability records.",
        category: "inoculation",
        tags: ["Bark", "Inoculation"],
      },
    ],
  },
  {
    id: "ylang",
    common: "Ylang-ylang",
    commonAliases: ["Ilang-ilang", "Ilang ilang"],
    scientificName: "Cananga odorata",
    scientificAuthor: "(Lam.) Hook.f. & Thomson",
    family: "Annonaceae",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Cananga_odorata",
    isFragranceSpecies: true,
    live: false,
    cropIntelligenceRoute: "/(app)/species-ylang",
    heroSource: ASSETS.ylang.hero,
    summaryTags: ["Leaf", "Flower", "Healthy", "Stress"],
    photos: [
      {
        id: "hero",
        source: ASSETS.ylang.hero,
        caption: "Full tree — drooping branches with glossy evergreen foliage",
        idTip: "Canopy is wide and irregular; branches often weep under flower load.",
        category: "identification",
        tags: ["Canopy", "Healthy"],
      },
      {
        id: "flower",
        source: ASSETS.ylang.flower,
        caption: "Flower cluster — green turning yellow when mature for distillation",
        idTip: "Harvest when petals turn yellow-green; strongest oil at early bloom.",
        category: "identification",
        tags: ["Flower", "Healthy"],
      },
      {
        id: "leaf-healthy",
        source: ASSETS.ylang.leafHealthy,
        caption: "Healthy leaf — glossy, entire margin, no spotting",
        idTip: "Leaves are large, oblong, and arranged in whorls on long shoots.",
        category: "identification",
        tags: ["Leaf", "Healthy"],
      },
      {
        id: "leaf-chlorosis",
        source: ASSETS.ylang.leafChlorosis,
        caption: "Leaf chlorosis — pale yellowing under nutrient or water stress",
        idTip: "Often follows heavy flowering; supplement NPK and verify irrigation.",
        category: "health",
        tags: ["Leaf", "Stress"],
      },
    ],
  },
  {
    id: "mahogany",
    common: "Mahogany",
    scientificName: "Swietenia macrophylla",
    scientificAuthor: "King",
    family: "Meliaceae",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Swietenia_macrophylla",
    isFragranceSpecies: false,
    live: true,
    heroSource: ASSETS.mahogany.hero,
    summaryTags: ["Leaf", "Canopy", "Healthy", "Stress"],
    photos: [
      {
        id: "hero",
        source: ASSETS.mahogany.hero,
        caption: "Full tree — tall straight bole with high crown",
        idTip: "Pinnate leaves in pairs; crown often narrow and columnar in plantations.",
        category: "identification",
        tags: ["Canopy", "Healthy"],
      },
      {
        id: "canopy",
        source: ASSETS.mahogany.canopy,
        caption: "Canopy silhouette — dense compound foliage",
        idTip: "Thinning canopy may indicate root stress or pest pressure.",
        category: "identification",
        tags: ["Canopy"],
      },
      {
        id: "leaf-healthy",
        source: ASSETS.mahogany.leafHealthy,
        caption: "Healthy leaflet — even green, no edge burn",
        idTip: "Each leaf has 4–8 asymmetric leaflets with a pronounced tip.",
        category: "identification",
        tags: ["Leaf", "Healthy"],
      },
      {
        id: "leaf-chlorosis",
        source: ASSETS.mahogany.leafChlorosis,
        caption: "Leaf chlorosis — interveinal yellowing on lower crown",
        idTip: "Check drainage and nitrogen; common after prolonged wet season.",
        category: "health",
        tags: ["Leaf", "Stress"],
      },
    ],
  },
  {
    id: "narra-smooth",
    common: "Smooth Narra",
    commonAliases: ["Narra", "Philippine mahogany"],
    scientificName: "Pterocarpus indicus",
    scientificAuthor: "Willd.",
    family: "Fabaceae",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Pterocarpus_indicus",
    isFragranceSpecies: false,
    live: true,
    heroSource: ASSETS.narra.hero,
    summaryTags: ["Leaf", "Bark", "Healthy", "Stress"],
    photos: [
      {
        id: "hero",
        source: ASSETS.narra.hero,
        caption: "Full tree — spreading crown, smooth-barked Philippine national tree",
        idTip: "Smooth Narra has largely unarmed stems; broad dome crown and yellow flower spikes in season.",
        category: "identification",
        tags: ["Canopy", "Healthy"],
      },
      {
        id: "leaf-healthy",
        source: ASSETS.narra.leafHealthy,
        caption: "Healthy leaf — ovate, slightly fuzzy when young",
        idTip: "Leaves are simple and alternate; nitrogen-fixing nodules on roots.",
        category: "identification",
        tags: ["Leaf", "Healthy"],
      },
      {
        id: "bark",
        source: ASSETS.narra.bark,
        caption: "Bark — flaky orange-brown plates on mature trunk",
        idTip: "Distinctive patchy bark; smooth Narra lacks the sharp prickles of P. vidalianus.",
        category: "identification",
        tags: ["Bark"],
      },
      {
        id: "leaf-chlorosis",
        source: ASSETS.narra.leafChlorosis,
        caption: "Leaf chlorosis — pale leaves under drought or compaction stress",
        idTip: "Smooth Narra tolerates brief dry spells; persistent yellowing needs soil check.",
        category: "health",
        tags: ["Leaf", "Stress"],
      },
    ],
  },
  {
    id: "narra-prickly",
    common: "Prickly Narra",
    commonAliases: ["Narra", "Prickly padauk"],
    scientificName: "Pterocarpus vidalianus",
    scientificAuthor: "Rolfe",
    family: "Fabaceae",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Pterocarpus",
    isFragranceSpecies: false,
    live: true,
    heroSource: ASSETS.narra.hero,
    summaryTags: ["Leaf", "Bark", "Healthy", "Stress"],
    photos: [
      {
        id: "hero",
        source: ASSETS.narra.hero,
        caption: "Full tree — narra-type crown with prickly young stems",
        idTip: "Prickly Narra bears sharp stem prickles; often shorter leaflets than smooth Narra.",
        category: "identification",
        tags: ["Canopy", "Healthy"],
      },
      {
        id: "leaf-healthy",
        source: ASSETS.narra.leafHealthy,
        caption: "Healthy leaf — typically smaller than smooth Narra leaflets",
        idTip: "Compare leaflet size and stem armature to Pterocarpus indicus nearby.",
        category: "identification",
        tags: ["Leaf", "Healthy"],
      },
      {
        id: "bark",
        source: ASSETS.narra.bark,
        caption: "Bark — orange-brown plates similar to smooth Narra",
        idTip: "Stem prickles on saplings and young branches are the key field mark.",
        category: "identification",
        tags: ["Bark"],
      },
      {
        id: "leaf-chlorosis",
        source: ASSETS.narra.leafChlorosis,
        caption: "Leaf chlorosis — pale leaves under drought or compaction stress",
        idTip: "Check soil moisture; prickly Narra is often planted on drier slopes.",
        category: "health",
        tags: ["Leaf", "Stress"],
      },
    ],
  },
  {
    id: "vetiver",
    common: "Vetiver",
    scientificName: "Chrysopogon zizanioides",
    scientificAuthor: "(L.) Roberty",
    family: "Poaceae",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Chrysopogon_zizanioides",
    isFragranceSpecies: true,
    live: false,
    cropIntelligenceRoute: "/(app)/species-vetiver",
    heroSource: ASSETS.vetiver.hero,
    summaryTags: ["Leaf", "Healthy"],
    photos: [
      {
        id: "hero",
        source: ASSETS.vetiver.hero,
        caption: "Vetiver clump — dense tufted grass for erosion control",
        idTip: "Forms tight bunches; roots run deep for slope stabilization.",
        category: "identification",
        tags: ["Canopy", "Healthy"],
      },
      {
        id: "leaf-healthy",
        source: ASSETS.vetiver.leafHealthy,
        caption: "Healthy foliage — stiff linear leaves, green to blue-green",
        idTip: "Leaves are erect and aromatic when crushed; harvest roots at 12–18 months.",
        category: "identification",
        tags: ["Leaf", "Healthy"],
      },
    ],
  },
];

/** @deprecated Use NATIVE_SPECIES_CATALOG — kept for scan-result compatibility */
export interface SpeciesReference {
  common: string;
  scientific: string;
  source: ImageSourcePropType;
}

export const SPECIES_REFERENCE_IMAGES: SpeciesReference[] =
  NATIVE_SPECIES_CATALOG.map((s) => ({
    common: s.common,
    scientific: formatFullScientificName(s.scientificName, s.scientificAuthor),
    source: s.heroSource,
  }));

export function formatFullScientificName(name: string, author?: string): string {
  return author ? `${name} ${author}` : name;
}

export function getSpeciesById(id: string): NativeSpeciesCatalog | undefined {
  if (id === "narra") {
    return NATIVE_SPECIES_CATALOG.find((s) => s.id === "narra-smooth");
  }
  return NATIVE_SPECIES_CATALOG.find((s) => s.id === id);
}

function matchNativeSpecies(
  scientific: string,
  common: string,
): NativeSpeciesCatalog | undefined {
  const keySci = scientific.trim().toLowerCase();
  const keyCommon = common.trim().toLowerCase();

  return NATIVE_SPECIES_CATALOG.find((s) => {
    if (s.scientificName.toLowerCase() === keySci) return true;
    if (formatFullScientificName(s.scientificName, s.scientificAuthor).toLowerCase() === keySci)
      return true;
    if (s.common.toLowerCase() === keyCommon) return true;
    if (s.commonAliases?.some((alias) => alias.toLowerCase() === keyCommon)) return true;
    return false;
  });
}

export function findNativeSpecies(
  scientific: string,
  common: string,
): NativeSpeciesCatalog | undefined {
  return matchNativeSpecies(scientific, common);
}

export function getSpeciesReferenceImage(
  scientific: string,
  common: string,
): ImageSourcePropType {
  return matchNativeSpecies(scientific, common)?.heroSource ?? ASSETS.mahogany.hero;
}

export function searchNativeSpecies(query: string): NativeSpeciesCatalog[] {
  const q = query.trim().toLowerCase();
  if (!q) return NATIVE_SPECIES_CATALOG;

  return NATIVE_SPECIES_CATALOG.filter((s) => {
    if (s.common.toLowerCase().includes(q)) return true;
    if (s.commonAliases?.some((alias) => alias.toLowerCase().includes(q))) return true;
    if (s.scientificName.toLowerCase().includes(q)) return true;
    if (s.scientificAuthor.toLowerCase().includes(q)) return true;
    if (formatFullScientificName(s.scientificName, s.scientificAuthor).toLowerCase().includes(q))
      return true;
    if (s.summaryTags.some((t) => t.toLowerCase().includes(q))) return true;
    if (s.photos.some((p) => p.tags.some((t) => t.toLowerCase().includes(q))))
      return true;
    return false;
  });
}

export const PHOTO_SET_LABELS: Record<PhotoSetCategory, string> = {
  identification: "Identification",
  health: "Health Reference",
  inoculation: "Inoculation",
};
