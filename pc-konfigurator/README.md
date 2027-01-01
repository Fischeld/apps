# PC-Konfigurator

Live: https://fischeld.github.io/apps/pc-konfigurator/

PC zusammenstellen mit drehbarem 3D-Modell. Unpassende Teile werden markiert, Preis und Strombedarf laufen mit. Eine einzige Seite (`index.html`), three.js kommt von unpkg.

- **Daten:** localStorage `pc-konfig-v1`. Preise sind Schätzwerte, Regel: zweitgünstigster Preis bei idealo.
- **3D-Modelle:** Die Seite sucht `models/<name>.txt` (GLB als Base64). Die Dateien fehlen hier mit Absicht, weil die Lizenzen nicht geklärt sind. Ohne sie zeigt die Seite selbst gebaute Formen. Nicht in dieses öffentliche Repo legen.
