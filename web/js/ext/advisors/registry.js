// The council: one entry per advisor that is ported to Canada (backlog items A1 to A10).
// load() imports its view: a module exporting mount(ctx) → {onMapHover?, onMapClick?, onEscape?,
// destroy?}.

export const ADVISORS = [
  { id: "energy", name: "Energy and Resources", role: "Minister of Power", color: "#d98a2b",
    dark: "#3a1f08", blurb: "Where the power comes from, and what lies underground.",
    load: () => import("./views/energy.js") },
  { id: "economy", name: "Economy", role: "Treasurer", color: "#c9a43a", dark: "#3a2c08",
    blurb: "Who makes what: GDP by industry and the cities that lead it.",
    load: () => import("./views/economy.js") },
  { id: "people", name: "People", role: "Keeper of the Census", color: "#c46a4f", dark: "#3a140c",
    blurb: "Where people live, where they are moving, how old and how new.",
    load: () => import("./views/people.js") },
  { id: "prosperity", name: "Prosperity and Housing", role: "Steward of the Hearth",
    color: "#3f9c82", dark: "#082a22",
    blurb: "Incomes, home values, rents and who is being left behind.",
    load: () => import("./views/prosperity.js") },
  { id: "knowledge", name: "Knowledge", role: "Royal Scholar", color: "#4a86d6",
    dark: "#0a1c3a", blurb: "Degrees, the science workforce and the research universities.",
    load: () => import("./views/knowledge.js") },
  { id: "land", name: "Land", role: "Surveyor General", color: "#6e9a3c", dark: "#18280a",
    blurb: "Forest, tundra, farmland and city: what covers the country.",
    load: () => import("./views/land.js") },
  { id: "military", name: "Military", role: "General", color: "#8796ab", dark: "#141b26",
    blurb: "Defence properties, serving members, civilians and value added by province.",
    load: () => import("./views/military.js") },
  { id: "commerce", name: "Commerce", role: "Master of Trade", color: "#2fa4b8",
    dark: "#062630", blurb: "The great freight flows between cities and provinces, and the "
      + "busiest airports.", load: () => import("./views/commerce.js") },
  { id: "culture", name: "Culture", role: "Keeper of Wonders", color: "#c25b9a",
    dark: "#2e0c22", blurb: "Wonders of the land, faith and wellbeing, and the disasters "
      + "places endure.", load: () => import("./views/culture.js") },
  { id: "explorer", name: "Explorer", role: "Cartographer", color: "#9a7bc9", dark: "#1e1236",
    blurb: "Any column of the provinces, cities or census divisions, as a table and a chart.",
    load: () => import("./views/explorer.js") },
];

// The council picker groups its advisors (an advisor not listed here joins the last group).
const GROUPS = [
  { label: "Wealth and work", ids: ["economy", "prosperity", "commerce", "energy"] },
  { label: "People and land", ids: ["people", "knowledge", "culture", "land"] },
  { label: "Defence", ids: ["military"] },
  { label: "Your own questions", ids: ["explorer"] },
];

export const byId = new Map(ADVISORS.map((a) => [a.id, a]));

export function councilGroups() {
  const listed = new Set(GROUPS.flatMap((g) => g.ids));
  const extra = ADVISORS.filter((a) => !listed.has(a.id)).map((a) => a.id);
  return GROUPS.map((g, i) => ({ label: g.label,
    ids: [...g.ids, ...(i === GROUPS.length - 1 ? extra : [])].filter((id) => byId.has(id)) }))
    .filter((g) => g.ids.length);
}
