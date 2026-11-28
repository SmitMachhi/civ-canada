// Disasters: the Canadian Disaster Database's events as small diamonds at their published point,
// coloured by the database's own group, with a switch in the "Map" menu (off by default; the
// file loads the first time it is switched on) and a section in the province panel. The
// database ends in December 2022, and its costs are not inflation-adjusted: both are said
// wherever the layer speaks.
//
//   installDisasters(app) → {section(doc, pruid)} for provinceExtras
import { esc, int } from "../../format.js";

export const GROUP_COLOR = { Natural: "#3a9ad9", Technology: "#e8902a", Conflict: "#d0413a" };
const muted = (s) => `<span class="muted">${s}</span>`;
function money(n) {
  if (n >= 1e9) {
    return `$${(n / 1e9).toFixed(2)} billion`;
  }
  if (n >= 1e6) {
    return `$${(n / 1e6).toFixed(1)} million`;
  }
  return `$${int(n)}`;
}
const count = (n, what) => (n == null ? null : `${int(n)} ${what}`);

function tooltip(e, doc) {
  const when = e.end && e.end !== e.start ? `${e.start} to ${e.end}` : e.start;
  // an end before the start is the database's own pair: shown as published, and said so
  const odd = e.end && e.end < e.start && doc.labels?.end_before_start;
  const tag = odd ? ` <i class="muted">(${esc(doc.labels.end_before_start)})</i>` : "";
  const people = [count(e.dead, "dead"), count(e.injured, "injured"),
    count(e.evacuated, "evacuated")].filter(Boolean).join(" · ");
  const lines = [`<b>${esc(e.type_name || e.subgroup)}</b> ${muted(esc(when))}${tag}`,
    `${esc(e.place)}${e.abroad && doc.labels?.abroad ? ` · ${esc(doc.labels.abroad)}` : ""}`,
    `${esc(e.category)} · ${esc(e.group)} · ${esc(e.subgroup)}`];
  if (people) {
    lines.push(esc(people));
  }
  lines.push(e.costs.total_cost != null ? `Total cost <b>${money(e.costs.total_cost)}</b>`
    : muted("Total cost not reported"));
  lines.push(muted(`${esc(doc.notes.costs)} ${esc(doc.notes.end)}`));
  return lines.join("<br>");
}

function makeLayer(app, on) {
  const events = () => (app.data.disasters?.events || []).filter((e) => e.cell != null);
  return {
    id: "disasters", z: 64, minRpx: 2, data: "disasters",
    visible: () => on.disasters && !!app.data.disasters,
    sig: () => (app.data.disasters ? "v1" : "v0"),
    draw(ctx, vp, w, o) {
      const r = Math.max(3, Math.min(6, o.Rpx * 0.18)) / vp.s;
      ctx.lineWidth = 0.8 / vp.s;
      ctx.strokeStyle = "rgba(20,14,8,.8)";
      for (const e of events()) {
        if (e.x < vp.x0 - r || e.x > vp.x1 + r || e.y < vp.y0 - r || e.y > vp.y1 + r) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - r);
        ctx.lineTo(e.x + r, e.y);
        ctx.lineTo(e.x, e.y + r);
        ctx.lineTo(e.x - r, e.y);
        ctx.closePath();
        ctx.fillStyle = GROUP_COLOR[e.group];
        ctx.fill();
        ctx.stroke();
      }
    },
    hit(x, y, Rpx) {
      const reach = (8 / Rpx) * app.w.grid.R;
      let best = null, bestD = reach;
      for (const e of events()) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bestD) {
          [best, bestD] = [e, d];
        }
      }
      return best && { kind: "disaster", data: best };
    },
    tooltip: (it) => tooltip(it.data, app.data.disasters),
  };
}

function section(doc, pruid) {
  const p = doc.provinces?.[pruid];
  if (!p) {
    return null;
  }
  const groups = Object.entries(p.by_group).map(([g, n]) => `${esc(g)} ${int(n)}`).join(" · ");
  const row = (label, v) => `<div class="stat-row"><span>${label}</span><b>${v}</b></div>`;
  return {
    title: "Disasters · to December 2022",
    html: row("Events naming it", int(p.events)) + row("Of which disasters", int(p.disasters))
      + row("Since 2000", int(p.since_2000)) + row("Deaths, events naming it alone", int(p.dead))
      + `<p class="muted">${groups}. ${esc(doc.notes.provinces)} ${esc(doc.notes.end)}</p>`,
  };
}

export function installDisasters(app) {
  const on = { disasters: false };
  app.registerStaticLayer(makeLayer(app, on));
  app.ui.addMapToggle({
    id: "disasters", label: "Disasters", icon: "l-disasters", default: false,
    title: "Canadian Disaster Database events at their published point, 1900 to December 2022 "
      + "(the database ends there); costs as published, not inflation-adjusted",
    get: () => on.disasters,
    set: (v) => {
      on.disasters = !!v;
      if (v) {
        app.loadData("disasters").then(() => app.requestDraw());
      }
      app.requestDraw();
    },
  });
  return { section };
}
