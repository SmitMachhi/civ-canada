// The social card (web/og-image.png), 1200x630: the app's terrain map across the whole card, the
// capital and the three largest cities on the app's banner plates, and one caption (flag,
// wordmark, what this is, the data credit). The card has its own composition (og/*.js) and the
// Share image of the app is not involved; every map and banner pixel is still drawn by the app.
//
// The app runs in an iframe and its modules are imported inside that frame, so they are the
// instances the app itself uses (icons, estimates, measured banners).
// When done, window.ogCard holds {ok, dataUrl, checks} (or {ok: false, error}) for a script to
// read; the page also shows the card at 600x315, about the size of a link preview.
import { CARD_W, CARD_H, cardFrame, insideWorld, paintMap } from "./og/frame.js";
import { paintBanners } from "./og/banners.js";
import { paintCaption } from "./og/caption.js";
import { publishers } from "./og/credit.js";

const APP_MODULES = [
  "js/render/map.js", "js/render/banner/measure.js", "js/render/banner/plate.js",
  "js/render/banner/place.js", "js/render/banner/style.js", "js/world.js", "js/main/home.js",
  "js/ui/flag.js", "js/app/shareText.js",
];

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
// has added its button: by then the static layers are registered.
async function appReady(frame) {
  await until(() => frame.contentWindow.__app, 30000, "the app");
  const doc = frame.contentDocument;
  await until(() => !doc.getElementById("loading"), 30000, "the map data");
  await until(() => doc.getElementById("btn-advisors"), 30000, "the extensions");
  return frame.contentWindow;
}

// An import run by the frame's own Function loads into the frame's module map.
async function appModules(win) {
  const load = (path) => win.Function("u", "return import(u)")(new URL(path, win.location.href));
  return Object.assign({}, ...await Promise.all(APP_MODULES.map(load)));
}

const CLEAR = 8; // px a banner plate keeps from the flag and the caption's text
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Draw the card into a canvas of the app's frame; returns it with the facts a script checks. */
function compose(win, mods) {
  const app = win.__app;
  const cv = win.document.createElement("canvas");
  cv.width = CARD_W;
  cv.height = CARD_H;
  const ctx = cv.getContext("2d");
  const f = cardFrame(mods.landBox(app.w, app.data.world));
  paintMap(ctx, app, f, mods.drawStatic);
  const pubs = publishers(app.data.sources);
  const caption = paintCaption(ctx, mods, pubs);
  const { plates, left } = paintBanners(ctx, app, f, mods);
  const grown = plates.map((p) => ({ x: p.x - CLEAR, y: p.y - CLEAR, w: p.w + 2 * CLEAR,
    h: p.h + 2 * CLEAR }));
  const checks = {
    insideWorld: insideWorld(f, app.data.world),
    captionFits: caption.fits,
    captionClear: !grown.some((p) => caption.rects.some((r) => overlap(p, r))),
    citiesLeftOut: left,
    plates, caption: caption.rects, tagline: caption.tagline, credit: caption.credit,
    publishers: pubs.length, sources: app.data.sources.length,
  };
  checks.pass = checks.insideWorld && checks.captionFits && checks.captionClear && !left.length;
  return { cv, checks };
}

async function render() {
  const frame = document.getElementById("app");
  frame.src = "../index.html";
  const win = await appReady(frame);
  status("Drawing…");
  const { cv, checks } = compose(win, await appModules(win));
  document.getElementById("card").getContext("2d").drawImage(cv, 0, 0);
  const half = document.getElementById("half").getContext("2d");
  half.imageSmoothingQuality = "high";
  half.drawImage(cv, 0, 0, CARD_W / 2, CARD_H / 2);
  return { dataUrl: cv.toDataURL("image/png"), checks };
}

render().then((card) => {
  window.ogCard = { ok: true, ...card };
  const note = card.checks.pass ? "Save it with the snippet in the README."
    : "A layout check failed: see window.ogCard.checks.";
  status(`Done: ${CARD_W}×${CARD_H}. ${note}`);
}, (err) => {
  window.ogCard = { ok: false, error: String(err) };
  status(`Failed: ${err.message}`);
});
