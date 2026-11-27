// Mastering for the trailer's score: BS.1770 loudness (K-weighted, gated) and true peak, gain to
// about -16 LUFS under a -1 dBTP ceiling with a look-ahead limiter, and a 24-bit WAV writer.
//
//   loudness(channels, sr) → {lufs, truePeak, samplePeak}
//   master(buffer) → stats            normalises the buffer in place
//   toWav(buffer) → Blob
import { SR } from "./synth.js";

const TARGET_LUFS = -16;
// true-peak ceiling (a little under -1 dBTP leaves room for the AAC encode)
const CEILING_DB = -1.2;
const dbToGain = (db) => 10 ** (db / 20);

/** BS.1770-4 K-weighting (48 kHz coefficients) of one channel. */
function kWeight(x) {
  const y = new Float32Array(x.length);
  const st = [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621],
  ];
  let src = x;
  for (const [b0, b1, b2, a1, a2] of st) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      const o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = o;
      y[i] = o;
    }
    src = y;
  }
  return y;
}

/** 4× oversampled peak (windowed-sinc interpolation), as an estimate of true peak. */
function truePeak(x) {
  const taps = 12, R = 4;
  const k = [];
  for (let p = 1; p < R; p++) {
    const ph = [];
    for (let j = -taps + 1; j <= taps; j++) {
      const d = j - p / R;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * d) / taps);
      ph.push((Math.sin(Math.PI * d) / (Math.PI * d)) * w);
    }
    k.push(ph);
  }
  let pk = 0;
  for (let i = 0; i < x.length; i++) {
    pk = Math.max(pk, Math.abs(x[i]));
    // an inter-sample peak is never far above its neighbours: skip quiet stretches
    if (Math.max(Math.abs(x[i]), Math.abs(x[i + 1] || 0)) < pk * 0.5) continue;
    for (const ph of k) {
      let s = 0;
      for (let j = 0; j < ph.length; j++) {
        const idx = i + j - taps + 1;
        if (idx >= 0 && idx < x.length) s += ph[j] * x[idx];
      }
      if (Math.abs(s) > pk) pk = Math.abs(s);
    }
  }
  return pk;
}

export function loudness(chs, sr = SR, withTruePeak = true) {
  const kw = chs.map(kWeight);
  const blk = Math.round(0.4 * sr), hop = Math.round(0.1 * sr);
  const L = [];
  for (let s = 0; s + blk <= kw[0].length; s += hop) {
    let z = 0;
    for (const c of kw) {
      let e = 0;
      for (let i = s; i < s + blk; i++) e += c[i] * c[i];
      z += e / blk;
    }
    L.push(z);
  }
  const lk = (z) => -0.691 + 10 * Math.log10(z);
  const abs = L.filter((z) => lk(z) > -70);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const rel = lk(mean(abs)) - 10;
  const gated = abs.filter((z) => lk(z) > rel);
  let sp = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) sp = Math.max(sp, Math.abs(c[i]));
  return { lufs: gated.length ? lk(mean(gated)) : -Infinity, samplePeak: 20 * Math.log10(sp),
      truePeak: withTruePeak ? 20 * Math.log10(Math.max(...chs.map(truePeak))) : null };
}

/** Gain to the target loudness, then a look-ahead peak limiter (smooth gain, no clicks) under the
 * true-peak
 *  ceiling; the gain is re-trimmed so the loudness still lands on target after limiting. */
