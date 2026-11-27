// A minimal MP4 (ISO BMFF) muxer for one H.264 video track and an optional AAC audio track, written
// for the trailer page (no dependencies).
//
//   muxMp4({width, height, timescale, avcC, samples: [{data: Uint8Array, duration, key}], audio?})
//   → Uint8Array
//     audio {sampleRate, channels, asc, samples: [{data, duration}], skip, duration}: see muxMp4
//     below avcC the encoder's decoderConfig.description (an AVCDecoderConfigurationRecord) samples
//     in decode order, each an AVC access unit in length-prefixed ("avc") format; duration in
//     timescale
//               ticks. There are no B-frames (decode order = presentation order), so no ctts box is
//               written.
//   Layout: ftyp, moov, mdat ("faststart": the index comes first, so players and uploaders can
//   stream it). Video alone: all samples in one chunk (stsc has one entry, stco one offset). With
//   audio: both tracks in chunks of about a second, interleaved. co64 is used if the file passes 4
//   GB.
//
//   parseBoxes(bytes) → [{type, start, size, children?, ...fields}] a small reader for the boxes
//   written here, used by the self-test (mp4.test.js) and handy for checking a file in the console.

import {
  Writer, avc1, box, colrBox, enc, ftyp, fullBox, hdlr, mdhd, mp4a, mvhd, tkhd,
} from "./mp4boxes.js";

export { findBox, parseBoxes, tracksOf } from "./mp4read.js";

