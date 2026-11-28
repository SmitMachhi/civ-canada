// Peggy's Cove: the white lighthouse with its red lantern standing on the bare, rounded granite
// of the point, the Atlantic breaking white round the rocks.
import { boulder, lighthouse } from "./landmarkParts.js";
import { ink, water } from "./paint.js";

export function paintPeggysCove(g, upx) {
  water(g, upx, 0.12);
  surf(g, upx);
  // the granite: a big smooth back slab, the tower's ledge, small rounded stones in front
  boulder(g, upx, -0.3, 0.08, 0.66, 0.36, "#cbc3b6");
  boulder(g, upx, 0.42, 0.18, 0.48, 0.26, "#c2b9ac");
  lighthouse(g, upx, -0.08, 0.02, 1.02, 0.36, { lantern: "#c3342a" });
  boulder(g, upx, -0.7, 0.3, 0.24, 0.14, "#bfb6a8");
  boulder(g, upx, 0.12, 0.36, 0.22, 0.12, "#c8c0b4");
  boulder(g, upx, 0.66, 0.36, 0.18, 0.1, "#b8afa2");
}

/** White breakers along the foot of the rocks. */
function surf(g, upx) {
  g.beginPath();
  for (const [x, y, w] of [[-0.82, 0.38, 0.2], [-0.4, 0.44, 0.26], [0.36, 0.42, 0.24],
    [0.84, 0.3, 0.14]]) {
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w / 2, y - 0.07, x, y);
    g.quadraticCurveTo(x + w / 2, y - 0.07, x + w, y);
  }
  ink(g, upx, 1.6, "rgba(255,255,255,.9)");
}
