# Darts mit Kamera

Live: https://fischeld.github.io/apps/darts/ · Steeldart, 301/501/Training, 1 bis 4 Spieler. Die Handykamera erkennt die Würfe. Die Erkennung läuft auf dem Handy: keine KI, kein eigener Server. Bilder verlassen das Gerät nur in der Online-Party, direkt zum Mitspieler.

- `erkennung.js`: reine Bildverarbeitung, ohne DOM (läuft auch in Node).
  - `findeBoard`: sucht die roten Felder der Doppel- und Triple-Ringe (Ellipse per RANSAC), rechnet die Perspektive (Homographie) und rastet mit `verfeinere` auf die Feldgrenzen ein.
  - `findeDart`: vergleicht vorher/nachher, trennt Schatten ab, prüft Linien gegen ein 3D-Modell eines Darts (150 mm) und sucht das vordere Ende. Ergebnis in mm auf dem Board plus `linie` (für zwei Kameras, siehe `vereine`).
  - `kappe`: schneidet den Schatten ab. Er beginnt genau an der Spitze und läuft oft in Richtung des Pfeils weiter, sonst landet die Spitze bis 20 mm zu weit. Getestet mit einem echten Video (21 Würfe, `mess.js`, Projektdateien darts/simulator/video, nicht ins öffentliche Repo).
  - `findeBoard` probiert drei Rot-Schwellen, weil Beige in warmem Licht rötlich wirkt.
  - `Ablauf`: still / Bewegung / neuer Dart / Darts gezogen / Kamera verrutscht.
- `app.js`: Kamera, Einrichten, Spielregeln, Korrektur. localStorage `darts.v1`.
- Ansager: `stimme.bin` enthält alle Ansagen als einzelne MP3 hintereinander, `stimme.json` Name → [Start, Länge] in Bytes. Englisch wie im Profi-Darts: `n57` ruhig, `e140` begeistert, dazu Sprüche. Was wann kommt, steht in `ansage`, `ansageDran` und `gewonnen`. ElevenLabs, eigene Stimme „DARTS Caller Tief“, Modell Eleven v4.
- Spielarten (`art`): Solo, Local Party (2 bis 4 Spieler an einem Board, nach 3 Darts und dem Rausziehen ist der Nächste dran), Online Party (zwei Handys, zwei Boards).
- Online-Party: `netz.js` (Verbindung) und der Abschnitt „Online-Party“ in `app.js`.
  - Code mit 8 Zeichen, Link `#party=CODE`. Daraus entstehen Thema und Schlüssel (PBKDF2, AES-GCM).
  - Drei kostenlose öffentliche MQTT-Broker gleichzeitig vermitteln (emqx, hivemq, mosquitto), danach direkte WebRTC-Verbindung für Video und Spielstand. Kein TURN-Server: lassen zwei Netze keine direkte Verbindung zu, laufen Spielstand und Fotos verschlüsselt über die Broker.
  - Ganzer Spielstand `{S, V}` mit Zähler `r`; der höhere gewinnt, `da` alle paar Sekunden gleicht ab. Ändern darf nur, wer dran ist (`darf`). `teile()` in `zeichne()` schickt jede Änderung.
  - Namen melden beide selbst, sie gehören nicht zum Zähler. `lage` (Board im Bild) wird mitgeschickt, damit der andere das Video aufs Board zuschneiden kann.
  - Neu laden: „Online Party fortsetzen“, bis 6 Stunden (`darts.party`).
  - Bei inkompatiblen Änderungen `VERSION` in `netz.js` erhöhen. Test: `party.js` mit `broker.js` (Projektdateien darts/simulator).
- Zweite Kamera (`kamera2.js`): Startseite → „Zweite Kamera“ zeigt QR-Code (selbst gebaut, `qrCode`) und Code, Link `#kamera=CODE`. Das zweite Handy ist Gast einer eigenen `Party` ohne Spielstand und schickt nur Würfe (`t: 'kam'`, mit `nr`, weil ohne WebRTC jeder Vermittler die Nachricht einmal bringt).
  - `sieht('a'|'b', …)` ordnet die Meldungen beider Kameras einander zu: kurz warten (1,3 s / 2,6 s), dann gemeinsam oder allein eintragen. Kommt die zweite Meldung später, wird der Wurf nachgebessert, nie doppelt gezählt. „Daneben“ nur von der zweiten Kamera zählt nicht.
  - `vereine` (erkennung.js): Schnitt der beiden Pfeil-Linien. Simulation mit 120 Würfen: 95 % richtig statt 85 %, typischer Fehler 0,5 statt 1,2 mm (`zwei.js`). Ganzer Ablauf: `kam2.js`.
  - Fällt das zweite Handy aus, geht es mit einer Kamera weiter. Der Code bleibt gespeichert, es findet von selbst zurück.
- Cinema (`kinoOrdne`, `einst.kino`): eine Kamera groß, eine klein (Tipp tauscht), virtuelle Scheibe, Stand und Würfe. Zweite Kamera ist das zweite Handy, sonst in der Online-Party das Board des anderen. Das zweite Handy schickt sein Livebild nur, solange Cinema an ist (`film`). Braucht WebRTC. Test: `kino.js`.
- Statistik (`statistik.js`, eigener Tab): jedes Spiel liegt mit allen Würfen in IndexedDB (`darts`/`spiele`, Aufbau oben in der Datei), `auswerten` rechnet daraus alle Zahlen je Spieler und Zeitraum. `S.log` sammelt die fertigen Aufnahmen, `merkeSpiel` speichert nach jeder Änderung das ganze Spiel neu, darum stimmen Undo und Korrekturen. Sichern/Laden als JSON. Test: `stat.js`.
  - Doppelquote: Treffer pro Dart, wenn genau ein Doppel fehlt (gerade bis 40, oder 50). Average: Überworfen zählt 3 Darts und 0 Punkte. Trefferbild und Streuung nur aus Kamerawürfen, die nicht ausgebessert wurden.
