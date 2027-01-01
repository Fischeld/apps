# Apps

Sammlung kleiner Web-Apps, eine pro Ordner: https://fischeld.github.io/apps/

| Ordner | App | Live |
|---|---|---|
| [`battle/`](battle/) | Battle: Schlaf vs. Rauchen | https://fischeld.github.io/apps/battle/ |
| [`darts/`](darts/) | Darts mit Kamera-Erkennung | https://fischeld.github.io/apps/darts/ |
| [`pc-konfigurator/`](pc-konfigurator/) | PC-Konfigurator mit 3D-Modell | https://fischeld.github.io/apps/pc-konfigurator/ |
| [`sport/`](sport/) | Gabi & Franz, 20-Minuten-Training | https://fischeld.github.io/apps/sport/ |

Eigene Repos haben [Diät](https://github.com/Fischeld/Diet-App), [Fitness](https://github.com/Fischeld/fitness), [Volleyball Coach](https://github.com/Fischeld/coach) und [Todos](https://github.com/Fischeld/todo).

## iPhone
Adresse der App in Safari öffnen → Teilen → „Zum Home-Bildschirm“ → Hinzufügen.

## Schema
- Ein Ordner pro App, kurzer Name in Kleinbuchstaben, mit `index.html`, `README.md`, `manifest.json`, `sw.js`, `icon-180.png` und `icon-512.png` (die letzten vier nur, wenn die App auf den Home-Bildschirm soll).
- Statisch, ohne Build-Schritt, nur relative Pfade.
- Cache-Name `apps-<ordner>-vN`, localStorage-Schlüssel beginnen mit dem App-Namen. Alle Apps teilen sich dieselbe Domain.
- Jede App-README beginnt mit Name, Live-Adresse und einem Satz, was sie macht.
- Neue App: Ordner anlegen, Zeile hier und in `index.html` ergänzen.
- Das Repo ist öffentlich: keine Zugangsdaten, keine persönlichen Daten, keine Gesundheitsangaben.

## Deploy
Push auf `main` → GitHub Pages.
