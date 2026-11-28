// Uploads to the optional local receiver: files POSTed by name, and canvases as JPEG.

// Optional local receiver that writes POSTed files into the project's out/ folder (dev only).
const RECEIVER = "http://127.0.0.1:8799/";

export async function post(name, blob) {
  const r = await fetch(RECEIVER + name, { method: "POST", body: blob });
  if (!r.ok) {
    throw new Error(`receiver: ${name}: HTTP ${r.status}`);
  }
}

export const jpeg = (cv, q = 0.9) => new Promise((res) => cv.toBlob(res, "image/jpeg", q));
