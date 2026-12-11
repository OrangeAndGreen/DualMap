import { parseHash, formatHash, clampZoom, clampOpacity, formatPoint, MIN_ZOOM, MAX_ZOOM, LAYER_IDS } from './state.js';
import { LAYERS } from './layers.js';
import { parseLatLon } from './geo.js';
import { createDrawing } from './draw.js';

const L = window.L;
const KEYS = ['a', 'b'];
const GEOCODER = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=';

const start = parseHash(location.hash);

function makeMap(id, point, interactive) {
  return L.map(id, {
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
}

const maps = { a: makeMap('map-a', start.a, true), b: makeMap('map-b', start.b, true) };
const overs = { a: makeMap('over-a', start.a, false), b: makeMap('over-b', start.b, false) };

const info = {
  a: document.getElementById('info-a'),
  b: document.getElementById('info-b'),
  z: document.getElementById('info-z'),
};
const mix = document.getElementById('mix');
const overTop = document.getElementById('over-b');

function point(map) {
  const c = map.getCenter();
  return { lat: c.lat, lon: c.lng };
}

// --- Map styles: each map has its own, and its overlay copy shows the same one.

const current = { a: null, b: null };
const pickers = {};

function tiles(id) {
  const l = LAYERS[id];
  return L.tileLayer(l.url, {
    maxZoom: MAX_ZOOM,
    maxNativeZoom: l.maxNativeZoom,
    subdomains: l.subdomains || 'abc',
    attribution: l.attribution,
  });
}

function setLayer(k, id) {
  pickers[k].value = id;
  if (current[k]?.id === id) return;
  if (current[k]) {
    current[k].main.remove();
    current[k].over.remove();
  }
  current[k] = { id, main: tiles(id).addTo(maps[k]), over: tiles(id).addTo(overs[k]) };
}

// --- Jump to a place: a name goes to OpenStreetMap's Nominatim, "lat, lon" is used as typed.
// The map recenters there and keeps the shared zoom.

async function findPlace(text) {
  const typed = parseLatLon(text);
  if (typed) return typed;
  const res = await fetch(GEOCODER + encodeURIComponent(text));
  if (!res.ok) throw new Error(`geocoder answered ${res.status}`);
  const hits = await res.json();
  return hits.length ? { lat: Number(hits[0].lat), lon: Number(hits[0].lon) } : null;
}

async function jump(k, input) {
  const text = input.value.trim();
  if (!text) return;
  input.classList.remove('miss');
  input.classList.add('busy');
  let p = null;
  try {
    p = await findPlace(text);
  } catch (err) {
    console.warn('Jump failed:', err);
  }
  input.classList.remove('busy');
  if (!p) {
    input.classList.add('miss');
    input.title = `No place found for "${text}"`;
    return;
  }
  input.title = '';
  input.blur();
  maps[k].setView([p.lat, p.lon], maps[k].getZoom());
}

const PlaceBox = L.Control.extend({
  options: { position: 'topright' },
  onAdd() {
    const k = this.options.key;
    const name = k.toUpperCase();
    const box = L.DomUtil.create('div', 'place-box');

    const form = L.DomUtil.create('form', '', box);
    const input = L.DomUtil.create('input', '', form);
    input.type = 'search';
    input.placeholder = 'Jump to a place';
    input.setAttribute('aria-label', `Jump place ${name} to`);
    input.addEventListener('input', () => input.classList.remove('miss'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      jump(k, input);
    });

    const select = L.DomUtil.create('select', '', box);
    select.setAttribute('aria-label', `Map style for place ${name}`);
    for (const id of LAYER_IDS) select.add(new Option(LAYERS[id].name, id));
    select.addEventListener('change', () => {
      setLayer(k, select.value);
      report();
    });
    pickers[k] = select;

    L.DomEvent.disableClickPropagation(box);
    L.DomEvent.disableScrollPropagation(box);
    return box;
  },
});
for (const k of KEYS) new PlaceBox({ key: k }).addTo(maps[k]);

// --- The overlay: B over A, as opaque as the slider says.

function setOpacity(o) {
  mix.value = String(o);
  overTop.style.opacity = String(o / 100);
}
mix.addEventListener('input', () => {
  setOpacity(clampOpacity(Number(mix.value)));
  report();
});

// The overlay copies of each map follow it exactly, on every frame of a drag or zoom.
function follow(source, copy) {
  const sync = () => copy.setView(source.getCenter(), source.getZoom(), { animate: false });
  source.on('move zoom', sync);
  return sync;
}
const syncA = follow(maps.a, overs.a);
const syncB = follow(maps.b, overs.b);

// One zoom for both maps: whichever one zooms, the other matches it. The follower jumps
// without animating, so its own zoomend fires at once with the zoom already equal and
// nothing echoes back (an animated follow let a quick two-step scroll ping-pong).
function shareZoom(source, other) {
  source.on('zoomend', () => {
    const z = source.getZoom();
    if (other.getZoom() !== z) other.setView(other.getCenter(), z, { animate: false });
  });
}
shareZoom(maps.a, maps.b);
shareZoom(maps.b, maps.a);

const drawing = createDrawing(L, { maps, overs, onChange: () => report() });

function report() {
  const view = {
    a: point(maps.a),
    b: point(maps.b),
    z: clampZoom(maps.a.getZoom()),
    la: current.a.id,
    lb: current.b.id,
    o: Number(mix.value),
    d: drawing.shapes(),
  };
  info.a.textContent = formatPoint(view.a).replace(',', ', ');
  info.b.textContent = formatPoint(view.b).replace(',', ', ');
  info.z.textContent = `zoom ${view.z}`;
  history.replaceState(null, '', formatHash(view));
}
maps.a.on('moveend', report);
maps.b.on('moveend', report);

function apply(s) {
  setLayer('a', s.la);
  setLayer('b', s.lb);
  setOpacity(s.o);
  drawing.load(s.d);
}

// A link pasted in or edited by hand moves the maps there.
window.addEventListener('hashchange', () => {
  const s = parseHash(location.hash);
  apply(s);
  maps.a.setView([s.a.lat, s.a.lon], s.z);
  maps.b.setView([s.b.lat, s.b.lon], s.z);
  report();
});

// The panes change size together (window resize, phone rotation): keep all four in step.
window.addEventListener('resize', () => {
  for (const m of [maps.a, maps.b, overs.a, overs.b]) m.invalidateSize({ animate: false });
  syncA();
  syncB();
});

apply(start);
report();
