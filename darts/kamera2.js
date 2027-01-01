'use strict';
/* Zweite Kamera: ein zweites Handy schaut von der anderen Seite aufs selbe Board. Es hat keinen Spielstand, es erkennt nur
   Würfe und schickt sie her (gleiche Verbindung wie die Online-Party: netz.js, Link #kamera=CODE). Dieses Handy fügt beide
   Ergebnisse zusammen (Erkennung.vereine). Fällt das zweite aus, läuft das Spiel mit einer Kamera weiter. */

/* ---------- QR-Code, feste Größe: Version 4, Stufe L, bis 78 Zeichen ---------- */
function qrCode(t) {
  const N = 33, M = [...Array(N)].map(() => Array(N).fill(null)), D = [...new TextEncoder().encode(t)]; if (D.length > 78) return '';
  const fest = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) M[y][x] = v ? 1 : 0; };
  for (const [a, b] of [[0, 0], [N - 7, 0], [0, N - 7]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const r = Math.max(Math.abs(x - 3), Math.abs(y - 3)); fest(a + x, b + y, r !== 2 && r < 4); }
  for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) fest(26 + x, 26 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 8; i < N - 8; i++) { fest(i, 6, i % 2 === 0); fest(6, i, i % 2 === 0); }
  // Formatangabe: Stufe L, Maske 0
  const F = 0b111011111000100, f = i => F >> i & 1;
  for (let i = 0; i < 15; i++) { fest(8, i < 6 ? i : i < 8 ? i + 1 : N - 15 + i, f(i)); fest(i < 8 ? N - 1 - i : i === 8 ? 7 : 14 - i, 8, f(i)); } fest(8, N - 8, 1);
  // Daten und Fehlerkorrektur (Reed-Solomon über GF(256))
  let bits = '0100' + D.length.toString(2).padStart(8, '0') + D.map(b => b.toString(2).padStart(8, '0')).join('') + '0000';
  const W = bits.match(/.{1,8}/g).map(b => parseInt(b.padEnd(8, '0'), 2)); for (let i = 0; W.length < 80; i++) W.push(i % 2 ? 17 : 236);
  const mal = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = a << 1 ^ (a & 128 ? 285 : 0); } return r; };
  let G = [1], w = 1; for (let i = 0; i < 20; i++) { const n = [...G, 0]; G.forEach((g, k) => n[k + 1] ^= mal(g, w)); G = n; w = mal(w, 2); }
  const R = [...W, ...Array(20).fill(0)]; for (let i = 0; i < 80; i++) { const k = R[i]; if (k) G.forEach((g, j) => R[i + j] ^= mal(g, k)); }
  bits = [...W, ...R.slice(80)].map(b => b.toString(2).padStart(8, '0')).join('');
  let n = 0, hoch = true;
  for (let x = N - 1; x > 0; x -= 2) { if (x === 6) x--; for (let i = 0; i < N; i++) { const y = hoch ? N - 1 - i : i; for (const q of [x, x - 1]) if (M[y][q] === null) M[y][q] = +(bits[n++] || 0) ^ ((q + y) % 2 === 0); } hoch = !hoch; }
  let d = ''; M.forEach((z, y) => z.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
  return `<svg viewBox="-4 -4 ${N + 8} ${N + 8}" role="img" aria-label="QR-Code" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="#fff"/><path d="${d}"/></svg>`;
}

