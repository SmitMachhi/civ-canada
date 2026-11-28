// Mounting one advisor view in the dock: its ctx, and undoing everything it registered.
//
// ctx = {app, data, el, link, tip, params, advisor, on(name, fn), bubbles(id, opts), setLens(ref),
//        setResourceFilter(f), setShowResources(on), switchTo(id, params), cleanup(fn)}
import { esc } from "./core/util.js";
import { createBubbles } from "./core/bubbles.js";
import { titleHtml } from "./shell.js";

/** Run (and forget) a view's cleanups and bubbles. */
export function dispose(a) {
  for (const f of a.cleanup.splice(0).reverse()) {
    try {
      f();
    } catch (err) {
      console.error(err);
    }
  }
  for (const b of a.bubbles.splice(0)) {
    b.destroy();
  }
}

/** Save the app's value once, restore it when the view goes away. */
function keep(a, key, read, restore) {
  if (a[key]) {
    return;
  }
  a[key] = { v: read() };
  a.cleanup.push(() => restore(a[key].v));
}

function setLens(app, a, ref) {
  if (!a.lensSaved) {
    a.lensSaved = { lens: app.state.lens, ours: new Set() };
    a.cleanup.push(() => {
      const cur = app.state.lens;
      if (cur === a.lensSaved.lens || (cur && !a.lensSaved.ours.has(cur))) {
        return;
      }
      app.setLens(a.lensSaved.lens || null);
    });
  }
  app.setLens(ref);
  // app.setLens loads a lens's values first (main/lens.js), so app.state.lens can still be the
  // previous lens here: remember the lens asked for.
  const lens = typeof ref === "string" ? app.lensById?.get(ref) : ref;
  if (lens) {
    a.lensSaved.ours.add(lens);
  }
}

export function makeCtx(st, a, body, params) {
  const app = st.app;
  return {
    app, data: st.data, el: body, link: st.link, tip: st.tip, params: params || {},
    advisor: a.adv,
    on(name, fn) {
      const off = app.on(name, fn);
      a.cleanup.push(off);
      return off;
    },
    bubbles(id, opts = {}) {
      const b = createBubbles(app, `csl-${a.adv.id}-${id}`, opts);
      b.handlers = opts;
      a.bubbles.push(b);
      return b;
    },
    setResourceFilter(f) {
      keep(a, "savedFilter", () => app.state.resourceFilter, (v) => app.setResourceFilter(v));
      app.setResourceFilter(f);
    },
    setShowResources(on) {
      keep(a, "savedShow", () => app.state.showResources, (v) => app.setShowResources(v));
      app.setShowResources(on);
    },
    setLens: (ref) => setLens(app, a, ref),
    switchTo: st.switchTo,
    cleanup: (fn) => a.cleanup.push(fn),
  };
}

/** Load the view module and the data model, then mount; false if superseded. */
async function load(st, adv, main, my) {
  main.innerHTML = `${titleHtml(adv)}<div class="csl-body"><div class="csl-loading">The
    ${esc(adv.role.toLowerCase())} is gathering the figures…</div></div>`;
  try {
    const [mod] = await Promise.all([adv.load(), st.ensureData()]);
    return my === st.token && st.app.mode === "advisor" ? mod : null;
  } catch (err) {
    console.error(err);
    if (my === st.token) {
      main.querySelector(".csl-body").innerHTML = `<p class="csl-empty pad">This advisor could
        not load (${esc(err.message || err)}).</p>`;
    }
    return null;
  }
}

export async function mountView(st, adv, main, params) {
  const my = st.token;
  const mod = await load(st, adv, main, my);
  if (!mod) {
    return;
  }
  const body = main.querySelector(".csl-body");
  const loading = body.querySelector(".csl-loading");
  body.replaceChildren(...(loading ? [loading] : []));
  const a = { adv, api: null, cleanup: [], bubbles: [] };
  st.active = a;
  try {
    a.api = (await mod.mount(makeCtx(st, a, body, params))) || {};
  } catch (err) {
    console.error(`advisor "${adv.id}" failed`, err);
    body.insertAdjacentHTML("beforeend", `<p class="csl-empty pad">Something went wrong drawing
      this advisor.</p>`);
    a.api = {};
  }
  loading?.remove();
  if (st.active !== a) {
    a.api.destroy?.();
    dispose(a);
    return;
  }
  if (a.api.onMapHover) {
    a.cleanup.push(st.app.on("hover", (h) => a.api.onMapHover(h)));
  }
}
