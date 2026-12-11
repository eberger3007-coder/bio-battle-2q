// Abzeichen: werden nur auf diesem Gerät gespeichert.
export const BADGES = [
  { id: "first",    icon: "🎬", name: "Erste Runde",      desc: "Eine Runde fertig gespielt" },
  { id: "perfect",  icon: "💯", name: "Fehlerfrei",       desc: "10 von 10 richtig" },
  { id: "streak5",  icon: "🔥", name: "5er-Serie",        desc: "5 richtige Antworten in Folge" },
  { id: "streak10", icon: "☄️", name: "10er-Serie",       desc: "10 richtige Antworten in Folge" },
  { id: "fast",     icon: "⚡", name: "Blitz",            desc: "Richtige Antwort in unter 3 Sekunden" },
  { id: "p1500",    icon: "🚀", name: "1500 Punkte",      desc: "Mindestens 1500 Punkte in einer Runde" },
  { id: "allfour",  icon: "🧭", name: "Alle Themen",      desc: "Alle 4 Themen mindestens einmal gespielt" },
  { id: "sprint20", icon: "⏱️", name: "Sprinter",         desc: "Im Sprint 20 richtige Antworten" },
  { id: "duel",     icon: "⚔️", name: "Duellant",         desc: "Ein Duell gespielt" },
  { id: "duelwin",  icon: "👑", name: "Duell gewonnen",   desc: "In einem Duell auf Platz 1 (mind. 2 Personen)" }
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