/* ---------- Hauptgerät ---------- */
// einst.zwei: Code, solange die Einstellung an ist. Er bleibt gleich, das zweite Handy findet also immer wieder her.
let zwei = null, warZwei = false;
const zweiDa = () => !!(zwei && zwei.da && zwei.partner.bereit);
const zweiText = () => !zwei ? '' : zweiDa() ? '2 Kameras ✓' : zwei.da ? '2. Kamera wird eingerichtet' : '2. Kamera fehlt';
function zweiAn() {
  if (!einst.zwei || zwei || hilft || !window.crypto || !crypto.subtle) return;
  einst.geraet = einst.geraet || Netz.zufall(12); merken();
  zwei = new Netz.Party({ code: einst.zwei, rolle: 0, geraet: einst.geraet, ich: () => ({ bereit: true, film: !!einst.kino }), an: { aendern: zweiNeu, kam: zweiSagt, stand() {}, foto() {}, video: s => { fern2.srcObject = s; fern2.play().catch(() => {}); ordne(); }, ende() { zweiNeu(); } } });
}
function zweiAus() { if (zwei) { zwei.ende(true); zwei = null; fern2.srcObject = null; } wart = null; treffer = []; warZwei = false; }
function zweiNeu() {
  const da = zweiDa(); if (da !== warZwei) { warZwei = da; if (!da && wart) loese(); }
  if (!$('zwei').hidden) zweiSeite(); if (ab) zeigeDiag(); if (einst.kino) ordne();
}
function zweiSeite() {
  const an = !!einst.zwei, da = !!zwei && zwei.da, url = location.href.split(/[#?]/)[0] + '#kamera=' + einst.zwei;
  $('zHaupt').hidden = !an; $('zSchalter').checked = an; $('zHilfe').hidden = an;
  if (an && $('zQr').dataset.code !== einst.zwei) { $('zQr').innerHTML = qrCode(url); $('zQr').dataset.code = einst.zwei; $('zCode').textContent = Netz.zeigCode(einst.zwei); }
  const t = zweiDa() ? 'Zweite Kamera ist bereit ✓' : da ? 'Verbunden. Jetzt dort noch das Board einstellen' : !an ? '' : zwei && zwei.vermittler ? 'Warte auf das zweite Handy …' : navigator.onLine === false ? 'Du bist offline' : 'Verbinde …';
  $('zStand').textContent = t; $('zPunkt').className = zweiDa() ? 'an' : da ? 'halb' : '';
  if ($('zwei').hidden) zeige('zwei');
}
$('zweiKnopf').onclick = () => { zweiAn(); $('zFehler').hidden = true; zweiSeite(); };
$('zSchalter').onchange = e => { if (e.target.checked) { einst.zwei = Netz.neuerCode(); merken(); zweiAn(); } else { einst.zwei = ''; merken(); zweiAus(); } zweiSeite(); };
$('zZurueck').onclick = $('zFertig').onclick = () => startseite();

/* Zusammenführen. Jede Kamera meldet ihre Würfe für sich. treffer: Würfe dieser Aufnahme { w, a, b, zeit } mit dem, was
   Hauptkamera (a) und zweite Kamera (b) gesehen haben. wart: Wurf, den erst eine gesehen hat und der kurz auf die andere wartet. */
let treffer = [], wart = null;
const aufnahme = () => S && [S.id, S.dran, S.sp[S.dran].darts].join();
const nah = (p, q) => !!p && !!q && (Math.hypot(p.x - q.x, p.y - q.y) < 30 || !!E.vereine(p, q));
function ergebnis({ a, b }) {
  if (!a || !b) { const d = a || b; return { d, unsicher: d.draht < 2 || d.guete < 1.3 || !!d.geraten }; }
  const v = E.vereine(a, b); if (v) return { d: v, unsicher: v.draht < 1 };
  // Uneinig: ein Treffer schlägt ein „daneben“, sonst zählt die Kamera, die sich sicherer ist
  const note = d => (d.punkte ? 10 : 0) + (d.geraten ? 0 : 5) + d.guete; return { d: note(a) >= note(b) ? a : b, unsicher: true };
}
const alsWurf = ({ d, unsicher }) => ({ name: d.name, feld: d.feld, mal: d.mal, punkte: d.punkte, x: d.x, y: d.y, unsicher });
function trage(t) {
  const n = S.wurf.length; t.w = alsWurf(ergebnis(t)); if (!t.a) t.w.zwei = true; t.zeit = Date.now(); t.auf = aufnahme();
  treffer.push(t); wurf(t.w, t.bilder || null); if (!S || S.wurf.length === n) treffer.pop();
}
function loese() {                             // die andere Kamera hat sich nicht gemeldet
  const t = wart; wart = null; if (!t) return; clearTimeout(t.uhr);
  if (!S || t.auf !== aufnahme() || !darf()) return;
  if (!t.a && !t.b.punkte) return;             // „daneben“ nur von der zweiten Kamera: zu unsicher
  trage(t);
}
function sieht(k, d, bilder) {                 // k: 'a' dieses Handy, 'b' das zweite
  if (!S || !darf()) return; const n = Date.now(), o = k === 'a' ? 'b' : 'a';
  treffer = treffer.filter(t => t.auf === aufnahme());   // auch von Hand geänderte, sonst zählt die zweite Meldung doppelt
  if (wart && wart.auf !== aufnahme()) { clearTimeout(wart.uhr); wart = null; }
  if (wart && wart[o] && (n - wart.zeit < 2600 || nah(wart[o], d))) { const t = wart; clearTimeout(t.uhr); wart = null; t[k] = d; if (bilder) t.bilder = bilder; return trage(t); }
  // Schon eingetragen, diese Kamera hat es nur später gesehen: nachbessern statt doppelt zählen
  const offen = treffer.filter(t => !t[k]), t = offen.find(t => nah(t[o], d)) || offen.find(t => n - t.zeit < 2600 || !d.punkte);
  if (t) { t[k] = d; return bessere(t); }
  if (!zweiDa() && k === 'a') return trage({ a: d, bilder });
  loese(); wart = { [k]: d, bilder, zeit: n, auf: aufnahme(), uhr: setTimeout(loese, k === 'a' ? 1300 : 2600) };
}
function bessere(t) {
  if (!S.wurf.includes(t.w) || !$('sieg').hidden) return; const neu = alsWurf(ergebnis(t)), anders = neu.name !== t.w.name; if (t.a) delete t.w.zwei;
  Object.assign(t.w, neu); const r = rechne(); S.bust = r.bust; zeichne();
  if (r.aus) gewonnen(); else if (anders && S.wurf.length === 3) { still(); ansage(r); }
}
const gehoert = [];                            // ohne direkte Verbindung kommt jede Nachricht über jeden Vermittler einmal
function zweiSagt(m) {
  if (gehoert.includes(m.nr)) return; gehoert.push(m.nr); if (gehoert.length > 40) gehoert.shift();
  if (m.was === 'wurf') { const d = m.d; if (d && [d.x, d.y].every(Number.isFinite) && Array.isArray(d.linie)) sieht('b', { ...d, ...E.werte(d.x, d.y) }); }
  // Hat diese Kamera keinen der Darts gesehen, merkt sie auch nicht, dass sie gezogen wurden
  else if (m.was === 'leer' && S && ab && darf() && !ab.darts && !wart && treffer.some(t => t.b && S.wurf.includes(t.w)) && $('sieg').hidden) { if ($('korrektur').hidden) naechster(); else kWeiter = true; }
}

/* ---------- Cinema: eine Kamera groß, eine klein, dazu die virtuelle Scheibe ---------- */
// Die zweite Kamera ist das zweite Handy, in der Online-Party ohne zweites Handy das Board des anderen.
const fern2 = $('fern2'); let kiTausch = false;
function kinoOrdne(da, ich, fremd) {
  const an = !!(einst.kino && da); $('kino').hidden = $('kiZu').hidden = !an; if (!an) { fern2.hidden = true; return false; }
  const eigen = ich && { v: video, l: lage }, P2 = zweiDa() && zwei.partner, P = netz && netz.partner;
  const zweite = P2 && P2.lage && zwei.laeuft && { v: fern2, l: P2.lage }, drueben = P && P.lage && netz.laeuft && { v: fern, l: P.lage };
  let Q = (fremd ? [drueben, eigen, zweite] : [eigen, zweite, drueben]).filter(Boolean).slice(0, 2); if (kiTausch && Q[1]) Q = [Q[1], Q[0]];
  const K = $('kiKlein'), zeigK = !!Q[1] || !!zwei || !!netz; K.hidden = !zeigK; $('kiPaar').classList.toggle('allein', !zeigK);
  K.firstChild.textContent = Q[1] ? '' : zwei && !zweiDa() ? 'Zweite Kamera fehlt' : netz && !zwei && !(P && P.lage) ? 'Drüben läuft keine Kamera' : 'Livebild kommt …';
  video.classList.add('imSpiel'); video.classList.remove('pip');
  for (const v of [video, fern, fern2]) { const i = Q.findIndex(q => q.v === v); v.hidden = i < 0; if (i < 0) continue; if (v !== video && v.paused) v.play().catch(() => {}); Q[i].o = legeVideo(v, Q[i].l, $(i ? 'kiKlein' : 'kiGross').getBoundingClientRect(), i ? 16 : 0); }
  const q = $('spur'); q.hidden = !Q[0]; if (!Q[0]) return true;
  const r = $('kiGross').getBoundingClientRect(), d = devicePixelRatio || 1, x = q.getContext('2d'); Object.assign(q.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  q.width = r.width * d; q.height = r.height * d; x.scale(d, d); x.font = '800 20px system-ui'; x.lineWidth = 2.5;
  punkte(x, r, Q[0].o, Q[0].l.H, true); return true;
}
function kinoText() {
  if ($('kino').hidden || !S) return; const r = rechne(), s = $('status');
  $('kiName').textContent = $('name').textContent; $('kiRest').textContent = $('rest').textContent; $('kiRest').className = S.bust ? 'bust' : '';
  $('kiStatus').textContent = s.textContent; $('kiStatus').className = s.className;
  const w = [0, 1, 2].map(i => S.wurf[i] ? kurz(S.wurf[i].name) + (S.wurf[i].unsicher ? '?' : '') : '–').join('|'), b = $('kiWurf'); if (b.dataset.w === w + darf()) return; b.dataset.w = w + darf();
  b.innerHTML = ''; w.split('|').forEach((t, i) => { const k = document.createElement('button'); k.textContent = t; k.className = S.wurf[i] ? S.wurf[i].unsicher ? 'da unsicher' : 'da' : ''; k.disabled = !darf() || i > S.wurf.length || (S.bust && i >= S.wurf.length); k.setAttribute('aria-label', `Dart ${i + 1} ändern`); k.onclick = () => korrigiere(i); b.append(k); });
  $('kiBrett').innerHTML = $('brett').innerHTML;
}
function kino(an) { einst.kino = an; kiTausch = false; merken(); if (zwei) zwei.lebenszeichen(true); ordne(); delete $('kiWurf').dataset.w; zeigeStatus(); }
$('kinoAn').onclick = () => kino(true); $('kiZu').onclick = e => { e.stopPropagation(); kino(false); };
$('kiKlein').onclick = () => { kiTausch = !kiTausch; ordne(); };

/* ---------- Zweites Handy: nur Kamera ---------- */
let hilft = null, hBereit = false, hZahl = 0, hLetzter = '';
async function helfen(code) {
  tonAn(); partyEnde(true); zweiAus(); S = null; verlauf = []; hBereit = false; hZahl = 0; hLetzter = '';
  einst.geraet = einst.geraet || Netz.zufall(12); einst.hilft = { code, zeit: Date.now() }; merken();
  hilft = new Netz.Party({ code, rolle: 1, geraet: einst.geraet, ich: () => ({ bereit: hBereit, lage: hBereit && strom && lage ? { H: lage.H.map(v => +v.toPrecision(7)), W: lage.W, Hh: lage.Hh } : null }), an: { aendern: hilfeStand, kam() {}, stand() {}, foto() {}, video() {}, ende: w => { hilfeEnde(false); $('meldung').textContent = w === 'voll' ? 'Es hilft schon ein anderes Handy' : 'Die zweite Kamera wurde ausgeschaltet'; $('meldung').hidden = false; } } });
  const w = await einrichten(); if (!hilft) return; if (w !== true) return hilfeEnde(true);
  hBereit = true; hilft.lebenszeichen(true); zeige('hilfe'); hilfeStand(); erkennungAn();
}
function hilfeEnde(sagen) { const h = hilft; hilft = null; hBereit = false; if (h) h.ende(sagen); if (sagen) { einst.hilft = null; merken(); } ab = null; sLauf++; eLauf++; kameraAus(); startseite(); }
function hilfeStand() {
  if (!hilft) return; const da = hilft.da;
  hilft.kamera(hBereit && hilft.partner && hilft.partner.film && strom ? strom.getVideoTracks()[0] : null);   // Livebild nur, wenn es drüben gebraucht wird
  if ($('hilfe').hidden) return;
  $('hStand').textContent = !da ? 'Suche das Hauptgerät …' : kStatus === 'weg' ? 'Board nicht im Bild' : kStatus === 'verdeckt' ? 'Board verdeckt' : ab && ab.zieht ? 'Warte, bis alle Darts weg sind' : 'Zweite Kamera läuft ✓';
  $('hStand').className = 'hinweis' + (da ? '' : ' weg'); $('hInfo').textContent = hZahl ? `${hZahl} Würfe gesehen, zuletzt ${hLetzter}` : 'Handy so stehen lassen. Gespielt wird am anderen Gerät.';
}
function hilfeWurf(d) { hZahl++; hLetzter = kurz(d.name); hilfeStand(); hilft.sende({ t: 'kam', nr: Netz.zufall(8), was: 'wurf', d: { x: d.x, y: d.y, linie: d.linie, guete: d.guete, geraten: d.geraten } }); }
$('hEnde').onclick = () => hilfeEnde(true);
$('zHelfen').onclick = () => { const c = Netz.liesCode($('zEingabe').value); $('zFehler').hidden = !!c; if (c) helfen(c); };
$('zEingabe').oninput = () => $('zFehler').hidden = true;
$('hilfeWeiter').onclick = () => einst.hilft && helfen(einst.hilft.code);

startseite();
{
  const h = location.hash, c = Netz.liesCode(h.replace(/^#(party|kamera)=/, 'party='));
  if (c && /^#(party|kamera)=/.test(h)) {
    history.replaceState(null, '', location.pathname + location.search);
    if (h.startsWith('#party=')) onlineSeite(c);
    else { einst.hilft = { code: c, zeit: Date.now() }; merken(); startseite(); }   // Die Kamera darf erst nach einem Tipp starten
  }
}
