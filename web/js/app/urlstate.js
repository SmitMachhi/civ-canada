// Shareable URL state:  #lens=density&city=535&province=24&at=x,y,zoom
//   at = map-km centre (rounded) and zoom as log2(scale / home-fit scale), so a link frames the
//   same area on any screen.
// Lens or selection changes push a history entry (so Back undoes them); camera moves replace the
// current one.

const DEBOUNCE_MS = 350;

export function parseHash(hash) {
  const p = new URLSearchParams(String(hash || "").replace(/^#/, ""));
  const out = {
    lens: p.get("lens") || null, city: p.get("city") || null,
    province: p.get("province") || null, at: null,
  };
  const at = (p.get("at") || "").split(",").map(Number);
  if (at.length === 3 && at.every(Number.isFinite)) {
    out.at = at;
  }
  return out;
}

export function formatHash(o) {
  const parts = [];
  if (o.lens) {
    parts.push(`lens=${encodeURIComponent(o.lens)}`);
  }
  if (o.city) {
    parts.push(`city=${encodeURIComponent(o.city)}`);
  }
  if (o.province) {
    parts.push(`province=${encodeURIComponent(o.province)}`);
  }
  if (o.at) {
    const zoom = (+o.at[2]).toFixed(2).replace(/\.?0+$/, "") || "0";
    parts.push(`at=${Math.round(o.at[0])},${Math.round(o.at[1])},${zoom}`);
  }
  return parts.length ? "#" + parts.join("&") : "";
}

const sig = (o) => `${o.lens || ""}|${o.city || ""}|${o.province || ""}`;

// Some sandboxes forbid history writes: the app still works, the link just doesn't update.
function setUrl(url, push) {
  try {
    if (push) {
      history.pushState(null, "", url);
    } else {
      history.replaceState(null, "", url);
    }
  } catch {
    /* see above */
  }
}

// Write the current view into the URL now, or, while the camera moves, schedule another try.
// st = {timer, lastWritten, entrySig, applying}, shared with initUrlState.
function writeUrl(st, opts, schedule, force) {
  st.timer = 0;
  if (st.applying) {
    return;
  }
  if (!force && opts.busy?.()) {
    return schedule(); // wait for the camera to settle
  }
  const o = opts.read();
  const hash = formatHash(o);
  if (hash !== location.hash && (hash || location.hash)) {
    const s = sig(o);
    setUrl(location.pathname + location.search + (hash || ""), s !== st.entrySig);
    st.entrySig = s;
  }
  st.lastWritten = location.hash;
}

/**
 * opts: {read() → {lens, city, province, at}, apply(parsed, {initial}), busy() → true while the
 * camera is animating} Returns {schedule(), applyCurrent(initial), flush()}.
 */
export function initUrlState(opts) {
  const st = {
    timer: 0, lastWritten: location.hash, entrySig: sig(parseHash(location.hash)), applying: false,
  };
  const write = (force = false) => writeUrl(st, opts, schedule, force);

  function schedule() {
    clearTimeout(st.timer);
    st.timer = setTimeout(() => write(), DEBOUNCE_MS);
  }

  function applyCurrent(initial = false) {
    const parsed = parseHash(location.hash);
    st.applying = true;
    try {
      opts.apply(parsed, { initial });
    } finally {
      st.applying = false;
    }
    st.entrySig = sig(parsed);
    st.lastWritten = location.hash;
  }

  const onNav = () => {
    if (location.hash === st.lastWritten) {
      return;
    }
    clearTimeout(st.timer);
    applyCurrent(false);
  };
  window.addEventListener("popstate", onNav);
  window.addEventListener("hashchange", onNav);

  return {
    schedule,
    applyCurrent,
    flush() {
      clearTimeout(st.timer);
      write(true);
    },
  };
}
