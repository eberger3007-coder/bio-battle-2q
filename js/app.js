// Hauptlogik: Bildschirme, Quiz-Modi (Runde, Sprint, Duell), Punkte, Abzeichen.
import { SECTIONS, QUESTIONS_PER_ROUND, LEVEL_MIX, LEVEL_NAMES, POINTS_LEVEL, SECONDS_PER_QUESTION, POINTS_PER_SECOND, POINTS_STREAK, SPRINT_SECONDS } from "./questions.js?v=2.1.0";
import * as api from "./leaderboard.js";
import { sound } from "./sound.js";
import { BADGES, owned, award } from "./badges.js";
import { icon, tile } from "./icons.js";

export const VERSION = "2.1.0";
const $ = sel => document.querySelector(sel);
// Element mit Text bauen. Benutzereingaben (Spitznamen) kommen nur über textContent
// auf die Seite, nie über innerHTML. So kann niemand Code einschleusen (XSS).
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const NAME_RE = /^[A-Za-z0-9ÄÖÜäöüÉÈÀéèàçß _.\-]{2,16}$/;
const DUEL_RE = /^[A-HJ-NP-Z2-9]{6}$/;
const TOPICS = Object.keys(SECTIONS);
const ALL = { ...SECTIONS, mix: { title: "Mix", icon: "mix", color: "indigo", questions: Object.values(SECTIONS).flatMap(s => s.questions) } };

const user = {
  get code() { return localStorage.getItem("code") || ""; },
  get name() { return localStorage.getItem("name") || ""; },
  save(code, name) { localStorage.setItem("code", code); localStorage.setItem("name", name); }
};

// ---------- Hilfsfunktionen ----------
function rng(seed) { // Zufallszahlen mit Startwert: gleicher Seed = gleiche Fragen (für Duelle)
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function shuffle(a, rand = Math.random) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

let toastTimer;
function toast(text) {
  const t = $("#toast");
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 3000);
}
function giveBadge(id) {
  const b = award(id);
  if (b) { toast(`Neues Abzeichen: ${b.name}`); sound.play("badge"); }
}

// ---------- Navigation (über den #-Teil der Adresse, damit der Zurück-Knopf funktioniert) ----------
let cleanup = () => {};
function show(id) {
  document.querySelectorAll(".screen").forEach(s => s.hidden = s.id !== id);
  window.scrollTo(0, 0);
}

function route() {
  cleanup(); cleanup = () => {};
  const h = location.hash.slice(1);
  if (h === "about") { show("about"); return; } // auch ohne Login lesbar
  if (!user.name) return showLogin();
  let m;
  if ((m = h.match(/^quiz-(\w+)$/)) && ALL[m[1]]) return startRound(m[1]);
  if (h === "sprint") return startSprint();
  if ((m = h.match(/^board-(\w+)$/)) && (ALL[m[1]] || m[1] === "sprint")) return showBoard(m[1]);
  if (h === "duel") return showDuelMenu();
  if ((m = h.match(/^duel-play-([A-Z0-9]{6})$/))) return playDuel(m[1]);
  if ((m = h.match(/^duel-([A-Z0-9]{6})$/))) return showDuelResult(m[1]);
  if (h === "badges") return showBadges();
  if (h === "boards") { location.replace("#board-" + (BOARDS.includes(localStorage.getItem("lastBoard")) ? localStorage.getItem("lastBoard") : "mix")); return; }
  showHome();
}
window.addEventListener("hashchange", route);
// Klick auf einen Link zur aktuellen Seite (z. B. "Nochmals") startet neu.
document.addEventListener("click", ev => {
  const a = ev.target.closest('a[href^="#"]');
  if (a && a.getAttribute("href") === location.hash) { ev.preventDefault(); route(); }
});

// ---------- Ton an/aus ----------
const soundBtn = $("#sound");
const renderSound = () => { soundBtn.replaceChildren(icon(sound.on ? "soundOn" : "soundOff")); soundBtn.setAttribute("aria-label", sound.on ? "Ton ausschalten" : "Ton einschalten"); };
soundBtn.addEventListener("click", () => { sound.toggle(); renderSound(); });
renderSound();

// ---------- Login ----------
function showLogin() {
  show("login");
  $("#code").value = user.code;
  $("#nick").value = user.name;
  $("#code-row").hidden = !api.isOnline();
}

