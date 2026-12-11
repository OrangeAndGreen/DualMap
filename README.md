# Dual Map

Two places side by side at one shared zoom, with the overlay of the two between them,
to see how their size and layout compare (New York against Miami, say). The web version
of ViggiPy's `geo/uitool_dual_map_viewer.py`.

- Drag either map to move it; zoom either one and both follow.
- The middle pane is the two maps laid over each other; its slider sets how much of B shows.
- Each map has a box to jump to a place (a name, looked up with OpenStreetMap's Nominatim, or
  `lat, lon`) and its own style: Streets, Topo, Satellite or Light. Jumping keeps the shared zoom.
- The buttons under the zoom draw markers and lines (click points; double-click or Enter
  finishes, Esc cancels). A line shows its length. Each drawing stays where it was drawn, and a
  dashed copy sits on the other map at the same place from that map's center **at true ground
  size**, so it can be a little smaller or bigger than the overlay suggests: at one zoom, Web
  Mercator draws places farther from the equator larger.
- The address keeps the view, styles, slider and drawings
  (`#a=lat,lon&b=lat,lon&z=zoom&la=&lb=&o=&d=`, the last four only when changed), so a link
  opens the same comparison.

Maps by [Leaflet](https://leafletjs.com) with tiles from [OpenStreetMap](https://www.openstreetmap.org/copyright),
[OpenTopoMap](https://opentopomap.org), Esri World Imagery and [CARTO](https://carto.com/attributions).

`npm start` serves `src/` at http://localhost:8040; `npm test` runs the tests. Every push
to `master` publishes `src/` to GitHub Pages (`.github/workflows/pages.yml`).
