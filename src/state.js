// The view as the page's address keeps it: #a=lat,lon&b=lat,lon&z=zoom.
// Pure functions, so the tests can run them without a browser.

export const MIN_ZOOM = 0;
export const MAX_ZOOM = 19;

export const DEFAULT_STATE = Object.freeze({
  a: Object.freeze({ lat: 40.7128, lon: -74.006 }), // New York
  b: Object.freeze({ lat: 25.7617, lon: -80.1918 }), // Miami
  z: 12,
});

export function clampZoom(z) {
  if (!Number.isFinite(z)) return DEFAULT_STATE.z;
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z)));
}

function parsePoint(text) {
  if (typeof text !== 'string') return null;
  const parts = text.split(',');
  if (parts.length !== 2) return null;
  const lat = Number(parts[0]);
  const lon = Number(parts[1]);
  if (parts.some((p) => p.trim() === '')) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -85.06 || lat > 85.06) return null;
  // Wrap longitude into [-180, 180), so a panned-around-the-world map still reads.
  const wrapped = lon >= -180 && lon < 180 ? lon : ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat, lon: wrapped };
}

// Each part the hash gets wrong falls back to its default on its own.
export function parseHash(hash) {
  const params = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const a = parsePoint(params.get('a')) || { ...DEFAULT_STATE.a };
  const b = parsePoint(params.get('b')) || { ...DEFAULT_STATE.b };
  const zText = params.get('z');
  const z = zText === null || zText.trim() === '' ? DEFAULT_STATE.z : clampZoom(Number(zText));
  return { a, b, z };
}

// Five decimals is about a meter: plenty for a view, and a short link.
export function formatPoint({ lat, lon }) {
  return `${lat.toFixed(5)},${lon.toFixed(5)}`;
}

export function formatHash({ a, b, z }) {
  return `#a=${formatPoint(a)}&b=${formatPoint(b)}&z=${clampZoom(z)}`;
}
