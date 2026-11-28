// The trailer's frame renderer: each frame is the active shots' map views (stage.render, drawn
// supersampled), their overlays, and the transition between shots.
//
// All layout lives in a logical 1920×1080 frame (W × H: caption positions, font sizes, the camera
// framing in css px at stage.dpr). The output is that frame drawn at `px` times the pixels (1 for
// 1920×1080, 2 for 3840×2160): every canvas context is scaled by px, and the map is rendered at
// stage.dpr × px × ss. So a bigger output has the same composition with more detail, not more map.
//
//   createFrames(stage, sb, {px, ss}) → F;  renderFrame(F, i) → F.frameCv;  motion(F, a, b)
//   releaseFrames(F) frees the canvases.
import { activeShots, W, H } from "./storyboard.js";
import { smooth, easeOut } from "./overlays.js";

const mk = (w,
    h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

/** px: output pixels per logical pixel; ss: supersampling of the map render (the map canvas is
 *  px × ss times the logical frame and is scaled down into the frame). */
export function createFrames(stage, sb, { px, ss }) {
  const frameCv = mk(W * px, H * px);
  const bufs = [0, 1, 2].map(() => mk(W * px, H * px));
  return { stage, sb, px, SS: ss, hi: mk(W * px * ss, H * px * ss), bufs, frameCv,
      fctx: frameCv.getContext("2d") };
}

export function releaseFrames(F) {
  for (const c of [F.frameCv, F.hi, ...F.bufs]) {
    c.width = c.height = 0;
  }
}

// Every context is drawn in logical units: scaled by px.
const toLogical = (ctx, px) => {
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.globalAlpha = 1;
};

function drawView(F, ctx, view, alpha) {
  const cam = F.stage.render(F.hi, { ...view, dpr: F.stage.dpr * F.px * F.SS });
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(F.hi, 0, 0, W, H);
  ctx.restore();
  return cam;
}

function composeShot(F, shot, sec, buf) {
  const ctx = buf.getContext("2d");
  toLogical(ctx, F.px);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  let cam = null;
  for (const l of shot.render(sec)) {
    const c = drawView(F, ctx, l.view, l.alpha ?? 1);
    cam ??= c;
  }
  const kx = W / cam.w, ky = H / cam.h;
  const frame = {
    cam,
    toScreen: (x, y) => [((x - cam.x) * cam.scale + cam.w / 2) * kx,
      ((y - cam.y) * cam.scale + cam.h / 2) * ky],
  };
  ctx.save();
  shot.overlay?.(ctx, sec, frame);
  ctx.restore();
}

/** Draw src scaled by s about the centre, with a radial zoom blur of strength b (0..1). */
function zoomBlur(ctx, src, s, b) {
  const draw = (k, a) => {
    ctx.globalAlpha = a;
    ctx.drawImage(src, (W - W * k) / 2, (H - H * k) / 2, W * k, H * k);
  };
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  draw(s, 1);
  for (let i = 1; i <= 4 && b > 0.02; i++) {
    draw(s * (1 + 0.022 * i * b), 0.3 * b);
  }
  ctx.restore();
}

// dip to dark: the old shot darkens over the first half, the new one rises out of it over the
// second
function dip(F, act, top) {
  const old = act[act.length - 2];
  const first = top.alpha < 0.5;
  const a = first ? old : top;
  composeShot(F, a.shot, a.sec, F.bufs[0]);
  F.fctx.drawImage(F.bufs[0], 0, 0, W, H);
  // symmetric: as long out as in
  const dark = first ? smooth(top.alpha * 2) : 1 - smooth((top.alpha - 0.5) * 2);
  F.fctx.fillStyle = `rgba(4,7,12,${0.92 * dark})`;
  F.fctx.fillRect(0, 0, W, H);
}

// zoom-through cut: the old shot rushes towards the viewer (zoom blur + a little light), hard cut,
// and the new one settles from 110% with the blur and light falling away. No double exposure.
function punch(F, act, top) {
  const old = act[act.length - 2];
  const u = top.alpha, M = 0.4;
  const e = u < M ? (u / M) ** 2 : 1 - easeOut((u - M) / (1 - M));
  const a = u < M ? old : top;
  composeShot(F, a.shot, a.sec, F.bufs[0]);
  zoomBlur(F.fctx, F.bufs[0], 1 + (u < M ? 0.16 : 0.1) * e, e);
  F.fctx.fillStyle = `rgba(255,244,222,${0.18 * e})`;
  F.fctx.fillRect(0, 0, W, H);
}

export function renderFrame(F, i) {
  const { fctx, sb } = F;
  const t = i / sb.fps;
  toLogical(fctx, F.px);
  fctx.fillStyle = "#000";
  fctx.fillRect(0, 0, W, H);
  const act = activeShots(sb, t);
  const top = act[act.length - 1];
  const trans = act.length > 1 && top.alpha < 1 ? top.shot.trans : null;
  if (trans === "dip") {
    dip(F, act, top);
  } else if (trans === "punch") {
    punch(F, act, top);
  } else {
    act.forEach((a, k) => {
      composeShot(F, a.shot, a.sec, F.bufs[k]);
      fctx.globalAlpha = a.alpha;
      fctx.drawImage(F.bufs[k], 0, 0, W, H);
    });
  }
  fctx.globalAlpha = 1;
  // the opening rises from half-dark (frame 0 already shows the map and the title coming in)
  const fadeIn = 0.5 * (1 - smooth(t / 0.7));
  if (fadeIn > 0) {
    fctx.fillStyle = `rgba(0,0,0,${fadeIn})`;
    fctx.fillRect(0, 0, W, H);
  }
  return F.frameCv;
}

/** Dev check for motion design: render frames a..b and return "i mean diff" per frame (luma
 *  sampled every 20 logical px, the same grid as the AVFoundation check), so jolts at shot
 *  boundaries show up without encoding. */
export function motion(F, a, b) {
  let prev = null;
  const rows = [];
  for (let i = a; i <= b; i++) {
    renderFrame(F, i);
    const { px: k } = F;
    const px = F.fctx.getImageData(0, 0, W * k, H * k).data;
    const cur = [];
    for (let y = 10; y < H; y += 20) {
      for (let x = 10; x < W; x += 20) {
        const o = (y * k * W * k + x * k) * 4;
        cur.push(0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]);
      }
    }
    const mean = cur.reduce((s, v) => s + v, 0) / cur.length;
    const d = prev ? cur.reduce((s, v, k) => s + Math.abs(v - prev[k]), 0) / cur.length : 0;
    rows.push(`${i} ${mean.toFixed(1)} ${d.toFixed(2)}`);
    prev = cur;
  }
  return rows.join("\n");
}
