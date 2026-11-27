// Terrain textures: one world-anchored repeating pattern per texture family (grass strokes, canopy
// dapples, shrub dots, tundra mottling, rock speckle, frost-shattered fellfield, marsh streaks,
// snow), filled through one path per family.
import { COVER } from "../../../terrain.js";
import { FOREIGN } from "../../../world.js";
import { makePattern, wrapDraw, rng } from "../sprites.js";
import { paintFellfieldTexture } from "./barren.js";
import { isFieldCell } from "./fields.js";
import { FOREIGN_ALPHA, bakedAlpha, hexRunsPath } from "./fill.js";
import { TAU, blotches, speckle } from "./paint.js";

const TEX_SIZE = 200; // css px per pattern tile

const TEX_ALPHA = { far: 0.55, mid: 0.8, near: 1, close: 1 };

function texFamily(w, i) {
  const cv = w.cover[i], rel = w.relief[i];
  if (cv === COVER.ICE) {
    return "snow";
  }
  if (rel >= 2) {
    return rel === 3 || w.raw.elev[i] > 2600 ? "snowrock" : "rock";
  }
  switch (cv) {
    case COVER.DECIDUOUS: case COVER.EVERGREEN: case COVER.MIXED: return "canopy";
    case COVER.SCRUB: return "shrub";
    case COVER.TUNDRA: return "tundra";
    case COVER.WETLAND: return "marsh";
    case COVER.URBAN: return "grass";
    case COVER.BARREN: return "fellfield";
    case COVER.NONE: return w.raw.elev[i] > 1500 ? "rock" : "grass";
    default: return "grass";
  }
}

export function drawTextures(ctx, cells, w, s, dpr, lod, Rpx) {
  const owner = w.raw.owner;
  const groups = new Map(); // family key → cells
  for (const i of cells) {
    if (w.water[i] || isFieldCell(w, i, Rpx)) {
      continue; // fields are opaque: no texture under them
    }
    const key = texFamily(w, i) + (owner[i] === FOREIGN ? "|f" : "");
    let list = groups.get(key);
    if (!list) {
      groups.set(key, (list = []));
    }
    list.push(i);
  }
  // Pattern pixels are device pixels at the nearest power-of-two zoom, so brush strokes keep
  // roughly the same screen size at every zoom while staying anchored to the ground.
  const sb = 2 ** Math.round(Math.log2(s));
  const m = new DOMMatrix([1 / (sb * dpr), 0, 0, 1 / (sb * dpr), 0, 0]);
  const base = TEX_ALPHA[lod] ?? 1;
  for (const [key, list] of groups) {
    const [fam, f] = key.split("|");
    // The LOD opacity is baked into the tile (see bakedAlpha), so the common case fills at
    // globalAlpha 1.
    const paint = bakedAlpha(base, (g, size) => TEXTURES[fam](g, size));
    const pat = makePattern(ctx, `terrain-tex:${fam}@${base}`, TEX_SIZE, dpr, paint);
    pat.setTransform(m);
    ctx.globalAlpha = f ? FOREIGN_ALPHA : 1;
    ctx.fillStyle = pat;
    ctx.fill(hexRunsPath(w.grid, list));
  }
  ctx.globalAlpha = 1;
}

