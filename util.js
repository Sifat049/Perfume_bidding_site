export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const taka = (n) => "৳" + Number(n || 0).toLocaleString("en-IN");

export function statusOf(a, now = Date.now()) {
  if (now < a.startTime) return "upcoming";
  if (now < a.endTime) return "live";
  return "ended";
}

export const minNext = (a) => (a.bidCount > 0 ? a.currentBid + a.increment : a.startPrice);

export function fmtLeft(ms) {
  if (ms <= 0) return "00:00:00";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (x) => String(x).padStart(2, "0");
  return d > 0 ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}:${p(m)}:${p(sec)}`;
}

export function fmtTime(ms) {
  return new Date(ms).toLocaleString("en-GB", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
  });
}

// FB profile link normalize: "facebook.com/abc", "fb.com/abc", ba shudhu username — sob e https link hobe.
export function normalizeFb(v) {
  v = (v || "").trim();
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) {
    if (/^((www|m|web)\.)?(facebook|fb)\.com/i.test(v) || /^fb\.me/i.test(v)) v = "https://" + v;
    else if (/^[\w.\-]+$/.test(v)) v = "https://facebook.com/" + v;
    else return "";
  }
  try {
    const u = new URL(v);
    if (!/(^|\.)(facebook\.com|fb\.com|fb\.me)$/i.test(u.hostname)) return "";
    return u.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}

export function resizeImage(file, max = 720, quality = 0.72) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => rej(new Error("Image read kora jayni"));
    img.src = url;
  });
}

// Photo na thakle ekta sundor bottle illustration
export function placeholder() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2016"/><stop offset="1" stop-color="#15110d"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0d391"/><stop offset="1" stop-color="#a8803f"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><rect x="170" y="70" width="60" height="40" rx="6" fill="#d2ab62"/><rect x="185" y="105" width="30" height="24" fill="#8a6a30"/><rect x="120" y="128" width="160" height="210" rx="26" fill="url(#b)" opacity=".92"/><rect x="140" y="160" width="120" height="90" rx="8" fill="#15110d" opacity=".55"/><path d="M160 210h80M170 228h60" stroke="#d2ab62" stroke-width="3" stroke-linecap="round"/></svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

export function toLocalInput(ms) {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}
export const fromLocalInput = (v) => new Date(v).getTime();
