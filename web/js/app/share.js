// Share popover: copy a link to the current view, or download a 1600×900 PNG of it with a caption
// strip (app/shareImage.js).
import { icon } from "../ui/icon.js";
import { composeImage } from "./shareImage.js";

export {
  CAPTION_H, IMG_H, IMG_W, SITE_URL, composeImage, siteLabel,
} from "./shareImage.js";

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through to the legacy path */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

const POP_HTML = () => `
    <div class="sp-title">Share this view</div>
    <button class="sp-item" data-act="copy">${icon("share", "🔗", { size: 16 })}`
  + `<span>Copy link</span></button>
    <button class="sp-item" data-act="image">${icon("terrain", "🖼️", { size: 16 })}`
  + `<span>Download image <span class="muted">1600×900 PNG</span></span></button>
    <div class="sp-status" role="status" aria-live="polite"></div>
    <input class="sp-url" type="text" readonly hidden aria-label="Link to this view">`;

async function copyLink(P) {
  const { opts, status, urlBox } = P;
  opts.beforeCopy?.();
  const link = location.href;
  if (await copyText(link)) {
    status.textContent = "Link copied to the clipboard";
    opts.onToast?.("Link copied");
  } else {
    status.textContent = "Copy this link:";
    urlBox.hidden = false;
    urlBox.value = link;
    urlBox.focus();
    urlBox.select();
  }
}

async function downloadImage(P) {
  const { opts, status } = P;
  status.textContent = "Drawing the map…";
  await new Promise((r) => setTimeout(r, 30)); // let the status paint
  try {
    const cv = composeImage(opts.getInfo());
    const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
    if (!blob) throw new Error("toBlob failed");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = opts.fileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    status.textContent = `Saved ${a.download}`;
  } catch (err) {
    console.warn(err);
    status.textContent = "Could not create the image in this browser.";
  }
}

function position(P) {
  const { btn, pop } = P;
  const r = btn.getBoundingClientRect();
  const w = pop.offsetWidth || 250;
  pop.style.top = r.bottom + 8 + "px";
  pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + "px";
}

function open(P) {
  P.restore = document.activeElement;
  P.status.textContent = "";
  P.urlBox.hidden = true;
  P.pop.hidden = false;
  P.btn.setAttribute("aria-expanded", "true");
  position(P);
  P.pop.querySelector(".sp-item")?.focus();
}

function close(P, restoreFocus = true) {
  if (P.pop.hidden) return;
  P.pop.hidden = true;
  P.btn.setAttribute("aria-expanded", "false");
  if (restoreFocus && P.restore && document.contains(P.restore)) P.restore.focus();
}

/**
 * opts: {button, getInfo() → composeImage info, fileName() → string, onToast(msg)}
 */
export function initShare(opts) {
  const btn = opts.button;
  const pop = document.getElementById("share-pop");
  if (!btn || !pop) return { close() {}, get isOpen() { return false; } };
  pop.innerHTML = POP_HTML();
  const P = {
    opts, btn, pop, restore: null,
    status: pop.querySelector(".sp-status"), urlBox: pop.querySelector(".sp-url"),
  };
  btn.addEventListener("click", () => (pop.hidden ? open(P) : close(P)));
  document.addEventListener("pointerdown", (e) => {
    if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) close(P, false);
  });
  window.addEventListener("resize", () => !pop.hidden && position(P));
  pop.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "copy") await copyLink(P);
    else if (b.dataset.act === "image") await downloadImage(P);
  });
  return {
    open: () => open(P),
    close: (restoreFocus) => close(P, restoreFocus),
    get isOpen() { return !pop.hidden; },
  };
}
