// The MP4 writer's byte builder (Writer), boxes and full boxes, and the header and sample-entry
// boxes it writes: ftyp, mvhd, tkhd, mdhd, hdlr, avc1 (with avcC, colr, pasp) and mp4a (with esds).

export const enc = new TextEncoder();

export class Writer {
  constructor() {
    this.parts = [];
    this.len = 0;
  }
  bytes(b) {
    this.parts.push(b);
    this.len += b.length;
    return this;
  }
  u8(v) { return this.bytes(Uint8Array.of(v & 255)); }
  u16(v) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0,
      v); return this.bytes(b); }
  i16(v) { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0,
      v); return this.bytes(b); }
  u32(v) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0,
      v >>> 0); return this.bytes(b); }
  u64(v) {
    const b = new Uint8Array(8);
    const dv = new DataView(b.buffer);
    dv.setUint32(0, Math.floor(v / 2 ** 32));
    dv.setUint32(4, v >>> 0);
    return this.bytes(b);
  }
  str(s) { return this.bytes(enc.encode(s)); }
  zeros(n) { return this.bytes(new Uint8Array(n)); }
  out() {
    const o = new Uint8Array(this.len);
    let p = 0;
    for (const b of this.parts) {
      o.set(b, p);
      p += b.length;
    }
    return o;
  }
}

/** A box: 4-char type and a body (Uint8Array or array of them). */
export function box(type, ...body) {
  const w = new Writer();
  let n = 8;
  for (const b of body) {
    n += b.length;
  }
  w.u32(n).str(type);
  for (const b of body) {
    w.bytes(b);
  }
  return w.out();
}
/** A full box: version + flags, then the body. */
export function fullBox(type, version, flags, ...body) {
  const vf = new Writer().u8(version).u8(flags >> 16).u8(flags >> 8).u8(flags).out();
  return box(type, vf, ...body);
}
const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000];
const matrix = () => {
  const w = new Writer();
  for (const v of MATRIX) {
    w.u32(v);
  }
  return w.out();
};

export function ftyp() {
  return box("ftyp",
      new Writer().str("isom").u32(512).str("isom").str("iso2").str("avc1").str("mp41").out());
}

export function mvhd(movieTs, movieDur, nextId = 2) {
  const w = new Writer();
  w.u32(0).u32(0).u32(movieTs).u32(movieDur); // creation, modification, timescale, duration
  w.u32(0x00010000).u16(0x0100).zeros(10); // rate 1.0, volume 1.0, reserved
  w.bytes(matrix()).zeros(24).u32(nextId); // matrix, pre_defined, next_track_ID
  return fullBox("mvhd", 0, 0, w.out());
}

export function tkhd(id, movieDur, width, height, audio) {
  const w = new Writer();
  // creation, modification, track_ID, reserved, duration
  w.u32(0).u32(0).u32(id).u32(0).u32(movieDur);
  // reserved, layer, alternate_group, volume, reserved
  w.zeros(8).u16(0).u16(0).u16(audio ? 0x0100 : 0).u16(0);
  w.bytes(matrix()).u32(width << 16).u32(height << 16);
  return fullBox("tkhd", 0, 3, w.out()); // enabled | in movie
}

export function mdhd(ts, dur) {
  const lang = (("u".charCodeAt(0) - 0x60) << 10) | (("n".charCodeAt(0) - 0x60) << 5)
    | ("d".charCodeAt(0) - 0x60);
  return fullBox("mdhd", 0, 0, new Writer().u32(0).u32(0).u32(ts).u32(dur).u16(lang).u16(0).out());
}

export function hdlr(type, name) {
  return fullBox("hdlr", 0, 0, new Writer().u32(0).str(type).zeros(12).str(name).u8(0).out());
}

export function avc1(width, height, avcC, colr) {
  const w = new Writer();
  w.zeros(6).u16(1); // reserved, data_reference_index
  w.u16(0).u16(0).zeros(12); // pre_defined, reserved, pre_defined[3]
  w.u16(width).u16(height);
  w.u32(0x00480000).u32(0x00480000).u32(0).u16(1); // 72 dpi, reserved, frame_count
  const name = new Uint8Array(32); // compressorname: Pascal string, padded
  const nm = enc.encode("AVC Coding");
  name[0] = nm.length;
  name.set(nm, 1);
  w.bytes(name).u16(0x0018).i16(-1); // depth, pre_defined
  const kids = [box("avcC", avcC)];
  if (colr) {
    kids.push(colr);
  }
  kids.push(box("pasp", new Writer().u32(1).u32(1).out()));
  return box("avc1", w.out(), ...kids);
}

/** An MPEG-4 descriptor: tag, size (one byte; everything here is < 128 bytes), body. */
function desc(tag, ...body) {
  const n = body.reduce((a, b) => a + b.length, 0);
  if (n > 127) {
    throw new Error("muxMp4: descriptor too long");
  }
  const w = new Writer().u8(tag).u8(n);
  for (const b of body) {
    w.bytes(b);
  }
  return w.out();
}

/** mp4a sample entry with its esds (ES_Descriptor → DecoderConfigDescriptor (AAC, audio) →
 * AudioSpecificConfig). */
export function mp4a(a) {
  const w = new Writer();
  w.zeros(6).u16(1); // reserved, data_reference_index
  // reserved, channelcount, samplesize, pre_defined, reserved, samplerate 16.16
  w.zeros(8).u16(a.channels).u16(16).u16(0).u16(0).u32(a.sampleRate << 16);
  const maxSize = Math.max(...a.samples.map((s) => s.data.length));
  const durSec = a.samples.reduce((t, s) => t + s.duration, 0) / a.sampleRate;
  const avg = Math.round((a.samples.reduce((t, s) => t + s.data.length, 0) * 8) / durSec);
  const maxRate = Math.max(avg, Math.round((maxSize * 8 * a.sampleRate) / 1024));
  const dcd = desc(4,
    // AAC, audio stream, bufferSizeDB, max/avg bitrate
    new Writer().u8(0x40).u8((0x05 << 2) | 1).u8(maxSize >> 16).u16(maxSize & 0xffff).u32(maxRate)
      .u32(avg).out(),
    desc(5, a.asc));
  // ES_ID, flags; SLConfig predefined=2
  const es = desc(3, new Writer().u16(0).u8(0).out(), dcd, desc(6, Uint8Array.of(2)));
  return box("mp4a", w.out(), fullBox("esds", 0, 0, es));
}

// nclx colour box from a VideoColorSpaceInit-like object (codes per ISO/IEC 23091-2); null when
// unknown.
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 };
const TRANSFER = { bt709: 1, smpte170m: 6, iec61966_2_1: 13, "iec61966-2-1": 13, linear: 8, pq: 16,
    hlg: 18 };
const MATRIXC = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, bt2020_ncl: 9 };
export function colrBox(cs) {
  if (!cs) {
    return null;
  }
  const p = PRIMARIES[cs.primaries], t = TRANSFER[cs.transfer], m = MATRIXC[cs.matrix];
  if (p == null || t == null || m == null) {
    return null;
  }
  return box("colr", new Writer().str("nclx").u16(p).u16(t).u16(m).u8(cs.fullRange ? 0x80
      : 0).out());
}

