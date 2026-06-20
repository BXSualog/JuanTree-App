import { Router } from "express";
import { reverseGeocodePhilippinesPlace } from "../lib/reverseGeocode";
import { requireAuth } from "../middleware/auth";

export const geocodeRouter = Router();

geocodeRouter.get("/reverse", requireAuth, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: "lat and lng query parameters are required" });
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: "Invalid coordinates" });
  }

  const place = await reverseGeocodePhilippinesPlace(lat, lng);
  if (!place) {
    return res.status(404).json({ error: "Could not resolve location for these coordinates" });
  }

  return res.json({ place });
});
