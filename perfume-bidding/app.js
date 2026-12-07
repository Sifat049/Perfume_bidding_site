import { B, DEMO } from "./data.js";
import { SITE_NAME } from "./firebase-config.js";
import { taka, statusOf, minNext, fmtLeft, fmtTime, normalizeFb, esc, placeholder } from "./util.js";

const $ = (s, r = document) => r.querySelector(s);
const grid = $("#grid"), dlg = $("#dlg");
let auctions = [], tab = "live", openId = null, bids = [], unsubBids = null;
let dataSig = "", statusSig = "", armTimer = null, dirty = false;
let me = {};
try { me = JSON.parse(localStorage.getItem("pb_me") || "{}"); } catch {}

document.title = SITE_NAME;
$("#brand").textContent = SITE_NAME;
if (DEMO) $("#demo").hidden = false;

function toast(msg, err) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast on" + (err ? " err" : "");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.className = "toast"), 3500);
}

/* ---------- list ---------- */
B.subscribeAuctions((list) => {
  const sig = JSON.stringify(list);
  if (sig === dataSig) return;
  dataSig = sig;
  auctions = list;
  render();
  if (openId) updateModal();
  handleHash();
});

function render() {
  const now = Date.now();
  const g = { live: [], upcoming: [], ended: [] };
  auctions.forEach((a) => g[statusOf(a, now)].push(a));
  g.live.sort((a, b) => a.endTime - b.endTime);
  g.upcoming.sort((a, b) => a.startTime - b.startTime);
  g.ended.sort((a, b) => b.endTime - a.endTime);
  for (const k in g) $("#c-" + k).textContent = g[k].length;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  const msg = { live: "Ekhon kono live auction nai.", upcoming: "Kono upcoming auction nai.", ended: "Ekhono kono auction sesh hoyni." };
  grid.innerHTML = g[tab].length ? g[tab].map(card).join("") : `<div class="empty">${msg[tab]}</div>`;
  statusSig = auctions.map((a) => statusOf(a, now)).join();
}

function card(a) {
  const st = statusOf(a);
  const img = a.images[0] || placeholder();
  const label = st === "ended" ? (a.bidCount ? "Winning bid" : "No bids") : a.bidCount ? "Current bid" : "Starting price";
  const amt = a.bidCount ? a.currentBid : a.startPrice;
  const timer =
    st === "upcoming" ? `Starts in <span class="tm" data-t="${a.startTime}" data-k="start"></span>`
    : st === "live" ? `Ends in <span class="tm" data-t="${a.endTime}" data-k="end"></span>`
    : `Ended ${esc(fmtTime(a.endTime))}`;
  const chip = st === "live" ? "LIVE" : st === "upcoming" ? "UPCOMING" : "ENDED";
  return `<button class="card" data-id="${esc(a.id)}">
    <div class="ph" style="background-image:url('${img.replace(/'/g, "%27")}')"><span class="chip ${st}">${chip}</span></div>
    <div class="bd"><h3>${esc(a.title)}</h3>
      <div class="meta">${esc([a.brand, a.size].filter(Boolean).join(" · "))}</div>
      <div class="row"><div><div class="lbl">${label}</div><div class="amt">${a.bidCount || st !== "ended" ? taka(amt) : "—"}</div></div>
      <div style="text-align:right;font-size:13px"><div>${a.bidCount} bid${a.bidCount === 1 ? "" : "s"}</div><div>${timer}</div></div></div>
    </div></button>`;
}

grid.addEventListener("click", (e) => {
  const c = e.target.closest(".card");
  if (c) openAuction(c.dataset.id);
});
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest(".tab");
  if (b) { tab = b.dataset.tab; render(); }
});

/* ---------- ticker ---------- */
setInterval(() => {
  const now = Date.now();
  document.querySelectorAll(".tm").forEach((el) => {
    const left = +el.dataset.t - now;
    el.textContent = fmtLeft(left);
    el.classList.toggle("soon", el.dataset.k === "end" && left > 0 && left < 60000);
  });
  const sig = auctions.map((a) => statusOf(a, now)).join();
  if (sig !== statusSig) { render(); if (openId) updateModal(); }
}, 500);

/* ---------- modal ---------- */
function cur() { return auctions.find((a) => a.id === openId); }

