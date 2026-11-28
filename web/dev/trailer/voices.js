// The score's instruments, each a function that schedules nodes on a Synth (synth.js): section
// strings, soft brass, the bass, timpani, bells, noise risers and the drone.
import { mtof, strikeEnv, sustainEnv } from "./synth.js";

/** Section strings: five saws at uneven, narrow detunes and levels spread across the stereo field
 * (an ensemble,
 *  not a supersaw), each with its own delayed vibrato at its own rate and phase (players are never
 *  in step), two gentle low-passes and a slow attack. */
export function strings(S, dest, m, t0, t1, { vel = 1, att = 0.8, rel = 1.3, bright = 1, pan = 0,
    spread = 1, vib = 4 } = {}) {
  const f = mtof(m), end = t1 + rel + 0.05;
  const out = S.ctx.createGain();
  sustainEnv(out.gain, t0, t1, att, rel, vel * 0.045);
  const lp1 = S.ctx.createBiquadFilter(), lp2 = S.ctx.createBiquadFilter();
  lp1.type = lp2.type = "lowpass";
  const fc = Math.min(7000, (600 + 2.4 * f) * bright);
  lp1.frequency.value = fc; lp1.Q.value = 0.5;
  lp2.frequency.value = fc * 1.5; lp2.Q.value = 0.4;
  lp1.connect(lp2).connect(out).connect(dest);
  [-7, -3, 0, 4, 8].forEach((dt, i) => {
    const o = S.osc("sawtooth", f, t0, end, (dt + (S.rnd() - 0.5) * 3) * spread);
    // its own LFO, started at a random point in its cycle
    const rate = 4.5 + S.rnd() * 1.5;
    S.vibrato(Math.max(0, t0 - S.rnd() / rate), end, 0.4, vib * (0.6 + 0.5 * S.rnd()),
        rate).connect(o.detune);
    const g = S.ctx.createGain();
    g.gain.value = 0.7 + 0.3 * S.rnd();
    const p = S.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan + (i - 2) * 0.2));
    o.connect(g).connect(p).connect(lp1);
  });
}
/** Soft brass: two saws and a square, the low-pass opening with the swell. */
export function brass(S, dest, m, t0, t1, { vel = 1, att = 0.9, rel = 1.1, pan = 0,
    bright = 1 } = {}) {
  const f = mtof(m), end = t1 + rel + 0.05;
  const out = S.ctx.createGain();
  sustainEnv(out.gain, t0, t1, att, rel, vel * 0.05);
  const lp = S.ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.Q.value = 0.7;
  const top = Math.min(5000, (500 + 2.2 * f) * bright);
  lp.frequency.setValueAtTime(220, 0);
  lp.frequency.setValueAtTime(220, t0);
  lp.frequency.exponentialRampToValueAtTime(top, t0 + Math.max(0.1, att));
  lp.frequency.setTargetAtTime(top * 0.75, t0 + Math.max(0.1, att), 0.6);
  const p = S.ctx.createStereoPanner();
  p.pan.value = pan;
  lp.connect(out).connect(p).connect(dest);
  const vib = S.vibrato(t0, end, 0.5, 5, 5.1);
  for (const [type, k, dt, g] of [["sawtooth", 1, -5, 1], ["sawtooth", 1, 6, 1], ["square", 1, 0,
      0.3]]) {
    const o = S.osc(type, f * k, t0, end, dt);
    vib.connect(o.detune);
    const og = S.ctx.createGain();
    og.gain.value = g;
    o.connect(og).connect(lp);
  }
}
/** Low strings + a sine an octave under them. */
export function bass(S, dest, m, t0, t1, { vel = 1, att = 0.7, rel = 1.2 } = {}) {
  strings(S, dest, m, t0, t1, { vel: vel * 1.05, att, rel, bright: 0.6, pan: 0, spread: 0.3,
      vib: 2.5 });
  const f = mtof(m), end = t1 + rel + 0.05;
  const g = S.ctx.createGain();
  sustainEnv(g.gain, t0, t1, att, rel, vel * 0.035);
  S.osc("sine", f, t0, end).connect(g).connect(dest);
}
/** Timpani-like hit: inharmonic membrane partials with a small pitch drop (a few tenths of a
 * semitone, as a real
 *  head settles), a filtered-noise mallet with a short bright stick-contact layer. */
