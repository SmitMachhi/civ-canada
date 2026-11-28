// The trailer's video: every frame rendered (frames.js) and encoded as H.264 with WebCodecs, then
// muxed with the sound track into an MP4 (mp4.js) and read back as a check.
//
//   pickConfig(sb) → VideoEncoderConfig
//   encodeVideo(F, config, onFrame(i, canvas), say) → {samples, description, colorSpace}
//   muxInput(sb, video, audio) → muxMp4 input;  muxAndCheck(sb, muxIn) → bytes
import { W, H } from "./storyboard.js";
import { muxMp4, parseBoxes, findBox, tracksOf } from "./mp4.js";
import { renderFrame } from "./frames.js";
import { bytesOf } from "./audio.js";

// target (variable bitrate); ~6 Mbps keeps 30 s under ~25 MB for easy tweeting
const BITRATE = 5.6e6;
const KEY_EVERY = 60; // frames (2 s)

export async function pickConfig(sb) {
  const base = {
    width: W, height: H, bitrate: BITRATE, framerate: sb.fps, avc: { format: "avc" },
    latencyMode: "quality", bitrateMode: "variable",
  };
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028"]) {
    for (const hw of ["no-preference", "prefer-software"]) {
      const c = { ...base, codec, hardwareAcceleration: hw };
      try {
        const s = await VideoEncoder.isConfigSupported(c);
        if (s.supported) {
          return s.config;
        }
      } catch { /* try the next */ }
    }
  }
  throw new Error("no supported H.264 encoder configuration");
}

function makeEncoder(out) {
  return new VideoEncoder({
    output(chunk, meta) {
      const dc = meta?.decoderConfig;
      if (dc?.description && !out.description) {
        out.description = bytesOf(dc.description);
        out.colorSpace = dc.colorSpace || null;
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      out.samples.push({ data, ts: chunk.timestamp, key: chunk.type === "key" });
    },
    error(e) { out.err = e; },
  });
}

/** Exactly one chunk per frame, in order, keyframes where asked. */
function checkChunks(out, sb, frameUs) {
  if (out.samples.length !== sb.frames) {
    throw new Error(`encoder returned ${out.samples.length} chunks for ${sb.frames} frames`);
  }
  out.samples.forEach((s, i) => {
    if (s.ts !== Math.round(i * frameUs)) {
      throw new Error(`chunk ${i}: timestamp ${s.ts}, expected ${Math.round(i * frameUs)} `
        + "(reordered output?)");
    }
  });
  if (!out.description) {
    throw new Error("encoder gave no avcC description");
  }
}

/** Render and encode every frame; onFrame(i, frameCv) runs after each one (stills, progress). */
export async function encodeVideo(F, config, onFrame, say) {
  const { sb } = F;
  const out = { samples: [], description: null, colorSpace: null, err: null, config };
  const encoder = makeEncoder(out);
  encoder.configure(config);
  const frameUs = 1e6 / sb.fps;
  for (let i = 0; i < sb.frames; i++) {
    if (out.err) {
      throw out.err;
    }
    const cv = renderFrame(F, i);
    const vf = new VideoFrame(cv, { timestamp: Math.round(i * frameUs),
        duration: Math.round(frameUs) });
    encoder.encode(vf, { keyFrame: i % KEY_EVERY === 0 });
    vf.close();
    onFrame(i, cv);
    // backpressure + let the page breathe
    while (encoder.encodeQueueSize > 6) {
      await new Promise((r) => setTimeout(r, 2));
    }
    if (i % 4 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  say("Flushing the encoder…");
  await encoder.flush();
  encoder.close();
  if (out.err) {
    throw out.err;
  }
  checkChunks(out, sb, frameUs);
  return out;
}

/** The MP4's input (kept for checks: re-muxing costs no re-render). */
export function muxInput(sb, video, audio) {
  return {
    width: W, height: H, timescale: sb.fps * 1000, avcC: video.description,
    colorSpace: video.colorSpace,
    samples: video.samples.map((s) => ({ data: s.data, key: s.key, duration: 1000 })),
    audio: audio?.track,
  };
}

/** Mux, then read the file back: ftyp, moov, mdat, one stsz entry per frame (and per AAC frame). */
export function muxAndCheck(sb, muxIn) {
  const bytes = muxMp4(muxIn);
  const top = parseBoxes(bytes);
  const trs = tracksOf(top);
  const vsz = findBox(trs[0]?.boxes || [], "stsz");
  const a = muxIn.audio;
  const asz = a ? findBox(trs[1]?.boxes || [], "stsz") : null;
  if (top.map((b) => b.type).join() !== "ftyp,moov,mdat" || vsz?.count !== sb.frames
    || trs.length !== (a ? 2 : 1) || (a && asz?.count !== a.samples.length)) {
    throw new Error("MP4 read-back failed");
  }
  return bytes;
}