function openAuction(id) {
  const a = auctions.find((x) => x.id === id);
  if (!a) return;
  openId = id; bids = []; dirty = false;
  if (unsubBids) unsubBids();
  const imgs = a.images.length ? a.images : [placeholder()];
  dlg.innerHTML = `
  <div class="mhead"><strong id="m-chip"></strong><div style="display:flex;gap:8px"><button class="x" id="m-copy">🔗 Copy link</button><button class="x" id="m-close">✕ Close</button></div></div>
  <div class="mbody">
    <div class="gal"><div class="main" id="m-img" style="background-image:url('${imgs[0].replace(/'/g, "%27")}')"></div>
      ${imgs.length > 1 ? `<div class="thumbs">${imgs.map((s, i) => `<button class="${i ? "" : "on"}" data-src="${s.replace(/"/g, "%22")}" style="background-image:url('${s.replace(/'/g, "%27")}')"></button>`).join("")}</div>` : ""}
    </div>
    <div>
      <h2 id="m-title"></h2><div class="meta" id="m-sub"></div>
      <div class="desc" id="m-desc"></div>
      <div class="panel"><div class="two">
        <div><div class="lbl" id="m-label"></div><div class="big" id="m-amt"></div></div>
        <div style="text-align:right"><div class="lbl" id="m-tlabel"></div><div class="tm cd" id="m-timer"></div></div></div>
        <div class="lead" id="m-lead"></div>
        <div class="hint" id="m-ext"></div>
      </div>
      <div class="panel winner" id="m-winner" hidden></div>
      <div class="panel" id="bidbox" hidden>
        <div class="lbl">Quick bid</div><div class="quick" id="quick"></div>
        <label for="f-amt">Tomar bid (৳)</label><input id="f-amt" type="number" inputmode="numeric" min="0" step="1">
        <label for="f-name">Tomar naam (FB te ja ache)</label><input id="f-name" maxlength="60" autocomplete="name" value="${esc(me.name || "")}">
        <label for="f-fb">Facebook profile link</label><input id="f-fb" placeholder="facebook.com/tomar.profile" inputmode="url" autocomplete="off" value="${esc(me.fb || "")}">
        <button class="btn" id="f-go">Place bid</button>
        <div class="hint">Bid dile ota <b>cancel kora jabe na</b>. Naam ar profile link sobar kache dekha jabe.</div>
      </div>
      <h3 style="margin-top:14px;font-size:24px">Bid history <span id="m-count" class="lbl"></span></h3>
      <ul class="hist" id="m-hist"></ul>
    </div>
  </div>`;
  $("#m-close").onclick = () => dlg.close();
  $("#m-copy").onclick = async () => {
    const url = location.href.split("#")[0] + "#" + id;
    try { await navigator.clipboard.writeText(url); toast("Link copy hoyeche — FB group e paste koro"); } catch { prompt("Link copy koro:", url); }
  };
  dlg.querySelector(".thumbs")?.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    dlg.querySelectorAll(".thumbs button").forEach((x) => x.classList.toggle("on", x === b));
    $("#m-img").style.backgroundImage = `url('${b.dataset.src.replace(/'/g, "%27")}')`;
  });
  $("#quick").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $("#f-amt").value = b.dataset.v; dirty = true; disarm();
  });
  $("#f-amt").addEventListener("input", () => { dirty = true; disarm(); });
  $("#f-go").onclick = onBid;
  if (!dlg.open) dlg.showModal();
  history.replaceState(null, "", "#" + id);
  unsubBids = B.subscribeBids(id, (list) => { bids = list; renderBids(); });
  updateModal();
}

dlg.addEventListener("close", () => {
  openId = null;
  if (unsubBids) { unsubBids(); unsubBids = null; }
  history.replaceState(null, "", location.pathname + location.search);
});
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

function isMe(fb) { return me.fb && fb && fb.toLowerCase() === me.fb.toLowerCase(); }

