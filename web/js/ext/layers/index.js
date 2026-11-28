// Map-art extension: tile improvements (the National Highway System and other highways, railways,
// airports), National Defence properties as forts and freight trade routes, each as a static
// layer drawn into the cached map (nothing animates; an idle map draws no frames), with a switch
// in the "Map" menu, and wonders with their protected land; disasters (disasters.js) load
// when their switch is first turned on. Ports (Natural Earth, one size) share the airports'
// switch, as upstream's "Ports & airports". The province panel gains a section per loaded file
// (provinceExtras.js).
//
// Data: infrastructure, military, wonders and trade .json (loaded eagerly by main.js right after
// the first frame; app.loadData returns the same promise). A missing file (null) leaves its
// layers off. Defaults: roads, rail, airports, military and wonders on (from the region view in:
// see each layer's minRpx), trade routes off.
import { createModel } from "./model.js";
import { makeLayers } from "./layers.js";
import { tips } from "./tips.js";
import { installProvinceExtras } from "./provinceExtras.js";
import { militarySection } from "./provinceMilitary.js";
import { installDisasters } from "./disasters.js";

const TOGGLES = [
  { id: "roads", label: "Roads", icon: "t-road", def: true, layers: ["roads"],
    title: "National Highway System and freeways; other multi-lane highways when zoomed in",
    vintage: "roads" },
  { id: "rail", label: "Railways", icon: "t-rail", def: true, layers: ["rail"],
    title: "Main lines; other Class 1, passenger and commuter lines when zoomed in",
    vintage: "rail" },
  { id: "hubs", label: "Ports & airports", icon: "d-harbor", def: true, layers: ["hubs"],
    title: "Ports from Natural Earth, all one size (no open source gives tonnage), and "
      + "airports with Statistics Canada passenger and cargo counts, 2025" },
  { id: "military", label: "Military", icon: "m-fort", def: true, layers: ["forts", "restricted"],
    title: "National Defence properties (Directory of Federal Real Property) as forts, sized by "
      + "land area; properties of 200 km² or more hatch their own hex" },
  { id: "wonders", label: "Wonders", icon: "w-landmark", def: true,
    layers: ["protected", "wonders", "plates"],
    title: "The most-visited national parks and Parks Canada places, and the universities with "
      + "the most federal research awards; each picked by a rule shown in its tooltip, and an "
      + "editorial selection of iconic landmarks" },
  { id: "trade", label: "Trade routes", icon: "t-trade", def: false, layers: ["trade"],
    title: "The 30 largest 2017 freight flows between census metropolitan area and "
      + "whole-province zones at least 150 km apart (air, rail and for-hire truck only, "
      + "Statistics Canada CFAF). Flows with a rest-of-province zone are not drawn; route "
      + "tooltips name them." },
];
const DATA = ["infrastructure", "military", "wonders", "trade", "landmarks"];

export function install(app) {
  const model = createModel(app.w);
  const on = Object.fromEntries(TOGGLES.map((t) => [t.id, t.def]));
  const ids = new Set(TOGGLES.flatMap((t) => t.layers));
  const layers = makeLayers(model, on, { tips, app }).filter((l) => ids.has(l.id));
  for (const l of layers) {
    app.registerStaticLayer(l);
  }

  // A toggle with a `vintage` key is added again once infrastructure.json names its source's date.
  const addToggle = (t, vintage) => app.ui.addMapToggle({
    id: t.id, label: t.label, icon: t.icon, default: t.def,
    title: vintage ? `${t.title} (${vintage})` : t.title,
    get: () => on[t.id],
    set: (v) => {
      on[t.id] = !!v;
      app.requestDraw();
    },
  });
  for (const t of TOGGLES) {
    addToggle(t);
  }

  const apply = (name, data) => {
    model.setData(name, data);
    if (name === "infrastructure" && data) {
      for (const t of TOGGLES.filter((x) => x.vintage)) {
        addToggle(t, data.vintage[t.vintage]);
      }
    }
    app.requestDraw();
  };
  for (const name of DATA) {
    if (app.data[name] !== undefined) {
      apply(name, app.data[name]);
    } else {
      app.loadData(name).then((d) => apply(name, d),
        (err) => console.warn(`map layers: ${name} failed to load`, err));
    }
  }

  const disasters = installDisasters(app);
  installProvinceExtras(app, [{ data: "military", html: militarySection },
    { data: "disasters", html: disasters.section }]);

  // For debugging and the gallery: the model and switches.
  app.mapArt = { model, on, layers };
}
