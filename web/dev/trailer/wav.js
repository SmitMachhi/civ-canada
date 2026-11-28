// The trailer score as a 24-bit PCM WAV file.

/** 24-bit PCM WAV of an AudioBuffer. */
export function toWav(buffer) {
  const nch = buffer.numberOfChannels, n = buffer.length, bps = 3;
  const data = new Uint8Array(44 + n * nch * bps);
  const dv = new DataView(data.buffer);
  const str = (o, s) => [...s].forEach((c, i) => (data[o + i] = c.charCodeAt(0)));
  str(0, "RIFF"); dv.setUint32(4, 36 + n * nch * bps, true); str(8, "WAVE");
  str(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nch,
      true);
  dv.setUint32(24, buffer.sampleRate, true); dv.setUint32(28, buffer.sampleRate * nch * bps, true);
  dv.setUint16(32, nch * bps, true); dv.setUint16(34, 24, true);
  str(36, "data"); dv.setUint32(40, n * nch * bps, true);
  const chs = [...Array(nch)].map((_, c) => buffer.getChannelData(c));
  let p = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nch; c++) {
      const v = Math.max(-8388608, Math.min(8388607, Math.round(chs[c][i] * 8388607)));
      data[p++] = v & 255; data[p++] = (v >> 8) & 255; data[p++] = (v >> 16) & 255;
    }
  }
  return new Blob([data], { type: "audio/wav" });
}
