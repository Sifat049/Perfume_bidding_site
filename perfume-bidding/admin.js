import { B, DEMO } from "./data.js";
import { taka, statusOf, fmtTime, esc, resizeImage, toLocalInput, fromLocalInput } from "./util.js";

const $ = (s, r = document) => r.querySelector(s);
let auctions = [], editId = null, images = [], sig = "", started = false;

function toast(msg, err) {
  const t = $("#toast");
  t.textContent = msg; t.className = "toast on" + (err ? " err" : "");
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = "toast"), 3500);
}

if (DEMO) $("#demo").hidden = false;

/* ---------- auth ---------- */
B.onAdmin((u) => {
  $("#login").hidden = !!u;
  $("#panel").hidden = !u;
  $("#logout").hidden = !u || DEMO;
  $("#who").textContent = u && !DEMO ? `· ${u.email} · UID: ${u.uid}` : "";
  if (u) startPanel();
});
function startPanel() {
  if (started) return; started = true;
  resetForm();
  B.subscribeAuctions((l) => {
    const s = JSON.stringify(l); if (s === sig) return; sig = s;
    auctions = l.sort((a, b) => b.startTime - a.startTime); renderRows();
  });
  setInterval(() => renderRows(true), 5000);
}
$("#l-go").onclick = async () => {
  $("#l-err").textContent = "";
  try { await B.adminLogin($("#l-email").value.trim(), $("#l-pass").value); }
  catch (e) { $("#l-err").textContent = "Login hoyni: " + (e.code || e.message); }
};
$("#logout").onclick = () => B.adminLogout();

/* ---------- form ---------- */
function resetForm() {
  editId = null; images = [];
  ["a-title", "a-brand", "a-size", "a-desc", "a-start"].forEach((i) => ($("#" + i).value = ""));
  $("#a-inc").value = 100; $("#a-ext").value = 2; $("#a-files").value = "";
  $("#a-start").disabled = false;
  const now = Date.now();
  $("#a-st").value = toLocalInput(now);
  $("#a-en").value = toLocalInput(now + 24 * 3600e3);
  $("#f-head").textContent = "New auction"; $("#a-cancel").hidden = true; $("#a-msg").textContent = "";
  renderImgs();
}
function renderImgs() {
  $("#a-imgs").innerHTML = images.map((s, i) => `<div style="background-image:url('${s.replace(/'/g, "%27")}')"><button data-i="${i}" title="Remove">×</button></div>`).join("");
}
$("#a-imgs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { images.splice(+b.dataset.i, 1); renderImgs(); } });
$("#a-files").addEventListener("change", async (e) => {
  for (const f of [...e.target.files]) {
    if (images.length >= 3) { toast("Max 3ta photo", true); break; }
    try { images.push(await resizeImage(f)); } catch (err) { toast(err.message, true); }
  }
  e.target.value = ""; renderImgs();
});
$("#durs").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const st = fromLocalInput($("#a-st").value) || Date.now();
  $("#a-en").value = toLocalInput(st + +b.dataset.h * 3600e3);
});
$("#a-cancel").onclick = resetForm;

$("#a-save").onclick = async () => {
  const title = $("#a-title").value.trim();
  const startPrice = Math.round(+$("#a-start").value);
  const increment = Math.round(+$("#a-inc").value);
  const startTime = fromLocalInput($("#a-st").value);
  const endTime = fromLocalInput($("#a-en").value);
  const extendSec = Math.max(0, Math.round((+$("#a-ext").value || 0) * 60));
  const msg = (t) => { $("#a-msg").textContent = t; toast(t, true); };
  if (!title) return msg("Perfume naam lagbe");
  if (!(startPrice >= 0) || $("#a-start").value === "") return msg("Starting price din");
  if (!(increment >= 1)) return msg("Bid increment kom pokkhe ৳1");
  if (!startTime || !endTime) return msg("Start ar end time din");
  if (endTime <= startTime) return msg("End time start er pore hote hobe");
  const data = {
    title, brand: $("#a-brand").value.trim(), size: $("#a-size").value.trim(), description: $("#a-desc").value.trim(),
    images, startPrice, increment, extendSec, startTime, endTime,
  };
  if (editId) { const a = auctions.find((x) => x.id === editId); if (a && a.bidCount > 0) data.startPrice = a.startPrice; }
  try {
    await B.saveAuction(data, editId);
    toast(editId ? "Auction update hoyeche" : "Auction create hoyeche ✅");
    resetForm();
  } catch (e) { msg("Save hoyni: " + (e.code || e.message)); }
};

