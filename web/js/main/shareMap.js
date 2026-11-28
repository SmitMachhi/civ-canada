// Share: the current view (minus panels) rendered into an offscreen canvas for the share image,
// and the Share popover's wiring.
import { Camera } from "../camera.js";
import { drawStatic, drawOverlay, OCEAN_BG } from "../render/map.js";
import { drawBanners } from "../render/banners.js";
import { formatLensValue, lensValueAt } from "../ui/lenses.js";
import { initShare } from "../app/share.js";
import { visibleArea } from "./framing.js";
import { provinceName } from "./selection.js";
import { shareCredit } from "./shareCredit.js";

// A camera for a W x H image of the view: laid out at about the on-screen size and rendered at a
// higher pixel ratio k, so banners and labels keep the proportions they have on screen instead of
// shrinking on a 1600 px canvas.
function shareCamera(c, W, H) {
  const { cam, world } = c;
  const a = visibleArea(c);
  const [cx, cy] = cam.toWorld((a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2);
  const vw = (a.x1 - a.x0) / cam.scale, vh = (a.y1 - a.y0) / cam.scale;
  const k = Math.min(2, Math.max(1, W / Math.max(1, a.x1 - a.x0)));
  const cssW = W / k, cssH = H / k;
  const snap = new Camera(world.width, world.height);
  snap.resize(cssW, cssH);
  snap.minScale = 1e-6;
  snap.maxScale = 1e6;
  // The image (about 2:1) is wider than most screens. "Contain" framing would pad it with wide
  // bands of off-world fog, "cover" would crop a lot of the view: zoom in from contain until the
  // frame is no wider than the world plus a little (the whole country still fits at home; the
  // vignette sinks the rest into deep water), but never past cover.
  const sContain = Math.min(cssW / vw, cssH / vh), sCover = Math.max(cssW / vw, cssH / vh);
  // ...and, zoomed out, keep the whole height of the land (with the northern banners) in frame.
  const sNoFog = Math.min(cssW / (world.width * 1.2), (cssH - 16) / (c.landBox.y1 - c.landBox.y0));
  snap.scale = Math.min(sCover, Math.max(sContain, sNoFog));
  // Keep the frame (nearly) inside the world rectangle: it may overhang by a tenth of its size,
  // which the vignette turns into open water, so a coastal selection is not shoved against the
  // image edge.
  const fw = cssW / snap.scale, fh = cssH / snap.scale;
  const inside = (p, f, size) => {
    const m = f * 0.1;
    return f >= size + 2 * m ? size / 2 : Math.min(size - f / 2 + m, Math.max(f / 2 - m, p));
  };
  snap.x = inside(cx, fw, world.width);
  snap.y = inside(cy - 14 / snap.scale, fh, world.height); // nudged up: banners stand above cities
  return { snap, k, cssW, cssH };
}

// Map first, then a vignette that sinks any off-world fog at the frame edges into deep water,
// then banners.
function renderShareMap(c, target, W, H) {
  const { w, state, nation, app } = c;
  const { snap, k, cssW, cssH } = shareCamera(c, W, H);
  const shot = { ...state, hoverCell: -1 };
  const g = target.getContext("2d");
  g.fillStyle = OCEAN_BG;
  g.fillRect(0, 0, W, H);
  const s = snap.scale;
  c.shareRpx = w.grid.R * s; // the credit names what is drawn at this zoom
  const layers = c.staticLayers.filter((l) => l.snapshot !== false);
  if (typeof c.snapshot?.renderToCanvas === "function") {
    c.snapshot.renderToCanvas(target, snap, w, shot, nation, {
      banners: false, dpr: k, scale: s, x: snap.x, y: snap.y, app,
      overlays: c.overlays.filter((o) => o.snapshot && (o.z ?? 0) < 100), staticLayers: layers,
    });
  } else {
    const v = snap.view();
    drawStatic(g, { x0: v.x0, y0: v.y0, x1: v.x1, y1: v.y1, s, dpr: k, cssW, cssH }, w, {
      lens: state.lens, showResources: state.showResources, layers, app, snapshot: true,
    });
    g.setTransform(k * s, 0, 0, k * s, k * (cssW / 2 - snap.x * s), k * (cssH / 2 - snap.y * s));
    drawOverlay(g, snap, w, shot, 0);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  shareVignette(c, g, W, H, snap, k);
  g.setTransform(k, 0, 0, k, 0, 0);
  drawBanners(g, snap, w, shot, nation.yields, nation);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return true;
}

// Edge treatment for the share image (device px). Where the frame reaches past the world
// rectangle, the flat off-world fog fades into deep water; elsewhere a light vignette frames it.
function shareVignette(c, g, W, H, snap, k) {
  const deep = (a) => `rgba(9,24,42,${a})`;
  const [wx0, wy0] = snap.toScreen(0, 0).map((v) => v * k);
  const [wx1, wy1] = snap.toScreen(c.world.width, c.world.height).map((v) => v * k);
  const fade = 70; // px the fade reaches into the world
  const band = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, deep(0.92));
    gr.addColorStop(1, deep(0));
    g.fillStyle = gr;
    g.fillRect(rx, ry, rw, rh);
  };
  if (wx0 > -fade) {
    band(0, 0, wx0 + fade, 0, 0, 0, Math.max(0, wx0 + fade), H);
  }
  if (wx1 < W + fade) {
    band(W, 0, wx1 - fade, 0, wx1 - fade, 0, W - (wx1 - fade), H);
  }
  if (wy0 > -fade) {
    band(0, 0, 0, wy0 + fade, 0, 0, W, Math.max(0, wy0 + fade));
  }
  if (wy1 < H + fade) {
    band(0, H, 0, wy1 - fade, 0, wy1 - fade, W, H - (wy1 - fade));
  }
  const r = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.55,
    W / 2, H / 2, Math.hypot(W, H) / 2);
  r.addColorStop(0, deep(0));
  r.addColorStop(1, deep(0.38));
  g.fillStyle = r;
  g.fillRect(0, 0, W, H);
}

const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

function shareSelection(c) {
  const { state } = c;
  if (state.selectedCity) {
    return { kind: "city", name: state.selectedCity.name };
  }
  if (state.selectedProvince != null) {
    return {
      kind: "province", name: provinceName(c, state.selectedProvince),
      territory: !!c.provinces?.[state.selectedProvince]?.territory,
    };
  }
  return null;
}

export function initShareMap(c) {
  const { state } = c;
  c.shareInfo = () => ({
    renderMap: (target, W, H) => renderShareMap(c, target, W, H),
    lens: state.lens,
    formatValue: (lens, t) => formatLensValue(lens, lensValueAt(lens, t)),
    credit: () => shareCredit(c, c.shareRpx),
    selection: shareSelection(c),
  });
  c.share = initShare({
    button: document.getElementById("btn-share"),
    getInfo: c.shareInfo,
    beforeCopy: () => c.url.flush(),
    fileName: () => {
      const sel = c.shareInfo().selection;
      return `canada-${state.lens?.id || "terrain"}${sel ? "-" + slug(sel.name) : ""}.png`;
    },
    onToast: c.toast,
  });
}
