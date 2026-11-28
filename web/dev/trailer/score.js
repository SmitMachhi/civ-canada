// The trailer's soundtrack, composed and synthesised in code (no samples): a short, warm score in D
// major whose chord changes, hits and chimes are placed from the storyboard's own shot times and
// cues, so a re-timed storyboard stays in sync.
//
//   buildScore(sb) → Promise<{buffer: AudioBuffer, stats}>    renders offline at 48 kHz stereo,
//                                       then normalises to about -16 LUFS with a true-peak ceiling
//                                       of -1 dBTP
//   loudness(channels, sr) → {lufs, truePeak, samplePeak} BS.1770 integrated loudness
//   (mastering.js) toWav(buffer) → Blob 24-bit PCM WAV
//
// The motif (A–D–E–A–F#: up a fourth, a step, a fourth, down a third, always in the rhythm
// long–short–short–long–held) is only hinted at the title (three bells), sounded by the horn as the
// lenses come in, echoed in the city screen, and stated whole by horn and bells as a pickup out of
// trade whose last note lands on the end card. The plan is in scorePlan.js, the synthesiser in
// synth.js and voices.js.
import { A1, A2, D2, isRootOrFifth, plan, prng } from "./scorePlan.js";
import { SR, Synth, rc } from "./synth.js";
import { bass, bell, brass, drone, riser, strings, timp } from "./voices.js";
import { master } from "./mastering.js";

export { SR } from "./synth.js";
export { MOTIF } from "./scorePlan.js";
export { loudness } from "./mastering.js";
export { toWav } from "./wav.js";

function buses(S, P, opts) {
  const b = {
    strings: S.bus(P.levels.strings, 0.55),
    brass: S.bus(P.levels.brass, 0.5),
    // the bass follows the strings' arc
    low: S.bus(P.levels.strings.map(([t, v]) => [t, 0.08 + 0.72 * v]), 0.25),
    drone: S.bus(P.levels.drone, 0.15),
    perc: S.bus([[0, 1]], 0.35),
    chimes: S.bus([[0, 1]], 0.7, 0.9),
    lead: S.bus([[0, 1]], 0.5),
  };
  for (const [name, g] of Object.entries(b)) {
    if (opts.mute?.includes(name)) {
      g.gain.cancelScheduledValues(0);
      g.gain.value = 0;
    }
  }
  return b;
}

function droneDuck(P) {
  const duck = [];
  for (const c of P.chords) {
    // the D pedal stays only under a D bass; under A it steps back, under anything else (F#
    // included: a low D a third under F#2 is mud) it all but stops
    const v = c.bass === D2 ? 1 : c.bass === A2 || c.bass === A1 ? 0.5 : 0.12;
    if (!duck.length || duck[duck.length - 1][1] !== v) {
      duck.push([c.t, v]);
    }
  }
  return duck;
}

// Chords. A voice is held while its note stays and struck again only when it moves. A moving voice
// crossfades quickly (the new note starts 0.1 s early, the old one releases over 0.3 s from the
// change), so chords arrive clean and short chords really sound; only the last chord takes a long
// release, and the reverb does the rest.
const LEAD = 0.1, XREL = 0.3;

/** Runs per voice from fn(chord) → notes (null = this voice rests in that chord):
 *  [[{m, t0, t1, k, enter, rel}]]. */
function segs(P, fn) {
  const runs = [], open = [];
  P.chords.forEach((c, k) => {
    const notes = fn(c);
    const nv = Math.max(notes.length, open.length);
    for (let v = 0; v < nv; v++) {
      const m = notes[v] ?? null, cur = open[v];
      if (cur && cur.m === m) {
        continue; // tied
      }
      if (cur) {
        cur.t1 = c.t - 0.02;
        cur.rel = m === null ? 0.6 : XREL;
        open[v] = null;
      }
      if (m === null) {
        continue;
      }
      const r = { m, t0: Math.max(0, c.t - (k === 0 ? 0 : LEAD)), t1: P.lastEnd, k, enter: !cur,
          rel: 1.3 };
      (runs[v] ??= []).push(r);
      open[v] = r;
    }
  });
  return runs;
}

