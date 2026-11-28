// Hover tooltips for the map-art layers (HTML strings; every data value is escaped). Each says
// where the number comes from and the caveat that matters for it (suppressed counts are withheld;
// CFAF covers three modes and understates air; the trade arc is a drawing aid).
import { esc, compact, int } from "../../format.js";
import { missingText } from "./airportMissing.js";
import { landmarkTip } from "./tipsLandmark.js";

const muted = (s) => `<span class="muted">${s}</span>`;
const num = (n, d = 1) => (n == null || !Number.isFinite(n) ? "–" : compact(n));
const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "±");

function cad(n) {
  if (n == null || !Number.isFinite(n)) {
    return "–";
  }
  const a = Math.abs(n);
  if (a >= 1e9) {
    return `$${(n / 1e9).toFixed(a >= 1e10 ? 1 : 2)} billion`;
  }
  if (a >= 1e6) {
    return `$${(n / 1e6).toFixed(1)} million`;
  }
  return `$${int(n)}`;
}

const num2 = (n) => (n >= 10 ? int(n) : Number(n).toFixed(2));
const abbrOf = (m, pruid) => m.w.raw.provinces.find((p) => p.pruid === pruid)?.abbr || "";
const rule = (m, id) => m.data.military?.rules?.[id] || "";

const withheld = muted("withheld (suppressed by Statistics Canada)");

/** The property's census division figure: people employed in defence services living there. */
function defenceLine(f, m) {
  const d = m.data.military?.divisions?.[f.division];
  if (!d) {
    return "";
  }
  const name = m.w.raw.divisions.find((x) => x.cduid === f.division)?.name || f.division;
  const n = d.defence_employed == null ? withheld : `<b>${int(d.defence_employed)}</b>`;
  const shared = d.properties > 1 ? `shared by the ${int(d.properties)} properties there`
    : "not the property's own";
  const note = muted(`· a census division figure, ${shared}`);
  return `${n} people employed in defence services (Armed Forces and National Defence `
    + `civilians) live in ${esc(name)}, 2021 Census ${note}`;
}

/** A route end's largest partner that is not drawn as a route (a rest-of-province zone, or too
 * close). */
function undrawn(zone, t) {
  const drawn = new Set((t.routes || []).flatMap((r) => [`${r.a}|${r.b}`, `${r.b}|${r.a}`]));
  const p = (zone?.partners || []).find(([other]) => !drawn.has(`${zone.id}|${other}`));
  const other = p && (t.zones || []).find((z) => z.id === p[0]);
  const value = p?.[1] == null ? withheld : cad(p[1] * 1e6);
  return other ? `${esc(zone.short)} ⇄ ${esc(other.short)} ${value}` : null;
}

/**
 * A route's value, weight and modes. A withheld total (a suppressed cell) is said so, with what
 * its published cells add up to as "at least" (trade.json `published_mcad`, which also ranks it),
 * and the modes then show their published values, not shares.
 */
function routeValue(r, t) {
  const name = Object.fromEntries((t.modes || []).map((x) => [x.id, x.name]));
  const year = esc(t.year ?? "");
  if (r.value_mcad != null) {
    const modes = Object.entries(r.modes || {}).filter(([, v]) => v >= 0.05)
      .sort((p, q) => q[1] - p[1])
      .map(([k, v]) => `${esc(name[k] || k)} ${Math.round(v * 100)}%`).join(" · ");
    const tonnes = r.tonnes_k == null ? withheld : `${num(r.tonnes_k * 1e3)} tonnes`;
    return [`<b>${cad(r.value_mcad * 1e6)}</b> of freight in ${year}, ${tonnes}`, modes]
      .filter(Boolean);
  }
  const modeValue = ([k, v]) => {
    // null: withheld only for a mode with a suppressed cell; else the table has no row for it
    const held = (r.withheld_modes || []).includes(k);
    const amount = v != null ? cad(v * 1e6) : held ? "withheld" : "no row in the table";
    return `${esc(name[k] || k)} ${amount}`;
  };
  const parts = Object.entries(r.mode_mcad || {}).map(modeValue).join(" · ");
  const least = cad(r.published_mcad * 1e6);
  return [
    `Total ${withheld}; its published cells add up to at least <b>${least}</b> of freight `
      + `in ${year}. Weight withheld.`,
    `By mode: ${parts}`,
  ];
}

