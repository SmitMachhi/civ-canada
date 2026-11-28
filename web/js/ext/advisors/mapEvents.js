// Map → dashboard: the view's own circles (bubbles) under the pointer, and map clicks.
export function bindMapEvents(st) {
  const app = st.app, canvas = document.getElementById("map");
  let last = null;
  const hover = (owner, hit) => st.link.fromMap(() => {
    owner?.handlers.onHover?.(hit);
    if (!hit) {
      for (const b of st.active.bubbles) {
        b.handlers.onHover?.(null);
      }
    }
  });
  canvas?.addEventListener("pointermove", (e) => {
    if (app.mode !== "advisor" || !st.active || e.pointerType !== "mouse" || e.buttons) {
      return;
    }
    let hit = null, owner = null;
    for (const b of st.active.bubbles) {
      hit = b.hit(e.clientX, e.clientY);
      if (hit) {
        owner = b;
        break;
      }
    }
    if (hit !== last) {
      for (const b of st.active.bubbles) {
        b.setHot(b === owner ? hit.key : null);
      }
      last = hit;
      hover(owner, hit);
    }
    if (hit && owner.handlers.tip) {
      st.tip.show(e.clientX, e.clientY, owner.handlers.tip(hit));
    } else {
      st.tip.hide();
    }
  });
  canvas?.addEventListener("pointerleave", () => {
    if (!last || !st.active) {
      return;
    }
    for (const b of st.active.bubbles) {
      b.setHot(null);
    }
    hover(null, null);
    last = null;
    st.tip.hide();
  });
  app.on("mapclick", (ev) => mapClick(st, app, ev));
}

// A click on one of the view's circles goes to its view; any other map click to the view's api.
function mapClick(st, app, ev) {
  if (app.mode !== "advisor" || !st.active) {
    return false;
  }
  for (const b of st.active.bubbles) {
    const hit = b.hit(ev.x, ev.y);
    if (hit && b.handlers.onClick) {
      b.handlers.onClick(hit);
      return true;
    }
  }
  return st.active.api?.onMapClick?.(ev) === true;
}