- Schärferes Bild (`schaerfer`): ist das Board im Bild kleiner als 200 Pixel Radius, fragt die App einmal nach 4K. Gerechnet wird weiter in höchstens 1920er-Koordinaten (`masse`), nur der Ausschnitt ums Board wird feiner. Simulation mit Radius 108: 52 statt 36 von 60 Würfen richtig, ab Radius 157 kaum Unterschied (`fern.js`, `scharf.js`).
- Vergleich mit Autodarts (Stand Jänner 2027, aus deren Hilfeseiten): das Handy-System „Lens“ nutzt ein neuronales Netz und verlangt ruhiges Licht, freie Sicht und etwa 1 m Abstand schräg von der Seite; die Hardware arbeitet mit 3 bis 4 Kameras. Verdeckte Pfeile löst auch Lens mit einer Kamera nicht.
- Match über mehrere Legs und Sätze (Local und Online Party, `einst.legs`/`einst.saetze`, immer „Best of“): Stand in `S.mt` und je Spieler `legs`, `saetze`, `mp`/`md` (Punkte und Darts der fertigen Legs). `nachLeg` rechnet den Stand, `naechstesLeg` startet das nächste Leg (Knopf oder Darts gezogen, `gezogen`).
  - Anwurf: wechselt mit jedem Leg, mit jedem Satz fängt der Nächste an. Kein Bull-Off und kein Zwei-Legs-Vorsprung. Undo geht auch zurück ins vorige Leg.
  - Statistik: ein Eintrag je Leg, mit `mt` zum Match verbunden. Test: `legs.js`.
- Ablauf der Seiten: Spielart → Players/Game oder Lobby → Kamera (Play) → Spiel. „Ohne Kamera“ spielt mit Zahlenfeld.
- Namen: normale Textfelder (`namensfeld`) mit der Handy-Tastatur. Die Seiten mit Feldern (`.formular`) sind normale scrollende Seiten ohne `fest`, ohne Video und ohne `user-select:none`. Bleibt die Tastatur zu, zeigt `.tastInfo` einen Code (T Tipps, C Klicks, F Fokus, B Fokus verloren, A Feld aktiv, H sichtbare/ganze Höhe). T, F und A1 ohne Tastatur in der installierten App: vermutlich iOS-18-Fehler WebKit 279904, Handy neu starten oder Safari nehmen.
- Korrektur: Tipp auf einen Wurf oder die Scheibe. Oben die drei Darts, darunter die wahrscheinlichsten Nachbarfelder (`nachbarn`), dann Single/Double/Triple und die Zahl. ＋ trägt einen übersehenen Dart nach (das Kamerabild landet dann bei den Fehlerbildern).
- Auslöser: `Ablauf` vergleicht das mittlere Bild der letzten drei (`mitte`) mit dem Vergleichsbild, damit Hände und wandernde Schatten nicht stören. Weiche Schatten gleicht `unterschied` örtlich aus. Passt etwas Dartgroßes nach drei Versuchen nicht zum Modell, wird es mit `zwang` trotzdem eingetragen („stimmt das?“).
- Ansicht: `ordne` legt das laufende `<video>` über den Platz `#echt` (groß oder klein), `#spur` zeichnet die Treffer darüber. `#diag` zeigt, was die Erkennung gerade macht. `lebt` stößt eine eingefrorene Kamera neu an.
- Fehlwurf: eine 0 von der Kamera zählt erst, wenn dasselbe 6 s an derselben Stelle bleibt oder ein weiterer Pfeil dazukommt (`Ablauf.null`, `bleibt`). Sonst löst schon ein Arm am Rand eine 0 aus. Eine nur geratene 0 wird nie eingetragen, das ist fast immer Licht oder Schärfe. Test: `null.js`.
- Averages (`darts.stat`, je Name, nur auf diesem Gerät): `zaehleMit` hält das laufende Spiel in `offen` und zählt es erst mit dem nächsten Spiel zu `fertig`. Online meldet jeder seinen Gesamtwert mit.
- Idealer Weg (`weg`): wenigste Darts zuerst, dann große Felder und gute Doppel (D20, D16). Ist noch kein Checkout möglich, die Würfe, die am schnellsten hinführen. Test: `info.js`.
- Wackeln: `deckung` legt jedes Bild auf das erste Vergleichsbild (Verschieben, Drehen, Zoom), `unterschied` gleicht flackernde Lichtstreifen und dunkle Räume aus. Ohne das reicht 1 Pixel Wackeln, und kein Wurf wird erkannt. Immer mit `stress.js` prüfen (Projektdateien darts/simulator), auch mit schwarzen Pfeilen (`schwarz.js`, `ORD=fs1`).
- Kamera: 26 bis 54° schräg zum Board. Frontal ist die Spitze verdeckt, flacher werden die Felder zu schmal.
- „Fehlerbilder teilen“ auf der Startseite: korrigierte Würfe als Vorher/Nachher-Bild mit Koordinaten, zum Verbessern der Erkennung.

Genauigkeit in der 3D-Simulation (90 neue Würfe, 27 bis 50°): 91 % richtige Punkte, 97 % wenn der Dart mehr als 2 mm vom Draht weg ist, typischer Fehler 1,2 mm. Echtes Video (Board nur 310 Pixel groß): 10 von 12 von Hand nachgemessenen Würfen richtig, typischer Fehler 3 mm (vorher 10 mm).

Bei jeder Änderung `CACHE` in `sw.js` hochzählen (`apps-darts-vN`), dazu „Version N“ auf der Startseite.