export const tips = {
  port(p, m) {
    const infra = m.data.infrastructure || {};
    const prov = m.w.raw.provinces.find((x) => x.pruid === p.province)?.name || "";
    const lines = [`<b>${esc(p.name)}</b> ${muted(`Port, ${esc(prov)}`)}`,
      `Map rank ${esc(p.scalerank)} (Natural Earth), not cargo tonnage`,
      `Tonnage ${muted("not available: no openly licensed source")}`];
    if (p.snap_km > 0) {
      lines.push(muted(`Drawn ${esc(p.snap_km)} km from its point, on the nearest shore hex of `
        + `${esc(prov)} free of a city, wonder or other port.`));
    }
    lines.push(muted(`Natural Earth ports, ${esc(infra.vintage?.ports || "")}.`));
    return lines.join("<br>");
  },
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
    const why = (key) => muted(esc(missingText(a, key)));
    const pax = a.enplaned == null ? why("enplaned") : `<b>${num(a.enplaned)}</b>${ch}`;
    const cargo = a.cargo_t == null ? why("cargo_t") : `${num(a.cargo_t)} tonnes`;
    lines.push(`Passengers enplaned in ${esc(a.year)}: ${pax}`);
    lines.push(`Cargo loaded and unloaded in ${esc(a.cargo_year)}: ${cargo}`);
    lines.push(muted("Statistics Canada tables 23-10-0253-01 and 23-10-0254-01; placed on "
      + `CanVec's ${esc(a.aerodrome)} by name.`));
    return lines.join("<br>");
  },
  fort(f, m) {
    const tier = { major: "Major property", base: "Base-sized property", site: "Small site" };
    const where = [f.csd, abbrOf(m, f.province)].filter(Boolean).join(", ");
    const lines = [`<b>${esc(f.name)}</b> ${muted(esc(where))}`,
      `National Defence · ${esc(tier[f.tier] || "")}`];
    const land = `${num2(f.area_km2)} km² of land (${esc(f.parcels)} parcels)`;
    if (f.area_km2 != null) {
      lines.push(land);
    }
    lines.push(defenceLine(f, m));
    const ref = `Directory of Federal Real Property, no. ${esc(f.id)}.`;
    lines.push(muted(`${ref} ${esc(rule(m, "tier"))}`));
    return lines.join("<br>");
  },
  range(r, m) {
    return [`<b>${esc(r.name)}</b> ${muted(esc(abbrOf(m, r.province)))}`,
      `Large Defence land · ${num2(r.area_km2)} km²`,
      muted(esc(rule(m, "large_ground")))].join("<br>");
  },
  wonder(x, m) {
    const rules = m.data.wonders?.rules || [];
    const rule = rules.find((r) => r.id === x.rule);
    const mt = x.metrics || {};
    const lines = [`<b>${esc(x.name)}</b> ${muted(esc(abbrOf(m, x.province)))}`];
    if (x.rule === "research_university") {
      lines.push(`Research university · #${esc(x.rank)} by federal research awards`);
      const yr = (k) => (mt.years?.[k] ? ` ${esc(mt.years[k])}` : "");
      lines.push(`<b>${cad(mt.awards_cad)}</b> from three councils' latest years: `
        + `NSERC${yr("nserc")} ${cad(mt.nserc_cad)}, SSHRC${yr("sshrc")} ${cad(mt.sshrc_cad)}, `
        + `CIHR${yr("cihr")} ${cad(mt.cihr_cad)}`);
      if (mt.enrolment != null) {
        lines.push(`${int(mt.enrolment)} students enrolled (${esc(mt.enrolment_year)})`);
      }
    } else {
      const what = x.rule === "national_park" ? "National park"
        : esc(mt.type || "Parks Canada place");
      lines.push(`${what} · #${esc(x.rank)} by visits`);
      lines.push(`<b>${num(mt.visits)}</b> visits in fiscal year ${esc(mt.year)}`);
      if (mt.area_km2 != null) {
        lines.push(`${int(mt.area_km2)} km²`);
      }
    }
    if (rule?.text) {
      lines.push(muted(esc(rule.text)));
    }
    const art = m.wonderArt?.get(x.id);
    if (art) {
      const note = m.data.landmarks?.editorial || "";
      lines.push(muted(`Drawn as ${esc(art.name)}. ${esc(note)}`));
    }
    return lines.join("<br>");
  },
  landmark: landmarkTip,
  route(rt, m) {
    const r = rt.route;
    const t = m.data.trade || {};
    const a = rt.a?.short || r.a, b = rt.b?.short || r.b;
    const com = t.commodities?.[r.top_commodity];
    const head = `<b>${esc(a)} ⇄ ${esc(b)}</b> ${muted(`trade route #${esc(r.rank)}`)}`;
    const lines = [head].concat(routeValue(r, t));
    if (com) {
      lines.push(`Top commodity group: ${esc(com)}`);
    }
    const off = [undrawn(rt.a, t), undrawn(rt.b, t)].filter(Boolean);
    if (off.length) {
      lines.push(`Largest flows not drawn: ${off.join(" · ")}`);
    }
    lines.push(muted(esc(t.scope || "")));
    lines.push(muted(esc(t.path_note || "")));
    return lines.join("<br>");
  },
};
