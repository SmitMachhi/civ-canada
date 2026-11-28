// Trailer renderer: draws every frame offline (not in real time) with the app's renderer
// (frames.js), encodes H.264 and AAC with WebCodecs (encode.js, audio.js) and writes an MP4 with
// mp4.js. No installs, no server-side work.
//
// Console / automation API (window.__trailer). Output choices (options.js), all optional:
//   size "1920x1080" (default) or "3840x2160"   the same composition at twice the pixels
//   fps  30 (default) or 60                     the same moves and 30.000 s, twice the frames
//   ss   supersampling of the map render (default 2 at 1920x1080, 1 at 3840x2160)
//   setup({size, fps, ss})  make these the current choices (preview and the scrub slider use them)
//   preview(i)              draw frame i (of the current fps) into the preview canvas; the frame
//                           itself, at full size, is frames.frameCv
//   previewAt(sec)          the same, by time in seconds
//   render({save, sound, size, fps, ss})  render + encode the whole trailer; save=true also POSTs
//                           trailer.mp4, the review stills and (with sound) trailer_audio.wav to a
//                           local receiver (RECEIVER in receiver.js), when one is running. sound
//                           defaults to the "Sound" checkbox (on): the score from score.js,
//                           encoded as AAC. size and fps default to the page's selectors
//   audio({save})           render only the score (no video): returns its stats; save=true POSTs
//                           trailer_audio.wav
//   progress, state         progress text and {phase, frame, frames, error, bytes, ms, ...}
//   blob                    the last MP4 (Download MP4 saves it)
import { loadStage } from "./stage.js";
import { buildStoryboard, CONFIG, retime } from "./storyboard.js";
import { muxMp4 } from "./mp4.js";
import { runMp4SelfTest } from "./mp4.test.js";
import { buildScore, toWav } from "./score.js";
import { createFrames, motion, releaseFrames, renderFrame } from "./frames.js";
import { resolveOptions } from "./options.js";
import { renderAll } from "./run.js";
import { jpeg, post } from "./receiver.js";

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
let F = null; // the frames for the current choices
const preview = $("preview");
const showPreview = () => preview.getContext("2d")
  .drawImage(F.frameCv, 0, 0, preview.width, preview.height);

// Make size, fps and ss the current choices (a no-op when they already are).
T.setup = (opts) => {
  const o = resolveOptions(opts);
  if (F && F.px === o.px && F.SS === o.ss && F.sb.fps === o.fps) {
    return o;
  }
  if (F) {
    releaseFrames(F);
  }
  T.sb = retime(sb, o.fps);
  T.frames = F = createFrames(stage, T.sb, o);
  T.options = o;
  $("scrub").max = String(T.sb.frames - 1);
  $("scrub").value = "0";
  return o;
};

T.preview = (i) => {
  i = Math.max(0, Math.min(F.sb.frames - 1, i | 0));
  renderFrame(F, i);
  showPreview();
  $("time").textContent = `${(i / F.sb.fps).toFixed(2)} s`;
};
T.previewAt = (sec) => T.preview(Math.round(sec * F.sb.fps));

/** Save a still of frame i to the receiver (for reviewing the look without encoding). */
T.snap = async (i, name = `prev_${String(i).padStart(3, "0")}.jpg`) => {
  T.preview(i);
  await post(name, await jpeg(F.frameCv));
  return name;
};

T.audio = async ({ save = false } = {}) => {
  const { buffer, stats } = await buildScore(sb);
  if (save) {
    await post("trailer_audio.wav", toWav(buffer));
  }
  T.audioBuffer = buffer;
  say(`Score: ${stats.lufs} LUFS, true peak ${stats.truePeakDb} dBTP`
    + `${stats.masterOk ? "" : " · MASTERING MISSED ITS TARGETS"}`
    + `${save ? " · saved trailer_audio.wav" : ""}`, !stats.masterOk);
  return stats;
};

const uiChoices = () => ({ size: $("opt-size").value, fps: +$("opt-fps").value });

T.render = async ({ save = false, sound = $("opt-sound").checked, ...choices } = {}) => {
  if (T.state.phase === "rendering") {
    throw new Error("already rendering");
  }
  const o = T.setup({ ...uiChoices(), ...choices });
  const t0 = performance.now();
  T.state = { phase: "rendering", frame: 0, frames: F.sb.frames, ...o, sound };
  $("btn-render").disabled = true;
  $("btn-download").disabled = true;
  try {
    await renderAll({ F, T, say, save, sound, t0 });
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

const ready = () => say(`Ready: ${F.sb.frames} frames at ${F.sb.fps} fps, `
  + `${F.frameCv.width}×${F.frameCv.height}. Press Render.`);

function wireUi() {
  $("scrub").addEventListener("input", (e) => T.preview(+e.target.value));
  const change = () => {
    // 2× supersampling follows the size: on at 1920x1080, off (already 3840×2160) at 3840x2160
    $("opt-ss").checked = resolveOptions(uiChoices()).ss > 1;
    T.setup({ ...uiChoices(), ss: $("opt-ss").checked ? 2 : 1 });
    T.preview(0);
    ready();
  };
  $("opt-size").addEventListener("change", change);
  $("opt-fps").addEventListener("change", change);
  $("opt-ss").addEventListener("change", () => {
    T.setup({ ...uiChoices(), ss: $("opt-ss").checked ? 2 : 1 });
  });
  $("btn-render").addEventListener("click", () => {
    const save = new URLSearchParams(location.search).has("save");
    T.render({ save, ss: $("opt-ss").checked ? 2 : 1 }).catch(() => {});
  });
  $("btn-download").addEventListener("click", () => {
    if (!T.blob) {
      return;
    }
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
T.setup(uiChoices());
T.state = { phase: "ready" };
$("btn-render").disabled = false;
T.preview(0);
ready();
