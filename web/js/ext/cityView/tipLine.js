// The hover tooltip's click line, rewritten while the City View is open.
import { MODE } from "./view.js";

// The hover tooltip says "Click to open the city"; inside the City View that is wrong for the open
// city (it is already open: the line goes) and for its neighbours (a click switches the view). The
// tooltip belongs to the core, so this rewrites its line after the core has drawn it.
export function rewriteTip(V) {
  const { app, cv } = V;
  if (app.mode !== MODE || !cv.city) {
    return;
  }
  const tip = document.getElementById("tooltip");
  if (!tip) {
    return;
  }
  for (const s of tip.querySelectorAll("span.muted")) {
    if (s.textContent !== "Click to open the city") {
      continue;
    }
    if (V.hoverCity === cv.city) {
      const br = s.previousSibling;
      if (br && br.nodeName === "BR") {
        br.remove();
      }
      s.remove();
    } else {
      s.textContent = "Click to open its City View";
    }
  }
}
