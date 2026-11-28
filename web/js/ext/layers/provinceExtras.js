// Province panel sections from the optional map-layer files: wraps app.panels.province so the
// panel gains a section per file once that file has loaded, and redraws an open province panel
// when a file arrives later or the extension installs after a #province= link opened it.
//
//   installProvinceExtras(app, sections)
//     sections = [{data: name, html(doc, pruid) → {title, html} | null}]

export function installProvinceExtras(app, sections) {
  const show = app.panels.province;
  let last = null;
  app.panels.province = (idx, ctx) => {
    last = [idx, ctx];
    show(idx, ctx);
    decorate(app, sections, idx);
  };
  const openIdx = () => {
    const panel = app.panels.element;
    if (!panel || panel.hidden || panel.dataset.kind !== "province") {
      return -1;
    }
    if (last) {
      return last[0];
    }
    const title = panel.querySelector(".cp-name")?.textContent;
    return app.w.raw.provinces.findIndex((p) => p.name === title);
  };
  const refresh = () => {
    const idx = openIdx();
    if (idx >= 0) {
      decorate(app, sections, idx);
    }
  };
  app.on("data", ({ name }) => {
    if (sections.some((s) => s.data === name)) {
      refresh();
    }
  });
  refresh();
}

function decorate(app, sections, idx) {
  const panel = app.panels.element;
  const foot = panel?.querySelector(".cp-foot");
  if (!foot) {
    return;
  }
  panel.querySelectorAll("[data-extra]").forEach((el) => el.remove());
  const pruid = app.w.raw.provinces[idx]?.pruid;
  for (const s of sections) {
    const doc = app.data[s.data];
    const sec = doc && s.html(doc, pruid);
    if (!sec) {
      continue;
    }
    const el = document.createElement("section");
    el.className = "cp-section";
    el.dataset.extra = s.data;
    el.innerHTML = `<h3>${sec.title}</h3>${sec.html}`;
    foot.before(el);
  }
}
