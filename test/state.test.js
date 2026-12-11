import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, formatHash, clampZoom, DEFAULT_STATE } from '../src/state.js';

test('an empty hash gives the defaults', () => {
  assert.deepEqual(parseHash(''), { a: { ...DEFAULT_STATE.a }, b: { ...DEFAULT_STATE.b }, z: DEFAULT_STATE.z });
  assert.deepEqual(parseHash(undefined).z, DEFAULT_STATE.z);
});

test('a full hash reads back', () => {
  const s = parseHash('#a=51.5,-0.12&b=48.85,2.35&z=10');
  assert.deepEqual(s, { a: { lat: 51.5, lon: -0.12 }, b: { lat: 48.85, lon: 2.35 }, z: 10 });
});

test('format then parse is the same view', () => {
  const view = { a: { lat: 35.12345, lon: 139.5 }, b: { lat: -33.86, lon: 151.21 }, z: 7 };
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
