// The city screen: a docked dashboard (a bottom sheet on phones) with the header (and its city-type
// badge), Citizens, Districts, Economy, Workforce, Resources and Compare. Plain HTML strings;
// render(el, model, handlers) fills `el`. citizens.json, districts.json, military.json and
// divisions.json load on demand (h.loadData) and fill their parts when they arrive.
import { icon } from "../../ui/icon.js";
import { css } from "../../color.js";
import { header } from "./header.js";
import { citizensSection, divisionsTable } from "./cityStats.js";
import { economySection, workforceSection } from "./economy.js";
import { compareSection, compareTable, footer, resourcesSection } from "./peers.js";
import { citizensHtml } from "./citizens.js";
import { mountCitizens } from "./citizensMount.js";
import { badgeHtml, cityDistricts, districtsHtml } from "./districts.js";

function districtsSection(m) {
  return `
  <section class="cv-sec" id="cv-districts" data-sec="districts" aria-labelledby="cv-h-districts">
    <h3 id="cv-h-districts">${icon("l-developed", "•", { size: 15 })}Districts</h3>
    <div data-districts>${districtsHtml(m, undefined, null)}</div>
  </section>`;
}

const STOPS = ["wheel", "touchstart", "keydown", "pointerdown"];

/**
 * Scrolls the dock to a section (its tab id, e.g. "districts"). Citizens and districts arrive later
 * and change the heights above, so the section is re-aligned as they do, for up to 4 s or until
 * the user scrolls themselves.
 */
export function goToSection(el, id) {
  const sec = el?.querySelector(`[data-sec="${id}"]`);
  if (!sec) {
    return false;
  }
  const align = () => {
    const nav = el.querySelector(".cv-tabs");
    el.scrollTop = Math.max(0, sec.offsetTop - (nav?.offsetHeight || 0) - 4);
    el.onscroll?.(); // the tab spy (a scroll event is not always sent for a programmatic jump)
  };
  align();
  let ro = null;
  const stop = () => {
    ro?.disconnect();
    ro = null;
    for (const t of STOPS) {
      el.removeEventListener(t, stop);
    }
  };
  for (const t of STOPS) {
    el.addEventListener(t, stop, { passive: true });
  }
  if (typeof ResizeObserver === "function") {
    ro = new ResizeObserver(() => {
      if (sec.isConnected) {
        align();
      } else {
        stop();
      }
    });
    for (const c of el.children) {
      ro.observe(c);
    }
  }
  setTimeout(stop, 4000);
  return true;
}

function wireTabs(el) {
  const nav = el.querySelector(".cv-tabs");
  const tabs = [...el.querySelectorAll("[data-tab]")];
  const secs = tabs.map((t) => el.querySelector(`[data-sec="${t.dataset.tab}"]`));
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  tabs.forEach((t, k) => (t.onclick = () => {
    const top = secs[k].offsetTop - nav.offsetHeight - 4;
    el.scrollTo({ top, behavior: still() ? "auto" : "smooth" });
  }));
  const spy = () => {
    const y = el.scrollTop + nav.offsetHeight + 24;
    let k = 0;
    secs.forEach((s, j) => {
      if (s.offsetTop <= y) {
        k = j;
      }
    });
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) {
      k = secs.length - 1;
    }
    tabs.forEach((t, j) => t.classList.toggle("on", j === k));
  };
  el.onscroll = spy;
  spy();
}

function wireStatic(el, m, h) {
  el.querySelector("[data-close]").onclick = () => h.onClose();
  el.querySelectorAll("[data-province]").forEach((b) => {
    b.onclick = () => h.onProvince(+b.dataset.province);
  });
  el.querySelector("[data-pedia]").onclick = (e) => { e.preventDefault(); h.onPedia(); };
  // Sites: hover lights the hex on the map, click flies there.
  el.querySelectorAll("[data-site]").forEach((b) => {
    const s = m.sites[+b.dataset.site];
    b.onclick = () => h.onSite(s);
    b.onmouseenter = b.onfocus = () => h.onSiteHover(s);
    b.onmouseleave = b.onblur = () => h.onSiteHover(null);
  });
  // Compare: metric sets and peer links (delegated, the table is re-rendered).
  const cmp = el.querySelector("[data-compare]");
  el.querySelectorAll("[data-set]").forEach((b) => (b.onclick = () => {
    for (const x of el.querySelectorAll("[data-set]")) {
      x.setAttribute("aria-pressed", x === b);
    }
    cmp.innerHTML = compareTable(m, b.dataset.set);
  }));
  cmp.addEventListener("click", (e) => {
    const b = e.target.closest("[data-peer]");
    if (b) {
      h.onPeer(b.dataset.peer);
    }
  });
}

// The parts whose files load on demand (each loaded once): citizens, districts, divisions.
function fillLazy(el, m, h) {
  const czHost = el.querySelector("[data-citizens]");
  h.loadData("citizens").then((data) => {
    if (!czHost.isConnected) {
      return;
    }
    czHost.innerHTML = citizensHtml(m, data);
    mountCitizens(czHost, m, data);
  });
  const dHost = el.querySelector("[data-districts]");
  const typeSlot = el.querySelector("[data-ctype]");
  Promise.all([h.loadData("districts"), h.loadData("military")]).then(([dd, mil]) => {
    if (!dHost.isConnected) {
      return;
    }
    dHost.innerHTML = districtsHtml(m, dd, mil);
    typeSlot.innerHTML = badgeHtml(m, dd);
    h.onDistricts(dd ? cityDistricts(dd, m.city.id) : []);
  });
  const host = el.querySelector("[data-divisions]");
  h.loadData("divisions").then((data) => {
    if (host.isConnected) {
      host.innerHTML = divisionsTable(m, data);
    }
  });
}

/**
 * Fill the dock. handlers: {onClose, onProvince(idx), onPeer(id), onSite(site),
 * onSiteHover(site|null), onPedia, loadData(name) → Promise<data|null>, onDistricts(list)} (the
 * city's districts once districts.json is in, for the map plaques).
 */
export function render(el, m, h) {
  el.classList.add("cv-dock");
  el.style.setProperty("--sc", css(m.provinceRGB));
  el.innerHTML = header(m) + citizensSection(m) + districtsSection(m) + economySection(m)
    + workforceSection(m) + resourcesSection(m) + compareSection(m) + footer(m);
  el.scrollTop = 0;
  wireStatic(el, m, h);
  wireTabs(el);
  fillLazy(el, m, h);
}
