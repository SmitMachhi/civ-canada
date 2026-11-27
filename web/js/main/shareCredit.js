// The share image's data credit: the publishers (sources.json) of what the image draws: the base
// map, the lens, the resources and each map layer drawn at the image's zoom (a static layer names
// its data file in `data`; that file's `sources` are credited).

// The base map's own files (world.json, cities.json) list no sources yet, so its ids are here:
// borders, relief, land cover, water and foreign land, and the city figures and points.
const BASE = ["statcan_boundaries", "etopo", "landcover_2020", "natural_earth", "census_profile",
  "cgndb"];

const drawnAt = (l, Rpx) => l.snapshot !== false && !!l.data && (!l.visible || l.visible())
  && Rpx >= (l.minRpx ?? 0) && Rpx < (l.maxRpx ?? Infinity);

/** Publisher names for an image drawn at hex radius Rpx (css px), in first-credited order. */
export function shareCredit(c, Rpx) {
  const { state, app } = c;
  const ids = [...BASE, state.lens?.source];
  if (state.showResources) {
    ids.push(...(c.resources?.sources || []));
  }
  for (const l of c.staticLayers.filter((x) => drawnAt(x, Rpx))) {
    ids.push(...(app.data[l.data]?.sources || []));
  }
  const byId = new Map((c.sources || []).map((s) => [s.id, s]));
  // "NOAA … (via ERDDAP)" → "NOAA …"; a publisher that extends one already named
  // ("Natural Resources Canada, Canada Centre for Remote Sensing") is left to it
  const names = [...new Set([...new Set(ids)].map((id) => byId.get(id)?.publisher)
    .filter(Boolean).map((p) => p.replace(/\s*\([^)]*\)$/, "")))];
  return names.filter((p) => !names.some((q) => q !== p && p.startsWith(q)));
}
