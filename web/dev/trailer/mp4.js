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
import { stbl } from "./mp4tables.js";

export { findBox, parseBoxes, tracksOf } from "./mp4read.js";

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
    if (!cur || time >= cur.start + sec) {
      chunks.push((cur = { first: i, count: 0, start: time,
          bytes: 0, track: tr }));
    }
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
    if (!a.samples?.length) {
      throw new Error("muxMp4: audio has no samples");
    }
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
  if (!o.samples?.length) {
    throw new Error("muxMp4: no samples");
  }
  if (!(o.avcC instanceof Uint8Array)) {
    o = { ...o, avcC: new Uint8Array(o.avcC) };
  }
  if (!o.samples[0].key) {
    throw new Error("muxMp4: the first sample must be a keyframe");
  }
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
  for (const c of chunks) {
    c.offset = 0;
  }
  const probe = moov(tracks, false);
  const useCo64 = head.length + probe.length + mdatHead + dataLen > 0xffffffff;
  const mv0 = useCo64 ? moov(tracks, true) : probe;
  let p = head.length + mv0.length + mdatHead;
  for (const c of chunks) {
    c.offset = p;
    p += c.bytes;
  }
  const mv = moov(tracks, useCo64);
  if (mv.length !== mv0.length) {
    throw new Error("muxMp4: moov size changed");
  }
  const out = new Uint8Array(p);
  out.set(head, 0);
  out.set(mv, head.length);
  writeMdat(out, head.length + mv.length, chunks, dataLen, bigMdat);
  return out;
}