function stbl(tr, useCo64) {
  const { samples } = tr;
  const stsd = fullBox("stsd", 0, 0, new Writer().u32(1).out(), tr.entry);
  // stts: run-length of durations
  const runs = [];
  for (const s of samples) {
    const last = runs[runs.length - 1];
    if (last && last[1] === s.duration) last[0]++;
    else runs.push([1, s.duration]);
  }
  const stts = new Writer().u32(runs.length);
  for (const [n, d] of runs) stts.u32(n).u32(d);
  const keys = [];
  samples.forEach((s, i) => (s.key ?? true) && keys.push(i + 1));
  const stss = new Writer().u32(keys.length);
  for (const k of keys) stss.u32(k);
  // stsc: a new entry wherever the number of samples per chunk changes
  const sc = [];
  tr.chunks.forEach((c, i) => { if (!sc.length || sc[sc.length - 1][1] !== c.count) sc.push([i + 1,
      c.count]); });
  const stsc = new Writer().u32(sc.length);
  for (const [first, n] of sc) stsc.u32(first).u32(n).u32(1);
  const stsz = new Writer().u32(0).u32(samples.length);
  for (const s of samples) stsz.u32(s.data.length);
  const co = new Writer().u32(tr.chunks.length);
  for (const c of tr.chunks) (useCo64 ? co.u64(c.offset) : co.u32(c.offset));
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

const MOVIE_TS = 1000;

function trak(tr, useCo64) {
  const dur = tr.samples.reduce((a, s) => a + s.duration, 0);
  const audio = tr.kind === "soun";
  const head = audio
    ? fullBox("smhd", 0, 0, new Writer().i16(0).u16(0).out())
    : fullBox("vmhd", 0, 1, new Writer().u16(0).u16(0).u16(0).u16(0).out());
  const dref = fullBox("dref", 0, 0, new Writer().u32(1).out(), fullBox("url ", 0, 1));
  const minf = box("minf", head, box("dinf", dref), stbl(tr, useCo64));
  const mdia = box("mdia", mdhd(tr.timescale, dur), audio ? hdlr("soun", "SoundHandler")
      : hdlr("vide", "VideoHandler"), minf);
  const kids = [tkhd(tr.id, tr.movieDur, tr.width || 0, tr.height || 0, audio)];
  // an edit list skips the encoder's priming samples, so the audio starts exactly at 0 and lasts
  // movieDur
  if (tr.skip != null) {
    const el = new Writer().u32(1).u32(tr.movieDur).u32(tr.skip).u16(1).u16(0);
    kids.push(box("edts", fullBox("elst", 0, 0, el.out())));
  }
  return box("trak", ...kids, mdia);
}

function moov(tracks, useCo64) {
  const movieDur = Math.max(...tracks.map((t) => t.movieDur));
  return box("moov", mvhd(MOVIE_TS, movieDur, tracks.length + 1), ...tracks.map((t) => trak(t,
      useCo64)));
}

/** Split a track's samples into chunks of about `sec` seconds: [{first, count, start (s), bytes}].
 * */
function chunkTrack(tr, sec) {
  const chunks = [];
  let t = 0, cur = null;
  tr.samples.forEach((s, i) => {
    const time = t / tr.timescale;
    if (!cur || time >= cur.start + sec) chunks.push((cur = { first: i, count: 0, start: time,
        bytes: 0, track: tr }));
    cur.count++;
    cur.bytes += s.data.length;
    t += s.duration;
  });
  return chunks;
}

/**
 * muxMp4({width, height, timescale, avcC, colorSpace?, samples, audio?}) → Uint8Array
 *   audio = {sampleRate, channels, asc, samples: [{data, duration}], skip, duration}
 *     asc the AAC AudioSpecificConfig (the encoder's decoderConfig.description) skip encoder
 *     priming samples to skip at the start (written as an edit list) duration the audio's real
 *     length in samples (the edit's length; the stream itself is longer by the priming
 *               and the last frame's padding)
 * With audio, the two tracks are interleaved in mdat in chunks of about a second (video first in
 * each second).
 */
// The video track and, with o.audio, the AAC track, each with its sample entry and its length on
// the movie's clock.
function muxTracks(o) {
  const vDur = o.samples.reduce((a, s) => a + s.duration, 0);
  const tracks = [{
    kind: "vide", id: 1, timescale: o.timescale, samples: o.samples, width: o.width,
        height: o.height,
    entry: avc1(o.width, o.height, o.avcC, colrBox(o.colorSpace)),
    movieDur: Math.round((vDur / o.timescale) * MOVIE_TS),
  }];
  const a = o.audio;
  if (a) {
    if (!a.samples?.length) throw new Error("muxMp4: audio has no samples");
    const asc = a.asc instanceof Uint8Array ? a.asc : new Uint8Array(a.asc);
    const len = a.duration ?? a.samples.reduce((t, s) => t + s.duration, 0) - (a.skip || 0);
    tracks.push({
      kind: "soun", id: 2, timescale: a.sampleRate, samples: a.samples, entry: mp4a({ ...a, asc }),
      skip: a.skip || 0, movieDur: Math.round((len / a.sampleRate) * MOVIE_TS),
    });
  }
  return tracks;
}

// The mdat header (a 64-bit size when the data passes 4 GB) and the chunks' samples, in place.
function writeMdat(out, p, chunks, dataLen, bigMdat) {
  const dv = new DataView(out.buffer);
  if (bigMdat) {
    dv.setUint32(p, 1);
    out.set(enc.encode("mdat"), p + 4);
    dv.setUint32(p + 8, Math.floor((dataLen + 16) / 2 ** 32));
    dv.setUint32(p + 12, (dataLen + 16) >>> 0);
  } else {
    dv.setUint32(p, dataLen + 8);
    out.set(enc.encode("mdat"), p + 4);
  }
  for (const c of chunks) {
    let q = c.offset;
    for (let i = c.first; i < c.first + c.count; i++) {
      out.set(c.track.samples[i].data, q);
      q += c.track.samples[i].data.length;
    }
  }
}

export function muxMp4(o) {
  if (!o.samples?.length) throw new Error("muxMp4: no samples");
  if (!(o.avcC instanceof Uint8Array)) o = { ...o, avcC: new Uint8Array(o.avcC) };
  if (!o.samples[0].key) throw new Error("muxMp4: the first sample must be a keyframe");
  const tracks = muxTracks(o);
  const sec = o.audio ? 1 : Infinity;
  const chunks = tracks.flatMap((t) => (t.chunks = chunkTrack(t, sec)))
    .sort((x, y) => x.start - y.start || x.track.id - y.track.id);
  const head = ftyp();
  const dataLen = chunks.reduce((s, c) => s + c.bytes, 0);
  const bigMdat = dataLen + 8 > 0xffffffff;
  const mdatHead = bigMdat ? 16 : 8;
  // moov's size does not depend on the offsets' values (stco is fixed width), so measure once and
  // place.
  for (const c of chunks) c.offset = 0;
  const probe = moov(tracks, false);
  const useCo64 = head.length + probe.length + mdatHead + dataLen > 0xffffffff;
  const mv0 = useCo64 ? moov(tracks, true) : probe;
  let p = head.length + mv0.length + mdatHead;
  for (const c of chunks) { c.offset = p; p += c.bytes; }
  const mv = moov(tracks, useCo64);
  if (mv.length !== mv0.length) throw new Error("muxMp4: moov size changed");
  const out = new Uint8Array(p);
  out.set(head, 0);
  out.set(mv, head.length);
  writeMdat(out, head.length + mv.length, chunks, dataLen, bigMdat);
  return out;
}
