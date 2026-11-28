// Which banners state.bannerFocus keeps at full strength.

/**
 * Is `city` one of state.bannerFocus: true (the selected city), a city, an id, or an array / Set?
 */
export function inFocus(focus, city, sel) {
  if (focus === true) {
    return city === sel;
  }
  if (focus instanceof Set) {
    return focus.has(city) || focus.has(city.id);
  }
  if (Array.isArray(focus)) {
    return focus.some((f) => f === city || f === city.id || (f && f.id === city.id));
  }
  if (typeof focus === "object") {
    return focus === city || focus.id === city.id;
  }
  return focus === city.id;
}
