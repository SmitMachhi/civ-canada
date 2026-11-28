// The author's profile links: the one place their addresses live, shown as two icon buttons.
import { icon } from "../ui/icon.js";
import { esc } from "../format.js";

const LINKS = [
  { label: "GitHub", icon: "profile-github", url: "https://github.com/SmitMachhi" },
  { label: "X", icon: "profile-x", url: "https://x.com/smitmachhi" },
];

const button = ({ label, icon: id, url }) =>
  `<a class="icon-btn author-link" href="${esc(url)}" target="_blank" ` +
  `rel="noopener noreferrer" aria-label="${esc(label)}" title="${esc(label)}">` +
  `${icon(id, label, { size: 18 })}</a>`;

// The row's HTML: a GitHub icon and an X icon, each a link to the profile.
export const authorLinks = () => `<div class="author-links" data-author>` +
  `${LINKS.map(button).join("")}</div>`;
