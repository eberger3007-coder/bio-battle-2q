// Firebase-Einstellungen. Diese Werte sind NICHT geheim:
// Jede Firebase-Website zeigt sie im Browser an. Geschützt wird die
// Datenbank durch die Regeln in firestore.rules (Klassencode + Login).
// Solange apiKey leer ist, läuft die Bestenliste im Testmodus (nur dieses Gerät).
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: ""
};

// Optional (Stufe 2): reCAPTCHA-v3-Site-Key für Firebase App Check.
// Leer lassen, solange App Check nicht eingerichtet ist.
export const appCheckSiteKey = "";
