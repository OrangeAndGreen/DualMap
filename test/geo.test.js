import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, pathLength, formatDistance, offset, place, translate, parseLatLon } from '../src/geo.js';

const NY = { lat: 40.7128, lon: -74.006 };
const MIAMI = { lat: 25.7617, lon: -80.1918 };
const near = (actual, expected, tolerance, what) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} not within ${tolerance} of ${expected}`);

test('distance matches a known one', () => {
  // New York to Miami is about 1,757 km.
  near(distance(NY, MIAMI) / 1000, 1757, 5, 'NY-Miami km');
  assert.equal(distance(NY, NY), 0);
});

test('path length adds the legs', () => {
  const a = { lat: 0, lon: 0 };
  const b = { lat: 0, lon: 1 };
  const c = { lat: 1, lon: 1 };
  near(pathLength([a, b, c]), distance(a, b) + distance(b, c), 1e-6, 'sum');
  assert.equal(pathLength([a]), 0);
  assert.equal(pathLength([]), 0);
});

test('distances read in both units', () => {
  assert.equal(formatDistance(20), '20 m · 66 ft');
  assert.equal(formatDistance(850), '850 m · 0.53 mi');
  assert.equal(formatDistance(1234), '1.23 km · 0.77 mi');
  assert.equal(formatDistance(42195), '42.2 km · 26.2 mi');
});

test('place undoes offset', () => {
  const p = { lat: 40.8, lon: -73.9 };
  const back = place(NY, offset(NY, p));
  near(back.lat, p.lat, 1e-9, 'lat');
  near(back.lon, p.lon, 1e-9, 'lon');
});

test('offset reads east and north', () => {
  const o = offset({ lat: 0, lon: 0 }, { lat: 0, lon: 1 });
  near(o.east, 111195, 10, 'one degree east at the equator');
  near(o.north, 0, 1e-9, 'north');
  assert.ok(offset({ lat: 0, lon: 179 }, { lat: 0, lon: -179 }).east > 0, 'across the date line is still east');
});

test('a carried shape keeps its true size', () => {
  // A 2 km east-west line in New York, carried to Miami, is still about 2 km.
  const start = place(NY, { east: -1000, north: 300 });
  const end = place(NY, { east: 1000, north: 300 });
  near(distance(start, end), 2000, 2, 'in NY');
  const s2 = translate(start, NY, MIAMI);
  const e2 = translate(end, NY, MIAMI);
  near(distance(s2, e2), 2000, 5, 'in Miami');
  // ...and keeps where it sits from the center.
  near(distance(MIAMI, s2), distance(NY, start), 5, 'distance from center');
});

test('carrying to the same center changes nothing', () => {
  const p = { lat: 40.75, lon: -73.98 };
  const q = translate(p, NY, NY);
  near(q.lat, p.lat, 1e-9, 'lat');
  near(q.lon, p.lon, 1e-9, 'lon');
});

test('typed coordinates are read, anything else is a place name', () => {
  assert.deepEqual(parseLatLon('40.7, -74'), { lat: 40.7, lon: -74 });
  assert.deepEqual(parseLatLon(' 40.7 -74.25 '), { lat: 40.7, lon: -74.25 });
  assert.deepEqual(parseLatLon('-33.86,151.21'), { lat: -33.86, lon: 151.21 });
  assert.equal(parseLatLon('Paris'), null);
  assert.equal(parseLatLon('95, 10'), null);
  assert.equal(parseLatLon('10, 200'), null);
  assert.equal(parseLatLon('10'), null);
  assert.equal(parseLatLon(''), null);
});
