// Layout helpers shared by the advisor views: sections, stat tiles, selection lines, sources.
import { esc } from "./util.js";
import { el } from "./dom.js";

/** Append a titled section; returns its body element. note is HTML (escape data yourself). */
export function section(parent, { title, note = "", kicker = "", cls = "", open = true } = {}) {
  const s = el("section", `csl-sec ${cls}`);
  const noteHtml = note ? `<p class="csl-note">${note}</p>` : "";
  if (!open) {
    s.innerHTML = `<details><summary><h3>${esc(title)}</h3></summary>${noteHtml}
      <div class="csl-sec-body"></div></details>`;
  } else {
    s.innerHTML = `${kicker ? `<div class="csl-kicker">${esc(kicker)}</div>` : ""}
      ${title ? `<h3>${esc(title)}</h3>` : ""}${noteHtml}<div class="csl-sec-body"></div>`;
  }
  parent.appendChild(s);
  return s.querySelector(".csl-sec-body");
}

/** Headline tiles: [{label, value, sub, color}] → html */
export function tiles(items) {
  const one = (t) => `<div class="csl-tile"${t.color ? ` style="--tc:${esc(t.color)}"` : ""}>
    <span class="k">${esc(t.label)}</span><b title="${esc(t.value)}">${esc(t.value)}</b>
    ${t.sub ? `<span class="s" title="${esc(t.sub)}">${esc(t.sub)}</span>` : ""}</div>`;
  return `<div class="csl-tiles">${items.map(one).join("")}</div>`;
}

/** A small heading inside a section. */
export const h4 = (text) => `<h4 class="csl-h4">${esc(text)}</h4>`;

/** A row of controls under a section body. */
export function row(parent) {
  const r = el("div", "csl-row");
  parent.appendChild(r);
  return r;
}

/** A "Frame on map" button (handled by the shell: flies to the view's standing highlight). */
export const frameBtn = () => `<button type="button" class="csl-mini csl-framebtn" data-frame
  title="Fly the map to the selection"><svg width="12" height="12" viewBox="0 0 24 24"
  aria-hidden="true" focusable="false"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"
  fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"
  stroke-linejoin="round"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>Frame on
  map</button>`;

/**
 * A selection line under a chart: set(html) shows it with Frame and Clear buttons, set("")
 * hides it; Clear calls onClear.
 */
export function selLine(parent, onClear) {
  const n = el("div", "csl-brushinfo");
  parent.appendChild(n);
  n.addEventListener("click", (e) => {
    if (e.target.closest("[data-clear]")) {
      onClear();
    }
  });
  return {
    el: n,
    set(html) {
      n.innerHTML = html ? `${html} ${frameBtn()}<button type="button" class="csl-mini"
        data-clear>Clear</button>` : "";
    },
  };
}

function sourceItem(s) {
  const names = [s.license, ...(s.more_licenses || []).map((m) => m.license)].filter(Boolean);
  const lic = names.length ? ` <span class="v">${esc(names.join("; "))}</span>` : "";
  return `<li><b>${esc(s.title)}</b>, ${esc(s.publisher || "")}
    ${s.vintage ? ` <span class="v">${esc(s.vintage)}</span>` : ""}${lic}</li>`;
}

/** Sources and caveats footer. ids: sources.json ids; caveats: [html]; gaps: [html] (removed). */
export function sourcesHtml(data, ids, caveats = [], gaps = []) {
  const list = [...new Set(ids)].map((id) => data.source(id)).filter(Boolean);
  const li = (c) => `<li>${c}</li>`;
  return `<footer class="csl-sources">
    ${caveats.length ? `<h4>Read with care</h4><ul class="csl-caveats">${caveats.map(li).join("")}
      </ul>` : ""}
    ${gaps.length ? `<h4>Not shown: no Canadian source</h4><ul class="csl-caveats">
      ${gaps.map(li).join("")}</ul>` : ""}
    <h4>Sources</h4><ul>${list.map(sourceItem).join("")}</ul>
    <p class="csl-note">${list.map((s) => esc(s.attribution || "")).join(" ")}</p>
    <button type="button" class="csl-link" data-pedia="Sources">All sources, files and checksums
      in the Almanac</button>
  </footer>`;
}

/** The empty note shown when a data file the view needs is missing. */
export const missing = (file) =>
  `<p class="csl-empty pad">${esc(file)} is not built, so there is nothing to show here.</p>`;
