// resources.json made ready to draw: each type's rank and colour, and each cell's sites best first.

// resources.json → {types, typeById, byCell: Map<cell, items sorted best-first>, norm: Map<item,
// 0..1>}. Null if not loaded. Priority: energy > minerals > agriculture, then the biggest site
// (value relative to the largest site of the same type, so MW and tonnes compare), then the type
// order in resources.json.
import { parseHex } from "../color.js";

export const RESOURCE_CATEGORY_RANK = { energy: 0, mineral: 1, agri: 2 };

export function prepareResources(res) {
  if (!res || !Array.isArray(res.items) || !Array.isArray(res.types)) {
    return null;
  }
  const typeById = new Map(res.types.map((t, k) => [t.id, {
    ...t, rank: k, rgb: parseHex(t.color || "#c9a45c"),
    cat: RESOURCE_CATEGORY_RANK[t.category] ?? 3, max: 0,
  }]));
  for (const it of res.items) {
    const t = typeById.get(it.type);
    if (t && Number.isFinite(it.value) && it.value > t.max) {
      t.max = it.value;
    }
  }
  const norm = new Map();
  const byCell = new Map();
  for (const it of res.items) {
    if (it.cell == null || it.cell < 0 || !typeById.has(it.type)) {
      continue;
    }
    const t = typeById.get(it.type);
    norm.set(it, t.max > 0 && Number.isFinite(it.value) ? Math.max(0, it.value / t.max) : 0);
    if (!byCell.has(it.cell)) {
      byCell.set(it.cell, []);
    }
    byCell.get(it.cell).push(it);
  }
  const key = (it) => typeById.get(it.type);
  for (const list of byCell.values()) {
    list.sort((a, b) => key(a).cat - key(b).cat || norm.get(b) - norm.get(a)
      || key(a).rank - key(b).rank);
  }
  return { types: res.types, typeById, byCell, norm, count: res.items.length };
}
