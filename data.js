import { FIREBASE_CONFIG } from "./firebase-config.js";

export const DEMO = !FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.startsWith("PASTE");

// Backend ta config dekhe choose hoy: DEMO hole localStorage, noyto Firebase.
export const B = await import(DEMO ? "./backend-demo.js" : "./backend-firebase.js");
