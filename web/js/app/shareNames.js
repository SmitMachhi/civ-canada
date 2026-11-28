// Small decisions of the share image's caption strip (app/shareImage.js).
import { hasIcon } from "../icons.js";

/** The lens icon to draw: its own if it exists, none if not, "terrain" when there is no lens. */
export function lensIconId(lens) {
  if (!lens) {
    return "terrain";
  }
  if (lens.icon && hasIcon(lens.icon)) {
    return lens.icon;
  }
  return null;
}

/** The selection's kind as the upper-case caption. */
export function kindCaption(sel) {
  if (sel.kind === "city") {
    return "CITY";
  }
  if (sel.territory) {
    return "TERRITORY";
  }
  return "PROVINCE";
}
