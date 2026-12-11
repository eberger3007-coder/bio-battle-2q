# Bio-Battle 2q

© 2026 Elia Berger. Alle Rechte vorbehalten. Inoffizielle Lernhilfe der Klasse 2q.

Lern-Quiz für die Bio-Prüfung der Klasse 2q (Ernährung, Verdauung, Blut, Herz und Kreislauf).
Reine HTML/CSS/JavaScript-Website, gehostet auf GitHub Pages, Bestenliste und Duelle über Firebase Firestore.

## Dateien

| Datei | Wozu |
|---|---|
| `index.html` | Gerüst aller Bildschirme (Login, Übersicht, Quiz, Resultat, Bestenliste, Duell, Abzeichen) |
| `style.css` | Aussehen. Farben stehen oben unter `:root` |
| `js/questions.js` | **Alle Fragen** und Spielregeln (Punkte, Zeit). Hier neue Fragen ergänzen |
| `js/app.js` | Spiellogik: Navigation, Quiz, Punkte, Abzeichen, Konfetti |
| `js/leaderboard.js` | Verbindung zu Firebase (Bestenliste, Duelle). Ohne Config: Testmodus mit localStorage |
| `js/config.js` | Firebase-Einstellungen (öffentlich, siehe unten) |
| `js/badges.js`, `js/sound.js` | Abzeichen und Töne |
| `js/vendor/firebase.js` | Firebase-SDK 13.5.0, lokal gespeichert (kein fremder Code von CDNs) |
| `zusammenfassung.html` | Zusammenfassung (eigene Texte und Grafiken, keine Scans aus Unterlagen) |
| `firestore.rules` | Sicherheitsregeln der Datenbank, **mit Platzhalter** statt echtem Klassencode |

## Neue Frage hinzufügen

In `js/questions.js` im passenden Abschnitt eine Zeile ergänzen:

```js
["Frage?", "richtige Antwort", ["falsch 1", "falsch 2", "falsch 3"], "Erklärung"],
```

## Sicherheit

- Die Werte in `js/config.js` (apiKey usw.) sind **kein Geheimnis**. Jede Firebase-Website schickt sie an den Browser. Sie sagen nur, welches Firebase-Projekt gemeint ist.
- Geschützt wird die Datenbank durch `firestore.rules` auf dem Server:
  - Lesen und Schreiben nur mit dem richtigen Klassencode. Der echte Code steht nur in der Firebase-Konsole, nie im Repo.
  - Jedes Gerät meldet sich anonym an und darf nur seinen eigenen Eintrag schreiben.
  - Punkte, Name (2 bis 16 erlaubte Zeichen) und Felder werden geprüft, Löschen ist verboten, Updates nur mit höherer Punktzahl und höchstens alle 20 Sekunden.
- Spitznamen werden nur mit `textContent` angezeigt, nie mit `innerHTML` (Schutz vor XSS).
- Content-Security-Policy in `index.html`: Der Browser lädt nur Skripte von dieser Website (und reCAPTCHA, falls App Check aktiv ist).
- Firebase im Gratis-Tarif (Spark) ohne Kreditkarte: Es können keine Kosten entstehen.
- Ehrlich gesagt: Wer sehr viel Wissen hat, kann mit dem Klassencode eine erfundene Punktzahl bis zum Maximum eintragen. Das lässt sich bei einer reinen Browser-App nicht ganz verhindern.

## Lokal testen

```
python3 -m http.server 8000
```
Dann http://localhost:8000 öffnen. Ohne Firebase-Config läuft alles im Testmodus.
