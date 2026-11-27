// Trailer renderer: draws every frame offline (not in real time) with the app's renderer
// (frames.js), encodes H.264 and AAC with WebCodecs (encode.js, audio.js) and writes an MP4 with
// mp4.js. No installs, no server-side work.
//
// Console / automation API (window.__trailer):
//   preview(i) draw frame i into the preview canvas render({save, sound}) render + encode the whole
//   trailer; save=true also POSTs trailer.mp4, the
//                           review stills and (with sound) trailer_audio.wav to a local receiver
//                           (RECEIVER below), when one is running. sound defaults to the "Sound"
//                           checkbox (on): the score from score.js, encoded as AAC
//   audio({save})           render only the score (no video): returns its stats; save=true POSTs
//                           trailer_audio.wav
//   progress, state         progress text and {phase, frame, frames, error, bytes, ms}
//   blob                    the last MP4 (Download MP4 saves it)
import { loadStage } from "./stage.js";
import { buildStoryboard, CONFIG } from "./storyboard.js";
import { muxMp4 } from "./mp4.js";
import { runMp4SelfTest } from "./mp4.test.js";
import { buildScore, toWav } from "./score.js";
import { createFrames, motion, renderFrame, setSS } from "./frames.js";
import { makeAudio } from "./audio.js";
import { encodeVideo, muxAndCheck, muxInput, pickConfig } from "./encode.js";

// Optional local receiver that writes POSTed files into the project's out/ folder (dev only).
const RECEIVER = "http://127.0.0.1:8799/";
const STILL_EVERY = 45; // frames (1.5 s) between review stills

const $ = (id) => document.getElementById(id);
const statusEl = $("status");
const T = (window.__trailer = { progress: "loading", state: { phase: "loading" }, blob: null });
const say = (msg, err = false) => {
  statusEl.textContent = msg;
  statusEl.classList.toggle("err", err);
  T.progress = msg;
};

let stage, sb;
try {
  stage = await loadStage("../data/");
  sb = buildStoryboard(stage, CONFIG);
} catch (err) {
  say(`Could not load: ${err.message}`, true);
  T.state = { phase: "error", error: String(err.stack || err) };
  throw err;
}
const F = createFrames(stage, sb);
const preview = $("preview");
const showPreview = () => preview.getContext("2d").drawImage(F.frameCv, 0, 0);

T.preview = (i) => {
  renderFrame(F, Math.max(0, Math.min(sb.frames - 1, i | 0)));
  showPreview();
  $("time").textContent = `${(i / sb.fps).toFixed(2)} s`;
};

async function post(name, blob) {
  const r = await fetch(RECEIVER + name, { method: "POST", body: blob });
  if (!r.ok) throw new Error(`receiver: ${name}: HTTP ${r.status}`);
}
const jpeg = (cv, q = 0.9) => new Promise((res) => cv.toBlob(res, "image/jpeg", q));

/** Save a still of frame i to the receiver (for reviewing the look without encoding). */
T.snap = async (i, name = `prev_${String(i).padStart(3, "0")}.jpg`) => {
  T.preview(i);
  await post(name, await jpeg(F.frameCv));
  return name;
};

// Frames saved as review stills: every 1.5 s plus the first and last frame of each shot.
function stillFrames() {
  const set = new Set();
  for (let i = 0; i < sb.frames; i += STILL_EVERY) set.add(i);
  for (const s of sb.shots) {
    set.add(Math.min(sb.frames - 1, Math.round(s.t0 * sb.fps)));
    set.add(Math.min(sb.frames - 1, Math.round(s.t1 * sb.fps) - 1));
  }
  set.add(sb.frames - 1);
  return set;
}

T.audio = async ({ save = false } = {}) => {
  const { buffer, stats } = await buildScore(sb);
  if (save) await post("trailer_audio.wav", toWav(buffer));
  T.audioBuffer = buffer;
  say(`Score: ${stats.lufs} LUFS, true peak ${stats.truePeakDb} dBTP`
    + `${stats.masterOk ? "" : " · MASTERING MISSED ITS TARGETS"}`
    + `${save ? " · saved trailer_audio.wav" : ""}`, !stats.masterOk);
  return stats;
};