function editAuction(id) {
  const a = auctions.find((x) => x.id === id); if (!a) return;
  editId = id; images = [...a.images];
  $("#a-title").value = a.title; $("#a-brand").value = a.brand || ""; $("#a-size").value = a.size || "";
  $("#a-desc").value = a.description || ""; $("#a-start").value = a.startPrice; $("#a-inc").value = a.increment;
  $("#a-ext").value = a.extendSec / 60; $("#a-st").value = toLocalInput(a.startTime); $("#a-en").value = toLocalInput(a.endTime);
  $("#a-start").disabled = a.bidCount > 0;
  $("#f-head").textContent = "Edit auction" + (a.bidCount ? " (bid hoye geche, starting price lock)" : "");
  $("#a-cancel").hidden = false; renderImgs();
  scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- table ---------- */
function renderRows() {
  const now = Date.now();
  $("#rows").innerHTML = auctions.length ? auctions.map((a) => {
    const st = statusOf(a, now);
    return `<tr data-id="${esc(a.id)}">
      <td><b>${esc(a.title)}</b><div class="hint">${esc([a.brand, a.size].filter(Boolean).join(" · "))}</div></td>
      <td><span class="pill ${st}">${st.toUpperCase()}</span></td>
      <td>${a.bidCount ? `${taka(a.currentBid)}<div class="hint"><a href="${esc(a.leadFb)}" target="_blank" rel="noopener nofollow">${esc(a.leadName)}</a></div>` : `<span class="hint">Start ${taka(a.startPrice)}</span>`}</td>
      <td>${a.bidCount}</td>
      <td>${esc(fmtTime(a.endTime))}</td>
      <td><div class="acts">
        <button class="btn sm ghost" data-a="bids">Bids</button>
        <button class="btn sm ghost" data-a="edit">Edit</button>
        <button class="btn sm ghost" data-a="link">Link</button>
        ${st === "live" ? '<button class="btn sm danger" data-a="end">End now</button>' : ""}
        <button class="btn sm danger" data-a="del">Delete</button></div></td></tr>`;
  }).join("") : `<tr><td colspan="6" class="hint">Kono auction nai. Upor theke create koro.</td></tr>`;
}

$("#rows").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-a]"); if (!b) return;
  const tr = b.closest("tr"), id = tr.dataset.id, a = auctions.find((x) => x.id === id);
  const act = b.dataset.a;
  if (act === "edit") return editAuction(id);
  if (act === "link") {
    const url = new URL("index.html", location.href).href + "#" + id;
    try { await navigator.clipboard.writeText(url); toast("Auction link copy hoyeche"); } catch { prompt("Link:", url); }
    return;
  }
  if (act === "end") { if (confirm(`"${a.title}" ekhoni sesh korbe?`)) { await B.endNow(id); toast("Auction sesh kora hoyeche"); } return; }
  if (act === "del") { if (confirm(`"${a.title}" o tar sob bid history DELETE hobe. Nishchit?`)) { await B.deleteAuction(id); toast("Deleted"); } return; }
  if (act === "bids") {
    const next = tr.nextElementSibling;
    if (next && next.classList.contains("bidrow")) return next.remove();
    const list = await B.getBids(id);
    const row = document.createElement("tr");
    row.className = "bidrow";
    row.innerHTML = `<td colspan="6" style="background:var(--s2)">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${esc(a.title)} — ${list.length} bids</b>${list.length ? '<button class="btn sm" data-a="csv">Download CSV</button>' : ""}</div>
      ${list.length ? `<table><thead><tr><th>Time</th><th>Bidder</th><th>FB profile</th><th>Amount</th></tr></thead><tbody>${list.map((x) => `<tr><td>${esc(fmtTime(x.at))}</td><td>${esc(x.name)}</td><td><a href="${esc(x.fb)}" target="_blank" rel="noopener nofollow">${esc(x.fb.replace(/^https?:\/\/(www\.)?/, ""))}</a></td><td>${taka(x.amount)}</td></tr>`).join("")}</tbody></table>` : '<div class="hint">Kono bid nai.</div>'}</td>`;
    row.querySelector('[data-a="csv"]')?.addEventListener("click", () => csv(a, list));
    tr.after(row);
  }
});

function csv(a, list) {
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = ["Time,Name,FB profile,Amount", ...list.map((x) => [q(new Date(x.at).toISOString()), q(x.name), q(x.fb), x.amount].join(","))];
  const url = URL.createObjectURL(new Blob(["﻿" + lines.join("\n")], { type: "text/csv" }));
  const el = document.createElement("a");
  el.href = url; el.download = `bids-${a.title.replace(/[^\w]+/g, "-")}.csv`; el.click();
  URL.revokeObjectURL(url);
}

/* ---------- bidder tracker ---------- */
$("#t-load").onclick = async () => {
  $("#t-load").disabled = true;
  const map = new Map();
  for (const a of auctions) {
    const list = await B.getBids(a.id);
    const ended = statusOf(a) === "ended";
    for (const b of list) {
      const k = b.fb.toLowerCase();
      const r = map.get(k) || { name: b.name, fb: b.fb, bids: 0, auctions: new Set(), won: new Set(), max: 0 };
      r.bids++; r.auctions.add(a.id); r.max = Math.max(r.max, b.amount); r.name = b.name;
      if (ended && a.leadFb && a.leadFb.toLowerCase() === k) r.won.add(a.id);
      map.set(k, r);
    }
  }
  const rows = [...map.values()].sort((x, y) => y.bids - x.bids);
  $("#t-rows").innerHTML = rows.length ? rows.map((r) => `<tr><td>${esc(r.name)}</td><td><a href="${esc(r.fb)}" target="_blank" rel="noopener nofollow">${esc(r.fb.replace(/^https?:\/\/(www\.)?/, ""))}</a></td><td>${r.bids}</td><td>${r.auctions.size}</td><td>${r.won.size}</td><td>${taka(r.max)}</td></tr>`).join("") : `<tr><td colspan="6" class="hint">Ekhono kono bid nai.</td></tr>`;
  $("#t-tbl").hidden = false; $("#t-load").disabled = false; $("#t-load").textContent = "Reload tracker";
};
