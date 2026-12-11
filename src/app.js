import { parseHash, formatHash, clampZoom, formatPoint, MIN_ZOOM, MAX_ZOOM } from './state.js';

const L = window.L;
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const start = parseHash(location.hash);

function makeMap(id, point, interactive) {
  const map = L.map(id, {
    center: [point.lat, point.lon],
    zoom: start.z,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    zoomControl: interactive,
    attributionControl: interactive,
    dragging: interactive,
    scrollWheelZoom: interactive,
    doubleClickZoom: interactive,
    touchZoom: interactive,
    boxZoom: interactive,
    keyboard: interactive,
    zoomAnimation: interactive,
    fadeAnimation: false,
  });
  L.tileLayer(TILES, { maxZoom: MAX_ZOOM, attribution: ATTRIBUTION }).addTo(map);
  return map;
}

const mapA = makeMap('map-a', start.a, true);
const mapB = makeMap('map-b', start.b, true);
const overA = makeMap('over-a', start.a, false);
const overB = makeMap('over-b', start.b, false);

const info = {
  a: document.getElementById('info-a'),
  b: document.getElementById('info-b'),
  z: document.getElementById('info-z'),
};

function point(map) {
  const c = map.getCenter();
  return { lat: c.lat, lon: c.lng };
}

// The overlay copies of each map follow it exactly, on every frame of a drag or zoom.
function follow(source, copy) {
  const sync = () => copy.setView(source.getCenter(), source.getZoom(), { animate: false });
  source.on('move zoom', sync);
  return sync;
}
const syncA = follow(mapA, overA);
const syncB = follow(mapB, overB);

// One zoom for both maps: whichever one zooms, the other matches it. The follower jumps
// without animating, so its own zoomend fires at once with the zoom already equal and
// nothing echoes back (an animated follow let a quick two-step scroll ping-pong).
function shareZoom(source, other) {
  source.on('zoomend', () => {
    const z = source.getZoom();
    if (other.getZoom() !== z) other.setView(other.getCenter(), z, { animate: false });
  });
}
shareZoom(mapA, mapB);
shareZoom(mapB, mapA);

function report() {
  const view = { a: point(mapA), b: point(mapB), z: clampZoom(mapA.getZoom()) };
  info.a.textContent = formatPoint(view.a).replace(',', ', ');
  info.b.textContent = formatPoint(view.b).replace(',', ', ');
  info.z.textContent = `zoom ${view.z}`;
  history.replaceState(null, '', formatHash(view));
}
mapA.on('moveend', report);
mapB.on('moveend', report);

// A link pasted in or edited by hand moves the maps there.
window.addEventListener('hashchange', () => {
  const s = parseHash(location.hash);
  mapA.setView([s.a.lat, s.a.lon], s.z);
  mapB.setView([s.b.lat, s.b.lon], s.z);
});

// The panes change size together (window resize, phone rotation): keep all four in step.
window.addEventListener('resize', () => {
  for (const m of [mapA, mapB, overA, overB]) m.invalidateSize({ animate: false });
  syncA();
  syncB();
});

report();
