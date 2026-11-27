// Top-bar search over cities, provinces and territories: prefix, word-prefix, substring; then pop.
import { esc, popShort } from "../format.js";
import { icon } from "../ui/icon.js";

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();
const MAX = 8;

function searchEntries(opts) {
  const entries = [];
  for (const c of opts.cities || []) {
    entries.push({ kind: "city", city: c, name: c.name, n: norm(c.name), full: norm(c.full),
      pop: c.population || 0, sub: c.full || "", label: c.name });
  }
  (opts.provinces || []).forEach((s, index) => {
    if (!s) return;
    // "BC", "b.c.", "PEI", "QC": the abbreviation without dots or spaces, or the postal code.
    const codes = [s.abbr, s.postal].map((a) => norm(a).replace(/ /g, "")).filter(Boolean);
    entries.push({ kind: "province", index, name: s.name, n: norm(s.name), full: norm(s.abbr),
      codes, pop: s.population || 0, sub: s.territory ? "Territory" : "Province", label: s.name });
  });
  return entries;
}

function score(e, q) {
  if (e.codes?.includes(q.replace(/ /g, ""))) return 0;
  if (e.n.startsWith(q)) return e.n === q ? 0 : 1;
  if ((" " + e.n).includes(" " + q)) return 2;
  if ((" " + e.full).includes(" " + q)) return 3;
  if (e.n.includes(q)) return 4;
  if (e.full.includes(q)) return 5;
  return -1;
}

function rank(entries, q) {
  q = norm(q);
  if (!q) return [];
  const out = [];
  for (const e of entries) {
    const s = score(e, q);
    if (s >= 0) out.push([s, e]);
  }
  out.sort((a, b) => a[0] - b[0] || b[1].pop - a[1].pop);
  return out.slice(0, MAX).map((x) => x[1]);
}

function placeBelow(input, box) {
  const r = input.getBoundingClientRect();
  const width = Math.min(Math.max(r.width, 320), window.innerWidth - 16);
  box.style.top = r.bottom + 6 + "px";
  box.style.left = Math.max(8, Math.min(window.innerWidth - width - 8, r.left)) + "px";
  box.style.width = width + "px";
}

function itemHtml(e, i, sel) {
  const ic = e.kind === "province" ? icon("terrain", "🗺️", { size: 16 })
    : icon("pop", "🏙️", { size: 16 });
  return `<div class="sr-item ${i === sel ? "sel" : ""}" role="option" id="sr-${i}" ` +
    `aria-selected="${i === sel}" data-i="${i}">
        <span class="sr-ic">${ic}</span>
        <span class="sr-main"><b>${esc(e.label)}</b><span class="sr-sub">${esc(e.sub)}</span></span>
        <span class="sr-pop">${e.pop ? popShort(e.pop) : ""}</span></div>`;
}

// The list for the current results and selection (st = {results, sel}).
function render(input, box, st) {
  const typed = input.value.trim();
  if (!st.results.length) {
    const none = `<div class="sr-empty">No city, province or territory matches `
      + `“${esc(typed)}”</div>`;
    box.innerHTML = typed ? none : "";
    box.hidden = !typed;
    input.setAttribute("aria-expanded", String(!box.hidden));
    input.removeAttribute("aria-activedescendant");
    if (!box.hidden) placeBelow(input, box);
    return;
  }
  box.innerHTML = st.results.map((e, i) => itemHtml(e, i, st.sel)).join("");
  box.hidden = false;
  input.setAttribute("aria-expanded", "true");
  if (st.sel >= 0) input.setAttribute("aria-activedescendant", `sr-${st.sel}`);
  else input.removeAttribute("aria-activedescendant");
  placeBelow(input, box);
}

// The results state and what changes it: update() from the typed text, choose(i), close().
function controller(input, box, query, onPick) {
  const st = { results: [], sel: -1 };
  const ui = {
    input, box, st,
    update() {
      st.results = query(input.value);
      st.sel = st.results.length ? 0 : -1;
      render(input, box, st);
    },
    choose(i) {
      const e = st.results[i];
      if (!e) return;
      ui.close();
      input.value = "";
      input.blur();
      const pick = e.kind === "city"
        ? { kind: "city", city: e.city }
        : { kind: "province", index: e.index };
      onPick(pick);
    },
    close() {
      box.hidden = true;
      st.results = [];
      st.sel = -1;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    },
  };
  return ui;
}

/**
 * opts: {cities, provinces (list of {name, abbr, postal?, territory?, population?}),
 *   onPick({kind: 'city'|'province', city?, index?})}
 */
export function initSearch(opts) {
  const input = document.getElementById("search-input");
  const box = document.getElementById("search-results");
  if (!input || !box) return { focus() {}, close() {}, get isOpen() { return false; } };
  // The full placeholder only fits the wide search box; narrower ones say just "Search".
  const narrow = matchMedia("(max-width: 1120px)");
  const setPlaceholder = () =>
    (input.placeholder = narrow.matches ? "Search" : "Search cities, provinces & territories");
  setPlaceholder();
  narrow.addEventListener?.("change", setPlaceholder);

  const entries = searchEntries(opts);
  const query = (q) => rank(entries, q);
  const ui = controller(input, box, query, opts.onPick);
  wireInput(ui);
  wireList(ui);

  return {
    focus() {
      input.focus();
      input.select();
    },
    close() {
      ui.close();
      input.blur();
    },
    query,
    get isOpen() { return document.activeElement === input || !box.hidden; },
  };
}

function wireInput({ input, box, st, update, choose, close }) {
  input.addEventListener("input", update);
  input.addEventListener("focus", () => {
    if (input.value.trim()) update();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!st.results.length) return;
      const n = st.results.length;
      st.sel = (st.sel + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
      render(input, box, st);
      box.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (st.results.length) choose(Math.max(0, st.sel));
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (!box.hidden && input.value) { input.value = ""; close(); }
      else { close(); input.blur(); }
    }
  });
  input.addEventListener("blur", () => setTimeout(() => {
    if (document.activeElement !== input) close();
  }, 150));
}

function wireList({ input, box, st, choose }) {
  box.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the input
  box.addEventListener("click", (e) => {
    const it = e.target.closest(".sr-item");
    if (it) choose(+it.dataset.i);
  });
  box.addEventListener("pointermove", (e) => {
    const it = e.target.closest(".sr-item");
    if (it && +it.dataset.i !== st.sel) {
      st.sel = +it.dataset.i;
      box.querySelectorAll(".sr-item").forEach((x, i) => {
        x.classList.toggle("sel", i === st.sel);
        x.setAttribute("aria-selected", String(i === st.sel));
      });
    }
  });
  window.addEventListener("resize", () => !box.hidden && placeBelow(input, box));
}
