// Zoom rules (hex radius in css px) and sizes (css px), per site kind. Exported for the gallery and
// the docs. Airports are drawn from the hex radius infrastructure.json `zoom` gives their class.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const FORT_MIN_RPX = new Map([["major", 8], ["base", 22]]); // any other tier: 40
const FORT_SCALE = new Map([["major", 1.0], ["base", 0.8]]); // any other tier: 0.62

export const SITE_RULES = {
  port: {
    // one size and one zoom for every port (infrastructure.json `port_zoom`): no source ranks them
    size: (Rpx) => clamp(Rpx * 0.86, 13, 58),
  },
  airport: {
    size: (tier, Rpx) => clamp(Rpx * [1.0, 0.86, 0.72, 0.62, 0.62][tier], 12,
      [62, 54, 46, 40, 40][tier]),
  },
  fort: {
    minRpx: (f) => FORT_MIN_RPX.get(f.tier) ?? 40,
    size: (tier, Rpx) => clamp(Rpx * (FORT_SCALE.get(tier) ?? 0.62), 12,
      tier === "major" ? 66 : 52),
  },
  wonder: {
    minRpx: () => 2.4,
    size: (rank, Rpx) => clamp(Rpx * 1.3, rank <= 5 ? 15 : 13, 88),
  },
  // the editorial landmarks (landmarks.json): drawn like a top-five wonder
  landmark: {
    minRpx: () => 2.4,
    size: (Rpx) => clamp(Rpx * 1.3, 15, 88),
  },
};