const TEXTURES = {
  grass(g, S) {
    const r = rng(11);
    blotches(g, S, r, 26, 10, 26, "rgba(255,250,210,.05)", "rgba(20,40,0,.05)");
    for (let k = 0; k < 260; k++) {
      const x = r() * S, y = r() * S, len = 3 + r() * 4, a = -1.1 + (r() - 0.5) * 0.7;
      g.strokeStyle = k % 2 ? "rgba(255,252,200,.13)" : "rgba(25,45,5,.13)";
      g.lineWidth = 0.9 + r() * 0.5;
      wrapDraw(S, (dx, dy) => {
        g.beginPath();
        g.moveTo(x + dx, y + dy);
        g.lineTo(x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len);
        g.stroke();
      });
    }
  },
  canopy(g, S) {
    const r = rng(23);
    blotches(g, S, r, 30, 8, 22, "rgba(200,230,120,.05)", "rgba(0,20,0,.07)");
    for (let k = 0; k < 170; k++) {
      const x = r() * S, y = r() * S, rr = 2 + r() * 3.5;
      wrapDraw(S, (dx, dy) => {
        g.beginPath();
        g.arc(x + dx, y + dy, rr, 0, TAU);
        g.fillStyle = "rgba(5,25,5,.13)";
        g.fill();
        g.beginPath();
        g.arc(x + dx - rr * 0.3, y + dy - rr * 0.35, rr * 0.55, 0, TAU);
        g.fillStyle = "rgba(220,240,150,.09)";
        g.fill();
      });
    }
  },
  rock(g, S) {
    const r = rng(41);
    blotches(g, S, r, 26, 8, 24, "rgba(255,250,235,.05)", "rgba(30,20,10,.06)");
    speckle(g, S, r, 320, "rgba(40,30,20,.17)", "rgba(255,250,235,.15)");
    for (let k = 0; k < 16; k++) {
      let x = r() * S, y = r() * S;
      const pts = [[x, y]];
      for (let n = 0; n < 4; n++) {
        pts.push([(x += (r() - 0.3) * 9), (y += (r() - 0.5) * 7)]);
      }
      wrapDraw(S, (dx, dy) => {
        g.beginPath();
        pts.forEach(([px, py], n) => (n ? g.lineTo(px + dx, py + dy) : g.moveTo(px + dx, py + dy)));
        g.strokeStyle = "rgba(35,25,15,.12)";
        g.lineWidth = 0.8;
        g.stroke();
      });
    }
  },
  snowrock(g, S) {
    TEXTURES.rock(g, S);
    const r = rng(43);
    blotches(g, S, r, 18, 10, 24, "rgba(255,255,255,.08)", "rgba(80,100,140,.05)");
  },
  marsh(g, S) {
    const r = rng(53);
    blotches(g, S, r, 30, 8, 22, "rgba(170,210,200,.06)", "rgba(10,35,20,.08)");
    for (let k = 0; k < 120; k++) {
      const x = r() * S, y = r() * S, len = 4 + r() * 9;
      g.strokeStyle = k % 3 ? "rgba(185,225,230,.12)" : "rgba(15,40,25,.14)";
      g.lineWidth = 1;
      wrapDraw(S, (dx, dy) => {
        g.beginPath();
        g.moveTo(x + dx, y + dy);
        g.lineTo(x + dx + len, y + dy);
        g.stroke();
      });
    }
  },
  // Shrubland: small dark bush dots with lit crowns over olive mottling and a few grass strokes.
  shrub(g, S) {
    const r = rng(47);
    blotches(g, S, r, 26, 8, 24, "rgba(226,230,170,.06)", "rgba(20,40,10,.07)");
    for (let k = 0; k < 190; k++) {
      const x = r() * S, y = r() * S, rr = 1.2 + r() * 1.8;
      wrapDraw(S, (dx, dy) => {
        g.beginPath();
        g.arc(x + dx + rr * 0.3, y + dy + rr * 0.3, rr, 0, TAU);
        g.fillStyle = "rgba(20,38,12,.16)";
        g.fill();
        g.beginPath();
        g.arc(x + dx - rr * 0.2, y + dy - rr * 0.25, rr * 0.55, 0, TAU);
        g.fillStyle = "rgba(205,225,140,.1)";
        g.fill();
      });
    }
    speckle(g, S, r, 120, "rgba(40,50,20,.14)", "rgba(235,235,200,.12)");
  },
  // Tundra: pale lichen and dark moss mottling, rusty dwarf-shrub patches, little hummocks.
  tundra(g, S) {
    const r = rng(71);
    blotches(g, S, r, 30, 8, 26, "rgba(236,232,196,.09)", "rgba(56,70,34,.09)");
    blotches(g, S, r, 16, 5, 14, "rgba(150,88,48,.08)", "rgba(200,178,116,.08)");
    for (let k = 0; k < 150; k++) {
      const x = r() * S, y = r() * S, rr = 1.3 + r() * 1.5;
      wrapDraw(S, (dx, dy) => {
        g.beginPath();
        g.ellipse(x + dx + 0.5, y + dy + 0.6, rr, rr * 0.7, 0, 0, TAU);
        g.fillStyle = "rgba(38,46,22,.15)";
        g.fill();
        g.beginPath();
        g.ellipse(x + dx - 0.3, y + dy - 0.4, rr * 0.7, rr * 0.45, 0, 0, TAU);
        g.fillStyle = "rgba(244,240,206,.12)";
        g.fill();
      });
    }
    speckle(g, S, r, 260, "rgba(48,58,28,.15)", "rgba(242,240,214,.17)");
  },
  fellfield: paintFellfieldTexture,
  snow(g, S) {
    const r = rng(61);
    blotches(g, S, r, 24, 10, 28, "rgba(255,255,255,.12)", "rgba(110,140,190,.07)");
    for (let k = 0; k < 60; k++) {
      const x = r() * S, y = r() * S, len = 8 + r() * 14;
      wrapDraw(S, (dx, dy) => {
        g.beginPath();
        g.moveTo(x + dx - len, y + dy);
        g.quadraticCurveTo(x + dx, y + dy - 3, x + dx + len, y + dy);
        g.strokeStyle = "rgba(120,150,195,.12)";
        g.lineWidth = 1.2;
        g.stroke();
      });
    }
  },
};
