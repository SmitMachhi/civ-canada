// The trailer's sound track: the score (score.js) encoded as AAC-LC with WebCodecs, with the
// encoder's priming measured so the MP4's edit list can skip it.
//
//   makeAudio(sb, say) → {track (for muxMp4), buffer, stats}
import { buildScore, SR } from "./score.js";

const AUDIO_BITRATE = 192000;
export const AAC_FRAME = 1024; // samples per AAC-LC frame

const aacConfig = () => ({
  codec: "mp4a.40.2", sampleRate: SR, numberOfChannels: 2, bitrate: AUDIO_BITRATE,
  bitrateMode: "constant",
});
export const bytesOf = (d) => (d instanceof ArrayBuffer ? new Uint8Array(d.slice(0))
  : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)));

function feed(enc, chs, check) {
  const n = chs[0].length;
  for (let p = 0; p < n; p += AAC_FRAME) {
    const k = Math.min(AAC_FRAME, n - p);
    const buf = new Float32Array(2 * k);
    buf.set(chs[0].subarray(p, p + k), 0);
    buf.set(chs[1].subarray(p, p + k), k);
    const ad = new AudioData({
      format: "f32-planar", sampleRate: SR, numberOfFrames: k, numberOfChannels: 2,
      timestamp: Math.round((p / SR) * 1e6), data: buf,
    });
    enc.encode(ad);
    ad.close();
    check();
  }
}

/** Encode planar float channels as AAC-LC: {asc, chunks: [Uint8Array], frames}. Input timestamps
 *  are exact sample times; the encoder's output frames are 1024 samples each, starting with its
 *  priming. */
async function encodeAac(chs) {
  const out = [];
  let asc = null, err = null;
  const enc = new AudioEncoder({
    output(c, meta) {
      if (meta?.decoderConfig?.description && !asc) {
        asc = bytesOf(meta.decoderConfig.description);
      }
      const d = new Uint8Array(c.byteLength);
      c.copyTo(d);
      out.push({ d, ts: c.timestamp });
    },
    error(e) { err = e; },
  });
  enc.configure(aacConfig());
  feed(enc, chs, () => {
    if (err) {
      throw err;
    }
  });
  await enc.flush();
  enc.close();
  if (err) {
    throw err;
  }
  if (!asc) {
    throw new Error("AAC encoder gave no AudioSpecificConfig");
  }
  for (let i = 1; i < out.length; i++) {
    if (out[i].ts < out[i - 1].ts) {
      throw new Error("AAC encoder output out of order");
    }
  }
  return { asc, chunks: out.map((o) => o.d) };
}

/** Decode AAC frames back to the left channel's samples (for measuring the encoder's delay). */
async function decodeAac(asc, chunks) {
  const parts = [];
  let err = null;
  const dec = new AudioDecoder({
    output(a) {
      const f = new Float32Array(a.numberOfFrames);
      a.copyTo(f, { planeIndex: 0, format: "f32-planar" });
      parts.push(f);
      a.close();
    },
    error(e) { err = e; },
  });
  dec.configure({ codec: "mp4a.40.2", sampleRate: SR, numberOfChannels: 2, description: asc });
  chunks.forEach((d, i) => dec.decode(new EncodedAudioChunk({
    type: "key", timestamp: Math.round(((i * AAC_FRAME) / SR) * 1e6), data: d,
  })));
  await dec.flush();
  dec.close();
  if (err) {
    throw err;
  }
  const all = new Float32Array(parts.reduce((a, f) => a + f.length, 0));
  let p = 0;
  for (const f of parts) {
    all.set(f, p);
    p += f.length;
  }
  return all;
}

/** The encoder's priming (samples of delay before the input's first sample), measured with an
 *  impulse: encode a click at a known sample, decode, and see where it lands. (Chromium's AAC
 *  encoder on macOS: 2112.) */
let primingCache = null;
async function aacPriming() {
  if (primingCache != null) {
    return primingCache;
  }
  const n = 12000, at = 3000;
  const L = new Float32Array(n), R = new Float32Array(n);
  L[at] = R[at] = 0.8;
  const { asc, chunks } = await encodeAac([L, R]);
  const y = await decodeAac(asc, chunks);
  let mi = 0;
  for (let i = 0; i < y.length; i++) {
    if (Math.abs(y[i]) > Math.abs(y[mi])) {
      mi = i;
    }
  }
  const p = mi - at;
  if (!(p >= 0 && p < 5000)) {
    throw new Error(`could not measure the AAC encoder's priming (got ${p})`);
  }
  return (primingCache = p);
}

/** The score as an MP4 audio track: {track (for muxMp4), buffer, stats}. */
export async function makeAudio(sb, say) {
  say("Composing the score…");
  const { buffer, stats } = await buildScore(sb);
  if (!stats.masterOk) {
    throw new Error(`score: mastering missed its targets (${stats.lufs} LUFS, true peak `
      + `${stats.truePeakDb} dBTP)`);
  }
  say("Encoding the audio (AAC)…");
  const skip = await aacPriming();
  const chs = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const { asc, chunks } = await encodeAac(chs);
  if (chunks.length * AAC_FRAME < skip + buffer.length) {
    throw new Error(`AAC: ${chunks.length} frames do not cover ${buffer.length} samples + ${skip} `
      + "priming");
  }
  const track = {
    sampleRate: SR, channels: 2, asc, skip, duration: buffer.length,
    samples: chunks.map((data) => ({ data, duration: AAC_FRAME })),
  };
  const ascHex = [...asc].map((v) => v.toString(16).padStart(2, "0")).join("");
  return { track, buffer, stats: { ...stats, aacFrames: chunks.length, priming: skip,
      asc: ascHex } };
}
