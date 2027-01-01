# Battle: Schlaf vs. Rauchen

Live: https://fischeld.github.io/apps/battle/

Elias (Schlaf) gegen Paul (Zigaretten), Tag/Woche/Monat/Jahr. Tabs: Heute, Battles (Verlauf), Rang (Rang nach Tagessiegen, 16 Medaillen).

- **Rechnung:** Schlaf ideal 7:15–8:00 h, jede Stunde Abweichung (drüber oder drunter) −15 %; Zigaretten steigend: 1. −5 %, jede weitere 0,5 % mehr (5 Zig. = −30 %); Snus-Zähler, 1 Snus = 0,65 Zigaretten. Elias trägt Einschlaf- und Aufwachzeit ein; Einschlafen nach Mitternacht −2 %/Std. (max. −10 %).
- **Daten:** localStorage `battle-data` / `battle-cfg`.
- **Sync:** Datei `battle.json` in einem privaten Repo (z.B. `Fischeld/battle-data`) über die GitHub-API, Fine-grained-Token mit „Contents: Read and write“ nur für dieses Repo. Jeder schreibt nur seine eigenen Werte. Einladungslink (`#join=…`) in den Einstellungen.
- Bei jeder Änderung `CACHE` in `sw.js` hochzählen (`apps-battle-vN`).
