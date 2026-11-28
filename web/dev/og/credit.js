// The card's data credit, built from sources.json: the publishers with the most sources by name,
// the rest as a count.

/**
 * Publishers of every source, most sources first (ties in file order): [[name, sources]]. As in
 * main/shareCredit.js, "NOAA … (via ERDDAP)" is "NOAA …", and a publisher that extends another
 * ("Natural Resources Canada, Canada Centre for Remote Sensing") counts with it.
 */
export function publishers(sources) {
  const named = sources.map((s) => String(s.publisher || "").replace(/\s*\([^)]*\)$/, ""))
    .filter(Boolean);
  const names = [...new Set(named)];
  const root = (p) => names.find((q) => q !== p && p.startsWith(q)) || p;
  const count = new Map();
  for (const p of named) {
    count.set(root(p), (count.get(root(p)) || 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]);
}

/** "Data: A, B and 11 other publishers", naming the first `named` of them. */
export function creditText(pubs, named) {
  const head = pubs.slice(0, named).map(([p]) => p);
  const rest = pubs.length - head.length;
  if (rest <= 0) {
    return `Data: ${head.join(", ")}`;
  }
  return `Data: ${head.join(", ")} and ${rest} other publisher${rest === 1 ? "" : "s"}`;
}

/** The credit naming two publishers, or one when two do not fit maxW at the context's font. */
export function fitCredit(ctx, pubs, maxW) {
  const two = creditText(pubs, 2);
  return ctx.measureText(two).width <= maxW ? two : creditText(pubs, 1);
}
