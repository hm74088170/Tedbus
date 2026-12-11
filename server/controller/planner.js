const SavedRoute = require("../models/savedroute");

const TOMTOM_KEY = process.env.TOMTOM_API_KEY;
const sig = () => AbortSignal.timeout(12000);
const num = (v) => typeof v === "number" && isFinite(v);
const validPt = (p) => p && num(Number(p.lat)) && num(Number(p.lon)) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

function congestion(delaySec, freeFlowSec, live) {
  if (!live) return "unknown";
  const r = freeFlowSec > 0 ? delaySec / freeFlowSec : 0;
  return r < 0.05 ? "low" : r < 0.2 ? "moderate" : "heavy";
}

async function tomtom(points) {
  const locs = points.map((p) => `${p.lat},${p.lon}`).join(":");
  const alt = points.length === 2 ? 2 : 0; // TomTom supports alternatives only without waypoints
  const url = `https://api.tomtom.com/routing/1/calculateRoute/${locs}/json?key=${TOMTOM_KEY}&traffic=true&travelMode=bus&routeType=fastest&maxAlternatives=${alt}&computeTravelTimeFor=all&instructionsType=none`;
  const r = await fetch(url, { signal: sig() });
  if (!r.ok) throw new Error(`TomTom ${r.status}`);
  const j = await r.json();
  return (j.routes || []).map((rt, i) => {
    const s = rt.summary;
    const free = s.noTrafficTravelTimeInSeconds || s.travelTimeInSeconds - (s.trafficDelayInSeconds || 0);
    const delay = s.trafficDelayInSeconds || 0;
    return {
      id: `r${i}`,
      distanceKm: +(s.lengthInMeters / 1000).toFixed(1),
      durationMin: Math.round(s.travelTimeInSeconds / 60),
      freeFlowMin: Math.round(free / 60),
      delayMin: Math.round(delay / 60),
      congestion: congestion(delay, free, true),
      liveTraffic: true,
      geometry: rt.legs.flatMap((l) => l.points.map((p) => [p.latitude, p.longitude])),
    };
  });
}

async function osrm(points) {
  const coords = points.map((p) => `${p.lon},${p.lat}`).join(";");
  const alt = points.length === 2 ? "true" : "false";
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?alternatives=${alt}&overview=full&geometries=geojson`;
  const r = await fetch(url, { signal: sig(), headers: { "User-Agent": "tedbus-route-planner" } });
  if (!r.ok) throw new Error(`OSRM ${r.status}`);
  const j = await r.json();
  if (j.code !== "Ok") throw new Error(`OSRM ${j.code}`);
  return j.routes.map((rt, i) => ({
    id: `r${i}`,
    distanceKm: +(rt.distance / 1000).toFixed(1),
    durationMin: Math.round(rt.duration / 60),
    freeFlowMin: Math.round(rt.duration / 60),
    delayMin: 0,
    congestion: "unknown",
    liveTraffic: false,
    geometry: rt.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
  }));
}

exports.geocode = async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) return res.json([]);
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`, {
    signal: sig(),
    headers: { "User-Agent": "tedbus-route-planner/1.0 (training project)" },
  });
  if (!r.ok) return res.status(502).json({ error: "geocoder_unavailable" });
  const j = await r.json();
  res.json(j.map((x) => ({ name: x.display_name, lat: +x.lat, lon: +x.lon })));
};

exports.routes = async (req, res) => {
  const { origin, destination, waypoints = [] } = req.body || {};
  if (!validPt(origin) || !validPt(destination) || !Array.isArray(waypoints) || waypoints.length > 8 || !waypoints.every(validPt)) {
    return res.status(400).json({ error: "invalid_points" });
  }
  const points = [origin, ...waypoints, destination];
  let routes, provider = "tomtom", note;
  try {
    if (!TOMTOM_KEY) throw new Error("no key");
    routes = await tomtom(points);
  } catch (e) {
    provider = "osrm";
    note = TOMTOM_KEY ? "traffic_provider_failed" : "no_traffic_key";
    try {
      routes = await osrm(points);
    } catch (e2) {
      return res.status(502).json({ error: "routing_unavailable" });
    }
  }
  if (!routes.length) return res.status(404).json({ error: "no_route" });
  // Suggest an alternative when another route beats the fastest-by-distance default under current traffic
  const fastest = routes.reduce((a, b) => (b.durationMin < a.durationMin ? b : a));
  const primary = routes[0];
  const suggestion = fastest.id !== primary.id && primary.durationMin - fastest.durationMin >= 3
    ? { routeId: fastest.id, savesMin: primary.durationMin - fastest.durationMin } : null;
  res.json({ provider, liveTraffic: provider === "tomtom", note, fetchedAt: new Date().toISOString(), routes, suggestion });
};

exports.listSaved = async (req, res) => {
  res.json(await SavedRoute.find({ customerId: String(req.customer._id) }).sort({ createdAt: -1 }).lean());
};
exports.saveRoute = async (req, res) => {
  const { name, origin, destination, waypoints = [] } = req.body || {};
  if (!name || !validPt(origin) || !validPt(destination) || !waypoints.every(validPt)) return res.status(400).json({ error: "invalid_route" });
  const pick = (p) => ({ name: String(p.name || "").slice(0, 200), lat: Number(p.lat), lon: Number(p.lon) });
  const doc = await SavedRoute.create({
    customerId: String(req.customer._id), name: String(name).slice(0, 80),
    origin: pick(origin), destination: pick(destination), waypoints: waypoints.map(pick),
  });
  res.status(201).json(doc);
};
exports.deleteSaved = async (req, res) => {
  await SavedRoute.deleteOne({ _id: req.params.id, customerId: String(req.customer._id) });
  res.json({ ok: true });
};
