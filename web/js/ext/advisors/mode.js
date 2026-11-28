// The "advisor" app mode and its URL hash key.
import { byId } from "./registry.js";

/** Back to the view the advisors were opened from (unless another mode took over). */
function flyBack(app, p) {
  if (!p || app.mode != null) {
    return;
  }
  const fs = app.cam.fitScale;
  if (fs > 0 && Math.abs(p.scale / fs - 1) < 0.03) {
    app.home();
  } else {
    app.cam.flyTo(p.x, p.y, p.scale, 650);
    app.requestDraw();
  }
}

// A switch between advisors is exit() + enter() in one go: keep the dock and only rebuild it.
function exitSoon(st) {
  st.pendingTeardown = true;
  st.token++;
  queueMicrotask(() => {
    if (!st.pendingTeardown) {
      return;
    }
    st.pendingTeardown = false;
    st.teardown();
    st.current = null;
    st.framedFor = null;
    const p = st.prevCam;
    st.prevCam = null;
    flyBack(st.app, p);
    const d = document.querySelector(".csl-dock"), root = d?.querySelector(".csl-root");
    if (!d || !root) {
      return;
    }
    root.remove();
    d.classList.remove("csl-dock");
    if (!d.children.length) {
      st.app.ui.undock("left");
    }
  });
}

export function registerMode(st) {
  const app = st.app;
  app.registerMode("advisor", {
    enter(params) {
      if (!st.pendingTeardown && !st.current) {
        st.prevCam = { x: app.cam.x, y: app.cam.y, scale: app.cam.scale };
      }
      st.pendingTeardown = false;
      st.show(params?.id && byId.has(params.id) ? params.id : null, params);
    },
    exit: () => exitSoon(st),
    onEscape: () => st.active?.api?.onEscape?.() === true,
  });
  app.hash.register("advisor", {
    get: () => (app.mode === "advisor" ? st.current || "council" : null),
    set(v) {
      if (v) {
        const id = byId.has(v) ? v : null;
        if (app.mode !== "advisor" || (id || "council") !== st.current) {
          app.setMode("advisor", { id });
        }
      } else if (app.mode === "advisor") {
        app.setMode(null);
      }
    },
  });
}
