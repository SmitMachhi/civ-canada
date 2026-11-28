// The static map layers (ext/layers) on the landscape scene, through the real layer factories.
import { drawStatic } from "../../js/render/map.js";
import { createModel } from "../../js/ext/layers/model.js";
import { makeLayers } from "../../js/ext/layers/layers.js";
import { sceneLayerData } from "./layerData.js";
import { sceneWorld } from "./scene.js";
import { DPR, R, TIERS, makeCanvas, section, tierBlock, tierName } from "./ui.js";

export function renderLayers() {
  const sec = section("layers", "Map layers",
      "The static map layers (<code>ext/layers/layers.js</code> over "
      + "<code>render/art/improvements.js</code> and <code>render/art/sites.js</code>) on the "
      + "synthetic landscape with made-up data: a freeway (Hwy 1, Hwy 2), a major highway (dirt "
      + "track, from R 18px), rail (main and secondary; beside the road where they share links), "
      + "ports, airports, Defence forts by tier, large Defence land (red hatching), a park with "
      + "protected land, the three wonder kinds with plaques (from R 30px) and four trade arcs "
      + "(truck, pipeline, water, rail). Roads, rail and hubs start at R 10px.");
  const w = sceneWorld();
  const model = createModel(w);
  for (const [name, data] of Object.entries(sceneLayerData(w))) {
    model.setData(name, data);
  }
  const on = { roads: true, rail: true, hubs: true, military: true, wonders: true, trade: true };
  const layers = makeLayers(model, on);
  const W = w.raw.width, H = w.raw.height;
  for (const Rpx of TIERS) {
    const s = Rpx / R;
    const crop = Rpx >= 44 ? { x0: W * 0.12, y0: H * 0.3, x1: W * 0.62, y1: H * 0.98 }
      : { x0: 0, y0: 0, x1: W, y1: H };
    const cssW = Math.ceil((crop.x1 - crop.x0) * s), cssH = Math.ceil((crop.y1 - crop.y0) * s);
    const note = Rpx >= 44 ? "centre crop" : "";
    const ctx = makeCanvas(tierBlock(sec, tierName(Rpx), note), cssW, cssH);
    const T = {};
    const o = {
      lens: null, showResources: false, edgeFog: false, labels: true, layers, timings: T,
    };
    drawStatic(ctx, { ...crop, s, dpr: DPR, cssW, cssH }, w, o);
    const ms = Object.entries(T).filter(([k]) => k.startsWith("layer:"))
      .map(([k, v]) => `${k.slice(6)} ${v.toFixed(1)}`).join(" · ");
    ctx.canvas.title = `layer ms (first paint, includes sprite painting): ${ms}`;
  }
}
