// Firebase-Einstellungen. Diese Werte sind NICHT geheim:
// Jede Firebase-Website zeigt sie im Browser an. Geschützt wird die
// Datenbank durch die Regeln in firestore.rules (Klassencode + Login).
// Solange apiKey leer ist, läuft die Bestenliste im Testmodus (nur dieses Gerät).
export const firebaseConfig = {
  apiKey: "AIzaSyB25MeOuigBs-95Jo_JUpx3gb-lGHXJbGA",
  authDomain: "bio-battle-2q.firebaseapp.com",
  projectId: "bio-battle-2q",
  appId: "1:541812289596:web:02c8b059a8f09417335339"
};

// Optional (Stufe 2): reCAPTCHA-v3-Site-Key für Firebase App Check.
// Leer lassen, solange App Check nicht eingerichtet ist.
export const appCheckSiteKey = "";
