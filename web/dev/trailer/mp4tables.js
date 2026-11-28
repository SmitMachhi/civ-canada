// The sample tables (stbl) of one MP4 track: sizes, durations, keyframes and chunk offsets.
import { Writer, box, fullBox } from "./mp4boxes.js";

// stts: run-length of durations
function sttsTable(samples) {
  const runs = [];
  for (const s of samples) {
    const last = runs[runs.length - 1];
    if (last && last[1] === s.duration) {
      last[0]++;
    } else {
      runs.push([1, s.duration]);
    }
  }
  const stts = new Writer().u32(runs.length);
  for (const [n, d] of runs) {
    stts.u32(n).u32(d);
  }
  return stts;
}

// stsc: a new entry wherever the number of samples per chunk changes
function stscTable(tr) {
  const sc = [];
  tr.chunks.forEach((c, i) => {
    if (!sc.length || sc[sc.length - 1][1] !== c.count) {
      sc.push([i + 1,
        c.count]);
    }
  });
  const stsc = new Writer().u32(sc.length);
  for (const [first, n] of sc) {
    stsc.u32(first).u32(n).u32(1);
  }
  return stsc;
}

export function stbl(tr, useCo64) {
  const { samples } = tr;
  const stsd = fullBox("stsd", 0, 0, new Writer().u32(1).out(), tr.entry);
  const stts = sttsTable(samples);
  const keys = [];
  samples.forEach((s, i) => (s.key ?? true) && keys.push(i + 1));
  const stss = new Writer().u32(keys.length);
  for (const k of keys) {
    stss.u32(k);
  }
  const stsc = stscTable(tr);
  const stsz = new Writer().u32(0).u32(samples.length);
  for (const s of samples) {
    stsz.u32(s.data.length);
  }
  const co = new Writer().u32(tr.chunks.length);
  for (const c of tr.chunks) {
    (useCo64 ? co.u64(c.offset) : co.u32(c.offset));
  }
  // AAC: every frame needs the one before it to decode cleanly (MDCT overlap), signalled as a
  // 'roll' sample group with roll_distance -1, as Apple's and other muxers write it; players use it
  // with the edit list to handle priming.
  const roll = tr.kind === "soun" ? [
    fullBox("sgpd", 1, 0, new Writer().str("roll").u32(2).u32(1).i16(-1).out()),
    fullBox("sbgp", 0, 0, new Writer().str("roll").u32(1).u32(samples.length).u32(1).out()),
  ] : [];
  const kids = [
    stsd,
    ...roll,
    fullBox("stts", 0, 0, stts.out()),
    // Every sample a keyframe → stss is omitted (that is what its absence means).
    ...(keys.length < samples.length ? [fullBox("stss", 0, 0, stss.out())] : []),
    fullBox("stsc", 0, 0, stsc.out()),
    fullBox("stsz", 0, 0, stsz.out()),
    fullBox(useCo64 ? "co64" : "stco", 0, 0, co.out()),
  ];
  return box("stbl", ...kids);
}
