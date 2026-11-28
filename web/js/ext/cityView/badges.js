// City-type badges on the map banners. render/banners.js draws a badge on banners that show their
// yield row (zoomed in) when app.state.cityBadges (Map id → {label, color}) has one. districts.json
// is big, so it loads only once the map is zoomed in that far.
import { badgeOf } from "./districts.js";

const BADGE_RPX = 24; // banners.js shows yield rows above this hex radius

export function installBadges(app) {
  function setBadges(dd) {
    if (!dd?.cities) {
      return;
    }
    const map = new Map();
    for (const c of app.data.cities) {
      const b = badgeOf(dd, c.id);
      if (b?.district) {
        map.set(c.id, { label: b.label, color: b.color });
      }
    }
    app.state.cityBadges = map;
    app.requestDraw();
  }
  const wantBadges = (Rpx) => {
    if (Rpx > BADGE_RPX && app.data.districts === undefined) {
      app.loadData("districts").catch(() => {});
    }
  };
  app.on("data", (e) => {
    if (e?.name === "districts") {
      setBadges(e.data);
    }
  });
  app.on("camera", (e) => wantBadges(e?.Rpx ?? 0));
  if (app.data.districts) {
    setBadges(app.data.districts);
  } else {
    wantBadges(app.w.grid.R * app.cam.scale);
  }
}
