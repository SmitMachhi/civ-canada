// The Citizens rows on screen: the figure canvases painted, and the hover, focus and tap read-outs.
import { esc, pct } from "../../format.js";
import { compact } from "./fmt.js";
import { figureCopy } from "./figures.js";
import { ROWS, sentence } from "./citizenText.js";

function wireRow(rowEl, row, natRow, m, rd) {
  const out = rowEl.querySelector(".cv-cz-out");
  const show = (k) => {
    rowEl.querySelectorAll("[data-k]").forEach((el) => {
      el.classList.toggle("lit", el.dataset.k === k);
    });
    rowEl.classList.toggle("focus", !!k);
    out.classList.toggle("on", !!k);
    if (!k) {
      out.textContent = out.dataset.default;
      return;
    }
    const sh = row.shares[k], nat = natRow?.shares?.[k];
    out.innerHTML = `${esc(sentence(k, sh, nat, m.city.name, rd.noun))}<small>${pct(sh, 1)} here`
      + `${nat != null ? ` · ${pct(nat, 1)} in Canada` : ""}`
      + ` · ≈${compact(row.counts[k])} people</small>`;
  };
  let pinned = null;
  const keyOf = (e) => e.target.closest("[data-k]")?.dataset.k;
  rowEl.addEventListener("pointerover", (e) => {
    if (keyOf(e)) {
      show(keyOf(e));
    }
  });
  rowEl.addEventListener("pointerleave", () => show(pinned));
  rowEl.addEventListener("focusin", (e) => {
    if (keyOf(e)) {
      show(keyOf(e));
    }
  });
  rowEl.addEventListener("focusout", () => show(pinned));
  // A tap pins the category (phones have no hover); another tap on it lets go.
  rowEl.addEventListener("click", (e) => {
    if (!keyOf(e)) {
      return;
    }
    pinned = pinned === keyOf(e) ? null : keyOf(e);
    show(pinned);
  });
}

/** Paint the figure canvases and wire the read-outs. */
export function mountCitizens(host, m, data) {
  const row0 = data?.cities?.[m.city.id];
  if (!host || !row0) {
    return;
  }
  const dpr = Math.min(3, Math.max(1, Math.round((devicePixelRatio || 1) * 2) / 2));
  host.querySelectorAll(".cv-fig").forEach((el) => {
    el.replaceChildren(figureCopy(el.dataset.k, 36, dpr));
  });
  const g = host.querySelector("[data-great]");
  if (g) {
    g.replaceChildren(figureCopy(g.dataset.great, 36, dpr));
  }
  host.querySelectorAll(".cv-cz-row[data-row]:not(.missing)").forEach((rowEl) => {
    const rd = ROWS.find((r) => r.id === rowEl.dataset.row);
    wireRow(rowEl, row0[rd.id], data.national[rd.id], m, rd);
  });
}