export function timp(S, dest, m, t, vel) {
  const f = mtof(m);
  const ratios = [1, 1.5, 1.98, 2.44, 2.9], amps = [1, 0.5, 0.3, 0.16, 0.08];
  ratios.forEach((r, i) => {
    const tau = (0.85 / r ** 0.8) * (0.6 + 0.6 * vel);
    const len = Math.min(5, tau * 7);
    const o = S.osc("sine", f * r, t, t + len + 0.02);
    o.frequency.setValueAtTime(f * r * 1.018, t);
    o.frequency.exponentialRampToValueAtTime(f * r, t + 0.08);
    const g = S.ctx.createGain();
    strikeEnv(g.gain, t, 0.004, tau, len, vel * 0.27 * amps[i]);
    o.connect(g).connect(dest);
  });
  if (vel > 0.6) { // weight under the big ones
    const len = 2.4;
    const o = S.osc("sine", f / 2, t, t + len + 0.02);
    o.frequency.setValueAtTime(f * 0.505, t);
    o.frequency.exponentialRampToValueAtTime(f / 2, t + 0.08);
    const g = S.ctx.createGain();
    strikeEnv(g.gain, t, 0.008, 0.45, len, vel * 0.19);
    o.connect(g).connect(dest);
  }
  const n = S.ctx.createBufferSource();
  n.buffer = S.noise;
  const bp = S.ctx.createBiquadFilter();
  bp.type = "bandpass"; bp.frequency.value = 220 + 160 * vel; bp.Q.value = 0.9;
  const g = S.ctx.createGain();
  strikeEnv(g.gain, t, 0.002, 0.035, 0.3, vel * 0.22);
  n.connect(bp).connect(g).connect(dest);
  n.start(t, S.rnd());
  n.stop(t + 0.32);
  // stick contact
  const n2 = S.ctx.createBufferSource();
  n2.buffer = S.noise;
  const bp2 = S.ctx.createBiquadFilter();
  bp2.type = "bandpass"; bp2.frequency.value = 2000; bp2.Q.value = 0.8;
  const g2 = S.ctx.createGain();
  strikeEnv(g2.gain, t, 0.001, 0.008, 0.06, vel * 0.08);
  n2.connect(bp2).connect(g2).connect(dest);
  n2.start(t, S.rnd());
  n2.stop(t + 0.08);
}
/** Bell / chime: struck sine partials at bell-like inharmonic ratios, a detuned twin for a slow
 * shimmer. */
export function bell(S, dest, m, t, vel, decay = 1) {
  const f = mtof(m);
  const p = S.ctx.createStereoPanner();
  p.pan.value = (S.rnd() - 0.5) * 0.7;
  p.connect(dest);
  const parts = [[1, 1, 2.4], [1.0009, 0.5, 2.4], [2.0, 0.28, 1.4], [2.76, 0.32, 0.95], [4.07,
      0.14, 0.55], [5.43, 0.07, 0.35]];
  for (const [r, a, tau0] of parts) {
    if (f * r > 14000) {
      continue;
    }
    const tau = tau0 * decay;
    const len = Math.min(6, tau * 6);
    const o = S.osc("sine", f * r, t, t + len + 0.02);
    const g = S.ctx.createGain();
    strikeEnv(g.gain, t, 0.003, tau, len, vel * 0.075 * a);
    o.connect(g).connect(p);
  }
}
/** A filtered-noise swell that rises into a hit and stops just after it. */
export function riser(S, dest, t, len, vel = 1) {
  const t0 = Math.max(0, t - len);
  const n = S.ctx.createBufferSource();
  n.buffer = S.noise;
  n.loop = true;
  const bp = S.ctx.createBiquadFilter();
  bp.type = "bandpass"; bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(350, t0);
  bp.frequency.exponentialRampToValueAtTime(2600, t);
  const g = S.ctx.createGain();
  const N = 128, c = new Float32Array(N), dur = t + 0.06 - t0;
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * dur;
    c[i] = x <= t - t0 ? ((x / (t - t0)) ** 2.5) * 0.05 * vel
        : 0.05 * vel * (0.5 + 0.5 * Math.cos((Math.PI * (x - (t - t0))) / 0.06));
  }
  c[N - 1] = 0;
  g.gain.value = 0;
  g.gain.setValueCurveAtTime(c, t0, dur);
  const pn = S.ctx.createStereoPanner();
  pn.pan.value = 0;
  n.connect(bp).connect(g).connect(pn).connect(dest);
  n.start(t0);
  n.stop(t + 0.1);
}
/** The drone: a soft D pedal (two octaves of triangles) under a low-pass, breathing slowly. It
 * steps back under
 *  chords whose bass is not D (a low D against a low B, E or G only beats and muddies), per `duck`
 *  [[t, level]]. */
export function drone(S, dest, fadeFrom, end, duck) {
  const lp = S.ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 420; lp.Q.value = 0.3;
  const g = S.ctx.createGain();
  sustainEnv(g.gain, 0, fadeFrom, 0.3, end - fadeFrom - 0.05, 0.045);
  const breathe = S.osc("sine", 0.11, 0, end);
  const bg = S.ctx.createGain(), bm = S.ctx.createGain();
  bg.gain.value = 0.2; // ±20 % before the envelope, so the envelope still ends at exactly 0
  breathe.connect(bg).connect(bm.gain);
  const dk = S.ctx.createGain();
  dk.gain.setValueAtTime(duck[0][1], 0);
  for (let i = 1; i < duck.length; i++) {
    const [t, v] = duck[i];
    dk.gain.setValueAtTime(duck[i - 1][1], Math.max(duck[i - 1][0], t - 0.6));
    dk.gain.linearRampToValueAtTime(v, t);
  }
  lp.connect(bm).connect(dk).connect(g).connect(dest);
  for (const [m, a, dt] of [[38, 1, 0], [50, 0.35, -3]]) {
    const o = S.osc("triangle", mtof(m), 0, end, dt);
    const og = S.ctx.createGain();
    og.gain.value = a;
    o.connect(og).connect(lp);
  }
}
