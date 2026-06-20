interface NominatimAddress {
  city?: string;
  town?: string;
  municipality?: string;
  city_district?: string;
  suburb?: string;
  village?: string;
  state?: string;
  province?: string;
  region?: string;
}

export interface GeoPlace {
  municipality: string;
  province: string;
}

export function formatGeoPlace(place: GeoPlace): string {
  return `${place.municipality}, ${place.province}`;
}

export async function reverseGeocodePhilippinesPlace(
  lat: number,
  lng: number,
): Promise<GeoPlace | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("zoom", "14");

  const response = await fetch(url, {
    headers: { "User-Agent": "JuanTreePH/1.0 (tree monitoring app)" },
  });
  if (!response.ok) return null;

  const data = (await response.json()) as { address?: NominatimAddress };
  const address = data.address;
  if (!address) return null;

  const municipality =
    address.city ||
    address.town ||
    address.municipality ||
    address.city_district ||
    address.suburb ||
    address.village;

  const province = address.state || address.province || address.region;
  if (!municipality || !province) return null;

  return { municipality, province };
}

export async function reverseGeocodePhilippines(
  lat: number,
  lng: number,
): Promise<string | null> {
  const place = await reverseGeocodePhilippinesPlace(lat, lng);
  return place ? formatGeoPlace(place) : null;
}
