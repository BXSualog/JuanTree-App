export type TreeHealthStatus = "HEALTHY" | "MONITORING" | "AT_RISK" | "DEAD";

export type MapViewMode = "tree" | "area";

export interface TreeMapPin {
  id: string;
  tag: string;
  species: string;
  plot: string;
  plotId: string;
  lat: number;
  lng: number;
  status: TreeHealthStatus;
  height?: string | null;
  diameter?: string | null;
  ageMonths?: number | null;
  soilMoisture?: number | null;
  photoUrl?: string | null;
}

export interface PlotMapArea {
  id: string;
  name: string;
  hectares: number;
  species: string | null;
  centerLat: number;
  centerLng: number;
  boundaryGeojson: unknown;
  treeCount: number;
  healthyCount: number;
  monitoringCount: number;
  atRiskCount: number;
  fillColor: string;
}

export type MapSelection =
  | { type: "tree"; tree: TreeMapPin }
  | { type: "area"; area: PlotMapArea };

export interface TreeMapProps {
  trees: TreeMapPin[];
  areas?: PlotMapArea[];
  viewMode?: MapViewMode;
  onSelect?: (selection: MapSelection) => void;
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
  compact?: boolean;
  flyToTarget?: { lat: number; lng: number; zoom: number } | null;
  selectedId?: string | null;
  placementMode?: boolean;
  placementPin?: { lat: number; lng: number } | null;
  onMapPress?: (coords: { lat: number; lng: number }) => void;
}

export type MapClickMessage =
  | { type: "tree"; id: string }
  | { type: "area"; id: string }
  | { type: "map"; lat: number; lng: number };
