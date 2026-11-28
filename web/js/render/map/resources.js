// Resource icons on the static map (screen space): sizes, the zoomed-out overview, filters, the
// screen-space declutter and the "+n" badges.
import { css, smoothstep } from "../../color.js";
import { drawIcon, hasIcon } from "../../icons.js";
import { overviewItems } from "./resourceOverview.js";

export const RESOURCE_MIN_RPX = 11; // below this only each province's headline sites show
const RESOURCE_OVERVIEW_MIN_RPX = 2.5; // nothing at all below this
// Slots inside a hex (in R units) for 1, 2 and 3 icons; city cells push them off the skyline.
const RES_SLOTS = {
  free: [[[0, 0.08]], [[-0.36, 0.12], [0.36, 0.12]], [[-0.4, 0.22], [0.4, 0.22], [0, -0.34]]],
  city: [[[0.46, 0.4]], [[0.46, 0.4], [-0.46, 0.4]], [[0.46, 0.4], [-0.46, 0.4], [0, 0.66]]],
};

/** Icon diameter (css px) for a resource at this zoom; very large sites get a boost. */
export function resourceIconSize(Rpx, norm = 0) {
  if (Rpx < RESOURCE_MIN_RPX) {
    return 11 + 3 * smoothstep(RESOURCE_OVERVIEW_MIN_RPX, RESOURCE_MIN_RPX, Rpx)
      + 3 * smoothstep(0.6, 1, norm);
  }
  const base = Math.max(16, Math.min(24, 16 + (Rpx - RESOURCE_MIN_RPX) * 0.2));
  return base + 5 * smoothstep(0.45, 1, norm);
}

/** A predicate for app.state.resourceFilter ({types?: Set<typeId>, minValue?: number}), or null. */
export function resourcePredicate(f) {
  if (!f || (!f.types && !(f.minValue > 0))) {
    return null;
  }
  return (it) => (!f.types || f.types.has(it.type))
    && (!(f.minValue > 0) || (Number.isFinite(it.value) && it.value >= f.minValue));
}
/** A string that changes whenever the filter's effect changes (for cache keys). */
export function resourceFilterSig(f) {
  if (!f) {
    return "";
  }
  return `${f.types ? [...f.types].sort().join(",") : "*"}|${f.minValue ?? ""}`;
}

// Visible cells with resources, best first (the first item of each list is that cell's best), so
// the most important sites win the screen-space declutter.
function resourceCells(w, r0, r1, c0, c1, overview, filter) {
  const { grid } = w;
  const { typeById, byCell, norm } = w.resources;
  const cells = [];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * grid.cols + c;
      if (overview) {
        const it = overview.get(i);
        if (it) {
          cells.push([i, [it]]);
        }
        continue;
      }
      let list = byCell.get(i);
      if (list && filter) {
        list = list.filter(filter);
      }
      if (list && list.length) {
        cells.push([i, list]);
      }
    }
  }
  const prio = overview ? (it) => -(norm?.get(it) ?? 0)
    : (it) => typeById.get(it.type).cat * 2 - (norm?.get(it) ?? 0);
  cells.sort((a, b) => prio(a[1][0]) - prio(b[1][0]));
  return cells;
}

/** How many icons one cell may show: one in the overview or when small, up to three zoomed in. */
function iconsPerCell(overview, Rpx) {
  if (overview || Rpx < 26) {
    return 1;
  }
  return Rpx < 42 ? 2 : 3;
}

/** Icon slots (hex-radius offsets) for n icons in cell i: the centre alone in the overview. */
function cellSlots(w, i, n, overview) {
  if (overview) {
    return [[0, 0]];
  }
  const where = w.cityByCell.has(i) ? "city" : "free";
  return RES_SLOTS[where][n - 1];
}

