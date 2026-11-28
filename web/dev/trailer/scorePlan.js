// The score's plan: chords, hits, chimes, horn lines and bus levels, placed on the storyboard's own
// clock (its shot times and cues), so a re-timed storyboard stays in sync.
import { fadeOf } from "./storyboard.js";

/** Small seeded PRNG so every render is the same. */
export function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- the plan: chords, hits and chimes on the storyboard's clock

/** Times (absolute seconds) the music hangs on, read from the storyboard. */
function clock(sb) {
  const S = Object.fromEntries(sb.shots.map((s) => [s.id, s]));
  const need = ["title", "rockies", "cities", "lenses", "improvements", "city", "trade", "end"];
  for (const id of need) {
    if (!S[id]) {
      throw new Error(`score: storyboard has no "${id}" shot`);
    }
  }
  // where a transition actually lands on screen: a dip is darkest half-way, a punch cuts at 40% of
  // its length
  const hit = (id) => {
    const s = S[id], f = fadeOf(sb, s);
    return s.t0 + (s.trans === "dip" ? f * 0.5 : s.trans === "punch" ? f * 0.4 : 0);
  };
  const at = (id, f) => S[id].t0 + (S[id].t1 - S[id].t0) * f;
  const cue = (id, k, fb) => S[id].t0 + (S[id].cues?.[k] ?? fb);
  return { S, hit, at, cue, end: sb.duration };
}

// Voicings are listed voice by voice (each array index is one voice), so a voice that keeps its
// note across a change is tied rather than struck again.
const D_ADD9 = [57, 62, 64, 66], D = [57, 62, 66, 69], BM7 = [59, 62, 66, 69], G_ADD9 = [59, 62,
    67, 69];
const EM7 = [59, 62, 64, 67], ASUS = [57, 62, 64, 69], A = [57, 61, 64, 69];
const DMAJ9 = [57, 61, 64, 66], GMAJ9 = [57, 59, 62, 66], ASUS9 = [57, 59, 62, 64];
export const A1 = 33, B1 = 35, D2 = 38, E2 = 40, FS2 = 42, G2 = 43, A2 = 45;
// chord roots (pitch class): the brass only plays a chord's root and fifth, never the added seconds
// and suspensions
const ROOT = new Map([[D_ADD9, 2], [D, 2], [DMAJ9, 2], [BM7, 11], [G_ADD9, 7], [GMAJ9, 7], [EM7,
    4], [ASUS, 9], [A, 9], [ASUS9, 9]]);
export const isRootOrFifth = (pad, m) => [0, 7].includes((((m - ROOT.get(pad)) % 12) + 12) % 12);

// The motif A–D–E–A–F# always in one rhythmic cell, long–short–short–long–held (2:1:1:2:4 units),
// each statement choosing only its unit length.
export const MOTIF = [69, 74, 76, 81, 78];
const CELL = [0, 2, 3, 4, 6]; // onsets in units
const motifAt = (t0, unit, n = 5) => CELL.slice(0, n).map((u) => t0 + u * unit);


function chordsOf({ hit, at, cue, t }) {
  // chords: t (when it should be fully there), bass, pad voices, up (violins double these voices an
  // octave up: true = the top two)
  const chords = [
    { t: 0, bass: D2, pad: D_ADD9 },
    { t: hit("rockies") + 0.1, bass: B1, pad: BM7 },
    { t: at("rockies", 0.5), bass: G2, pad: G_ADD9 },
    { t: hit("cities"), bass: D2, pad: D },
    { t: at("cities", 0.35), bass: E2, pad: EM7 },
    // bass falls to A1 against the rising top (no hidden octaves)
    { t: t("cities", "t1") - 1.6, bass: A1, pad: ASUS },
    { t: t("cities", "t1") - 0.9, bass: A1, pad: A },
    { t: t("lenses", "t0"), bass: D2, pad: D_ADD9, up: true },
    { t: cue("lenses", 1, 2.3), bass: B1, pad: BM7, up: true },
    { t: cue("lenses", 2, 3.8), bass: G2, pad: G_ADD9, up: true },
    // G → A → D/F#: contrary motion against the bass
    { t: t("lenses", "t1") - 0.9, bass: A2, pad: A, up: true },
    // no violin F#: the third is already in the bass
    { t: t("improvements", "t0"), bass: FS2, pad: D, up: [3] },
    { t: cue("improvements", 1, 1.85), bass: G2, pad: G_ADD9, up: true },
    { t: cue("improvements", 3, 3.25), bass: E2, pad: EM7, up: true },
    { t: t("improvements", "t1") - 0.6, bass: A1, pad: ASUS, up: true },
    { t: t("city", "t0") + 0.2, bass: D2, pad: DMAJ9 },
    { t: cue("city", 0, 1.1), bass: G2, pad: GMAJ9 },
    { t: at("city", 0.64), bass: B1, pad: GMAJ9 },
    { t: t("city", "t1") - 0.9, bass: A2, pad: ASUS9 },
    { t: hit("trade"), bass: G2, pad: G_ADD9, up: true },
    { t: at("trade", 0.43), bass: A2, pad: ASUS, up: true },
    { t: t("trade", "t1") - 0.85, bass: A2, pad: A, up: true },
    { t: t("end", "t0"), bass: D2, pad: D, up: true, last: true },
  ];
  return chords;
}

