// Culture: disaster costs from the Canadian Disaster Database: events per year (with the total
// cost reported that year in each column's tooltip) and the costliest events. Costs are dollars
// as published, not adjusted for inflation; a total the file does not report is absent.
import { esc, fin } from "../core/util.js";
import { int, money } from "../core/fmt.js";
import { h4, section } from "../core/view.js";

const W = 400, H = 110, M = { l: 4, r: 4, t: 6, b: 18 };
const totalOf = (e) => e.costs?.total_cost;
const hasTotal = (e) => fin(totalOf(e));

function byYear(events, last) {
  const years = events.map((e) => +e.start.slice(0, 4));
  const y0 = Math.min(...years), y1 = +last.slice(0, 4);
  const out = Array.from({ length: y1 - y0 + 1 }, (_, i) => ({ year: y0 + i, events: 0,
    costed: 0, cost: 0 }));
  for (const e of events) {
    const y = out[+e.start.slice(0, 4) - y0];
    y.events++;
    if (hasTotal(e)) {
      y.costed++;
      y.cost += totalOf(e);
    }
  }
  return out;
}

const yearTitle = (y) => `${y.year}: ${int(y.events)} event${y.events === 1 ? "" : "s"}; `
  + (y.costed ? `${int(y.costed)} with a reported total cost, ${money(y.cost)} as published`
    : "none with a reported total cost");

function column(y, i, bw, max) {
  const h = (y.events / max) * (H - M.t - M.b), x = M.l + i * bw;
  return `<g class="bin" data-i="${i}"><rect class="hit" x="${x.toFixed(2)}" y="${M.t}"
    width="${bw.toFixed(2)}" height="${H - M.t - M.b}"/><rect class="bar"
    x="${(x + 0.2).toFixed(2)}" y="${(H - M.b - h).toFixed(2)}"
    width="${Math.max(0.5, bw - 0.4).toFixed(2)}" height="${h.toFixed(2)}"
    fill="#cf6a4a"/><title>${esc(yearTitle(y))}</title></g>`;
}

/** A small SVG column chart, one column per year. */
function columnChart(years) {
  const max = Math.max(1, ...years.map((y) => y.events));
  const bw = (W - M.l - M.r) / years.length;
  const div = document.createElement("div");
  div.className = "csl-hist csl-cols-chart";
  div.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none"
    role="img" aria-label="Disaster database events per year">
    ${years.map((y, i) => column(y, i, bw, max)).join("")}
    <line x1="${M.l}" x2="${W - M.r}" y1="${H - M.b + 0.5}" y2="${H - M.b + 0.5}" class="axis"/>
    <text x="${M.l}" y="${H - 5}" class="tick">${years[0].year}</text>
    <text x="${W - M.r}" y="${H - 5}" text-anchor="end" class="tick">${years.at(-1).year}</text>
    <text x="${M.l + 2}" y="${M.t + 9}" class="tick">${max} max</text></svg>`;
  return div;
}

/** The chosen year's line under the chart: a hover or a tap (phones have no hover) sets it. */
function yearDetail(chart, years) {
  const p = document.createElement("p");
  p.className = "csl-note";
  p.setAttribute("aria-live", "polite");
  p.textContent = "Hover or tap a year for its events and reported costs.";
  const show = (ev) => {
    const g = ev.target.closest?.(".bin");
    if (g) {
      p.textContent = yearTitle(years[+g.dataset.i]);
    }
  };
  chart.addEventListener("pointerover", show);
  chart.addEventListener("click", show);
  return p;
}

function costliest(C, body, events, labels) {
  const top = events.filter(hasTotal).sort((a, b) => totalOf(b) - totalOf(a)).slice(0, 10);
  body.insertAdjacentHTML("beforeend", `${h4("The costliest")}<ol class="csl-olist">${top
    .map((e, i) => `<li data-i="${i}"><b>${esc(e.type_name)}, ${esc(e.place)}${e.abroad
      && labels?.abroad ? ` · ${esc(labels.abroad)}` : ""}</b> <span
      class="sub">${esc(e.start.slice(0, 4))} · ${money(totalOf(e))} as published${fin(e.dead)
      && e.dead > 0 ? ` · ${int(e.dead)} dead` : ""}</span></li>`).join("")}</ol>`);
  const list = body.lastElementChild;
  const hover = (li) => {
    const e = li ? top[+li.dataset.i] : null;
    C.link.hover(e && e.cell != null ? { cells: new Set([e.cell]),
      label: `${e.type_name}, ${e.start.slice(0, 4)}` } : null);
  };
  list.addEventListener("pointerover", (ev) => hover(ev.target.closest("li")));
  // a tap lights the event and keeps it lit (a touch's pointerleave would clear it at once)
  list.addEventListener("click", (ev) => hover(ev.target.closest("li")));
  list.addEventListener("pointerleave", (ev) => ev.pointerType !== "touch" && hover(null));
}

export function costs(C, dis) {
  const events = dis.events || [];
  if (!events.length) {
    return;
  }
  const body = section(C.el, { title: "Disaster costs", kicker: dis.vintage,
    note: esc(dis.notes?.costs || "") });
  const years = byYear(events, dis.last_event);
  body.insertAdjacentHTML("beforeend", h4(`Events per year, ${years[0].year}–`
    + `${years.at(-1).year}`));
  const chart = body.appendChild(columnChart(years));
  body.appendChild(yearDetail(chart, years));
  const k = events.filter(hasTotal).length;
  const p = events.filter((e) => !hasTotal(e) && Object.values(e.costs || {})
    .some((v) => v > 0)).length;
  body.insertAdjacentHTML("beforeend", `<p class="csl-note">${int(k)} events report a total `
    + `cost; ${int(p)} more publish payments but no total; the rest report none.</p>`);
  costliest(C, body, events, dis.labels);
}
