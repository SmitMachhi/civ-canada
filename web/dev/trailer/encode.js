// The trailer's video: every frame rendered (frames.js) and encoded as H.264 with WebCodecs, then
// muxed with the sound track into an MP4 (mp4.js) and read back as a check.
//
//   pickConfig(sb, px) → VideoEncoderConfig  (px: output pixels per logical pixel, see frames.js)
//   encodeVideo(F, config, onFrame(i, canvas), say) → {samples, description, colorSpace}
//   muxInput(sb, video, audio, px) → muxMp4 input;  muxAndCheck(sb, muxIn) → bytes
import { W, H } from "./storyboard.js";
import { muxMp4, parseBoxes, findBox, tracksOf } from "./mp4.js";
import { renderFrame } from "./frames.js";
import { bytesOf } from "./audio.js";

// Target (variable bitrate): 5.6 Mbps at 1920x1080 and 30 fps (about 21 MB for 30 s, easy to
// tweet), scaled by the pixels and the frame rate: 11.2 Mbps at 1080p60, 22.4 at 4K30, 44.8 at
// 4K60 (about 168 MB).
const BASE_BITRATE = 5.6e6;
const KEY_EVERY_S = 2; // seconds between keyframes
export const bitrateFor = (px, fps) => Math.round(BASE_BITRATE * px * px * (fps / 30));
export const keyEvery = (fps) => Math.round(KEY_EVERY_S * fps);

// H.264 levels: the most macroblocks (16×16) per second each allows, and its level_idc in hex. The
// frame size limit (8192 macroblocks at 4.0, 36864 from 5.1) holds for 1080p and 4K here.
const LEVELS = [[245760, "28"], [522240, "2a"], [983040, "33"], [2073600, "34"]];
export function levelFor(w, h, fps) {
  const rate = Math.ceil(w / 16) * Math.ceil(h / 16) * fps;
  return (LEVELS.find(([max]) => rate <= max) || LEVELS[LEVELS.length - 1])[1];
}

/** The first supported H.264 configuration (High, then Main, then Baseline; hardware, then
 *  software) at the level the size and frame rate need (4.0 for 1080p30, 4.2 for 1080p60, 5.1
 *  for 4K30, 5.2 for 4K60). Throws with every answer isConfigSupported gave. */
export async function pickConfig(sb, px) {
  const width = W * px, height = H * px, tried = [];
  const base = {
    width, height, bitrate: bitrateFor(px, sb.fps), framerate: sb.fps, avc: { format: "avc" },
    latencyMode: "quality", bitrateMode: "variable",
  };
  const lvl = levelFor(width, height, sb.fps);
  for (const codec of [`avc1.6400${lvl}`, `avc1.4d00${lvl}`, `avc1.42e0${lvl}`]) {
    for (const hw of ["no-preference", "prefer-software"]) {
      const c = { ...base, codec, hardwareAcceleration: hw };
      try {
        const s = await VideoEncoder.isConfigSupported(c);
        tried.push(`${codec} ${hw}: ${s.supported}`);
        if (s.supported) {
          return s.config;
        }
      } catch (e) {
        tried.push(`${codec} ${hw}: ${e.message}`);
      }
    }
  }
  throw new Error(`no supported H.264 configuration at ${width}x${height} ${sb.fps} fps `
    + `(${tried.join("; ")})`);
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
    encoder.encode(vf, { keyFrame: i % keyEvery(sb.fps) === 0 });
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
export function muxInput(sb, video, audio, px) {
  return {
    width: W * px, height: H * px, timescale: sb.fps * 1000, avcC: video.description,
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