function playChords(S, P, b) {
  const nChords = P.chords.length;
  const upVoices = (c) => (c.up === true ? [2, 3] : Array.isArray(c.up) ? c.up : []);
  const pans = [-0.7, -0.25, 0.25, 0.7];
  const attOf = (r, slow) => (r.k === 0 ? 0.9 : r.k === nChords - 1 ? 0.5 : r.enter ? slow : 0.45);
  segs(P, (c) => c.pad).forEach((runs, v) => {
    for (const r of runs) {
      strings(S, b.strings, r.m, r.t0, r.t1,
        { vel: 0.85, att: attOf(r, 0.75), rel: r.rel, pan: pans[v] });
    }
  });
  // violins an octave up
  segs(P, (c) => c.pad.map((m, v) => (upVoices(c).includes(v) ? m + 12 : null))).forEach((runs,
      v) => {
    for (const r of runs) {
      strings(S, b.strings, r.m, r.t0, r.t1,
        { vel: 0.45, att: attOf(r, 0.9) + 0.1, rel: r.rel, bright: 1.05, pan: -pans[v] });
    }
  });
  // brass: root and fifth only
  segs(P, (c) => c.pad.map((m) => (isRootOrFifth(c.pad, m) ? m : null))).forEach((runs, v) => {
    for (const r of runs) {
      const att = r.k === nChords - 1 ? 0.6 : r.enter ? 0.9 : 0.5;
      brass(S, b.brass, r.m, r.t0, r.t1, { vel: 0.8, att, rel: r.rel, pan: pans[v] * 0.6 });
    }
  });
  segs(P, (c) => [c.bass])[0].forEach((r) => {
    bass(S, b.low, r.m, r.t0, r.t1, { vel: 0.9, att: r.k === 0 ? 0.5 : 0.45, rel: r.rel });
  });
}

function playHits(S, P, b) {
  for (const [t, m, v] of P.timp) {
    timp(S, b.perc, m, t, v);
  }
  for (const [t, l, v] of P.risers) {
    riser(S, b.perc, t, l, v);
  }
  for (const [t, m, v, d] of P.bells) {
    bell(S, b.chimes, m, t, v, d);
  }
  for (const [t, m, l, v] of P.horn) {
    const t1 = Math.min(t + l, P.lastEnd);
    brass(S, b.lead, m, t, t1,
      { vel: v * 2.1, att: 0.09, rel: t1 >= P.lastEnd ? 1.0 : 0.25, pan: 0.1, bright: 1.35 });
  }
}

/** opts (for checking the mix): {mute: [bus names: strings, brass, low, drone, perc, chimes, lead],
 *  master: false skips the loudness/limiter stage} */
export async function buildScore(sb, opts = {}) {
  const P = plan(sb);
  const len = Math.round(SR * P.end);
  const ctx = new OfflineAudioContext(2, len, SR);
  const rnd = prng(20261125);
  const S = new Synth(ctx, rnd);
  const b = buses(S, P, opts);
  drone(S, b.drone, P.lastEnd, P.end, droneDuck(P));
  playChords(S, P, b);
  playHits(S, P, b);

  // master: a short fade at the very end; the voices' own releases have already taken the chord
  // most of the way
  const fadeLen = P.end - 0.02 - P.fadeFrom;
  S.master.gain.setValueAtTime(1, 0);
  S.master.gain.setValueCurveAtTime(rc(1, 0, 256), P.fadeFrom, fadeLen);

  const t0 = performance.now();
  const buffer = await ctx.startRendering();
  const renderMs = Math.round(performance.now() - t0);
  const stats = opts.master === false ? {} : master(buffer);
  return {
    buffer, stats: {
      ...stats, renderMs, nodes: S.count, chords: P.chords.map((c) => +c.t.toFixed(2)),
      hits: P.timp.map((h) => +h[0].toFixed(3)), bells: P.bells.map((x) => +x[0].toFixed(3)),
    },
  };
}
