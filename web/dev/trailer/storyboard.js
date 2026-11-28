// The trailer's storyboard: shots, camera moves and the words on screen. Every number shown comes
// from web/data at render time (facts.js); every place is a city of cities.json looked up by name,
// or picked from the data (the largest city, the largest freight flow). The shots are in
// shotsOpen.js, shotsMap.js, shotsCity.js and shotsTrade.js.
//
// The end card prints the project's web address from the app's one constant, SITE_URL in
// js/app/shareImage.js. There is none yet (it is empty), so the card shows `cta` instead.
import { SITE_LABEL } from "../../js/app/shareImage.js";
import { gatherFacts } from "./facts.js";
import { openingShots } from "./shotsOpen.js";
import { mapShots } from "./shotsMap.js";
import { cityShot } from "./shotsCity.js";
import { closingShots } from "./shotsTrade.js";
import { clamp01, smooth } from "./overlays.js";

export const CONFIG = {
  title: "Canada",
  subtitle: "as a strategy game — built from real public data",
  name: "civ-canada", // the project, named on the end card
  url: SITE_LABEL, // shown big on the end card ("" shows the cta line instead)
  cta: "Open source", // shown on the end card while url is empty ("" hides the line)
};

// W × H is the logical frame all layout is written in (frames.js scales it to the output size);
// FPS is the default frame rate (every move is a function of seconds: retime() changes it).
export const FPS = 30;
export const W = 1920, H = 1080;
const FADE = 0.45; // crossfade between shots, s

// Shot boundaries, absolute seconds. score.js hangs the music on these and on the shots' ids and
// cues.
const T = { ROCK: 3.1, CITIES: 5.8, LENS: 9.8, IMP: 15.3, CITY: 19.9, TRADE: 24.6, END: 27.4,
    OUT: 30 };

/**
 * Build the shot list. Each shot: {id, t0, t1, render(sec) → [{view, alpha}] (map layers to blend,
 * in order), overlay(ctx, sec, frame)} where sec is the shot's local time and frame =
 * {toScreen(x, y) → output px}.
 *
 * Transitions (`trans` on the incoming shot): "dip" = through dark (only out of the title),
 * "punch" = a quick zoom-through cut between places far apart, "cut" = the camera carries on from
 * the previous shot's last frame (one continuous move across the shot boundary).
 */
export function buildStoryboard(stage, cfg = CONFIG) {
  const shots = [];
  const B = {
    stage, data: stage.data, cfg, T, W, H, F: gatherFacts(stage, W, H),
    // whole-map look: no banners or province names
    WIDE: { banners: false, resources: false, labels: false },
    shot: (s) => { shots.push(s); return s; },
  };
  const cities = openingShots(B);
  const imp = mapShots(B, cities);
  const { panel } = cityShot(B, imp);
  closingShots(B);
  const duration = T.OUT;
  return {
    shots, duration, fps: FPS, frames: Math.round(duration * FPS), fade: FADE, cfg, facts: B.F,
        panel,
  };
}

/** The same storyboard at another frame rate: only the frame count changes, never a time. */
export const retime = (sb, fps) => ({ ...sb, fps, frames: Math.round(sb.duration * fps) });

/** Shots visible at absolute time T, each with its transition progress `alpha` (0..1 over the
 * incoming shot's fade). A shot stays on screen until the next one is fully in (whatever its own t1
 * says), and everything under a fully opaque shot is dropped. Transitions (`trans` on the incoming
 * shot): undefined = crossfade (FADE s); "dip" = through dark (DIP s); "punch" = zoom-through cut
 * (PUNCH s; frames.js draws it); "cut" = none (the camera carries on). */
const DIP = 0.6, PUNCH = 0.4;
export const fadeOf = (sb, s) => s.fade ?? ({ dip: DIP, punch: PUNCH, cut: 0 }[s.trans] ?? sb.fade);
export function activeShots(sb, t) {
  const out = [];
  sb.shots.forEach((s, i) => {
    const next = sb.shots[i + 1];
    const end = next ? Math.max(s.t1, next.t0 + fadeOf(sb, next)) : s.t1;
    if (t < s.t0 || t >= end) {
      return;
    }
    const f = fadeOf(sb, s);
    const alpha = i === 0 || f <= 0 ? 1 : clamp01((t - s.t0) / f);
    out.push({ shot: s, alpha: s.trans ? alpha : smooth(alpha), sec: t - s.t0 });
  });
  let k = out.length - 1;
  while (k > 0 && out[k].alpha < 1) {
    k--;
  }
  return out.slice(k);
}
