// Part of the muxer self-test (mp4.test.js): a 3840×2160, 60 fps, 30 s track (1800 samples, H.264
// High level 5.2) with an audio track, checked for its sizes, durations and tables.
import { muxMp4, parseBoxes, findBox, tracksOf } from "./mp4.js";

// avcC of High profile level 5.2 (0x34)
const avcC = Uint8Array.of(1, 0x64, 0, 0x34, 0xff, 0xe1, 0, 4, 0x67, 0x64, 0, 0x34, 1, 0, 4, 0x68,
    0xee, 0x3c, 0x80);
const FRAMES = 1800;

function track() {
  const samples = [];
  for (let i = 0; i < FRAMES; i++) {
    const data = new Uint8Array(40 + ((i * 53) % 900));
    data.fill(i & 255);
    samples.push({ data, duration: 1000, key: i % 120 === 0 });
  }
  const audio = {
    sampleRate: 48000, channels: 2, asc: Uint8Array.of(0x11, 0x90), skip: 2112,
    duration: 30 * 48000, samples: Array.from({ length: 1409 }, (_, i) => ({
      data: new Uint8Array(30 + (i % 7)), duration: 1024 })),
  };
  return { samples, audio };
}

export function checkUhd60(eq) {
  const { samples, audio } = track();
  const bytes = muxMp4({ width: 3840, height: 2160, timescale: 60000, avcC, samples, audio });
  const top = parseBoxes(bytes);
  const trs = tracksOf(top);
  const v = trs[0].boxes;
  eq("uhd stsd", [findBox(v, "stsd").format, findBox(v, "stsd").width, findBox(v, "stsd").height],
    ["avc1", 3840, 2160]);
  eq("uhd stts", findBox(v, "stts").entries, [[FRAMES, 1000]]);
  eq("uhd stsz count", findBox(v, "stsz").count, FRAMES);
  eq("uhd stss", findBox(v, "stss").keys.length, FRAMES / 120);
  eq("uhd mdhd", [findBox(v, "mdhd").timescale, findBox(v, "mdhd").duration], [60000, 1800000]);
  eq("uhd mvhd duration", findBox(top, "mvhd").duration, 30000);
  eq("uhd avcC level", Array.from(bytes.subarray(0, 4000)).join().includes("1,100,0,52,255"), true);
  eq("uhd top-level", top.map((b) => b.type), ["ftyp", "moov", "mdat"]);
  eq("uhd box sizes", top.reduce((a, b) => a + b.size, 0), bytes.length);
  return 9;
}
