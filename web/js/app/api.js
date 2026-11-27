// Building blocks of the extension API (the `app` object that main.js creates and hands to
// ext/*/install(app)), one file each:
//
//   createEmitter()            app.on / app.off / app.emit (app/emitter.js)
//   createHashState(opts)      the shareable URL hash: core keys (lens, city, province, at; see
//                              app/urlstate.js) plus keys that extensions register with
//                              app.hash.register(key, {get, set}) (app/hashState.js)
//   createModes(app)           app.registerMode / app.setMode (one active mode; Esc leaves it)
//                              (app/modes.js)
//   createUi(app, opts)        app.ui.dock / undock / addTopButton / toast (app/docks.js)
//   createMapToggles(opts)     app.ui.addMapToggle / mapToggles: switches for map layers, kept in
//                              the hash (layers=) (app/mapToggles.js)
//
// main.js assembles the full `app` (see its "extension API" section); the exact surface is
// documented there.
export { createEmitter } from "./emitter.js";
export { createHashState } from "./hashState.js";
export { createModes } from "./modes.js";
export { createUi } from "./docks.js";
export { createMapToggles } from "./mapToggles.js";