// Where each icon goes (screen css px): zoomed out, icons keep clear of each other (fewer, more
// important ones); zoomed in they may touch. Returns the draws and the "+n" badges.
function placeResources(vp, w, cells, Rpx, overview) {
  const { grid } = w;
  const R = grid.R;
  const { norm } = w.resources;
  const perCell = iconsPerCell(overview, Rpx);
  const badges = !overview && Rpx >= 24;
  const toS = (x, y) => [(x - vp.x0) * vp.s, (y - vp.y0) * vp.s];
  const placed = []; // [x, y, r]
  const gap = overview ? 1.6 ** 2 : (1.3 - 0.45 * smoothstep(13, 30, Rpx)) ** 2;
  const free = (x, y, r) => placed.every(([px, py, pr]) => {
    return (px - x) ** 2 + (py - y) ** 2 > (pr + r) ** 2 * gap;
  });
  const draws = [], extras = [];
  for (const [i, list] of cells) {
    const n = Math.min(perCell, list.length);
    const slots = cellSlots(w, i, n, overview);
    let shown = 0, last = null;
    for (let k = 0; k < n; k++) {
      const it = list[k];
      const size = resourceIconSize(Rpx, norm?.get(it) ?? 0);
      const [sx, sy] = toS(grid.cx(i) + slots[k][0] * R, grid.cy(i) + slots[k][1] * R);
      if (!free(sx, sy, size / 2)) {
        continue;
      }
      placed.push([sx, sy, size / 2]);
      draws.push({ it, sx, sy, size, dim: w.dim && w.dim[i] });
      shown++;
      last = [sx, sy, size];
    }
    if (badges && last && list.length > shown) {
      extras.push([last, list.length - shown]);
    }
  }
  return { draws, extras };
}

export function drawResources(ctx, vp, w, r0, r1, c0, c1, Rpx, filterSpec = null) {
  if (Rpx < RESOURCE_OVERVIEW_MIN_RPX) {
    return [];
  }
  const filter = resourcePredicate(filterSpec);
  const overview = Rpx < RESOURCE_MIN_RPX
    ? overviewItems(w, filter, resourceFilterSig(filterSpec)) : null;
  const cells = resourceCells(w, r0, r1, c0, c1, overview, filter);
  const { draws, extras } = placeResources(vp, w, cells, Rpx, overview);
  drawIcons(ctx, w, draws);
  drawBadges(ctx, extras);
  // Where each icon landed, in km (so hit tests and highlight rings survive pans of the cache).
  return draws.map((d) => ({
    item: d.it, x: vp.x0 + d.sx / vp.s, y: vp.y0 + d.sy / vp.s, r: d.size / 2,
  }));
}

// Lowest priority first so the important ones sit on top where they touch.
function drawIcons(ctx, w, draws) {
  const { typeById, norm } = w.resources;
  for (let k = draws.length - 1; k >= 0; k--) {
    const { it, sx, sy, size, dim } = draws[k];
    const t = typeById.get(it.type);
    if (dim) {
      ctx.globalAlpha = 0.45;
    }
    // medallions carry their own soft cast shadow; the value-pip ring shows the site's size
    // within its type
    const id = t.icon || `r-${t.id}`;
    const pips = Math.max(1, Math.round((norm?.get(it) ?? 0) * 5));
    if (!hasIcon(id) || !drawIcon(ctx, id, sx, sy, size, { bg: t.color || "#24384f", pips })) {
      ctx.beginPath();
      ctx.arc(sx, sy, size / 2, 0, Math.PI * 2);
      ctx.fillStyle = css(t.rgb);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#c9a45c";
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawBadges(ctx, extras) {
  ctx.font = "700 9px -apple-system, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [[sx, sy, size], n] of extras) {
    const text = `+${n}`;
    const bw = Math.max(14, ctx.measureText(text).width + 7), bh = 12;
    const bx = sx + size * 0.32, by = sy - size * 0.5 - 1;
    pill(ctx, bx, by, bw, bh);
    ctx.fillStyle = "rgba(18,14,8,.92)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#c9a45c";
    ctx.stroke();
    ctx.fillStyle = "#f6e7bf";
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
  }
}

function pill(ctx, x, y, w, h) {
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + r, r, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.closePath();
}
