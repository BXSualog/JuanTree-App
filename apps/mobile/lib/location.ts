import * as Location from "expo-location";

export type GeoCoords = {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
};

function toCoords(position: Location.LocationObject): GeoCoords {
  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracyMeters: position.coords.accuracy ?? null,
  };
}

function isMoreAccurate(next: GeoCoords, current: GeoCoords | null): boolean {
  if (!current) return true;
  const nextAccuracy = next.accuracyMeters ?? Number.POSITIVE_INFINITY;
  const currentAccuracy = current.accuracyMeters ?? Number.POSITIVE_INFINITY;
  return nextAccuracy < currentAccuracy;
}

async function ensureLocationReady(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") return false;
  return Location.hasServicesEnabledAsync();
}

export async function getCurrentCoords(): Promise<GeoCoords | null> {
  try {
    if (!(await ensureLocationReady())) return null;

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      mayRequireFreshLocation: true,
    });

    return toCoords(position);
  } catch {
    return null;
  }
}

export async function getAccurateCoords(options?: {
  targetAccuracyMeters?: number;
  timeoutMs?: number;
}): Promise<GeoCoords | null> {
  const targetAccuracyMeters = options?.targetAccuracyMeters ?? 25;
  const timeoutMs = options?.timeoutMs ?? 12000;

  try {
    if (!(await ensureLocationReady())) return null;

    let best: GeoCoords | null = null;

    const consider = (position: Location.LocationObject) => {
      const coords = toCoords(position);
      if (isMoreAccurate(coords, best)) best = coords;
    };

    try {
      const initial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
        mayRequireFreshLocation: true,
      });
      consider(initial);
      if (best?.accuracyMeters != null && best.accuracyMeters <= targetAccuracyMeters) {
        return best;
      }
    } catch {
      // Fall through to watch for a better fix.
    }

    await new Promise<void>((resolve) => {
      let subscription: Location.LocationSubscription | null = null;
      const timer = setTimeout(() => {
        subscription?.remove();
        resolve();
      }, timeoutMs);

      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 1,
          timeInterval: 1000,
        },
        (position) => {
          consider(position);
          if (best?.accuracyMeters != null && best.accuracyMeters <= targetAccuracyMeters) {
            clearTimeout(timer);
            subscription?.remove();
            resolve();
          }
        },
      )
        .then((sub) => {
          subscription = sub;
        })
        .catch(() => {
          clearTimeout(timer);
          resolve();
        });
    });

    return best;
  } catch {
    return null;
  }
}
