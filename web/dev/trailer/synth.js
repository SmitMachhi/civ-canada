// The score's synthesiser core: a 48 kHz offline graph with a master bus (high-pass, a little air),
// a convolution reverb from a generated impulse response, shared noise, and buses with level
// automation. The instruments that play on it are in voices.js.
export const SR = 48000;

export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

/** Raised-cosine ramp from a to b (click-free envelope segment). */
export function rc(a, b, n = 64) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    c[i] = a + (b - a) * (0.5 - 0.5 * Math.cos((Math.PI * i) / (n - 1)));
  }
  return c;
}
/** A held note's envelope: rise over att from t0, hold, fall over rel from t1 (always back to
 * exactly 0). */
export function sustainEnv(param, t0, t1, att, rel, peak) {
  att = Math.max(0.005, Math.min(att, t1 - t0));
  param.value = 0;
  param.setValueCurveAtTime(rc(0, peak), t0, att);
  param.setValueCurveAtTime(rc(peak, 0), Math.max(t1, t0 + att + 1e-3), rel);
}
/** A struck envelope as one curve: fast raised-cosine attack, exponential decay, faded to 0 over
 * the last 15%. */
export function strikeEnv(param, t0, att, tau, len, peak) {
  const n = Math.max(32, Math.round(len * 1000));
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * len;
    const a = x < att ? 0.5 - 0.5 * Math.cos((Math.PI * x) / att) : 1;
    const tail = i > 0.85 * n ? 0.5 + 0.5 * Math.cos((Math.PI * (i - 0.85 * n)) / (0.15 * n)) : 1;
    c[i] = peak * a * Math.exp(-Math.max(0, x - att) / tau) * tail;
  }
  c[n - 1] = 0;
  param.value = 0;
  param.setValueCurveAtTime(c, t0, len);
}

function makeIR(ctx, rnd, seconds = 3.2) {
  const n = Math.round(seconds * SR);
  const ir = ctx.createBuffer(2, n, SR);
  const pre = Math.round(0.014 * SR);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let y = 0, e = 0;
    for (let i = pre; i < n; i++) {
      const tt = (i - pre) / SR;
      const x = (rnd() * 2 - 1) * Math.exp(-tt / 0.45); // ~ -60 dB at 3.1 s (RT60 ≈ 3 s)
      const k = 0.85 - 0.62 * Math.min(1, tt / 2.2); // the tail darkens as it decays
      y += k * (x - y);
      d[i] = y;
    }
    // a few early reflections, slightly different per side
    for (let r = 0; r < 9; r++) {
      const at = pre + Math.round((0.006 + rnd() * 0.07) * SR);
      d[at] += (rnd() < 0.5 ? -1 : 1) * (0.25 + 0.3 * rnd()) * (1 - r / 12);
    }
    // fade the last 30% to exactly zero; remove DC; then unit energy
    const f0 = Math.round(n * 0.7);
    for (let i = f0; i < n; i++) {
      d[i] *= 0.5 + 0.5 * Math.cos((Math.PI * (i - f0)) / (n - f0));
    }
    for (let i = 0; i < n; i++) {
      e += d[i] * d[i];
    }
    let m = 0;
    for (let i = 0; i < n; i++) {
      m += d[i];
    }
    m /= n;
    const s = 1 / Math.sqrt(e);
    for (let i = 0; i < n; i++) {
      d[i] = (d[i] - m) * s;
    }
  }
  return ir;
}

export class Synth {
  constructor(ctx, rnd) {
    this.ctx = ctx;
    this.rnd = rnd;
    const hp = ctx.createBiquadFilter();
    // below what laptops and phones reproduce anyway
    hp.type = "highpass"; hp.frequency.value = 38; hp.Q.value = 0.6;
    const air = ctx.createBiquadFilter(); // a gentle lift for presence and air
    air.type = "highshelf"; air.frequency.value = 3000; air.gain.value = 2;
    this.master = ctx.createGain();
    air.connect(hp).connect(this.master).connect(ctx.destination);
    this.mix = ctx.createGain();
    this.mix.connect(air);
    this.verb = ctx.createConvolver();
    this.verb.normalize = false;
    this.verb.buffer = makeIR(ctx, rnd);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    const verbIn = ctx.createBiquadFilter(); // keep the low end out of the reverb (no mud)
    verbIn.type = "highpass"; verbIn.frequency.value = 160; verbIn.Q.value = 0.5;
    verbIn.connect(this.verb).connect(wet).connect(air);
    this.verbIn = verbIn;
    // white noise, shared by the percussion
    const nb = ctx.createBuffer(1, SR * 2, SR);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) {
      nd[i] = rnd() * 2 - 1;
    }
    this.noise = nb;
    this.count = 0;
  }
  /** A bus with its own level automation, reverb send and dry level. */
  bus(points, send, dry = 1) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(points[0][1], 0);
    for (const [t, v] of points.slice(1)) {
      g.gain.linearRampToValueAtTime(v, t);
    }
    const d = this.ctx.createGain();
    d.gain.value = dry;
    g.connect(d).connect(this.mix);
    const s = this.ctx.createGain();
    s.gain.value = send;
    g.connect(s).connect(this.verbIn);
    return g;
  }
  osc(type, f, t0, t1, detune = 0) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.start(t0);
    o.stop(t1);
    this.count++;
    return o;
  }
  /** Vibrato: a sine LFO in cents that fades in after `delay`. */
  vibrato(t0, t1, delay, cents, rate) {
    const l = this.osc("sine", rate, t0, t1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.setValueAtTime(0, t0 + delay);
    g.gain.linearRampToValueAtTime(cents, t0 + delay + 0.8);
    l.connect(g);
    return g;
  }
}
