// Abzeichen: werden nur auf diesem Gerät gespeichert.
export const BADGES = [
  { id: "first",    icon: "play", name: "Erste Runde",      desc: "Eine Runde fertig gespielt" },
  { id: "perfect",  icon: "check", name: "Fehlerfrei",       desc: "10 von 10 richtig" },
  { id: "streak5",  icon: "flame", name: "5er-Serie",        desc: "5 richtige Antworten in Folge" },
  { id: "streak10", icon: "flame", name: "10er-Serie",       desc: "10 richtige Antworten in Folge" },
  { id: "fast",     icon: "zap", name: "Blitz",            desc: "Richtige Antwort in unter 3 Sekunden" },
  { id: "p1500",    icon: "trend", name: "1500 Punkte",      desc: "Mindestens 1500 Punkte in einer Runde" },
  { id: "allfour",  icon: "grid", name: "Alle Themen",      desc: "Alle 4 Themen mindestens einmal gespielt" },
  { id: "sprint20", icon: "sprint", name: "Sprinter",         desc: "Im Sprint 20 richtige Antworten" },
  { id: "duel",     icon: "duel", name: "Duellant",         desc: "Ein Duell gespielt" },
  { id: "duelwin",  icon: "crown", name: "Duell gewonnen",   desc: "In einem Duell auf Platz 1 (mind. 2 Personen)" }
];

export const owned = () => new Set(JSON.parse(localStorage.getItem("badges") || "[]"));

// Gibt das Abzeichen zurück, wenn es neu ist, sonst null.
export function award(id) {
  const set = owned();
  if (set.has(id)) return null;
  set.add(id);
  localStorage.setItem("badges", JSON.stringify([...set]));
  return BADGES.find(b => b.id === id);
}
