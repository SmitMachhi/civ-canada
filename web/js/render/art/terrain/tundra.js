// Tundra ground: lichen, moss and dwarf-shrub patches, thaw ponds, hummocks and, up close, the
// ice-wedge polygons of patterned ground and specks of lichen.
import { rng } from "../sprites.js";
import { TAU, blobPath, hexClip } from "./paint.js";

/**
 * Tundra underlay for a flat tundra hex. lod: "mid" (patches and ponds), "near" (+ hummocks) or
 * "close" (+ polygons, more and smaller hummocks, lichen specks). Hex-clipped.
 */
export function paintTundra(g, upx, v, lod) {
  const r = rng(v * 727 + 29);
  const px = 1 / upx;
  hexClip(g, 0.96);
  const patches = [
    "rgba(236,232,196,.32)", "rgba(58,84,40,.3)", "rgba(156,90,50,.24)", "rgba(200,186,118,.26)",
  ];
  for (let k = 0; k < 9; k++) {
    blobPath(g, (r() - 0.5) * 1.5, (r() - 0.5) * 1.6, 0.12 + r() * 0.16, 0.08 + r() * 0.08, r);
    g.fillStyle = patches[k % patches.length];
    g.fill();
  }
  if (lod === "close") {
    polygons(g, r, px);
  }
  // Thaw ponds share one long axis per hex, like the oriented lakes of the Arctic lowlands. Their
  // own seed keeps them in place from one zoom tier to the next.
  const q = rng(v * 733 + 3);
  const axis = (q() - 0.5) * 0.8;
  for (let k = 0, n = 2 + Math.floor(q() * 3); k < n; k++) {
    const x = (q() - 0.5) * 1.1, y = (q() - 0.5) * 1.2;
    pond(g, x, y, 0.09 + q() * 0.1, 0.04 + q() * 0.04, axis, px);
  }
  if (lod !== "mid") {
    hummocks(g, r, px, lod === "close" ? 60 : 30, lod === "close" ? 0.7 : 1);
  }
  if (lod === "close") {
    specks(g, r, px);
  }
  // Feather toward the hex edge, so neighbouring tundra hexes blend instead of showing the grid.
  g.globalCompositeOperation = "destination-in";
  const fe = g.createRadialGradient(0, 0, 0.55, 0, 0, 0.98);
  fe.addColorStop(0, "rgba(0,0,0,1)");
  fe.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = fe;
  g.fillRect(-1, -1.1, 2, 2.2);
  g.globalCompositeOperation = "source-over";
}

/** A thaw pond: sedge rim, dark water lighter toward the shore, a sky glint. */
function pond(g, x, y, rx, ry, a, px) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.ellipse(0, 0, rx + Math.max(px * 2, 0.015), ry + Math.max(px * 2, 0.015), 0, 0, TAU);
  g.fillStyle = "rgba(150,160,104,.6)";
  g.fill();
  const gr = g.createLinearGradient(0, -ry, 0, ry);
  gr.addColorStop(0, "#2f5566");
  gr.addColorStop(1, "#4f7f8c");
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, TAU);
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = "rgba(230,245,250,.7)";
  g.lineWidth = Math.max(px, 0.008);
  g.beginPath();
  g.moveTo(-rx * 0.45, -ry * 0.3);
  g.lineTo(rx * 0.1, -ry * 0.3);
  g.stroke();
  g.restore();
}

/** Low earth hummocks: a shadowed foot, an olive body and a lit top, scaled by f. */
function hummocks(g, r, px, n, f) {
  const bodies = ["#7f8a4e", "#6a7a40", "#9a8452", "#5f7040"];
  for (let k = 0; k < n; k++) {
    const x = (r() - 0.5) * 1.6, y = (r() - 0.5) * 1.7, s = (0.03 + r() * 0.03) * f;
    g.fillStyle = "rgba(30,36,18,.42)";
    g.beginPath();
    g.ellipse(x + s * 0.35, y + s * 0.3, s * 1.1, s * 0.6, 0, 0, TAU);
    g.fill();
    g.fillStyle = bodies[k % bodies.length];
    g.beginPath();
    g.ellipse(x, y, s, s * 0.62, 0, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(240,236,200,.45)";
    g.beginPath();
    g.ellipse(x - s * 0.3, y - s * 0.22, s * 0.45, s * 0.25, 0, 0, TAU);
    g.fill();
  }
}

/** Patterned ground: a faint net of ice-wedge troughs on a jittered lattice. */
function polygons(g, r, px) {
  const step = 0.2, pts = [];
  for (let y = -1.1; y <= 1.1; y += step) {
    const row = [];
    for (let x = -1.0; x <= 1.0; x += step) {
      row.push([x + (r() - 0.5) * step * 0.5, y + (r() - 0.5) * step * 0.5]);
    }
    pts.push(row);
  }
  g.lineWidth = Math.max(px, 0.006);
  for (const [col, off] of [["rgba(246,242,214,.14)", -px], ["rgba(48,56,30,.18)", 0]]) {
    g.strokeStyle = col;
    g.beginPath();
    pts.forEach((row, j) => row.forEach(([x, y], i) => {
      const right = row[i + 1], down = pts[j + 1]?.[i];
      for (const q of [right, down]) {
        if (!q) {
          continue;
        }
        g.moveTo(x, y + off);
        g.lineTo(q[0], q[1] + off);
      }
    }));
    g.stroke();
  }
}

/** Specks of lichen (pale), moss (dark) and autumn-red dwarf birch. */
function specks(g, r, px) {
  const cols = ["#e6e3c6", "#cdd39c", "#4f6a34", "#b06a40"];
  const s = Math.max(px * 1.2, 0.008);
  for (let k = 0; k < 90; k++) {
    g.fillStyle = cols[k % cols.length];
    g.beginPath();
    g.arc((r() - 0.5) * 1.6, (r() - 0.5) * 1.7, s, 0, TAU);
    g.fill();
  }
}
