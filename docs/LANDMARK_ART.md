# Drawing a landmark

The list of landmarks is `pipeline/landmark_list.py` (the owner's editorial choice). Each row has
an art id; this page is how to draw one. Everything is Canvas 2D code, deterministic, no images.
Look at reference photos for shape and proportion only; never trace or ship them.

## Two kinds of piece
- **Site** (its own hex, e.g. Niagara Falls): `web/js/render/art/sites/<artId>.js` exports
  `paint<Name>(g, upx)`. It paints in unit coordinates on the wonder plinth: the plinth top is the
  ellipse centre (0, 0.36), rx 0.98, ry 0.34. Keep every stroke inside the stamp box x -1.2..1.2,
  y -1.45..1.1 (outside is clipped hard). Register it in `sites/landmarks.js` (`LANDMARK_ART`).
  It is drawn with `drawWonder(ctx, "iconic", x, y, size, {motif: artId})`: red plinth, white rim.
- **City signature** (on a city's own tile, e.g. the CN Tower): `render/art/city/<artId>.js`
  exports an object `{extent, reserved, ground, items, skyline}` (see `city/signature.js` for the
  contract and `parliamentHill.js`, `cnTower.js`, `chateauFrontenac.js` as examples). Register it
  in `city/signature.js` (`SIGNATURES`). Draw in km round the hex centre with the tile's `Painter`
  (`p.box`, `p.shadow`, `p.px(n)` for css-px floors) and the iso helpers in `city/iso.js`.

## Helpers to use
- Sites (`sites/paint.js`): `ink` (the dark outline; 0.8-1.1 px), `fillInk`, `poly`, `water`,
  `roundTree`, `groundShadow`; `sites/parks.js` `pine`; `sites/landmarkParts.js`:
  `fallingWater` + `streaks` + `mist` (waterfalls), `lighthouse`, `boulder` (granite),
  `boat`, `rockPeak` (snow-capped mountain). Add a shared shape there only when a second
  landmark needs it (Montmorency and Virginia Falls reuse the waterfall parts; Cape Spear and
  Cape Tryon reuse `lighthouse`).
- Signatures: `city/gothic.js` `hipRoof`, `onFace`, `lancet`; `city/turret.js` `turret`;
  `city/iso.js` `P` (palette: `P.copper`, `P.sandstone`, `P.plazaInner` ...), `foot`, `iso`, `up`.

## Style rules
- Light comes from the upper left: left faces lit, right faces shaded (`shade(c, -0.3)`), cast
  shadows to the lower right. Outline the main silhouettes with `ink`.
- Colours: the palette in `city/iso.js` and the existing site art; real colours of the place
  (copper green roofs, red lantern), slightly saturated, never neon. Sky is never painted.
- Detail by zoom: signatures read `p.detail` (0 mid, 1 near, 2 close); add windows, seams and
  bands only at `detail >= 1`. Sites are one sprite scaled to size: keep shapes big and few.
- Read at both sizes: in the gallery at large size AND at map size (hex radius 30 px). If it
  does not read at map size, make the silhouette bolder, not the detail finer.
- A signature stays under the city's name plate: tops out at about 0.74 R (the plate is lifted
  0.75 R). Use `skyline` (fraction of R) to lower the neighbouring towers so the piece shows.
- Inside `items(p, C)`, read `p.g` at draw time (each draw runs twice: a shadow pre-pass swaps it).

## Look at it
`uv run python -m pipeline serve`, open `/dev/art.html#landmarks`: every finished piece large and
at map size, then the rest as grey placeholders. Then find it on the real map (search its name)
with banners on and the Wonders switch on.

## Mistakes made on the first pieces
1. The CN Tower vanished into Toronto's towers at map size: too thin and the same colour. Fixed
   with css-px floors on its widths, a dark halo round the shaft and `skyline: 0.3`.
2. Niagara's river was drawn with an arched far edge and a glassy gradient: it read as a glass
   dome. Horizons stay straight (a flat far bank); curves go where the real shape curves.
3. Niagara's mist rose past y -1.45 and was cut off flat by the stamp box. Keep inside the box.