// Render and encode every frame, uploading the review stills on the way (with save).
async function video(config, save, t0) {
  const stills = save ? stillFrames() : new Set();
  const uploads = [];
  const v = await encodeVideo(F, config, (i, cv) => {
    if (stills.has(i)) {
      uploads.push(jpeg(cv).then((b) => post(`frame_${String(i).padStart(3, "0")}.jpg`, b)));
    }
    T.state.frame = i + 1;
    if (i % 10 === 0) {
      showPreview();
      const s = ((performance.now() - t0) / 1000).toFixed(0);
      say(`Rendering frame ${i + 1} / ${sb.frames} (${s} s)`);
    }
  }, say);
  return { v, uploads };
}

async function saveAll(audio, uploads) {
  say("Saving trailer.mp4 and stills…");
  await Promise.all(uploads);
  if (audio) await post("trailer_audio.wav", toWav(audio.buffer));
  await post("trailer.mp4", T.blob);
  T.state.saved = true;
}

async function renderAll(save, sound, t0) {
  const config = await pickConfig(sb);
  T.state.codec = config.codec;
  const { v, uploads } = await video(config, save, t0);
  const audio = sound ? await makeAudio(sb, say) : null;
  const muxIn = muxInput(sb, v, audio);
  T.lastMux = muxIn; // kept for checks in the console (re-muxing costs no re-render)
  const bytes = muxAndCheck(sb, muxIn);
  if (audio) T.state.audio = audio.stats;
  T.blob = new Blob([bytes], { type: "video/mp4" });
  T.state = {
    ...T.state, phase: "encoded", bytes: bytes.length,
    keyframes: v.samples.filter((s) => s.key).length,
    mbps: +((bytes.length * 8) / sb.duration / 1e6).toFixed(2), colorSpace: v.colorSpace,
    ms: Math.round(performance.now() - t0),
  };
  if (save) await saveAll(audio, uploads);
  T.state.phase = "done";
  const snd = audio ? ` + AAC ${audio.stats.lufs} LUFS` : " (silent)";
  say(`Done: ${(bytes.length / 1e6).toFixed(1)} MB, ${sb.frames} frames, ${config.codec}${snd}, `
    + `${(T.state.ms / 1000).toFixed(0)} s${save ? " · saved to out/" : ""}`);
}

T.render = async ({ save = false, sound = $("opt-sound").checked } = {}) => {
  if (T.state.phase === "rendering") throw new Error("already rendering");
  const t0 = performance.now();
  T.state = { phase: "rendering", frame: 0, frames: sb.frames, ss: F.SS, sound };
  $("btn-render").disabled = true;
  $("btn-download").disabled = true;
  try {
    await renderAll(save, sound, t0);
    $("btn-download").disabled = false;
  } catch (err) {
    T.state = { ...T.state, phase: "error", error: String(err.stack || err) };
    say(`Render failed: ${err.message}`, true);
    throw err;
  } finally {
    $("btn-render").disabled = false;
  }
};

T.motion = (a, b) => motion(F, a, b);

function wireUi() {
  $("scrub").max = String(sb.frames - 1);
  $("scrub").addEventListener("input", (e) => T.preview(+e.target.value));
  $("opt-ss").addEventListener("change", (e) => setSS(F, e.target.checked ? 2 : 1));
  $("btn-render").addEventListener("click", () => {
    T.render({ save: new URLSearchParams(location.search).has("save") }).catch(() => {});
  });
  $("btn-download").addEventListener("click", () => {
    if (!T.blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(T.blob);
    a.download = "trailer.mp4";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  $("btn-test").addEventListener("click", () => {
    const r = runMp4SelfTest();
    say(r.ok ? `MP4 self-test passed (${r.checks} checks)`
      : `MP4 self-test FAILED: ${r.fails.join("; ")}`, !r.ok);
  });
}

wireUi();
T.selfTest = runMp4SelfTest;
T.muxMp4 = muxMp4;
T.stage = stage;
T.sb = sb;
T.frames = F;
T.state = { phase: "ready" };
$("btn-render").disabled = false;
T.preview(0);
say(`Ready: ${sb.frames} frames at ${sb.fps} fps. Press Render.`);
