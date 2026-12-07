import { FIREBASE_CONFIG } from "./firebase-config.js";
import { minNext } from "./util.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, signInAnonymously, signInWithEmailAndPassword, signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, doc, onSnapshot, query, orderBy, runTransaction,
  serverTimestamp, Timestamp, setDoc, updateDoc, deleteDoc, getDocs,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

const ms = (t) => (t && t.toMillis ? t.toMillis() : t || 0);
const conv = (d) => {
  const x = d.data({ serverTimestamps: "estimate" });
  return { ...x, id: d.id, startTime: ms(x.startTime), endTime: ms(x.endTime), images: x.images || [] };
};
const convBid = (d) => {
  const x = d.data({ serverTimestamps: "estimate" });
  return { id: d.id, name: x.name, fb: x.fb, amount: x.amount, at: ms(x.createdAt) };
};

export function subscribeAuctions(cb) {
  return onSnapshot(collection(db, "auctions"), (s) => cb(s.docs.map(conv)), (e) => console.error(e));
}

export function subscribeBids(id, cb) {
  const q = query(collection(db, "auctions", id, "bids"), orderBy("createdAt", "desc"));
  return onSnapshot(q, (s) => cb(s.docs.map(convBid)), (e) => console.error(e));
}

export async function getBids(id) {
  const q = query(collection(db, "auctions", id, "bids"), orderBy("createdAt", "desc"));
  return (await getDocs(q)).docs.map(convBid);
}

async function ensureAuth() {
  if (auth.currentUser) return auth.currentUser;
  return (await signInAnonymously(auth)).user;
}

// Bid ta transaction e hoy, tai 2 jon ek sathe bid korle ekjon e jitbe, arekjon ke "outbid" error dibe.
export async function placeBid(id, { name, fb, amount }) {
  const user = await ensureAuth();
  const aref = doc(db, "auctions", id);
  const bref = doc(collection(aref, "bids"));
  try {
    await runTransaction(db, async (tx) => {
      const s = await tx.get(aref);
      if (!s.exists()) throw new Error("Auction paoa jayni");
      const a = conv(s);
      const now = Date.now();
      if (now < a.startTime) throw new Error("Auction ekhono shuru hoyni");
      if (now >= a.endTime) throw new Error("Auction sesh hoye geche");
      const min = minNext(a);
      if (amount < min) throw new Error("Kew age bid korse! Minimum bid ekhon ৳" + min.toLocaleString("en-IN"));
      let newEnd = a.endTime;
      if (a.extendSec > 0 && a.endTime - now <= a.extendSec * 1000) newEnd = now + a.extendSec * 1000;
      tx.update(aref, {
        currentBid: amount, bidCount: a.bidCount + 1, leadName: name, leadFb: fb,
        endTime: Timestamp.fromMillis(newEnd),
      });
      tx.set(bref, { name, fb, amount, uid: user.uid, createdAt: serverTimestamp() });
    });
  } catch (e) {
    if (e.code === "permission-denied") throw new Error("Bid hoyni — auction sesh hoye gese ba bid onek kom. Abar try koro.");
    throw e;
  }
}

// ---- admin ----
export function onAdmin(cb) {
  return onAuthStateChanged(auth, (u) => cb(u && !u.isAnonymous ? { uid: u.uid, email: u.email } : null));
}
export const adminLogin = (email, pass) => signInWithEmailAndPassword(auth, email, pass);
export const adminLogout = () => signOut(auth);

export async function saveAuction(data, id) {
  const t = { ...data, startTime: Timestamp.fromMillis(data.startTime), endTime: Timestamp.fromMillis(data.endTime) };
  if (id) return updateDoc(doc(db, "auctions", id), t);
  return setDoc(doc(collection(db, "auctions")), { currentBid: 0, bidCount: 0, leadName: "", leadFb: "", ...t });
}
export const endNow = (id) => updateDoc(doc(db, "auctions", id), { endTime: Timestamp.fromMillis(Date.now()) });
export async function deleteAuction(id) {
  const s = await getDocs(collection(db, "auctions", id, "bids"));
  await Promise.all(s.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, "auctions", id));
}
