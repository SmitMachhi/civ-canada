// The social card (web/og-image.png): the app's home view, no lens and nothing selected, drawn by
// the Share feature's own composition (app/shareImage.js) and scaled to 1200x630.
//
// The app runs in a fixed-size iframe, so the home framing does not depend on the browser window.
// composeImage is imported inside the iframe, so it shares the app's icon and estimate state.
// When done, window.ogCard holds {ok, dataUrl} (or {ok: false, error}) for a script to read.
export const CARD_W = 1200;
export const CARD_H = 630;
const SRC_W = 1600; // composeImage's width; 840 high keeps the card's 1.905:1 shape
const SRC_H = Math.round((SRC_W * CARD_H) / CARD_W);

const status = (msg) => {
  document.getElementById("status").textContent = msg;
};

// Polls until test() returns a truthy value; rejects after ms.
function until(test, ms, what) {
  const t0 = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      let v = null;
      try {
        v = test();
      } catch { /* the frame is still loading */ }
      if (v) {
        resolve(v);
      } else if (Date.now() - t0 > ms) {
        reject(new Error(`timed out waiting for ${what}`));
      } else {
        setTimeout(tick, 100);
      }
    };
    tick();
  });
}

// The app is ready when its loading screen is gone and the Advisors extension (the last to load)
// has added its button: by then the static layers and banners are in place.
async function appReady(frame) {
  await until(() => frame.contentWindow.__app, 30000, "the app");
  const doc = frame.contentDocument;
  await until(() => !doc.getElementById("loading"), 30000, "the map data");
  await until(() => doc.getElementById("btn-advisors"), 30000, "the extensions");
  return frame.contentWindow;
}

async function render() {
  const frame = document.getElementById("app");
  frame.src = "../index.html";
  const win = await appReady(frame);
  status("Drawing…");
  // An import run by the frame's own Function loads into the frame's module map, so it is the
  // same module instance the app uses.
  const url = new URL("js/app/shareImage.js", win.location.href).href;
  const mod = await win.Function("u", "return import(u)")(url);
  const src = mod.composeImage(win.__app.shareInfo(), { height: SRC_H });
  const out = document.getElementById("card");
  const g = out.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, CARD_W, CARD_H);
  return out.toDataURL("image/png");
}

render().then((dataUrl) => {
  window.ogCard = { ok: true, dataUrl };
  status(`Done: ${CARD_W}×${CARD_H}. Save it with the snippet in the README.`);
}, (err) => {
  window.ogCard = { ok: false, error: String(err) };
  status(`Failed: ${err.message}`);
});