export function master(buffer) {
  const out = [buffer.getChannelData(0), buffer.getChannelData(1)];
  // DC: remove any offset (there should be none, the high-pass sees to that)
  for (const c of out) {
    let m = 0;
    for (let i = 0; i < c.length; i++) m += c[i];
    m /= c.length;
    if (Math.abs(m) > 1e-6) for (let i = 0; i < c.length; i++) c[i] -= m;
  }
  const src = out.map((c) => c.slice());
  const before = loudness(src, SR, false);
  let gainDb = TARGET_LUFS - before.lufs, ceiling = dbToGain(CEILING_DB - 0.25), maxGR = 0, after;
  for (let pass = 0; pass < 5; pass++) {
    const g = dbToGain(gainDb);
    for (let k = 0; k < 2; k++) for (let i = 0; i < src[k].length; i++) out[k][i] = src[k][i] * g;
    maxGR = limit(out, ceiling);
    after = loudness(out);
    const off = TARGET_LUFS - after.lufs;
    if (after.truePeak > CEILING_DB) ceiling *= dbToGain(CEILING_DB - after.truePeak - 0.05);
    else if (Math.abs(off) < 0.05) break;
    gainDb += off;
  }
  // did it converge? (a miss would otherwise only show if someone reads the numbers)
  const masterOk = Math.abs(after.lufs - TARGET_LUFS) <= 0.3 && after.truePeak <= CEILING_DB + 0.01;
  if (!masterOk) {
    console.warn(`score: mastering missed its targets (${after.lufs.toFixed(2)} LUFS, `
      + `${after.truePeak.toFixed(2)} dBTP)`);
  }
  return {
    masterOk, inputLufs: +before.lufs.toFixed(2), gainDb: +gainDb.toFixed(2),
    limiterMaxGrDb: +maxGR.toFixed(2), lufs: +after.lufs.toFixed(2),
    truePeakDb: +after.truePeak.toFixed(2), samplePeakDb: +after.samplePeak.toFixed(2),
  };
}

function limit(chs, ceiling) {
  const n = chs[0].length, W = Math.round(0.003 * SR); // 3 ms look-ahead
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(chs[0][i]), Math.abs(chs[1][i]));
    need[i] = p > ceiling ? ceiling / p : 1;
  }
  // g1[i] = min(need[i .. i+W]) (forward-looking minimum), g2 = moving average of g1 over W (a
  // smooth ramp that reaches the minimum by the peak), then a slow release.
  const g1 = new Float32Array(n);
  const dq = [];
  for (let i = n - 1; i >= 0; i--) {
    while (dq.length && need[dq[dq.length - 1]] >= need[i]) dq.pop();
    dq.push(i);
    while (dq[0] > i + W) dq.shift();
    g1[i] = need[dq[0]];
  }
  const rel = 1 - Math.exp(-1 / (0.12 * SR));
  let sum = W, g = 1, maxGR = 0; // the window starts full of 1s
  for (let i = 0; i < n; i++) {
    sum += g1[i] - (i >= W ? g1[i - W] : 1);
    const g2 = Math.min(1, sum / W);
    g = g2 < g ? g2 : g + (g2 - g) * rel;
    if (g < 1) {
      chs[0][i] *= g;
      chs[1][i] *= g;
      maxGR = Math.max(maxGR, -20 * Math.log10(g));
    }
  }
  return maxGR;
}

/** 24-bit PCM WAV of an AudioBuffer. */
export function toWav(buffer) {
  const nch = buffer.numberOfChannels, n = buffer.length, bps = 3;
  const data = new Uint8Array(44 + n * nch * bps);
  const dv = new DataView(data.buffer);
  const str = (o, s) => [...s].forEach((c, i) => (data[o + i] = c.charCodeAt(0)));
  str(0, "RIFF"); dv.setUint32(4, 36 + n * nch * bps, true); str(8, "WAVE");
  str(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nch,
      true);
  dv.setUint32(24, buffer.sampleRate, true); dv.setUint32(28, buffer.sampleRate * nch * bps, true);
  dv.setUint16(32, nch * bps, true); dv.setUint16(34, 24, true);
  str(36, "data"); dv.setUint32(40, n * nch * bps, true);
  const chs = [...Array(nch)].map((_, c) => buffer.getChannelData(c));
  let p = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nch; c++) {
      const v = Math.max(-8388608, Math.min(8388607, Math.round(chs[c][i] * 8388607)));
      data[p++] = v & 255; data[p++] = (v >> 8) & 255; data[p++] = (v >> 16) & 255;
    }
  }
  return new Blob([data], { type: "audio/wav" });
}