function updateModal() {
  const a = cur(); if (!a) return;
  const st = statusOf(a);
  $("#m-chip").textContent = st === "live" ? "🔴 LIVE" : st === "upcoming" ? "UPCOMING" : "ENDED";
  $("#m-title").textContent = a.title;
  $("#m-sub").textContent = [a.brand, a.size].filter(Boolean).join(" · ");
  $("#m-desc").textContent = a.description || "";
  $("#m-label").textContent = a.bidCount ? (st === "ended" ? "Winning bid" : "Current bid") : "Starting price";
  $("#m-amt").textContent = taka(a.bidCount ? a.currentBid : a.startPrice);
  const t = $("#m-timer");
  t.dataset.t = st === "upcoming" ? a.startTime : a.endTime;
  t.dataset.k = st === "live" ? "end" : "start";
  $("#m-tlabel").textContent = st === "upcoming" ? "Starts in" : st === "live" ? "Ends in" : "Ended";
  if (st === "ended") { t.textContent = fmtTime(a.endTime); t.dataset.t = ""; t.style.fontSize = "15px"; }
  else { t.style.fontSize = ""; t.textContent = fmtLeft(+t.dataset.t - Date.now()); }
  $("#m-ext").textContent = a.extendSec > 0 && st !== "ended"
    ? `⏱ Anti-sniping: sesh ${Math.round(a.extendSec / 60 * 10) / 10} min e bid hole time ${Math.round(a.extendSec / 60 * 10) / 10} min boro jabe.` : "";
  $("#m-lead").innerHTML = a.bidCount
    ? `${st === "ended" ? "Winner" : "Leading"}: ${a.leadFb ? `<a href="${esc(a.leadFb)}" target="_blank" rel="noopener nofollow">${esc(a.leadName)}</a>` : esc(a.leadName)} ${isMe(a.leadFb) ? '<span class="you">(tumi!)</span>' : ""}`
    : st === "ended" ? "Kono bid hoyni." : `Minimum bid ${taka(a.startPrice)} · increment ${taka(a.increment)}`;

  const w = $("#m-winner");
  w.hidden = st !== "ended" || !a.bidCount;
  if (!w.hidden) w.innerHTML = `🏆 <b>Winner:</b> <a href="${esc(a.leadFb)}" target="_blank" rel="noopener nofollow">${esc(a.leadName)}</a> — ${taka(a.currentBid)}`;

  const box = $("#bidbox");
  box.hidden = st !== "live";
  if (st === "live") {
    const min = minNext(a);
    $("#quick").innerHTML = [0, 1, 2, 5].map((k) => min + k * a.increment).map((v) => `<button data-v="${v}">${taka(v)}</button>`).join("");
    const inp = $("#f-amt");
    inp.min = min;
    if (!dirty || (+inp.value || 0) < min) { if (!dirty || document.activeElement !== inp) inp.value = min; }
  }
}

function renderBids() {
  const a = cur(); if (!a) return;
  const st = statusOf(a);
  $("#m-count").textContent = bids.length ? `(${bids.length})` : "";
  $("#m-hist").innerHTML = bids.length
    ? bids.map((b, i) => `<li><div><a href="${esc(b.fb)}" target="_blank" rel="noopener nofollow">${esc(b.name)}</a>${isMe(b.fb) ? '<span class="tag">YOU</span>' : ""}${i === 0 ? `<span class="tag">${st === "ended" ? "WINNER" : "LEADING"}</span>` : ""}<small>${esc(fmtTime(b.at))}</small></div><div class="a">${taka(b.amount)}</div></li>`).join("")
    : `<li style="color:var(--mut)">Ekhono kono bid hoyni.</li>`;
}

function disarm() {
  clearTimeout(armTimer);
  const b = $("#f-go"); if (!b) return;
  b.classList.remove("armed"); b.textContent = "Place bid";
}

async function onBid() {
  const a = cur(); if (!a) return;
  const btn = $("#f-go");
  const amount = Math.round(+$("#f-amt").value);
  const name = $("#f-name").value.trim();
  const fb = normalizeFb($("#f-fb").value);
  const min = minNext(a);
  if (!name) return toast("Tomar naam din", true);
  if (!fb) return toast("Sothik Facebook profile link din (facebook.com/...)", true);
  if (!Number.isFinite(amount) || amount < min) return toast("Minimum bid " + taka(min), true);
  if (!btn.classList.contains("armed")) {
    btn.classList.add("armed");
    btn.textContent = `Tap again to confirm ${taka(amount)}`;
    armTimer = setTimeout(disarm, 4000);
    return;
  }
  disarm();
  btn.disabled = true;
  try {
    await B.placeBid(a.id, { name, fb, amount });
    me = { name, fb };
    localStorage.setItem("pb_me", JSON.stringify(me));
    dirty = false;
    toast(`✅ ${taka(amount)} bid hoyeche — tumi ekhon leading!`);
  } catch (e) {
    toast(e.message || "Bid hoyni", true);
  } finally {
    btn.disabled = false;
    updateModal();
  }
}

/* ---------- share link (#auctionId) ---------- */
function handleHash() {
  const id = location.hash.slice(1);
  if (!id || id === openId) return;
  const a = auctions.find((x) => x.id === id);
  if (a) { tab = statusOf(a); render(); openAuction(id); }
}
addEventListener("hashchange", handleHash);
