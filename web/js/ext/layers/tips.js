// Hover tooltips for the map-art layers (HTML strings; every data value is escaped). Each says where the number comes
// from and the caveat that matters for it (suppressed counts are withheld; CFAF covers three modes
// and understates air; the trade arc is a drawing aid).
import { esc, compact, int, pct } from "../../format.js";
import { FORT_KINDS, fortKind, WONDER_KINDS } from "../../render/art/sites.js";

const muted = (s) => `<span class="muted">${s}</span>`;
const num = (n, d = 1) => (n == null || !Number.isFinite(n) ? "–" : compact(n));
const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "±");

function cad(n) {
  if (n == null || !Number.isFinite(n)) return "–";
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(a >= 1e10 ? 1 : 2)} billion`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)} million`;
  return `$${int(n)}`;
}

function usd(n) {
  if (n == null || !Number.isFinite(n)) return "–";
  const a = Math.abs(n);
  if (a >= 1e12) return `$${(n / 1e12).toFixed(2)} trillion`;
  if (a >= 1e9) return `$${(n / 1e9).toFixed(a >= 1e10 ? 1 : 2)} billion`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)} million`;
  return `$${int(n)}`;
}

const withheld = muted("withheld (suppressed by Statistics Canada)");

/** A route end's largest partner that is not drawn as a route (a rest-of-province zone, or too close). */
function undrawn(zone, t) {
  const drawn = new Set((t.routes || []).flatMap((r) => [`${r.a}|${r.b}`, `${r.b}|${r.a}`]));
  const p = (zone?.partners || []).find(([other]) => !drawn.has(`${zone.id}|${other}`));
  const other = p && (t.zones || []).find((z) => z.id === p[0]);
  return other ? `${esc(zone.short)} ⇄ ${esc(other.short)} ${cad(p[1] * 1e6)}` : null;
}

export const tips = {
  airport(a, m) {
    const infra = m.data.infrastructure || {};
    const prov = m.w.raw.provinces.find((p) => p.pruid === a.province)?.name;
    const where = esc([a.city, prov].filter(Boolean).join(", "));
    const lines = [`<b>${esc(a.id)} · ${esc(a.name)}</b> ${muted(where)}`];
    lines.push(esc(infra.airport_classes?.[a.class] || "Airport"));
    let ch = "";
    if (a.enplaned != null && a.enplaned_prev > 0) {
      const r = a.enplaned / a.enplaned_prev - 1;
      ch = ` (${sign(r)}${Math.abs(r * 100).toFixed(1)}% on ${a.year - 1})`;
    }
    const pax = a.enplaned == null ? withheld : `<b>${num(a.enplaned)}</b>${ch}`;
    const cargo = a.cargo_t == null ? withheld : `${num(a.cargo_t)} tonnes`;
    lines.push(`Passengers enplaned in ${esc(a.year)}: ${pax}`);
    lines.push(`Cargo loaded and unloaded in ${esc(a.cargo_year)}: ${cargo}`);
    lines.push(muted("Statistics Canada tables 23-10-0253-01 and 23-10-0254-01; placed on "
      + `CanVec's ${esc(a.aerodrome)} by name.`));
    return lines.join("<br>");
  },
  fort(f, m) {
    const comp = m.data.military?.components?.find((c) => c.id === f.component);
    const name = comp?.name || FORT_KINDS[fortKind(f.component)]?.name || "Defense site";
    const tier = { major: "Major installation", base: "Base", site: "Site" }[f.tier] || "";
    const status = { act: "", semi: " · semi-active", care: " · caretaker status" }[f.status] ?? "";
    const lines = [
      `<b>${esc(f.name)}</b> ${muted(esc(f.state || ""))}`,
      `${esc(name)}${f.joint ? " · joint base" : ""} · ${esc(tier)}${esc(status)}`,
    ];
    if (f.area_km2 != null) lines.push(`Boundary ${int(f.area_km2)} km²`);
    lines.push(muted("DoD MIRTA. Sized by boundary area: no per-base headcount is published."));
    return lines.join("<br>");
  },
  range(r, m) {
    const comp = m.data.military?.components?.find((c) => c.id === r.component);
    return [
      `<b>${esc(r.name)}</b> ${muted(esc(r.state || ""))}`,
      `Restricted ground · ${esc(comp?.name || "")} · ${int(r.area_km2)} km²`,
      muted("One of the 30 largest DoD boundaries (MIRTA), drawn on the hexes it covers."),
    ].join("<br>");
  },
  wonder(x, m) {
    const k = WONDER_KINDS[x.kind]?.name || "Wonder";
    const rule = m.data.wonders?.rules?.find((r) => r.id === x.rule);
    const mt = x.metrics || {};
    const lines = [`<b>${esc(x.name)}</b> ${muted(esc([x.state].filter(Boolean).join("")))}`];
    if (x.kind === "university") {
      lines.push(`${esc(k)} · #${esc(x.rank)} by research spending`);
      if (mt.rd_usd != null) lines.push(`R&amp;D ${usd(mt.rd_usd)} (FY${esc(mt.year)})${mt.federal_usd != null ? `, ${pct(mt.federal_usd / mt.rd_usd, 0)} federal` : ""}`);
      if (mt.enrollment != null) lines.push(`${int(mt.enrollment)} students (12-month headcount, ${esc(mt.enrollment_year)})`);
    } else if (x.curated) {
      lines.push(`${esc(k)} · hand-picked (curated, not ranked by data)`);
      if (mt.visits != null) lines.push(`${num(mt.visits)} recreation visits (${esc(mt.year)})`);
      if (mt.designated) lines.push(`National Historic Landmark since ${esc(mt.designated)}`);
    } else {
      lines.push(`${esc(k)} · #${esc(x.rank)} by visits${mt.unit_type ? ` among ${esc(mt.unit_type === "National Park" ? "National Parks" : "other park units")}` : ""}`);
      if (mt.visits != null) lines.push(`<b>${num(mt.visits)}</b> recreation visits (${esc(mt.year)})${mt.visits_of ? ` ${muted(`(${esc(mt.visits_of)})`)}` : ""}`);
      if (mt.area_km2 != null) lines.push(`${int(mt.area_km2)} km²`);
    }
    if (rule?.text) lines.push(muted(esc(rule.text)));
    return lines.join("<br>");
  },
  route(rt, m) {
    const r = rt.route;
    const t = m.data.trade || {};
    const a = rt.a?.short || r.a, b = rt.b?.short || r.b;
    const name = Object.fromEntries((t.modes || []).map((x) => [x.id, x.name]));
    const modes = Object.entries(r.modes || {}).filter(([, v]) => v >= 0.05)
      .sort((p, q) => q[1] - p[1])
      .map(([k, v]) => `${esc(name[k] || k)} ${Math.round(v * 100)}%`).join(" · ");
    const com = t.commodities?.[r.top_commodity];
    const least = r.lower_bound ? "at least " : "";
    const lines = [
      `<b>${esc(a)} ⇄ ${esc(b)}</b> ${muted(`trade route #${esc(r.rank)}`)}`,
      `${least}<b>${cad(r.value_mcad * 1e6)}</b> of freight in ${esc(t.year ?? "")}, `
        + `${num(r.tonnes_k * 1e3)} tonnes`,
    ];
    if (modes) lines.push(modes);
    if (com) lines.push(`Top commodity group: ${esc(com)}`);
    const off = [undrawn(rt.a, t), undrawn(rt.b, t)].filter(Boolean);
    if (off.length) lines.push(`Largest flows not drawn: ${off.join(" · ")}`);
    lines.push(muted(esc(t.scope || "")));
    lines.push(muted(esc(t.path_note || "")));
    return lines.join("<br>");
  },
};
