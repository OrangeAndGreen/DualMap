// Markers and lines drawn on either map. Each shape stays where it was drawn on its own
// map (and that map's copy in the overlay), and its dashed ghost sits on the other map at
// the same place relative to that map's center, at true ground size, so a shape drawn
// around one place can be laid over the other.

import { translate, pathLength, formatDistance } from './geo.js';

const COLORS = { a: '#e4572e', b: '#1f7ae0' };
const OTHER = { a: 'b', b: 'a' };
const KEYS = ['a', 'b'];
const SNAP_PX = 6; // a click this close to the line's last point adds nothing (a double-click's two clicks)

const ICONS = {
  marker: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/></svg>',
  line: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 12.5 12.5 3.5" fill="none" stroke-width="2"/><circle cx="3.5" cy="12.5" r="2"/><circle cx="12.5" cy="3.5" r="2"/></svg>',
};

export function createDrawing(L, { maps, overs, onChange }) {
  let shapes = [];
  const mode = { a: null, b: null }; // 'marker' | 'line' | null
  const draft = { a: null, b: null }; // the line being drawn: { points, layer, rubber }
  const buttons = { a: {}, b: {} };
  const own = {};
  const overOwn = {};
  const ghosts = {};

  const ll = (p) => [p.lat, p.lon];
  const center = (k) => {
    const c = maps[k].getCenter();
    return { lat: c.lat, lon: c.lng };
  };

  function shapeLayer(kind, points, color, ghost) {
    const style = ghost
      ? { color, weight: 2, dashArray: '6 5', opacity: 0.9, interactive: false }
      : { color, weight: 3, opacity: 0.95, interactive: false };
    if (kind === 'marker') {
      return L.circleMarker(ll(points[0]), { ...style, radius: 6, fillColor: color, fillOpacity: ghost ? 0.15 : 0.85 });
    }
    return L.polyline(points.map(ll), style);
  }

  function renderOwn() {
    for (const k of KEYS) {
      own[k].clearLayers();
      overOwn[k].clearLayers();
    }
    for (const s of shapes) {
      const line = shapeLayer(s.kind, s.points, COLORS[s.map], false);
      if (s.kind === 'line') {
        line.bindTooltip(formatDistance(pathLength(s.points)), { permanent: true, direction: 'center', className: 'len' });
      }
      own[s.map].addLayer(line);
      overOwn[s.map].addLayer(shapeLayer(s.kind, s.points, COLORS[s.map], false));
    }
    renderGhosts();
  }

  function renderGhosts() {
    for (const k of KEYS) {
      ghosts[k].clearLayers();
      const from = center(OTHER[k]);
      const to = center(k);
      for (const s of shapes) {
        if (s.map !== OTHER[k]) continue;
        const points = s.points.map((p) => translate(p, from, to));
        ghosts[k].addLayer(shapeLayer(s.kind, points, COLORS[s.map], true));
      }
    }
  }

  function changed() {
    renderOwn();
    onChange();
  }

  function clearDraft(k) {
    if (!draft[k]) return;
    draft[k].layer.remove();
    draft[k].rubber.remove();
    draft[k] = null;
  }

  function finishLine(k) {
    const d = draft[k];
    if (!d) return;
    clearDraft(k);
    if (d.points.length >= 2) {
      shapes.push({ map: k, kind: 'line', points: d.points });
      changed();
    }
  }

  function addLinePoint(k, p, containerPoint) {
    const map = maps[k];
    if (!draft[k]) {
      const style = { color: COLORS[k], weight: 3, interactive: false };
      draft[k] = {
        points: [],
        layer: L.polyline([], style).addTo(map),
        rubber: L.polyline([], { ...style, weight: 2, dashArray: '2 5' }).addTo(map),
      };
    }
    const d = draft[k];
    const last = d.points[d.points.length - 1];
    if (last && map.latLngToContainerPoint(ll(last)).distanceTo(containerPoint) < SNAP_PX) return;
    d.points.push(p);
    d.layer.setLatLngs(d.points.map(ll));
  }

  function setMode(k, m) {
    const next = mode[k] === m ? null : m;
    finishLine(k);
    mode[k] = next;
    const map = maps[k];
    map.getContainer().classList.toggle('drawing', next !== null);
    if (next === 'line') map.doubleClickZoom.disable();
    else map.doubleClickZoom.enable();
    for (const [name, btn] of Object.entries(buttons[k])) btn.classList.toggle('on', name === next);
  }

  function undo(k) {
    if (draft[k]) {
      clearDraft(k);
      return;
    }
    for (let i = shapes.length - 1; i >= 0; i--) {
      if (shapes[i].map === k) {
        shapes.splice(i, 1);
        changed();
        return;
      }
    }
  }

  function clearAll(k) {
    clearDraft(k);
    const before = shapes.length;
    shapes = shapes.filter((s) => s.map !== k);
    if (shapes.length !== before) changed();
  }

  const Bar = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const k = this.options.key;
      const bar = L.DomUtil.create('div', 'leaflet-bar draw-bar');
      const add = (html, title, fn) => {
        const b = L.DomUtil.create('a', '', bar);
        b.href = '#';
        b.innerHTML = html;
        b.title = title;
        b.setAttribute('role', 'button');
        b.setAttribute('aria-label', title);
        L.DomEvent.on(b, 'click', (ev) => {
          L.DomEvent.preventDefault(ev);
          fn();
        });
        return b;
      };
      buttons[k].marker = add(ICONS.marker, 'Drop markers (click the map)', () => setMode(k, 'marker'));
      buttons[k].line = add(ICONS.line, 'Draw a line (click points, double-click or Enter to finish)', () => setMode(k, 'line'));
      add('&#8630;', 'Undo the last drawing on this map', () => undo(k));
      add('&#10005;', 'Clear the drawings on this map', () => clearAll(k));
      L.DomEvent.disableClickPropagation(bar);
      return bar;
    },
  });

  for (const k of KEYS) {
    own[k] = L.layerGroup().addTo(maps[k]);
    ghosts[k] = L.layerGroup().addTo(maps[k]);
    overOwn[k] = L.layerGroup().addTo(overs[k]);
    new Bar({ key: k }).addTo(maps[k]);

    const map = maps[k];
    map.on('click', (e) => {
      const p = { lat: e.latlng.lat, lon: e.latlng.lng };
      if (mode[k] === 'marker') {
        shapes.push({ map: k, kind: 'marker', points: [p] });
        changed();
      } else if (mode[k] === 'line') {
        addLinePoint(k, p, e.containerPoint);
      }
    });
    map.on('dblclick', () => {
      if (mode[k] === 'line') finishLine(k);
    });
    map.on('mousemove', (e) => {
      const d = draft[k];
      if (d && d.points.length) d.rubber.setLatLngs([ll(d.points[d.points.length - 1]), e.latlng]);
    });
    // Ghosts are placed from both centers, so either map moving moves them.
    map.on('move', renderGhosts);
  }

  document.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    for (const k of KEYS) {
      if (e.key === 'Enter') finishLine(k);
      else if (e.key === 'Escape') {
        if (draft[k]) clearDraft(k);
        else if (mode[k]) setMode(k, mode[k]);
      }
    }
  });

  return {
    shapes: () => shapes,
    load(list) {
      for (const k of KEYS) clearDraft(k);
      shapes = list.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) }));
      renderOwn();
    },
  };
}