function hitsOf({ hit, t }) {
  // timpani-like hits: [time, midi, velocity]. The lenses cut is an accent (the chord lands with
  // it, the strings dip just before it); the improvements cut is camera-continuous and has none.
  const timp = [
    [0.04, D2, 0.26],
    [hit("rockies"), B1 + 12, 0.4],
    [hit("cities"), D2, 0.8],
    [t("lenses", "t0"), D2, 0.64],
    [hit("trade"), G2, 0.82],
    [t("end", "t0"), D2, 0.9],
  ];
  // soft noise swells into the big cuts: [hit time, length, level]
  // softer under the horn
  const risers = [[hit("cities"), 0.7, 1], [hit("trade"), 0.8, 1], [t("end", "t0"), 0.9, 0.55]];
  return { timp, risers };
}

function chimesOf({ cue, t, end }) {
  // bells / chimes: [time, midi, velocity, decay scale]
  const bells = [];
  // title: the motif's first three notes, softly
  motifAt(0.3, 0.35, 3).forEach((x, i) => bells.push([x, MOTIF[i], i ? 0.5 : 0.55, i === 2 ? 1.6
      : 1.3]));
  bells.push(
    // new lenses
    [cue("lenses", 1, 2.3), 78, 0.45, 1], [cue("lenses", 2, 3.8), 83, 0.42, 1],
    // map layers appearing (roads, hubs, military, wonders), climbing the D pentatonic
    [cue("improvements", 0, 1.15), 81, 0.5, 1], [cue("improvements", 1, 1.85), 83, 0.5, 1],
    [cue("improvements", 2, 2.55), 86, 0.5, 1], [cue("improvements", 3, 3.25), 88, 0.55, 1.2],
    [cue("improvements", 3, 3.25) + 0.11, 93, 0.25, 1.2],
    // the city screen opening
    [cue("city", 0, 1.1), 86, 0.35, 1.2],
  );
  // ... then the motif echoed quietly
  motifAt(cue("city", 1, 1.3) + 0.9, 0.3, 3).forEach((x, i) => bells.push([x, MOTIF[i], i ? 0.3
      : 0.32, i === 2 ? 1.5 : 1.2]));
  // horn lines: [time, midi, length, velocity]. The horn sits an octave above the pad brass so the
  // line reads.
  const horn = [];
  const lu = 0.25;
  motifAt(t("lenses", "t0") + 0.08, lu, 3).forEach((x, i) => horn.push([x, MOTIF[i], i === 2 ? 1.2
      : (CELL[i + 1] - CELL[i]) * lu + 0.06, 0.5]));
  // the whole motif as a pickup across the end of trade, its last note (F#, the third of D) landing
  // on the end card with the timpani, then held while the chord rings out
  const e0 = t("end", "t0"), eu = 0.26, lastEnd = end - 1.0;
  const eon = motifAt(e0 - CELL[4] * eu, eu);
  MOTIF.forEach((m, i) => {
    const len = i === 4 ? lastEnd - e0 : eon[i + 1] - eon[i] + 0.06;
    horn.push([eon[i], m, len, i === 4 ? 0.72 : 0.66]);
    bells.push([eon[i], m, i === 4 ? 0.62 : 0.5, i === 4 ? 1.8 : 1.1]);
  });
  return { bells, horn, lastEnd };
}

function levelsOf({ hit, cue, t, end }) {
  // bus levels over time (the dynamic arc): [time, level]
  const city0 = t("city", "t0"), lens0 = t("lenses", "t0"), wond = cue("improvements", 3, 3.25);
  const levels = {
    strings: [[0, 0.2], [t("rockies", "t0"), 0.26], [hit("rockies") + 0.8, 0.52], [hit("cities"),
        0.56], [lens0 - 0.4, 0.62],
      [lens0 - 0.02, 0.5], [lens0 + 0.35, 0.8], [t("improvements", "t0"), 0.82], [t("improvements",
          "t1") - 0.3, 0.92],
      [city0 + 0.6, 0.3], [t("city", "t1") - 0.5, 0.38], [hit("trade"), 0.85], [t("end", "t0"),
          1.0], [end, 1.0]],
    brass: [[0, 0], [hit("cities"), 0], [hit("cities") + 1.2, 0.35], [lens0 - 0.4, 0.45],
        [lens0 - 0.02, 0.38], [lens0 + 0.4, 0.6],
      [t("improvements", "t0"), 0.58], [wond, 0.72], [t("improvements", "t1") - 0.4, 0.68],
      [city0 + 0.8, 0], [t("city", "t1") - 0.4, 0], [hit("trade") + 0.5, 0.75], [t("end", "t0"),
          1.0], [end, 1.0]],
    drone: [[0, 0.32], [hit("rockies"), 0.7], [lens0, 0.85], [city0 + 0.5, 0.5], [t("end", "t0"),
        1], [end, 1]],
  };
  return levels;
}

export function plan(sb) {
  const c = clock(sb);
  const { S, end } = c;
  c.t = (id, k) => S[id][k];
  const chords = chordsOf(c);
  const { timp, risers } = hitsOf(c);
  const { bells, horn, lastEnd } = chimesOf(c);
  const levels = levelsOf(c);
  return { chords, timp, risers, bells, horn, levels, end, lastEnd, fadeFrom: end - 0.65 };
}

