// DEMO backend: data shudhu ei browser er localStorage e thake (test korar jonno).
// Real shared bidding er jonno firebase-config.js e Firebase config paste koro.
import { placeholder, minNext } from "./util.js";

const KA = "pb_demo_auctions";
const KB = (id) => "pb_demo_bids_" + id;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const uid = () => Math.random().toString(36).slice(2, 10);

function seed() {
  if (localStorage.getItem(KA) !== null) return;
  const now = Date.now();
  const base = { description: "Demo auction. Admin panel theke nijer perfume add koro.", images: [], leadName: "", leadFb: "", bidCount: 0, currentBid: 0, extendSec: 120 };
  write(KA, [
    { ...base, id: "demo1", title: "Amouage Interlude Man", brand: "Amouage", size: "100ml (boxed)", startPrice: 15000, increment: 500, startTime: now - 3600e3, endTime: now + 25 * 60e3 },
    { ...base, id: "demo2", title: "Creed Aventus 10ml Decant", brand: "Creed", size: "10ml decant", startPrice: 2500, increment: 100, startTime: now - 600e3, endTime: now + 3 * 3600e3 },
    { ...base, id: "demo3", title: "Dior Sauvage Elixir", brand: "Dior", size: "60ml", startPrice: 9000, increment: 250, startTime: now + 2 * 3600e3, endTime: now + 26 * 3600e3 },
  ]);
}
seed();

const listeners = new Set();
const notify = () => listeners.forEach((f) => f());
addEventListener("storage", notify);

export function subscribeAuctions(cb) {
  const f = () => cb(read(KA, []));
  listeners.add(f);
  f();
  const t = setInterval(f, 1000); // onno tab er change dhorar jonno
  return () => { listeners.delete(f); clearInterval(t); };
}

export function subscribeBids(id, cb) {
  const f = () => cb(read(KB(id), []));
  listeners.add(f);
  f();
  const t = setInterval(f, 1000);
  return () => { listeners.delete(f); clearInterval(t); };
}

export async function getBids(id) { return read(KB(id), []); }

export async function placeBid(id, { name, fb, amount }) {
  const list = read(KA, []);
  const a = list.find((x) => x.id === id);
  if (!a) throw new Error("Auction paoa jayni");
  const now = Date.now();
  if (now < a.startTime) throw new Error("Auction ekhono shuru hoyni");
  if (now >= a.endTime) throw new Error("Auction sesh hoye geche");
  const min = minNext(a);
  if (amount < min) throw new Error("Minimum bid ekhon ৳" + min.toLocaleString("en-IN"));
  if (a.extendSec > 0 && a.endTime - now <= a.extendSec * 1000) a.endTime = now + a.extendSec * 1000;
  a.currentBid = amount; a.bidCount += 1; a.leadName = name; a.leadFb = fb;
  write(KA, list);
  const bids = read(KB(id), []);
  bids.unshift({ id: uid(), name, fb, amount, at: now });
  write(KB(id), bids);
  notify();
}

// ---- admin ----
export const ADMIN_LOGIN_REQUIRED = false;
export function onAdmin(cb) { cb({ uid: "demo-admin", email: "demo" }); return () => {}; }
export async function adminLogin() {}
export async function adminLogout() {}

export async function saveAuction(data, id) {
  const list = read(KA, []);
  if (id) {
    const i = list.findIndex((x) => x.id === id);
    list[i] = { ...list[i], ...data };
  } else {
    list.push({ id: uid(), currentBid: 0, bidCount: 0, leadName: "", leadFb: "", ...data });
  }
  write(KA, list); notify();
}
export async function endNow(id) {
  const list = read(KA, []); const a = list.find((x) => x.id === id); a.endTime = Date.now(); write(KA, list); notify();
}
export async function deleteAuction(id) {
  write(KA, read(KA, []).filter((x) => x.id !== id)); localStorage.removeItem(KB(id)); notify();
}
export { placeholder };
