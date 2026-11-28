// The author's profile links: the one place their addresses live, shown as icon buttons in the
// Help dialog, the Almanac and the lens dock.
import { icon } from "../ui/icon.js";
import { esc } from "../format.js";

const LINKS = [
  { label: "GitHub", icon: "profile-github", url: "https://github.com/SmitMachhi" },
  { label: "X", icon: "profile-x", url: "https://x.com/smitmachhi" },
];

const button = (btnClass, size) => ({ label, icon: id, url }) =>
  `<a class="${btnClass}" href="${esc(url)}" target="_blank" ` +
  `rel="noopener noreferrer" aria-label="${esc(label)}" title="${esc(label)}">` +
  `${icon(id, label, { size })}</a>`;

const row = (rowClass, btnClass, size) => `<div class="${rowClass}" data-author>` +
  `${LINKS.map(button(btnClass, size)).join("")}</div>`;

// The modal row: a GitHub icon and an X icon, each a link to the profile.
export const authorLinks = () => row("author-links", "icon-btn author-link", 18);

// The dock row: the same links drawn like the dock's own buttons.
export const authorDock = () => row("author-dock", "lens-btn author-btn", 15);
