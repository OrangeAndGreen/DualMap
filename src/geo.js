// Ground geometry for the drawings and the jump box. Pure functions, so the tests can run them.

const R = 6371008.8; // mean Earth radius, meters
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const wrapDelta = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

// Great-circle distance in meters.
export function distance(p, q) {
  const dLat = rad(q.lat - p.lat);
  const dLon = rad(q.lon - p.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(p.lat)) * Math.cos(rad(q.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

// Metric and imperial together: "1.23 km · 0.76 mi".
export function formatDistance(m) {
  const metric = m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`;
  const mi = m / 1609.344;
  const imperial = mi < 0.1 ? `${Math.round(m / 0.3048)} ft` : `${mi.toFixed(mi < 10 ? 2 : 1)} mi`;
  return `${metric} · ${imperial}`;
}

// Where p lies from center, in meters east and north.
export function offset(center, p) {
  const north = R * rad(p.lat - center.lat);
  const east = R * rad(wrapDelta(p.lon - center.lon)) * Math.cos(rad((p.lat + center.lat) / 2));
  return { east, north };
}

// The point that many meters east and north of center: offset's inverse.
export function place(center, { east, north }) {
  const lat = Math.max(-85, Math.min(85, center.lat + deg(north / R)));
  const lon = center.lon + deg(east / (R * Math.cos(rad((lat + center.lat) / 2))));
  return { lat, lon };
}

// p, drawn around one map's center, carried to the same spot around another's, at true size.
export function translate(p, from, to) {
  return place(to, offset(from, p));
}

// "40.7, -74" or "40.7 -74" typed in the jump box; null for anything else.
export function parseLatLon(text) {
  const m = String(text ?? '').trim().match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}
