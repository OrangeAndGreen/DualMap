# Dual Map

Two places side by side at one shared zoom, with the overlay of the two between them,
to see how their size and layout compare (New York against Miami, say). The web version
of ViggiPy's `geo/uitool_dual_map_viewer.py`.

- Drag either map to move it; zoom either one and both follow.
- The middle pane is the two maps laid over each other at half opacity.
- The address keeps the view (`#a=lat,lon&b=lat,lon&z=zoom`), so a link opens the same comparison.

Maps by [Leaflet](https://leafletjs.com) with [OpenStreetMap](https://www.openstreetmap.org/copyright) tiles.

`npm start` serves `src/` at http://localhost:8040; `npm test` runs the tests. Every push
to `master` publishes `src/` to GitHub Pages (`.github/workflows/pages.yml`).
