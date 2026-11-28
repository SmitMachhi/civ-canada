// A small reader for the boxes the MP4 writer writes (mp4.js), used by the self-test
// (mp4.test.js) and handy for checking a file in the console.
//
//   parseBoxes(bytes) → [{type, start, size, children?, ...fields}]
//   tracksOf(top) → [{handler, boxes}]; findBox(boxes, type) → box | null

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "dinf", "stbl", "edts"]);
const dec = new TextDecoder();

// A table of `n` rows of u32 fields at `first` + row * `step` (+ each field's offset).
function rows(r, first, step, fields) {
  const n = r.u32(first - 4);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(fields.map((f) => r.u32(first + i * step + f)));
  }
  return out;
}

function stsd(b, r) {
  const { bytes, dv } = r;
  const e = r.body + 8; // first entry
  b.format = dec.decode(bytes.subarray(e + 4, e + 8));
  if (b.format === "mp4a") {
    b.channels = dv.getUint16(e + 8 + 16);
    b.sampleSize = dv.getUint16(e + 8 + 18);
    b.sampleRate = dv.getUint32(e + 8 + 24) >>> 16;
    b.entry = parseBoxes(bytes, e + 8 + 28, e + dv.getUint32(e));
  } else {
    b.width = dv.getUint16(e + 8 + 24);
    b.height = dv.getUint16(e + 8 + 26);
    b.entry = parseBoxes(bytes, e + 8 + 78, e + dv.getUint32(e));
  }
}

// walk the descriptors: 3 (ES) → 4 (DecoderConfig) → 5 (DecoderSpecificInfo = AudioSpecificConfig)
function esds(b, r) {
  const { bytes, dv } = r;
  const walk = (q, stop) => {
    while (q < stop) {
      const tag = bytes[q++];
      let len = 0, c;
      do { c = bytes[q++]; len = (len << 7) | (c & 127); } while (c & 128);
      if (tag === 3) {
        walk(q + 3, q + len);
      } else if (tag === 4) {
        b.objectType = bytes[q];
        b.streamType = bytes[q + 1] >> 2;
        b.avgBitrate = dv.getUint32(q + 9);
        walk(q + 13, q + len);
      } else if (tag === 5) {
        b.asc = [...bytes.subarray(q, q + len)];
      }
      q += len;
    }
  };
  walk(r.body + 4, r.end);
}

const name = (r, o) => dec.decode(r.bytes.subarray(r.body + o, r.body + o + 4));

// type → (box, reader) that fills the box's fields; r = {bytes, dv, body, end, u32(offset in body)}
const FIELDS = {
  ftyp: (b, r) => { b.major = name(r, 0); },
  mvhd: (b, r) => Object.assign(b, { timescale: r.u32(12), duration: r.u32(16),
      nextTrackId: r.u32(96) }),
  tkhd: (b, r) => Object.assign(b, {
    trackId: r.u32(12), duration: r.u32(20), width: r.u32(76) >>> 16, height: r.u32(80) >>> 16,
  }),
  mdhd: (b, r) => Object.assign(b, { timescale: r.u32(12), duration: r.u32(16) }),
  hdlr: (b, r) => { b.handler = name(r, 8); },
  stsd,
  elst: (b, r) => {
    const n = r.u32(4);
    b.entries = [];
    for (let i = 0; i < n; i++) {
      b.entries.push([r.u32(8 + i * 12), r.dv.getInt32(r.body + 12 + i * 12),
        r.dv.getInt16(r.body + 16 + i * 12)]);
    }
  },
  sgpd: (b, r) => Object.assign(b, {
    grouping: name(r, 4), entries: r.u32(12), roll: r.dv.getInt16(r.body + 16),
  }),
  sbgp: (b, r) => Object.assign(b, { grouping: name(r, 4), runs: [[r.u32(12), r.u32(16)]] }),
  smhd: (b, r) => { b.balance = r.dv.getInt16(r.body + 4); },
  esds,
  stts: (b, r) => { b.entries = rows(r, 8, 8, [0, 4]); },
  stss: (b, r) => { b.keys = rows(r, 8, 4, [0]).map((x) => x[0]); },
  stsc: (b, r) => { b.entries = rows(r, 8, 12, [0, 4, 8]); },
  stsz: (b, r) => {
    const n = r.u32(8);
    b.sampleSize = r.u32(4);
    b.sizes = [];
    if (!b.sampleSize) {
      for (let i = 0; i < n; i++) {
        b.sizes.push(r.u32(12 + i * 4));
      }
    }
    b.count = n;
  },
  stco: (b, r) => { b.offsets = rows(r, 8, 4, [0]).map((x) => x[0]); },
  co64: (b, r) => { b.offsets = rows(r, 8, 8, [0, 4]).map(([hi, lo]) => hi * 2 ** 32 + lo); },
  mdat: (b, r) => { b.dataStart = r.body; },
};

export function parseBoxes(bytes, start = 0, end = bytes.length) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = [];
  let p = start;
  while (p + 8 <= end) {
    let size = dv.getUint32(p);
    const type = dec.decode(bytes.subarray(p + 4, p + 8));
    let hdr = 8;
    if (size === 1) {
      size = dv.getUint32(p + 8) * 2 ** 32 + dv.getUint32(p + 12);
      hdr = 16;
    } else if (size === 0) {
      size = end - p;
    }
    if (size < hdr || p + size > end) {
      throw new Error(`parseBoxes: bad size for ${type} at ${p}`);
    }
    const b = { type, start: p, size };
    const body = p + hdr;
    const r = { bytes, dv, body, end: p + size, u32: (o) => dv.getUint32(body + o) };
    if (CONTAINERS.has(type)) {
      b.children = parseBoxes(bytes, body, p + size);
    } else {
      FIELDS[type]?.(b, r);
    }
    out.push(b);
    p += size;
  }
  return out;
}

/** The trak boxes of a parsed file, as {handler, boxes} (find a track's own boxes with
 *  findBox(t.boxes, …)). */
export function tracksOf(top) {
  const mv = top.find((b) => b.type === "moov");
  return (mv?.children || []).filter((b) => b.type === "trak")
    .map((t) => ({ handler: findBox(t.children, "hdlr")?.handler, boxes: t.children }));
}

/** Depth-first find of the first box of `type`. */
export function findBox(boxes, type) {
  for (const b of boxes) {
    if (b.type === type) {
      return b;
    }
    const kids = b.children || b.entry;
    if (kids) {
      const f = findBox(kids, type);
      if (f) {
        return f;
      }
    }
  }
  return null;
}
