import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, formatHash, clampZoom, clampOpacity, parseShapes, formatShapes, DEFAULT_STATE, LAYER_IDS, MAX_SHAPES } from '../src/state.js';
import { LAYERS } from '../src/layers.js';

const DEFAULT_EXTRAS = { la: 'streets', lb: 'streets', o: 50, d: [] };

test('an empty hash gives the defaults', () => {
  assert.deepEqual(parseHash(''), { a: { ...DEFAULT_STATE.a }, b: { ...DEFAULT_STATE.b }, z: DEFAULT_STATE.z, ...DEFAULT_EXTRAS });
  assert.deepEqual(parseHash(undefined).z, DEFAULT_STATE.z);
});

test('a full hash reads back', () => {
  const s = parseHash('#a=51.5,-0.12&b=48.85,2.35&z=10');
  assert.deepEqual(s, { a: { lat: 51.5, lon: -0.12 }, b: { lat: 48.85, lon: 2.35 }, z: 10, ...DEFAULT_EXTRAS });
});

test('format then parse is the same view', () => {
  const view = { a: { lat: 35.12345, lon: 139.5 }, b: { lat: -33.86, lon: 151.21 }, z: 7, ...DEFAULT_EXTRAS };
  assert.deepEqual(parseHash(formatHash(view)), view);
});

test('format rounds to five decimals', () => {
  assert.equal(
    formatHash({ a: { lat: 1.123456789, lon: 2 }, b: { lat: 3, lon: 4 }, z: 5 }),
    '#a=1.12346,2.00000&b=3.00000,4.00000&z=5',
  );
});

test('a bad part falls back alone', () => {
  const s = parseHash('#a=oops&b=10,20&z=8');
  assert.deepEqual(s.a, { ...DEFAULT_STATE.a });
  assert.deepEqual(s.b, { lat: 10, lon: 20 });
  assert.equal(s.z, 8);
});

test('points off the map or half-written are rejected', () => {
  assert.deepEqual(parseHash('#a=90,0').a, { ...DEFAULT_STATE.a });
  assert.deepEqual(parseHash('#a=10,').a, { ...DEFAULT_STATE.a });
  assert.deepEqual(parseHash('#a=1,2,3').a, { ...DEFAULT_STATE.a });
});

test('longitude wraps into range', () => {
  assert.equal(parseHash('#a=0,190').a.lon, -170);
  assert.equal(parseHash('#a=0,-200').a.lon, 160);
});

test('zoom is clamped and rounded', () => {
  assert.equal(clampZoom(25), 19);
  assert.equal(clampZoom(-3), 0);
  assert.equal(clampZoom(7.6), 8);
  assert.equal(clampZoom(NaN), DEFAULT_STATE.z);
  assert.equal(parseHash('#z=abc').z, DEFAULT_STATE.z);
  assert.equal(parseHash('#z=40').z, 19);
});

test('defaults stay out of the link', () => {
  const view = { a: { lat: 1, lon: 2 }, b: { lat: 3, lon: 4 }, z: 5, ...DEFAULT_EXTRAS };
  assert.equal(formatHash(view), '#a=1.00000,2.00000&b=3.00000,4.00000&z=5');
});

test('styles, opacity and drawings read back', () => {
  const view = {
    a: { lat: 40.7, lon: -74 },
    b: { lat: 25.7, lon: -80.2 },
    z: 12,
    la: 'satellite',
    lb: 'topo',
    o: 80,
    d: [
      { map: 'a', kind: 'marker', points: [{ lat: 40.71, lon: -74.01 }] },
      { map: 'b', kind: 'line', points: [{ lat: 25.7, lon: -80.2 }, { lat: 25.8, lon: -80.1 }, { lat: 25.9, lon: -80.15 }] },
    ],
  };
  const hash = formatHash(view);
  assert.match(hash, /&la=satellite&lb=topo&o=80&d=am40\.71000,-74\.01000~bl/);
  assert.deepEqual(parseHash(hash), view);
});

test('a bad style or opacity falls back alone', () => {
  const s = parseHash('#la=moon&lb=light&o=abc');
  assert.equal(s.la, 'streets');
  assert.equal(s.lb, 'light');
  assert.equal(s.o, 50);
  assert.equal(parseHash('#o=140').o, 100);
  assert.equal(parseHash('#o=0').o, 0);
  assert.equal(clampOpacity(-5), 0);
  assert.equal(clampOpacity(NaN), 50);
});

test('broken shapes are dropped and the rest kept', () => {
  const shapes = parseShapes('am1,2~cm1,2~al1,2~bm1,2_3,4~bl1,2_x,4~am91,0~bl5,6_7,8~zz');
  assert.deepEqual(shapes, [
    { map: 'a', kind: 'marker', points: [{ lat: 1, lon: 2 }] },
    { map: 'b', kind: 'line', points: [{ lat: 5, lon: 6 }, { lat: 7, lon: 8 }] },
  ]);
  assert.deepEqual(parseShapes(''), []);
  assert.deepEqual(parseShapes(null), []);
});

test('shapes are capped', () => {
  const many = Array.from({ length: MAX_SHAPES + 10 }, () => 'am1,2').join('~');
  assert.equal(parseShapes(many).length, MAX_SHAPES);
});

test('format then parse shapes is the same', () => {
  const shapes = [{ map: 'b', kind: 'line', points: [{ lat: -10.5, lon: 20.25 }, { lat: -11, lon: 21 }] }];
  assert.deepEqual(parseShapes(formatShapes(shapes)), shapes);
});

test('every style id has tiles, and the default comes first', () => {
  assert.deepEqual(Object.keys(LAYERS), [...LAYER_IDS]);
  assert.equal(LAYER_IDS[0], DEFAULT_STATE.la);
  for (const id of LAYER_IDS) assert.match(LAYERS[id].url, /^https:\/\/.+\{z\}/);
});
