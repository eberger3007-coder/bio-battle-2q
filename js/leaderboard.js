// Alles, was mit der Datenbank zu tun hat: Bestenliste und Duelle.
// Online: Firebase. Ohne Firebase-Konfiguration: Testmodus mit localStorage (nur dieses Gerät).
import { firebaseConfig, appCheckSiteKey } from "./config.js";

const ONLINE = Boolean(firebaseConfig.apiKey);
export const isOnline = () => ONLINE;

let fb = null, db = null, uid = null, connecting = null;

// Verbindet einmal mit Firebase und meldet das Gerät anonym an.
// Jedes Gerät bekommt so eine eigene, geheime ID: Niemand kann fremde Einträge überschreiben.
function connect() {
  if (!connecting) connecting = (async () => {
    fb = await import("./vendor/firebase.js");
    const app = fb.initializeApp(firebaseConfig);
    if (appCheckSiteKey) {
      fb.initializeAppCheck(app, { provider: new fb.ReCaptchaV3Provider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
    }
    const auth = fb.getAuth(app);
    db = fb.getFirestore(app);
    // Nur zum Testen auf dem eigenen Computer: lokale Firebase-Emulatoren statt echter Datenbank.
    if (location.hostname === "localhost" && location.search.includes("emulator")) {
      fb.connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
      fb.connectFirestoreEmulator(db, "localhost", 8080);
    }
    const cred = await fb.signInAnonymously(auth);
    uid = cred.user.uid;
  })().catch(e => { connecting = null; throw e; });
  return connecting;
}

// ---------- Bestenliste: boards/{klassencode}/{abschnitt}/{geräte-id} ----------
export async function loadTop(code, section) {
  if (!ONLINE) {
    const all = JSON.parse(localStorage.getItem("lb_" + section) || "[]");
    return all.sort((a, b) => b.score - a.score).slice(0, 20);
  }
  await connect();
  const q = fb.query(fb.collection(db, "boards", code, section), fb.orderBy("score", "desc"), fb.limit(20));
  const snap = await fb.getDocs(q);
  return snap.docs.map(d => ({ name: d.data().name, score: d.data().score, me: d.id === uid }));
}

// Speichert nur, wenn der neue Punktestand höher ist. Gibt true zurück, wenn gespeichert.
export async function saveScore(code, section, name, score) {
  if (!ONLINE) {
    const key = "lb_" + section;
    const all = JSON.parse(localStorage.getItem(key) || "[]");
    const old = all.find(e => e.name === name);
    if (old && old.score >= score) return false;
    if (old) old.score = score; else all.push({ name, score, me: true });
    localStorage.setItem(key, JSON.stringify(all));
    return true;
  }
  await connect();
  const ref = fb.doc(db, "boards", code, section, uid);
  const old = await fb.getDoc(ref);
  if (old.exists() && old.data().score >= score) return false;
  await fb.setDoc(ref, { name, score, ts: fb.serverTimestamp() });
  return true;
}

// Prüft den Klassencode, indem eine Bestenliste gelesen wird.
export async function checkCode(code) {
  if (!ONLINE) return true;
  try { await loadTop(code, "mix"); return true; }
  catch (e) { if (e.code === "permission-denied") return false; throw e; }
}

// ---------- Duelle: duels/{klassencode}/games/{duellcode}/players/{geräte-id} ----------
const DUEL_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // ohne 0/O und 1/I, damit man nichts verwechselt

export async function createDuel(code, section) {
  await connect();
  for (let tries = 0; tries < 5; tries++) {
    const rnd = crypto.getRandomValues(new Uint32Array(7));
    const id = Array.from(rnd.slice(0, 6), n => DUEL_CHARS[n % DUEL_CHARS.length]).join("");
    const seed = rnd[6] % 1000000000;
    const ref = fb.doc(db, "duels", code, "games", id);
    if ((await fb.getDoc(ref)).exists()) continue;
    await fb.setDoc(ref, { section, seed, by: uid, ts: fb.serverTimestamp() });
    return { id, section, seed };
  }
  throw new Error("Kein freier Duell-Code gefunden");
}

export async function getDuel(code, id) {
  await connect();
  const snap = await fb.getDoc(fb.doc(db, "duels", code, "games", id));
  if (!snap.exists()) return null;
  const mine = await fb.getDoc(fb.doc(db, "duels", code, "games", id, "players", uid));
  return { id, section: snap.data().section, seed: snap.data().seed, played: mine.exists(), mine: snap.data().by === uid };
}

export async function saveDuelResult(code, id, name, score, right) {
  await connect();
  await fb.setDoc(fb.doc(db, "duels", code, "games", id, "players", uid), { name, score, right, ts: fb.serverTimestamp() });
}

// Ruft callback bei jeder Änderung mit der aktuellen Rangliste des Duells auf. Gibt eine Stopp-Funktion zurück.
export function watchDuel(code, id, callback, onError) {
  let stop = () => {};
  connect().then(() => {
    const q = fb.query(fb.collection(db, "duels", code, "games", id, "players"), fb.orderBy("score", "desc"), fb.limit(20));
    stop = fb.onSnapshot(q, snap => callback(snap.docs.map(d => ({ ...d.data(), me: d.id === uid }))), onError);
  }, onError);
  return () => stop();
}
