# Drawing a landmark

Which landmarks exist is `pipeline/landmark_list.py` (the owner's editorial list); each row has an
art id. Canvas 2D code only: deterministic, no images or SVG files; photos for shape only. The
five first pieces (CN Tower, Château Frontenac, Niagara Falls, Lake Louise, Peggy's Cove)
are drafts that show the structure; the three sites are drawn front-on and must be redrawn in the
angled view below.

## Two kinds of piece
| | Site (own hex, e.g. `niagaraFalls`) | City signature (city tile, e.g. `cnTower`) |
|---|---|---|
| File | `web/js/render/art/sites/<artId>.js` exporting `paint<Name>(g, upx)` | `web/js/render/art/city/<artId>.js` exporting an object |
| Register | add to `LANDMARK_ART` in `sites/landmarks.js` | add to `SIGNATURES` in `city/signature.js` |
| Units | unit box; 1 unit = half the glyph width | km; the hex radius R is 25 km |
| Anchor | (0, 0) is the hex point; the plinth top is the ellipse centre (0, 0.36), rx 0.98, ry 0.34 | (0, 0) is the hex centre |
| Bounds | x -1.2..1.2, y -1.45..1.1 (clipped hard outside) | x ±1.0 R, y -1.55 R..+1.0 R; keep the top under -0.74 R (the city's name plate starts at 0.75 R) |
| Map size | glyph width `clamp(Rpx * 1.3, 15, 88)` css px (`ext/layers/siteRules.js`), so 1 unit is about 20-44 px | the tile at the map's zoom; `p.px(n)` turns css px into km for minimum widths |
| Gallery | large: hex radius 96 px (1 unit about 91 px); map size: hex radius 30 px | same two sizes |
| One stroke | `upx` = device px per unit: a 1 px line is `1 / upx` | `p.px(1)` |

A signature object is `{extent(R, Rpx) → C, reserved(u, v, L, C), ground(p, C), items(p, C),
skyline}`: see the comment in `city/signature.js` and the three examples. `items` returns
`[{y, draw()}]` sorted with the city's buildings by `y`; inside `draw` read `p.g` at call time
(each draw runs twice: a shadow pre-pass swaps the context). `skyline` caps the neighbouring
towers (fraction of R) so the piece stands out.

## The angled view (do not draw front-on)
All map art is drawn in one angled (isometric) view: the ground recedes up-left and up-right,
heights go straight up the screen.
- City signatures: ground point (u, v) km → screen with `iso(u, v)` from `city/iso.js`
  (`[(u - v) * 0.866, (u + v) * 0.5]`); box footprints with `foot(x, y, a, b)`; walls and lit
  tops with `p.box(F, z0, h, colour)`; roofs with `hipRoof` (`city/gothic.js`). Parliament Hill
  (`centreBlock.js`) is the model.
- Sites: lay every ground shape (lake, river, rock base, building footprint) on the plinth top
  with `plinthIso(u, v)` and `plinthFoot(u, v, a, b)` from `sites/landmarkParts.js` (u, v in
  -0.7..0.7, the same axes as the city's `iso`), then raise heights straight up (`y - h`). A
  lake is a shape in (u, v), not an ellipse across the front; a building is a footprint with
  two visible walls (left lit, right shaded) and a roof, not a flat rectangle. Mountains and
  falls behind the plinth may rise above it, but their foot sits on the plinth's back edge.

## Light, ink and colour
- Light from the upper left: left faces lit, right faces darker (`shade(c, -0.3)` from
  `color.js`), cast shadows toward the lower right (`p.shadow(F, h)` on city tiles; sites have
  the plinth's own shadow).
- Ink: sites outline main silhouettes with `ink(g, upx, w)` / `fillInk(g, upx, fill, w)` from
  `sites/paint.js`, w 0.8-1.1 (px). City pieces outline with `p.box` (automatic at detail >= 1).
- Colours: the palette in `city/iso.js` `P` (`P.copper`, `P.sandstone`, `P.plazaInner`, ...)
  and the colours already used in `sites/*.js`; the real colours of the place, never neon; no
  sky. The plinth is fixed: red with a white rim (`WONDER_KINDS.iconic`).
- Detail: signatures add windows, seams and bands only at `p.detail >= 1`. A site is one sprite
  scaled to size: few, bold shapes that still read at 30 px.

## Shared helpers
`sites/paint.js`: `ink`, `fillInk`, `poly`, `water`, `roundTree`, `groundShadow`.
`sites/parks.js`: `pine`. `sites/landmarkParts.js`: `plinthIso`, `plinthFoot`, `fallingWater`,
`streaks`, `mist`, `lighthouse`, `boulder`, `boat`, `rockPeak` (add a shape here only when a
second landmark needs it). `city/turret.js`: `turret`. `city/gothic.js`: `hipRoof`, `onFace`.

## Look at it and export it
`uv run python -m pipeline serve --port <port>`, open `/dev/art.html#landmarks`: every finished
piece large and at map size, then every other listed landmark as a grey named placeholder. Then
search its name on the map (`/`) with the Wonders switch on. To save the gallery as images, read
the canvases (Page.captureScreenshot hangs for a background tab):

```python
import base64, time
js("location.href='http://127.0.0.1:<port>/dev/art.html'")
time.sleep(5)
urls = js("[...document.querySelectorAll('#landmarks canvas')].map(c => c.toDataURL('image/png'))")
for i, u in enumerate(urls):
    open(rf"E:\Civ-canada\out\<folder>\landmarks{i}.png", "wb").write(base64.b64decode(u[22:]))
```
(Canvas 0 is the large row, 1 the map-size row, 2 the placeholders; `u[22:]` drops the
`data:image/png;base64,` prefix.)

## Mistakes made on the first pieces
1. The CN Tower vanished into Toronto's towers at map size: fixed with css-px width floors,
   a dark halo round the shaft and `skyline: 0.3`.
2. Niagara's river had an arched far edge and a glassy gradient: it read as a glass dome.
3. The three sites were drawn front-on, flat on the plinth: use `plinthIso` instead.
