import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getInvestorPlotIds } from "../lib/investor";
import { reverseGeocodePhilippines } from "../lib/reverseGeocode";
import { getWeatherCache, setWeatherCache } from "../lib/weatherCache";
import { requireAuth, type AuthedRequest } from "../middleware/auth";

export const weatherRouter = Router();

async function getWeatherPlotCoords(userId: string, role: string) {
  let plotIds: string[] = [];

  if (role === "INVESTOR") {
    plotIds = await getInvestorPlotIds(userId);
  } else if (role === "STEWARD") {
    const assignments = await prisma.stewardAssignment.findMany({
      where: { stewardId: userId, active: true },
      select: { plotId: true },
    });
    plotIds = assignments.map((assignment) => assignment.plotId);
  }

  let lat = 14.2691;
  let lng = 121.4113;

  if (plotIds.length > 0) {
    const plot = await prisma.treePlot.findFirst({
      where: { id: { in: plotIds } },
      orderBy: { name: "asc" },
    });
    if (plot) {
      lat = Number(plot.centerLat);
      lng = Number(plot.centerLng);
    }
  }

  return { lat, lng };
}

interface OpenMeteoHourly {
  time: string[];
  temperature_2m: number[];
  weather_code: number[];
}

function weatherIcon(code: number): string {
  if (code === 0) return "sunny";
  if (code <= 3) return "partly-sunny-outline";
  if (code <= 48) return "cloud-outline";
  if (code <= 67) return "rainy-outline";
  return "cloud-outline";
}

function weatherLabel(code: number, temp: number): string {
  if (code <= 3 && temp >= 24) return "Optimal growth conditions";
  if (code >= 61) return "Rain expected — monitor soil moisture";
  if (temp >= 32) return "High heat — trees may need extra watering";
  return "Moderate conditions for field work";
}

weatherRouter.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const queryLat = Number(req.query.lat);
  const queryLng = Number(req.query.lng);
  const hasUserCoords = Number.isFinite(queryLat) && Number.isFinite(queryLng);

  const plotCoords = hasUserCoords
    ? { lat: queryLat, lng: queryLng }
    : await getWeatherPlotCoords(req.user!.id, req.user!.role);
  const { lat, lng } = plotCoords;
  const cacheKey = `${lat.toFixed(3)}:${lng.toFixed(3)}`;
  const cached = getWeatherCache<{
    temperature: number;
    status: string;
    elevation?: number;
    location?: string;
    hourly: Array<{ time: string; icon: string; temp: string }>;
  }>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lng));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("hourly", "temperature_2m,weather_code");
  url.searchParams.set("timezone", "Asia/Manila");
  url.searchParams.set("forecast_hours", "6");

  const [response, location] = await Promise.all([
    fetch(url),
    reverseGeocodePhilippines(lat, lng),
  ]);
  if (!response.ok) {
    return res.status(502).json({ error: "Weather service unavailable" });
  }

  const data = (await response.json()) as {
    elevation: number;
    current: { temperature_2m: number; weather_code: number };
    hourly: OpenMeteoHourly;
  };

  const hourlyForecast = data.hourly.time.slice(0, 3).map((time, index) => ({
    time: new Date(time).toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit", hour12: false }),
    icon: weatherIcon(data.hourly.weather_code[index] ?? 0),
    temp: `${Math.round(data.hourly.temperature_2m[index] ?? 0)}°`,
  }));

  const payload = {
    temperature: Math.round(data.current.temperature_2m),
    status: weatherLabel(data.current.weather_code, data.current.temperature_2m),
    elevation: Math.round(data.elevation),
    location: location ?? undefined,
    hourly: hourlyForecast,
  };

  setWeatherCache(cacheKey, payload);
  return res.json(payload);
});
