// One full render of the trailer: every frame drawn and encoded (with review stills on the way),
// the score, the mux, and the optional upload to the local receiver.
//
//   renderAll(R) with R = {F, T, say, save, sound, t0}: F the frames (frames.js, which holds the
//   storyboard F.sb at the chosen frame rate), T the window.__trailer object whose state it
//   updates.
import { muxInput, muxAndCheck, pickConfig, encodeVideo } from "./encode.js";
import { makeAudio } from "./audio.js";
import { toWav } from "./score.js";
import { jpeg, post } from "./receiver.js";

const STILL_EVERY_S = 1.5; // seconds between review stills

// Frames saved as review stills: every 1.5 s plus the first and last frame of each shot.
function stillFrames(sb) {
  const set = new Set();
  const step = Math.round(STILL_EVERY_S * sb.fps);
  for (let i = 0; i < sb.frames; i += step) {
    set.add(i);
  }
  for (const s of sb.shots) {
    set.add(Math.min(sb.frames - 1, Math.round(s.t0 * sb.fps)));
    set.add(Math.min(sb.frames - 1, Math.round(s.t1 * sb.fps) - 1));
  }
  set.add(sb.frames - 1);
  return set;
}

// Render and encode every frame, uploading the review stills on the way (with save).
async function video({ F, T, say, save, t0 }, config) {
  const { sb } = F;
  const stills = save ? stillFrames(sb) : new Set();
  const uploads = [];
  const preview = document.getElementById("preview");
  const v = await encodeVideo(F, config, (i, cv) => {
    if (stills.has(i)) {
      uploads.push(jpeg(cv).then((b) => post(`frame_${String(i).padStart(4, "0")}.jpg`, b)));
    }
    T.state.frame = i + 1;
    if (i % 10 === 0) {
      preview.getContext("2d").drawImage(cv, 0, 0, preview.width, preview.height);
      const s = ((performance.now() - t0) / 1000).toFixed(0);
      say(`Rendering frame ${i + 1} / ${sb.frames} (${s} s)`);
    }
  }, say);
  return { v, uploads };
}

async function saveAll({ T, say }, audio, uploads) {
  say("Saving trailer.mp4 and stills…");
  await Promise.all(uploads);
  if (audio) {
    await post("trailer_audio.wav", toWav(audio.buffer));
  }
  await post("trailer.mp4", T.blob);
  T.state.saved = true;
}

export async function renderAll(R) {
  const { F, T, say, save, sound, t0 } = R;
  const { sb, px } = F;
  const config = await pickConfig(sb, px);
  T.state.codec = config.codec;
  T.state.bitrate = config.bitrate;
  const { v, uploads } = await video(R, config);
  const audio = sound ? await makeAudio(sb, say) : null;
  const muxIn = muxInput(sb, v, audio, px);
  T.lastMux = muxIn; // kept for checks in the console (re-muxing costs no re-render)
  const bytes = muxAndCheck(sb, muxIn);
  if (audio) {
    T.state.audio = audio.stats;
  }
  T.blob = new Blob([bytes], { type: "video/mp4" });
  T.state = {
    ...T.state, phase: "encoded", bytes: bytes.length,
    keyframes: v.samples.filter((s) => s.key).length,
    mbps: +((bytes.length * 8) / sb.duration / 1e6).toFixed(2), colorSpace: v.colorSpace,
    ms: Math.round(performance.now() - t0),
  };
  if (save) {
    await saveAll(R, audio, uploads);
  }
  T.state.phase = "done";
  const snd = audio ? ` + AAC ${audio.stats.lufs} LUFS` : " (silent)";
  say(`Done: ${(bytes.length / 1e6).toFixed(1)} MB, ${sb.frames} frames, ${config.codec}${snd}, `
    + `${(T.state.ms / 1000).toFixed(0)} s${save ? " · saved to out/" : ""}`);
}