$("#login-form").addEventListener("submit", async ev => {
  ev.preventDefault();
  const code = $("#code").value.trim();
  const name = $("#nick").value.trim().replace(/\s+/g, " ");
  const msg = $("#login-msg");
  if (!NAME_RE.test(name)) { msg.textContent = "Spitzname: 2 bis 16 Zeichen, nur Buchstaben, Zahlen, Leerzeichen und . _ -"; return; }
  if (api.isOnline() && !/^[A-Za-z0-9]{4,32}$/.test(code)) { msg.textContent = "Bitte den Klassencode eingeben."; return; }
  msg.textContent = "Wird geprüft…";
  try {
    if (!(await api.checkCode(code))) { msg.textContent = "Klassencode stimmt nicht."; return; }
  } catch (e) { console.error(e); msg.textContent = "Keine Verbindung. Bitte nochmals versuchen."; return; }
  msg.textContent = "";
  user.save(code, name);
  route();
});

// ---------- Startseite ----------
// Karte, die als Ganzes antippbar ist (Link über die ganze Fläche), mit optionalem Bestenliste-Knopf.
function card(cls, ic, color, title, sub, playHref, boardHref, action = "Starten") {
  const c = el("div", cls + " c-" + color);
  const link = el("a", "stretch"); link.href = playHref; link.append(el("span", "", title));
  const text = el("div", "card-text");
  text.append(el("h3", "", ""), el("p", "muted small", sub));
  text.firstChild.append(link);
  c.append(tile(ic, color), text);
  const side = el("div", "card-side");
  if (boardHref) { const b = el("a", "btn ghost icon"); b.append(icon("trophy")); b.href = boardHref; b.setAttribute("aria-label", "Bestenliste " + title); side.append(b); }
  side.append(el("span", "go", action));
  c.append(side);
  return c;
}

function showHome() {
  show("home");
  $("#hello").textContent = `Hallo, ${user.name}`;
  $("#mode-note").hidden = api.isOnline();
  const rec = k => { const b = localStorage.getItem("best_" + k); return b ? ` · Rekord ${b}` : ""; };
  $("#modes").replaceChildren(
    card("mode", "duel", "violet", "Duell", api.isOnline() ? "Gegen andere antreten, gleiche Fragen für alle" : "Nur online verfügbar", "#duel", null, "Öffnen"),
    card("mode", "sprint", "cyan", "Sprint", `${SPRINT_SECONDS} Sekunden, so viele richtige wie möglich` + rec("sprint"), "#sprint", "#board-sprint"),
    card("mode", "mix", "indigo", "Mix", "10 Fragen aus allen Themen" + rec("mix"), "#quiz-mix", "#board-mix")
  );
  const grid = $("#sections");
  grid.replaceChildren();
  for (const key of TOPICS) {
    const s = ALL[key];
    grid.append(card("card topic", s.icon, s.color, s.title, `${s.questions.length} Fragen` + rec(key), "#quiz-" + key, "#board-" + key));
  }
  $("#badge-count").textContent = `${owned().size} von ${BADGES.length} gesammelt`;
}

$("#logout").addEventListener("click", () => { localStorage.removeItem("name"); route(); });

// ---------- Quiz-Engine ----------
// mode: "round" (10 Fragen, 20 s pro Frage), "sprint" (60 s total), "duel" (wie round, gleiche Fragen)
let game = null;

function startRound(section) {
  startGame({ mode: "round", section, qs: pickRound(ALL[section].questions) });
}
function startSprint() {
  startGame({ mode: "sprint", section: "sprint", qs: shuffle(ALL.mix.questions) });
}

const level = q => q[4] || 1;
// Wählt 10 Fragen: 3 leicht, 4 mittel, 3 schwer, aufsteigend sortiert. Fehlen Fragen einer Stufe, wird aufgefüllt.
function pickRound(pool, rand = Math.random) {
  const mixed = shuffle(pool, rand), picked = [];
  for (const lv of [1, 2, 3]) picked.push(...mixed.filter(q => level(q) === lv).slice(0, LEVEL_MIX[lv]));
  for (const q of mixed) { if (picked.length >= QUESTIONS_PER_ROUND) break; if (!picked.includes(q)) picked.push(q); }
  return picked.slice(0, QUESTIONS_PER_ROUND).sort((a, b) => level(a) - level(b));
}

