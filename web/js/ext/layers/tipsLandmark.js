// The tooltip of an editorial landmark site (landmarks.json): its name, what Wikidata says it is,
// why it stands where it does when moved, the editorial note and the source.
import { esc, int } from "../../format.js";

const muted = (s) => `<span class="muted">${s}</span>`;

/** Why the site left its Wikidata point: moved_by is a phrase ("a city"), "open water" or the
 * name of an earlier landmark of the list. */
function movedNote(x) {
  const by = x.moved_by;
  const why = !by ? "" : by === "open water" ? "; its point is on open water"
    : by.startsWith("a ") ? `; the hex there holds ${esc(by)}`
      : `; the hex there holds the landmark ${esc(by)}`;
  return muted(`Drawn ${esc(x.snap_km)} km from its Wikidata point${why}.`);
}

export function landmarkTip(x, m) {
  const doc = m.data.landmarks || {};
  const abbr = m.w.raw.provinces.find((p) => p.pruid === x.province)?.abbr || "";
  const lines = [`<b>${esc(x.name)}</b> ${muted(esc(abbr))}`,
    `Wikidata: ${esc(x.label)} · ${esc((x.kinds || []).join(", "))}`,
    `#${esc(x.rank)} of ${esc(doc.pool)} candidates: <b>${int(x.views)}</b> views of its `
      + `English Wikipedia article in ${esc(doc.views_year)}`];
  if (x.snap_km > 0) {
    lines.push(movedNote(x));
  }
  lines.push(muted(esc(doc.rules?.choice || "")));
  lines.push(muted(`Wikidata ${esc(x.qid)} (CC0), retrieved ${esc(doc.retrieved || "")}; `
    + `page views: Wikimedia Pageviews API, retrieved ${esc(doc.views_retrieved || "")}.`));
  return lines.join("<br>");
}
