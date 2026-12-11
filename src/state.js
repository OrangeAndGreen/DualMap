// The view as the page's address keeps it:
//   #a=lat,lon&b=lat,lon&z=zoom[&la=style&lb=style][&o=opacity][&d=drawings]
// The optional parts are left out while they hold their defaults, so a plain link stays short.
// Pure functions, so the tests can run them without a browser.

export const MIN_ZOOM = 0;
export const MAX_ZOOM = 19;
export const LAYER_IDS = Object.freeze(['streets', 'topo', 'satellite', 'light']);
export const MAX_SHAPES = 50;
export const MAX_POINTS = 200;

export const DEFAULT_STATE = Object.freeze({
  a: Object.freeze({ lat: 40.7128, lon: -74.006 }), // New York
  b: Object.freeze({ lat: 25.7617, lon: -80.1918 }), // Miami
  z: 12,
  la: 'streets',
  lb: 'streets',
  o: 50, // how much of B shows in the overlay, 0 to 100
  d: Object.freeze([]),
});

export function clampZoom(z) {
  if (!Number.isFinite(z)) return DEFAULT_STATE.z;
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z)));
}

export function clampOpacity(o) {
  if (!Number.isFinite(o)) return DEFAULT_STATE.o;
  return Math.max(0, Math.min(100, Math.round(o)));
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

const parseLayer = (text, fallback) => (LAYER_IDS.includes(text) ? text : fallback);

function parseOpacity(text) {
  if (text === null || text.trim() === '') return DEFAULT_STATE.o;
  return clampOpacity(Number(text));
}

// Drawings: shapes joined by "~", each the map it was drawn on (a or b), its kind
// (m marker, l line) and its points joined by "_". "am40.7,-74~bl25.7,-80.2_25.8,-80.1"
const KINDS = { m: 'marker', l: 'line' };
const KIND_LETTER = { marker: 'm', line: 'l' };

export function parseShapes(text) {
  if (!text) return [];
  const shapes = [];
  for (const part of text.split('~')) {
    const m = part.match(/^([ab])([ml])(.+)$/);
    if (!m) continue;
    const points = m[3].split('_').map(parsePoint);
    if (points.some((p) => p === null)) continue;
    const kind = KINDS[m[2]];
    if (kind === 'marker' ? points.length !== 1 : points.length < 2 || points.length > MAX_POINTS) continue;
    shapes.push({ map: m[1], kind, points });
    if (shapes.length === MAX_SHAPES) break;
  }
  return shapes;
}

export function formatShapes(shapes) {
  return shapes.map((s) => s.map + KIND_LETTER[s.kind] + s.points.map(formatPoint).join('_')).join('~');
}

// Each part the hash gets wrong falls back to its default on its own.
export function parseHash(hash) {
  const params = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const a = parsePoint(params.get('a')) || { ...DEFAULT_STATE.a };
  const b = parsePoint(params.get('b')) || { ...DEFAULT_STATE.b };
  const zText = params.get('z');
  const z = zText === null || zText.trim() === '' ? DEFAULT_STATE.z : clampZoom(Number(zText));
  const la = parseLayer(params.get('la'), DEFAULT_STATE.la);
  const lb = parseLayer(params.get('lb'), DEFAULT_STATE.lb);
  const o = parseOpacity(params.get('o'));
  const d = parseShapes(params.get('d'));
  return { a, b, z, la, lb, o, d };
}

// Five decimals is about a meter: plenty for a view, and a short link.
export function formatPoint({ lat, lon }) {
  return `${lat.toFixed(5)},${lon.toFixed(5)}`;
}

export function formatHash({ a, b, z, la, lb, o, d }) {
  let hash = `#a=${formatPoint(a)}&b=${formatPoint(b)}&z=${clampZoom(z)}`;
  if (la && la !== DEFAULT_STATE.la) hash += `&la=${la}`;
  if (lb && lb !== DEFAULT_STATE.lb) hash += `&lb=${lb}`;
  if (o !== undefined && clampOpacity(o) !== DEFAULT_STATE.o) hash += `&o=${clampOpacity(o)}`;
  if (d && d.length) hash += `&d=${formatShapes(d)}`;
  return hash;
}