function startGame(g) {
  show("quiz");
  game = { ...g, i: 0, score: 0, streak: 0, bestStreak: 0, right: 0, wrong: [], answered: 0 };
  const info = g.mode === "sprint" ? { title: "Sprint" } : ALL[g.section];
  $("#quiz").dataset.c = info.color || "indigo";
  $("#quiz-title").textContent = info.title + (g.mode === "duel" ? " · Duell" : "");
  if (g.mode === "sprint") game.end = performance.now() + SPRINT_SECONDS * 1000;
  let raf = 0;
  const tick = now => {
    const total = game.mode === "sprint" ? SPRINT_SECONDS * 1000 : SECONDS_PER_QUESTION * 1000;
    const left = game.mode === "sprint" ? (game.end - now) / total : 1 - (now - game.start) / total;
    const bar = $("#timebar");
    bar.style.transform = `scaleX(${Math.max(0, left)})`;
    bar.classList.toggle("low", left < 0.25);
    if (game.mode === "sprint") $("#q-count").textContent = `${Math.max(0, Math.ceil((game.end - now) / 1000))} s`;
    else if (!game.locked) {
      const sec = Math.max(0, Math.ceil(SECONDS_PER_QUESTION - (now - game.start) / 1000));
      const t = $("#q-time");
      t.textContent = sec > 0 ? `${sec} s` : "Zeit um: nur noch halbe Punkte";
      t.classList.toggle("over", sec === 0);
    }
    if (left <= 0 && !game.locked && game.mode === "sprint") { game.locked = true; finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  cleanup = () => { cancelAnimationFrame(raf); clearTimeout(game?.auto); game = null; };
  nextQuestion();
}

function nextQuestion() {
  if (game.mode === "sprint" && game.i >= game.qs.length) { game.qs.push(...shuffle(ALL.mix.questions)); }
  const [q, correct, wrong] = game.qs[game.i];
  game.locked = false;
  game.start = performance.now();
  if (game.mode !== "sprint") $("#q-count").textContent = `Frage ${game.i + 1} von ${game.qs.length}`;
  const lv = level(game.qs[game.i]);
  const tag = $("#q-level");
  tag.textContent = `${LEVEL_NAMES[lv]} · ${POINTS_LEVEL[lv]} Punkte`;
  tag.className = "level l" + lv;
  $("#q-time").textContent = game.mode === "sprint" ? "" : `${SECONDS_PER_QUESTION} s`;
  $("#q-time").classList.remove("over");
  $("#q-score").textContent = `${game.score}`;
  $("#q-streak").textContent = game.streak >= 2 ? `Serie ${game.streak}` : "";
  $("#question").textContent = q;
  $("#explain").hidden = true;
  $("#next").hidden = true;
  const box = $("#answers");
  box.replaceChildren();
  const order = game.rand ? shuffle([correct, ...wrong], game.rand) : shuffle([correct, ...wrong]);
  order.forEach((a, n) => {
    const b = el("button", "answer");
    b.type = "button";
    b.append(el("span", "key", "ABCD"[n]), el("span", "", a));
    b.dataset.correct = a === correct ? "1" : "";
    b.addEventListener("click", () => answer(b, a === correct));
    box.append(b);
  });
}

function answer(btn, ok) {
  if (game.locked) return;
  game.locked = true;
  const [, correct, , exp] = game.qs[game.i];
  const secs = (performance.now() - game.start) / 1000;
  game.answered++;
  document.querySelectorAll(".answer").forEach(b => { b.disabled = true; if (b.dataset.correct) b.classList.add("right"); });
  let head;
  if (ok) {
    game.streak++; game.right++;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    const base = POINTS_LEVEL[level(game.qs[game.i])];
    const over = game.mode !== "sprint" && secs >= SECONDS_PER_QUESTION;
    const left = Math.max(0, Math.floor(SECONDS_PER_QUESTION - secs));
    const speed = game.mode === "sprint" || over ? 0 : left * POINTS_PER_SECOND;
    const bonus = game.streak >= 3 && !over ? POINTS_STREAK : 0;
    const pts = over ? Math.round(base / 2) : base + speed + bonus;
    game.score += pts;
    const parts = [];
    if (speed) parts.push(`${speed} Zeitbonus für ${left} s`);
    if (bonus) parts.push(`${bonus} Serienbonus`);
    head = over ? `Richtig, aber zu spät · +${pts} (halbe Punkte)` : `Richtig · +${pts}` + (parts.length ? ` (davon ${parts.join(", ")})` : "");
    sound.play("right");
    if (secs < 3) giveBadge("fast");
    if (game.streak === 5) giveBadge("streak5");
    if (game.streak === 10) giveBadge("streak10");
  } else {
    if (btn) btn.classList.add("wrong");
    game.streak = 0;
    game.wrong.push(game.qs[game.i]);
    head = "Falsch";
    sound.play("wrong");
  }
  $("#q-score").textContent = `${game.score}`;
  $("#q-streak").textContent = game.streak >= 2 ? `Serie ${game.streak}` : "";
  if (game.mode === "sprint") { // Sprint: kurz zeigen, dann automatisch weiter
    game.auto = setTimeout(() => { if (!game) return; game.i++; nextQuestion(); }, ok ? 500 : 1400);
    return;
  }
  const ex = $("#explain");
  ex.replaceChildren(el("strong", ok ? "ok" : "bad", head), el("p", "", exp));
  ex.hidden = false;
  const next = $("#next");
  next.textContent = game.i + 1 < game.qs.length ? "Weiter" : "Zum Resultat";
  next.hidden = false;
  next.focus({ preventScroll: true });
  next.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

$("#next").addEventListener("click", () => {
  if (!game) return;
  game.i++;
  if (game.i < game.qs.length) nextQuestion(); else finish();
});

async function finish() {
  const g = game;
  cleanup(); cleanup = () => {};
  show("result");
  const total = g.mode === "sprint" ? g.answered : g.qs.length;
  $("#r-score").textContent = g.score;
  $("#r-right").textContent = `${g.right} von ${total} richtig` + (total ? ` (${Math.round(100 * g.right / total)} %)` : "") + ` · längste Serie ${g.bestStreak}`;
  // Abzeichen
  giveBadge("first");
  if (g.mode !== "sprint" && g.right === g.qs.length) giveBadge("perfect");
  if (g.score >= 1500 && g.mode !== "sprint") giveBadge("p1500");
  if (g.mode === "sprint" && g.right >= 20) giveBadge("sprint20");
  if (TOPICS.includes(g.section)) {
    const played = new Set(JSON.parse(localStorage.getItem("played") || "[]")); played.add(g.section);
    localStorage.setItem("played", JSON.stringify([...played]));
    if (TOPICS.every(t => played.has(t))) giveBadge("allfour");
  }
  if (g.mode === "duel") giveBadge("duel");
  // Persönlicher Rekord
  const key = g.mode === "duel" ? null : "best_" + g.section;
  const isRecord = key && g.score > +(localStorage.getItem(key) || 0);
  if (isRecord) localStorage.setItem(key, g.score);
  if (isRecord || g.right / Math.max(1, total) >= 0.8) { confetti(); sound.play("record"); }
  $("#r-record").hidden = !isRecord;
  // Falsche Fragen zum Nachlernen
  const list = $("#r-wrong");
  list.replaceChildren();
  $("#r-wrong-box").hidden = g.wrong.length === 0;
  for (const [q, c, , exp] of g.wrong) {
    const li = el("li");
    li.append(el("strong", "", q), el("p", "ok", "Richtig: " + c), el("p", "muted small", exp));
    list.append(li);
  }
  const again = $("#again"), board = $("#to-board"), status = $("#r-save");
  if (g.mode === "duel") {
    again.hidden = true;
    board.textContent = "Duell-Resultat"; board.href = "#duel-" + g.duelId;
    status.textContent = "Wird gespeichert…";
    try { await api.saveDuelResult(user.code, g.duelId, user.name, g.score, g.right); location.hash = "duel-" + g.duelId; }
    catch (e) { console.error(e); status.textContent = "Konnte das Duell-Resultat nicht speichern."; }
    return;
  }
  again.hidden = false;
  again.href = g.mode === "sprint" ? "#sprint" : "#quiz-" + g.section;
  board.textContent = "Bestenliste"; board.href = "#board-" + g.section;
  status.textContent = "Wird gespeichert…";
  try {
    const saved = await api.saveScore(user.code, g.section, user.name, g.score);
    status.textContent = saved ? "In der Bestenliste gespeichert." : "Dein bisheriger Eintrag in der Bestenliste ist höher.";
  } catch (e) {
    console.error(e);
    status.textContent = "Nicht gespeichert. Prüfe die Internetverbindung oder warte 20 Sekunden zwischen zwei Runden.";
  }
}

// ---------- Bestenliste ----------
function renderRanking(list, rows, extra) {
  list.replaceChildren();
  if (!rows.length) list.append(el("li", "muted", "Noch keine Einträge."));
  rows.forEach((e, i) => {
    const li = el("li", e.me ? "me" : "");
    li.append(el("span", "pos" + (i < 3 ? " p" + (i + 1) : ""), String(i + 1)), el("span", "name", e.name));
    if (extra) li.append(el("span", "muted small", extra(e)));
    li.append(el("span", "pts", String(e.score)));
    list.append(li);
  });
}

const BOARDS = ["mix", "sprint", ...TOPICS];
const boardTitle = k => k === "sprint" ? "Sprint" : ALL[k].title;

async function showBoard(section) {
  show("board");
  localStorage.setItem("lastBoard", section);
  const tabs = $("#board-tabs");
  tabs.replaceChildren();
  for (const k of BOARDS) {
    const t = el("a", "tab" + (k === section ? " active" : ""), boardTitle(k));
    t.href = "#board-" + k; t.setAttribute("role", "tab"); t.setAttribute("aria-selected", k === section);
    tabs.append(t);
  }
  tabs.querySelector(".active")?.scrollIntoView({ inline: "center", block: "nearest" });
  $("#board-sub").textContent = section === "sprint" ? "Höchste Punktzahl im 60-Sekunden-Sprint, Top 20" : `Höchste Punktzahl pro Person in ${boardTitle(section)}, Top 20`;
  const play = $("#board-play");
  play.href = section === "sprint" ? "#sprint" : "#quiz-" + section;
  play.textContent = `${boardTitle(section)} spielen`;
  const list = $("#board-list");
  list.replaceChildren(el("li", "muted", "Wird geladen…"));
  try {
    const rows = await api.loadTop(user.code, section);
    if (location.hash !== "#board-" + section) return; // inzwischen anderer Tab
    renderRanking(list, rows);
    if (!rows.length) {
      list.replaceChildren();
      const li = el("li", "empty");
      li.append(icon("trophy"), el("strong", "", "Noch keine Einträge"), el("span", "muted small", "Spiel eine Runde und sei die erste Person in dieser Bestenliste."));
      list.append(li);
    }
  } catch (e) { console.error(e); list.replaceChildren(el("li", "bad", "Bestenliste konnte nicht geladen werden. Prüfe die Internetverbindung.")); }
}

// ---------- Duell ----------
function showDuelMenu() {
  show("duel");
  $("#duel-offline").hidden = api.isOnline();
  $("#duel-online").hidden = !api.isOnline();
  $("#duel-msg").textContent = "";
  $("#join-code").value = "";
  const box = $("#duel-sections");
  box.replaceChildren();
  for (const [key, s] of Object.entries(ALL)) {
    const b = el("button", "chip");
    b.type = "button";
    b.append(icon(s.icon), el("span", "", s.title));
    b.addEventListener("click", async () => {
      box.querySelectorAll("button").forEach(x => x.disabled = true);
      $("#duel-msg").textContent = "Duell wird erstellt…";
      try { const d = await api.createDuel(user.code, key); location.hash = "duel-" + d.id; }
      catch (e) { console.error(e); $("#duel-msg").textContent = "Duell konnte nicht erstellt werden. Bitte nochmals versuchen."; box.querySelectorAll("button").forEach(x => x.disabled = false); }
    });
    box.append(b);
  }
}

$("#join-code").addEventListener("input", ev => { ev.target.value = ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
$("#join-form").addEventListener("submit", ev => {
  ev.preventDefault();
  const id = $("#join-code").value.trim().toUpperCase();
  if (!DUEL_RE.test(id)) { $("#duel-msg").textContent = "Der Duell-Code hat 6 Zeichen (Buchstaben und Zahlen)."; return; }
  location.hash = "duel-" + id;
});

async function playDuel(id) {
  show("loading");
  if (!api.isOnline()) { location.hash = "duel"; return; }
  try {
    const d = await api.getDuel(user.code, id);
    if (!d) { location.hash = "duel"; toast("Duell nicht gefunden"); return; }
    if (d.played) { location.hash = "duel-" + id; return; }
    const rand = rng(d.seed);
    startGame({ mode: "duel", section: d.section, duelId: id, rand, qs: pickRound(ALL[d.section].questions, rand) });
  } catch (e) { console.error(e); location.hash = "duel"; toast("Duell konnte nicht geladen werden"); }
}

async function showDuelResult(id) {
  show("duel-result");
  $("#duel-id").textContent = id;
  $("#duel-head").textContent = "Duell";
  $("#duel-topic").textContent = "";
  const link = location.origin + location.pathname + "#duel-" + id;
  $("#duel-share").onclick = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Bio-Battle Duell", text: `Duell im Bio-Battle, Code ${id}`, url: link });
      else { await navigator.clipboard.writeText(link); toast("Link kopiert"); }
    } catch { /* Teilen abgebrochen */ }
  };
  $("#duel-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(id); toast("Code kopiert"); } catch { toast("Kopieren nicht möglich"); }
  };
  const list = $("#duel-list"), play = $("#duel-play");
  list.replaceChildren(el("li", "muted", "Wird geladen…"));
  play.hidden = true;
  if (!api.isOnline()) return;
  try {
    const d = await api.getDuel(user.code, id);
    if (!d) { list.replaceChildren(el("li", "bad", "Duell nicht gefunden. Prüfe den Code.")); $("#duel-invite").hidden = true; return; }
    $("#duel-invite").hidden = false;
    $("#duel-head").textContent = d.mine ? "Dein Duell ist bereit" : "Du wurdest herausgefordert";
    $("#duel-topic").textContent = `Thema: ${ALL[d.section].title} · alle bekommen die gleichen 10 Fragen`;
    $("#duel-invite-text").textContent = d.mine
      ? "Schicke den Link oder den Code an deine Gegner. Sie tippen auf Duell und geben den Code bei «Ich habe einen Code» ein."
      : "Lade gerne weitere Personen mit dem Link oder Code ein.";
    play.hidden = d.played;
    play.href = "#duel-play-" + id;
    const stop = api.watchDuel(user.code, id, rows => {
      renderRanking(list, rows, e => `${e.right}/10`);
      if (!rows.length) list.replaceChildren(el("li", "muted", "Noch niemand fertig."));
      if (rows.length >= 2 && rows[0].me && rows[0].score > rows[1].score) giveBadge("duelwin");
    }, e => { console.error(e); list.replaceChildren(el("li", "bad", "Resultate konnten nicht geladen werden.")); });
    cleanup = stop;
  } catch (e) { console.error(e); list.replaceChildren(el("li", "bad", "Duell konnte nicht geladen werden.")); }
}

// ---------- Abzeichen ----------
function showBadges() {
  show("badges");
  const have = owned(), grid = $("#badge-grid");
  grid.replaceChildren();
  for (const b of BADGES) {
    const c = el("div", "badge" + (have.has(b.id) ? " got" : ""));
    c.append(tile(b.icon, have.has(b.id) ? "indigo" : "gray"), el("strong", "", b.name), el("p", "muted small", b.desc));
    grid.append(c);
  }
}

// ---------- Konfetti (ohne Bibliothek) ----------
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = $("#confetti"), ctx = c.getContext("2d");
  c.width = innerWidth; c.height = innerHeight; c.hidden = false;
  const colors = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#06b6d4"];
  const ps = Array.from({ length: 140 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.6, s: 4 + Math.random() * 5, vy: 2.5 + Math.random() * 3, vx: -1.2 + Math.random() * 2.4, a: Math.random() * 6, col: colors[Math.floor(Math.random() * colors.length)] }));
  const t0 = performance.now();
  const draw = now => {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.a += 0.1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s, p.s, p.s * 2); ctx.restore(); }
    if (now - t0 < 3200) requestAnimationFrame(draw); else c.hidden = true;
  };
  requestAnimationFrame(draw);
}

// ---------- Über-Seite ----------
$("#version").textContent = "v" + VERSION;
$("#wipe").addEventListener("click", ev => {
  const b = ev.currentTarget;
  if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Wirklich löschen? Nochmals tippen"; return; }
  localStorage.clear();
  b.dataset.sure = ""; b.textContent = "Daten auf diesem Gerät löschen";
  toast("Lokale Daten gelöscht");
  location.hash = ""; route();
});

route();
