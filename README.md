# Kistenkontor

Sokoban in 2.5D: 120 Rätsel in sechs Speichern, mit Tipps, Sternen und Lösungen. Läuft im Browser, lässt sich als App installieren und danach offline spielen.

**Spielen:** https://krix.github.io/Kistenkontor/

| | | |
|---|---|---|
| ![Startbild](icons/screenshot-schmal-1.png) | ![Teekontor](icons/screenshot-schmal-2.png) | ![Eishaus](icons/screenshot-breit.png) |

## Installieren

- **Android, Windows, Mac, Linux (Chrome, Edge):** auf dem Startbild „App installieren“ wählen.
- **iPhone, iPad:** im Browser Teilen-Symbol, dann „Zum Home-Bildschirm“.

## Steuerung

- **Touch:** Ein Wisch ist genau ein Schritt. Finger liegen lassen zum Weiterlaufen, vor Kisten hält die Figur an. Auf ein freies Feld tippen zum Hinlaufen. Steuerkreuz, Vollbild und Sparmodus gibt es in den Einstellungen.
- **Tastatur:** Pfeile oder WASD, Z zurück, Y vor, R neu, T Tipp, V Ansicht, N nächstes Level, Esc Menü.

## Veröffentlichen

GitHub Pages: Settings, Pages, „Deploy from a branch“, Branch `main`, Ordner `/ (root)`. Es gibt keinen Build-Schritt.

Nach jeder Änderung an den Dateien `VERSION` in `sw.js` erhöhen. Sonst starten installierte Apps weiter die alte Fassung aus dem Zwischenspeicher.

## Lokal starten

```sh
python3 -m http.server 8000
```

Dann http://localhost:8000 öffnen. Direkt als Datei geöffnet funktionieren Tipps und Offline-Betrieb nicht.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Seite und Gestaltung |
| `game.js` | Regeln, Bedienung, Fortschritt |
| `scene.js` | 3D-Darstellung, alle Modelle und Texturen entstehen im Code |
| `solver.js` | Löser für Tipps, läuft als Web Worker |
| `levels.js` | 120 Level mit kürzester Lösung |
| `pwa.js`, `sw.js`, `manifest.webmanifest` | Installation und Offline-Betrieb |
| `tools/` | Levelgenerator und Prüfung |

### Level prüfen und erzeugen

```sh
node tools/check-levels.js                       # spielt alle Lösungen nach

g++ -O3 -march=native -o gen tools/generate.cpp  # braucht eine x86-CPU mit BMI2
./gen 1 7 8 4 90 20 >> neu.jsonl                 # Startwert Breite Höhe Kisten Zielwert Sekunden
python3 tools/pack.py neu.jsonl                  # wählt 120 Level aus und überschreibt levels.js
```

`pack.py` braucht mindestens 120 verschiedene erzeugte Level.

## Fremde Bestandteile

[three.js](https://threejs.org) (MIT) sowie die Schriften Saira Stencil One und Barlow (SIL Open Font License). Die Lizenztexte liegen in `vendor/`.
