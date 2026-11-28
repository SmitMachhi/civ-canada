// Top-bar search over cities, provinces and territories: prefix, word-prefix, substring; then pop.
import { esc, popShort } from "../format.js";
import { icon } from "../ui/icon.js";
import { rank, searchEntries } from "./searchMatch.js";

function placeBelow(input, box) {
  const r = input.getBoundingClientRect();
  const width = Math.min(Math.max(r.width, 320), window.innerWidth - 16);
  box.style.top = r.bottom + 6 + "px";
  box.style.left = Math.max(8, Math.min(window.innerWidth - width - 8, r.left)) + "px";
  box.style.width = width + "px";
}

function itemHtml(e, i, sel) {
  const ic = e.kind === "province" ? icon("terrain", "🗺️", { size: 16 })
    : e.kind === "landmark" ? icon("w-landmark", "📍", { size: 16 })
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
    const none = `<div class="sr-empty">No city, province, territory or landmark matches `
      + `“${esc(typed)}”</div>`;
    box.innerHTML = typed ? none : "";
    box.hidden = !typed;
    input.setAttribute("aria-expanded", String(!box.hidden));
    input.removeAttribute("aria-activedescendant");
    if (!box.hidden) {
      placeBelow(input, box);
    }
    return;
  }
  box.innerHTML = st.results.map((e, i) => itemHtml(e, i, st.sel)).join("");
  box.hidden = false;
  input.setAttribute("aria-expanded", "true");
  if (st.sel >= 0) {
    input.setAttribute("aria-activedescendant", `sr-${st.sel}`);
  } else {
    input.removeAttribute("aria-activedescendant");
  }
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
      if (!e) {
        return;
      }
      ui.close();
      input.value = "";
      input.blur();
      const pick = e.kind === "city"
        ? { kind: "city", city: e.city }
        : e.kind === "landmark"
          ? { kind: "landmark", site: e.site, city: e.city }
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
  if (!input || !box) {
    return { focus() {}, close() {}, get isOpen() { return false; } };
  }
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
    if (input.value.trim()) {
      update();
    }
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!st.results.length) {
        return;
      }
      const n = st.results.length;
      st.sel = (st.sel + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
      render(input, box, st);
      box.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (st.results.length) {
        choose(Math.max(0, st.sel));
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (!box.hidden && input.value) {
        input.value = "";
        close();
      } else {
        close();
        input.blur();
      }
    }
  });
  input.addEventListener("blur", () => setTimeout(() => {
    if (document.activeElement !== input) {
      close();
    }
  }, 150));
}

function wireList({ input, box, st, choose }) {
  box.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the input
  box.addEventListener("click", (e) => {
    const it = e.target.closest(".sr-item");
    if (it) {
      choose(+it.dataset.i);
    }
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
