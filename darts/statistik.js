'use strict';
/* Statistik: jedes Spiel wird mit allen Würfen auf diesem Gerät gespeichert (IndexedDB „darts“, Lager „spiele“), die Zahlen
   werden beim Öffnen daraus berechnet. So lassen sich später neue Auswertungen auch für alte Spiele machen.
   Spiel: { id, t, e, m, d, art, sieg, sp: [Name], mt, v: [[Spieler, Rest davor, überworfen, [[Feld*10+mal, x, y, Art]]]] }
   mt (nur bei Matches über mehrere Legs, ein Eintrag je Leg): { i: Match, n: Leg ab 0, l, s: Best of Legs/Sätze, w: wer damit das Match gewinnt oder -1 }
   Art: 0 Kamera, 1 von Hand, 2 Kamera unsicher, 3 Kamera, dann ausgebessert. */

/* ---------- Speicher ---------- */
let lager = null, spieleDa = new Map(), sBereit = null;
function oeffne() {
  return sBereit = sBereit || new Promise(ok => {
    let q; try { q = indexedDB.open('darts', 1); } catch (e) { return ok(); }
    q.onupgradeneeded = () => q.result.createObjectStore('spiele', { keyPath: 'id' });
    q.onerror = () => ok(); q.onsuccess = () => {
      lager = q.result; const a = lager.transaction('spiele').objectStore('spiele').getAll();
      a.onsuccess = () => { for (const g of a.result) if (!spieleDa.has(g.id)) spieleDa.set(g.id, g); ok(); }; a.onerror = () => ok();
    };
  });
}
const ablegen = (g, weg) => { if (weg) spieleDa.delete(g.id); else spieleDa.set(g.id, g); if (lager) try { const s = lager.transaction('spiele', 'readwrite').objectStore('spiele'); if (weg) s.delete(g.id); else s.put(g); } catch (e) { console.warn('Statistik', e); } };
const rund = v => v === undefined ? null : Math.round(v);
const packe = (i, rest, bust, W) => [i, rest, bust ? 1 : 0, W.map(w => [w.feld * 10 + w.mal, rund(w.x), rund(w.y), w.korr ? 3 : w.hand ? 1 : w.unsicher ? 2 : 0])];
// Nach jeder Änderung: das ganze Spiel neu ablegen. Undo und Korrekturen stimmen dadurch von selbst.
let mUhr = 0, mOffen = null, mId = '';
const mSofort = () => { clearTimeout(mUhr); const f = mOffen; mOffen = null; if (f) f(); };
addEventListener('pagehide', mSofort); document.addEventListener('visibilitychange', () => { if (document.hidden) mSofort(); });
function merkeSpiel() {
  const s = S; if (!s) return; if (mId !== s.id) mSofort(); mId = s.id; clearTimeout(mUhr); const mt = s.mt ? { i: s.mt.id, n: s.mt.nr, l: s.mt.l, s: s.mt.s, w: rechne().aus && nachLeg().ende ? s.dran : -1 } : null;
  mOffen = async () => {
    await oeffne(); if (S !== s && S && S.id === s.id) return;
    const v = [...(s.log || [])]; if (s.wurf.length) v.push(packe(s.dran, s.sp[s.dran].rest, s.bust, s.wurf));
    const alt = spieleDa.get(s.id); if (!v.length) { if (alt) ablegen(alt, true); return; }
    const aus = s.modus && s.wurf.length && !s.bust && s.sp[s.dran].rest === s.wurf.reduce((a, w) => a + w.punkte, 0);
    ablegen({ id: s.id, t: s.t || (alt ? alt.t : Date.now()), e: Date.now(), m: s.modus, d: s.doppel ? 1 : 0, art: netz ? 'online' : s.sp.length > 1 ? 'lokal' : 'solo', sieg: aus ? s.dran : -1, sp: s.sp.map(q => q.name), ...(mt ? { mt } : {}), v });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  };
  mUhr = setTimeout(mSofort, 400);
}

/* ---------- Rechnen ---------- */
const wPunkte = c => Math.floor(c / 10) * (c % 10), wName = c => { const f = Math.floor(c / 10), m = c % 10; return !f ? '0' : f === 25 ? m === 2 ? 'Bull' : '25' : ['', '', 'D', 'T'][m] + f; };
const T20 = [0, -103];
function auswerten(G, wer1) {
  const z = { spiele: 0, x01: 0, siege: 0, gegen: 0, mS: 0, mG: 0, fertig: 0, darts: 0, punkte: 0, pd: 0, f9p: 0, f9d: 0, b170p: 0, b170d: 0, weg170: [], aufn: 0, bust: 0, b60: 0, b100: 0, b140: 0, b180: 0, stufen: [0, 0, 0, 0, 0, 0, 0], hoch: 0, doppelV: 0, doppelT: 0, dop: {}, chancen: 0, chanceT: 0, checkouts: [], legs: [], legD: 0, dreifach: 0, scorD: 0, scorT: 0, nuller: 0, felder: {}, orte: [], pos: [[0, 0], [0, 0], [0, 0]], kam: 0, korr: 0, hand: 0, zeit: 0, tage: new Set(), stunden: {}, serie: 0, serieMax: 0, schnitte: [] };
  for (const g of G) {
    const ich = g.sp.findIndex(n => wer(n) === wer1); if (ich < 0) continue;
    const V = g.v.filter(v => v[0] === ich); if (!V.length) continue;
    z.spiele++; z.zeit += Math.min(3 * 36e5, g.e - g.t); z.tage.add(tagVon(g.t)); let p = 0, d = 0, nr = 0, weg = 0, drin = false;
    if (g.sp.length > 1 && g.sieg >= 0) { z.gegen++; if (g.sieg === ich) z.siege++; const w = g.mt ? g.mt.w : g.sieg; if (w >= 0) { z.mG++; if (w === ich) { z.mS++; z.serie++; z.serieMax = Math.max(z.serieMax, z.serie); } else z.serie = 0; } }
    for (const [, rest, bust, W] of V) {
      let r = rest, s = 0, chance = false; const aus = g.m && !bust && rest === W.reduce((a, w) => a + wPunkte(w[0]), 0);
      W.forEach(([c, x, y, art], i) => {
        const q = wPunkte(c); z.darts++; z.felder[c] = (z.felder[c] || 0) + 1; if (!c) z.nuller++; if (c % 10 === 3) z.dreifach++;
        z.pos[i][0] += q; z.pos[i][1]++; if (art === 1) z.hand++; else { z.kam++; if (art === 3) z.korr++; }
        if ((art === 0 || art === 2) && x !== null) z.orte.push([x, y, c]);
        if (!g.m || r > 170) { z.scorD++; if (c % 10 === 3) z.scorT++; }
        if (g.m && g.d && r > 1 && (r === 50 || (r <= 40 && r % 2 === 0))) { const k = r === 50 ? 25 : r / 2, t = r === q && c % 10 === 2; chance = true; z.doppelV++; z.dop[k] = z.dop[k] || [0, 0]; z.dop[k][0]++; if (t) { z.doppelT++; z.dop[k][1]++; } }
        r -= q; s += q;
      });
      const voll = W.length === 3, n = aus ? W.length : Math.max(W.length, bust ? 3 : 0); z.aufn++; if (bust) { z.bust++; s = 0; }
      if (chance) { z.chancen++; if (aus) z.chanceT++; }
      if (voll || aus || bust) { z.stufen[s >= 180 ? 6 : s >= 140 ? 5 : s >= 100 ? 4 : s >= 60 ? 3 : s >= 40 ? 2 : s >= 20 ? 1 : 0]++; if (s >= 180) z.b180++; else if (s >= 140) z.b140++; else if (s >= 100) z.b100++; else if (s >= 60) z.b60++; z.hoch = Math.max(z.hoch, s); }
      if (g.m) {
        p += s; d += n; if (nr < 3) { z.f9p += s; z.f9d += n; } if (rest > 170) { z.b170p += s; z.b170d += n; }
        if (!drin) { weg += n; if (rest - s <= 170) { drin = true; z.weg170.push(weg); } }
        if (aus) { z.fertig++; z.checkouts.push({ p: rest, W: W.map(w => wName(w[0])), t: g.t }); }
      }
      nr++;
    }
    if (g.m) { z.x01++; z.punkte += p; z.pd += d; if (d >= 9 || g.sieg === ich) z.schnitte.push({ a: p / d * 3, t: g.t, g }); if (g.sieg === ich) { z.legs.push({ m: g.m, d, a: p / d * 3, t: g.t }); z.legD += d; } const h = new Date(g.t).getHours(), k = h < 5 ? 3 : h < 12 ? 0 : h < 18 ? 1 : h < 22 ? 2 : 3; z.stunden[k] = z.stunden[k] || [0, 0]; z.stunden[k][0] += p; z.stunden[k][1] += d; }
  }
  const q = (a, b) => b ? a / b : null;
  z.avg = q(z.punkte * 3, z.pd); z.f9 = q(z.f9p * 3, z.f9d); z.b170 = q(z.b170p * 3, z.b170d); z.co = q(z.doppelT * 100, z.doppelV); z.cc = q(z.chanceT * 100, z.chancen); z.sq = q(z.siege * 100, z.gegen);
  z.tq = q(z.scorT * 100, z.scorD); z.nq = q(z.nuller * 100, z.darts); z.bq = q(z.bust * 100, z.aufn); z.dpl = q(z.legD, z.legs.length); z.ata = z.weg170.length ? z.weg170.reduce((a, b) => a + b) / z.weg170.length : null; z.t100 = q((z.b100 + z.b140 + z.b180) * 100, z.aufn);
  // Würfe rund um die Triple 20: wie weit liegen sie auseinander, und wohin ziehen sie
  const N = z.orte.filter(o => Math.hypot(o[0] - T20[0], o[1] - T20[1]) < 62); z.nT20 = N.length; z.streu = null;
  if (N.length >= 12) { const mx = N.reduce((a, o) => a + o[0], 0) / N.length, my = N.reduce((a, o) => a + o[1], 0) / N.length; z.zieh = [mx - T20[0], my - T20[1]]; z.streu = Math.sqrt(N.reduce((a, o) => a + (o[0] - mx) ** 2 + (o[1] - my) ** 2, 0) / N.length); }
  z.korrQ = z.kam >= 20 ? 100 - z.korr / z.kam * 100 : null;
  return z;
}
const tagVon = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const KW = ['Jan', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], kTag = t => { const d = new Date(t); return `${d.getDate()}. ${KW[d.getMonth()]}`; };
// Zeitachse: an wenigen Tagen Spiel für Spiel, sonst Tage, Wochen oder Monate
function abschnitte(G) {
  if (!G.length) return { art: '', A: [] }; const tage = new Set(G.map(g => tagVon(g.t))).size, spanne = (G[G.length - 1].t - G[0].t) / 864e5;
  const art = tage < 4 ? 'Spiel' : spanne <= 45 ? 'Tag' : spanne <= 300 ? 'Woche' : 'Monat', M = new Map();
  for (const g of art === 'Spiel' ? G.slice(-40) : G) {
    const d = new Date(g.t); d.setHours(12, 0, 0, 0); let k = g.id, n = `${kTag(g.t)}, ${String(new Date(g.t).getHours()).padStart(2, '0')}:${String(new Date(g.t).getMinutes()).padStart(2, '0')}`;
    if (art === 'Tag') { k = tagVon(g.t); n = kTag(g.t); } else if (art === 'Woche') { d.setDate(d.getDate() - (d.getDay() + 6) % 7); k = tagVon(d); n = 'Woche ab ' + kTag(d); } else if (art === 'Monat') { k = `${d.getFullYear()}-${d.getMonth()}`; n = `${KW[d.getMonth()]} ${d.getFullYear()}`; }
    if (!M.has(k)) M.set(k, { n, t: g.t, G: [] }); M.get(k).G.push(g);
  }
  return { art, A: [...M.values()] };
}

/* ---------- Seite ---------- */
const ZEIT = [[7, '7 T'], [30, '30 T'], [90, '90 T'], [365, 'Jahr'], [0, 'Alles']], TEIL = ['Überblick', 'Verlauf', 'Scoring', 'Finish', 'Präzision', 'Spiele'];
const f1 = v => v === null || v === undefined || !isFinite(v) ? '–' : v.toFixed(1).replace('.', ','), f0 = v => v === null || v === undefined || !isFinite(v) ? '–' : String(Math.round(v)), pz = v => v === null || v === undefined ? '–' : f0(v) + ' %';
// Größen für den Verlauf: [Name, Feld, Anzeige, weniger ist besser, Erklärung]
const GROESSEN = { avg: ['3-Dart-Average', f1, 0, 'Punkte pro Aufnahme (3 Darts)'], f9: ['First 9', f1, 0, 'Average der ersten 9 Darts, also reine Scoring-Stärke'], b170: ['Average bis 170', f1, 0, 'Average, solange noch kein Finish möglich ist'], co: ['Doppelquote', pz, 0, 'Getroffene Doppel pro Dart auf ein Doppel'], tq: ['Triple-Quote', pz, 0, 'Triples pro Dart beim Scoren'], t100: ['Aufnahmen ab 100', pz, 0, 'Anteil der Aufnahmen mit 100 oder mehr'], dpl: ['Darts pro Leg', f1, 1, 'Nur gewonnene Legs'], streu: ['Streuung um T20', v => v === null ? '–' : f0(v) + ' mm', 1, 'Wie weit deine Darts auf die Triple 20 auseinanderliegen'], nq: ['Nuller', pz, 1, 'Darts ohne Punkte'], darts: ['Geworfene Darts', f0, 0, 'Dein Trainingspensum'] };
let sTeil = 0, sZeit = 30, sWer = '', sGroesse = 'avg', sOffen = '';
const alleSpiele = () => [...spieleDa.values()].sort((a, b) => a.t - b.t);
async function statistikSeite() {
  zeige('statistik'); await oeffne(); if (!sWer) sWer = wer(einst.ich || '') || ''; zeichneStatistik();
}
function auswahl(box, liste, wert, setze) { box.innerHTML = ''; for (const [w, t] of liste) { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', w === wert); b.onclick = () => { setze(w); zeichneStatistik(); }; box.append(b); if (w === wert && box.scrollWidth > box.clientWidth) box.scrollLeft = b.offsetLeft - box.clientWidth / 2 + b.offsetWidth / 2; } }
function zeichneStatistik() {
  const A = alleSpiele(), N = new Map(); for (const g of A) for (const n of new Set(g.sp)) { const k = wer(n), q = N.get(k) || { n, z: 0 }; q.n = n; q.z++; N.set(k, q); }
  const S1 = [...N].sort((a, b) => b[1].z - a[1].z).slice(0, 12); if (!N.has(sWer) && S1[0]) sWer = S1[0][0];
  $('stWer').hidden = S1.length < 2; auswahl($('stWer'), S1.map(([k, q]) => [k, q.n]), sWer, w => sWer = w); auswahl($('stZeit'), ZEIT, sZeit, w => sZeit = w); auswahl($('stTeil'), TEIL.map((t, i) => [i, t]), sTeil, w => { sTeil = w; scrollTo(0, 0); });
  const M = A.filter(g => g.sp.some(n => wer(n) === sWer)), jetzt = Date.now(), ab = sZeit ? jetzt - sZeit * 864e5 : 0, G = M.filter(g => g.t >= ab); let vor = sZeit ? M.filter(g => g.t < ab && g.t >= ab - sZeit * 864e5) : [], neu = G, gegen = `den ${sZeit} Tagen davor`;
  if (!vor.length && G.length >= 6) { const k = Math.floor(G.length / 2); vor = G.slice(0, k); neu = G.slice(k); gegen = 'der ersten Hälfte des Zeitraums'; }
  const z = auswerten(G, sWer), a = vor.length ? auswerten(vor, sWer) : null, b = a ? auswerten(neu, sWer) : null, box = $('stInhalt');
  $('stZeit').hidden = $('stTeil').hidden = !M.length;
  if (!M.length) { box.innerHTML = '<div class="stLeer"><b>Noch keine Würfe</b><p>Spiel ein Leg, dann stehen hier deine Zahlen. Jeder Wurf wird ab jetzt mitgezählt.</p></div>'; return; }
  if (!G.length) { box.innerHTML = '<div class="stLeer"><b>In diesem Zeitraum nichts gespielt</b><p>Wähl oben einen längeren Zeitraum.</p></div>'; return; }
  const c = { z, a, b, G, M, gegen }; box.innerHTML = [ueberblick, verlaufT, scoring, finish, praezision, spielliste][sTeil](c); nachher(c);
}
// Veränderung gegenüber dem Zeitraum davor: Pfeil und Wort, nicht nur Farbe
function delta(c, k) {
  if (!c.a || c.a[k] === null || c.b[k] === null || c.a[k] === undefined) return ''; const d = c.b[k] - c.a[k], g = GROESSEN[k], t = g[1](Math.abs(d)); if (/^0(,0)?( |$)/.test(t)) return '<i class="gleich">= gleich</i>';
  return `<i class="${(d > 0) !== !!g[2] ? 'gut' : 'schlecht'}">${d > 0 ? '▲' : '▼'} ${t}</i>`;
}
const kachel = (c, k, gross) => `<button class="stK${gross ? ' gross' : ''}" data-g="${k}"><small>${GROESSEN[k][0]}</small><b>${GROESSEN[k][1](c.z[k])}</b>${delta(c, k)}</button>`;
const zahl = (n, v, u = '') => `<div class="stK"><small>${n}</small><b>${v}</b>${u ? `<i class="gleich">${u}</i>` : ''}</div>`;
const karte = (t, i, u = '') => `<section class="stKarte"><h3>${t}</h3>${u ? `<p class="stU">${u}</p>` : ''}${i}</section>`;
function balken(R, zeig = f0) { const m = Math.max(1e-9, ...R.map(r => r[1])); return `<div class="stB">${R.map(([n, v, u]) => `<div><span>${n}</span><div><i style="width:${v / m * 100}%"></i></div><b>${u !== undefined ? u : zeig(v)}</b></div>`).join('')}</div>`; }
function auffaellig(c) {
  const { z } = c, L = []; const D = Object.entries(z.dop).filter(([, v]) => v[0] >= 8).map(([k, v]) => [+k === 25 ? 'Bull' : 'D' + k, v[1] / v[0] * 100]).sort((a, b) => b[1] - a[1]);
  if (z.zieh && Math.hypot(...z.zieh) > 6) { const [x, y] = z.zieh, w = [Math.abs(y) > 4 ? `${f0(Math.abs(y))} mm zu ${y > 0 ? 'tief' : 'hoch'}` : '', Math.abs(x) > 4 ? `${f0(Math.abs(x))} mm zu weit ${x > 0 ? 'rechts' : 'links'}` : ''].filter(Boolean); if (w.length) L.push(`Auf die Triple 20 wirfst du im Schnitt <b>${w.join(' und ')}</b>.`); }
  if (D.length > 1) L.push(`Dein bestes Doppel ist <b>${D[0][0]}</b> (${pz(D[0][1])}), am schwersten fällt dir <b>${D[D.length - 1][0]}</b> (${pz(D[D.length - 1][1])}).`);
  if (z.f9 && z.avg && z.x01 >= 4) { if (z.f9 - z.avg > 8) L.push(`Du startest stark (First 9: <b>${f1(z.f9)}</b>) und verlierst hinten Punkte. Doppel üben bringt dir am meisten.`); else if (z.avg - z.f9 > 3) L.push(`Du kommst erst langsam rein: First 9 nur <b>${f1(z.f9)}</b>. Wirf dich vor dem Spiel ein.`); }
  const P = z.pos.map(p => p[1] >= 15 ? p[0] / p[1] : null); if (P.every(v => v !== null)) { const i = P.indexOf(Math.min(...P)), m = Math.max(...P); if (m - P[i] > 2.5) L.push(`Dein <b>${i + 1}. Dart</b> ist der schwächste: ${f1(P[i])} Punkte statt ${f1(m)} beim besten.`); }
  const T = Object.entries(z.stunden).filter(([, v]) => v[1] >= 60).map(([k, v]) => [['vormittags', 'nachmittags', 'abends', 'nachts'][k], v[0] / v[1] * 3]).sort((a, b) => b[1] - a[1]); if (T.length > 1 && T[0][1] - T[T.length - 1][1] > 2) L.push(`Am besten spielst du <b>${T[0][0]}</b> (${f1(T[0][1])}), am schlechtesten ${T[T.length - 1][0]} (${f1(T[T.length - 1][1])}).`);
  return L;
}
function ueberblick(c) {
  const { z } = c, L = auffaellig(c), best = z.schnitte.length ? z.schnitte.reduce((a, b) => b.a > a.a ? b : a) : null, co = z.checkouts.length ? z.checkouts.reduce((a, b) => b.p > a.p ? b : a) : null, leg = m => { const l = z.legs.filter(q => q.m === m); return l.length ? l.reduce((a, b) => b.d < a.d ? b : a) : null; }, l5 = leg(501), l3 = leg(301);
  return `<div class="stG">${kachel(c, 'avg', 1)}${kachel(c, 'f9')}${kachel(c, 'co')}${kachel(c, 'tq')}${kachel(c, 'dpl')}</div>${c.a ? `<p class="stU mitte">Pfeile: Vergleich mit ${c.gegen}. Tipp auf eine Zahl für den Verlauf.</p>` : ''}` +
    karte('Average im Verlauf', '<div class="stV" data-k="avg"></div>') + (L.length ? karte('Das fällt auf', `<ul class="stL">${L.map(t => `<li>${t}</li>`).join('')}</ul>`) : '') +
    karte('Rekorde', `<div class="stG">${zahl('Bestes Spiel', best ? f1(best.a) : '–', best ? kTag(best.t) : '')}${zahl('Höchstes Finish', co ? co.p : '–', co ? co.W.join(' ') : '')}${zahl('Höchste Aufnahme', z.hoch || '–')}${zahl('180er', z.b180)}${l5 || !l3 ? zahl('Kürzestes Leg 501', l5 ? l5.d + ' Darts' : '–', l5 ? kTag(l5.t) : '') : ''}${l3 ? zahl('Kürzestes Leg 301', l3.d + ' Darts', kTag(l3.t)) : ''}</div>`) +
    karte('Aktivität', `<div class="stG">${zahl('Legs', z.x01)}${z.spiele > z.x01 ? zahl('Trainings', z.spiele - z.x01) : ''}${zahl('Darts', z.darts)}${zahl('Spieltage', z.tage.size)}${zahl('Spielzeit', z.zeit < 36e5 ? f0(z.zeit / 6e4) + ' min' : f1(z.zeit / 36e5) + ' h')}${z.gegen ? zahl('Matches gewonnen', `${z.mS} von ${z.mG}`, z.mG ? pz(z.mS / z.mG * 100) : '') + zahl('Legs gewonnen', `${z.siege} von ${z.gegen}`, pz(z.sq)) + zahl('Längste Siegesserie', z.serieMax, 'Matches') : ''}${zahl('Zum Board gelaufen', f1(z.aufn * 4.74 / 1000) + ' km', 'hin und zurück')}</div>`);
}
function verlaufT() {
  const g = GROESSEN[sGroesse];
  return `<div class="stWahl" id="stGroesse">${Object.entries(GROESSEN).map(([k, v]) => `<button data-k="${k}" aria-pressed="${k === sGroesse}">${v[0]}</button>`).join('')}</div>` + karte(g[0], `<div class="stV hoch" data-k="${sGroesse}"></div>`, g[3] + (g[2] ? '. Weniger ist besser.' : '.')) + '<details class="stKarte"><summary>Als Tabelle</summary><div id="stTabelle"></div></details>';
}
function scoring(c) {
  const { z } = c, A = ['0–19', '20–39', '40–59', '60–99', '100–139', '140–179', '180'], F = {}; for (const [k, n] of Object.entries(z.felder)) { const f = Math.floor(k / 10); F[f] = F[f] || [0, 0]; F[f][0] += n; if (k % 10 === 3) F[f][1] += n; }
  const top = Object.entries(F).filter(([f]) => +f).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8);
  return `<div class="stG">${kachel(c, 'avg')}${kachel(c, 'f9')}${kachel(c, 'b170')}${kachel(c, 'tq')}${kachel(c, 't100')}${zahl('Darts bis 170 Rest', f1(z.ata), 'bis ein Finish möglich ist')}</div>` +
    karte('Deine Aufnahmen', balken(A.map((n, i) => [n, z.stufen[i]])), `Punkte mit 3 Darts, ${z.aufn} Aufnahmen`) + karte('Starke Aufnahmen', `<div class="stG">${zahl('60+', z.b60)}${zahl('100+', z.b100)}${zahl('140+', z.b140)}${zahl('180', z.b180)}</div>`) +
    karte('Dart 1, 2 und 3', balken(z.pos.map((p, i) => [`Dart ${i + 1}`, p[1] ? p[0] / p[1] : 0]), f1), 'Punkte pro Dart, je nach Reihenfolge') +
    karte('Wo deine Darts landen', balken(top.map(([f, v]) => [+f === 25 ? 'Bull' : f, v[0], `${v[0]}${v[1] ? ` · ${v[1]}× T` : ''}`])), 'Die häufigsten Felder, dahinter wie oft Triple');
}
function finish(c) {
  const { z } = c, D = Object.entries(z.dop).map(([k, v]) => [+k, ...v]).sort((a, b) => b[1] - a[1]), C = [...z.checkouts].sort((a, b) => b.p - a.p).slice(0, 8);
  return `<div class="stG">${kachel(c, 'co', 1)}${zahl('Chancen genutzt', pz(z.cc), `${z.chanceT} von ${z.chancen} Aufnahmen`)}${kachel(c, 'dpl')}${zahl('Überworfen', pz(z.bq), `${z.bust}×`)}${zahl('Legs beendet', z.fertig)}</div>` +
    karte('Deine Doppel', D.length ? balken(D.map(([k, v, t]) => [k === 25 ? 'Bull' : 'D' + k, t / v * 100, `${f0(t / v * 100)} % · ${t}/${v}`])) : '<p class="stU">Noch kein Dart auf ein Doppel.</p>', 'Trefferquote, dahinter Treffer und Versuche. Gezählt wird jeder Dart, wenn genau ein Doppel fehlt.') +
    karte('Höchste Finishes', C.length ? `<div class="stT">${C.map(q => `<div><b>${q.p}</b><span>${q.W.join(' · ')}</span><small>${kTag(q.t)}</small></div>`).join('')}</div>` : '<p class="stU">Noch kein Leg beendet.</p>');
}
function praezision(c) {
  const { z } = c, x = z.zieh;
  return `<div class="stG">${kachel(c, 'streu')}${kachel(c, 'tq')}${kachel(c, 'nq')}${z.korrQ !== null ? zahl('Kamera lag richtig', pz(z.korrQ), `${z.korr} von ${z.kam} ausgebessert`) : ''}</div>` +
    karte('Trefferbild', z.orte.length ? '<div id="stBild"></div>' : '<p class="stU">Dafür braucht es Würfe mit der Kamera.</p>', z.orte.length ? `${z.orte.length} Darts. Je heller, desto öfter.` : '') +
    karte('Rund um die Triple 20', x ? `<div class="stG">${zahl('Höhe', `${f0(Math.abs(x[1]))} mm`, x[1] > 0 ? 'zu tief' : 'zu hoch')}${zahl('Seite', `${f0(Math.abs(x[0]))} mm`, x[0] > 0 ? 'zu weit rechts' : 'zu weit links')}${zahl('Streuung', f0(z.streu) + ' mm', `${z.nT20} Darts`)}</div>` : `<p class="stU">Noch zu wenige Darts bei der 20 (${z.nT20} von 12).</p>`, 'Die Mitte deiner Darts im Vergleich zur Mitte der Triple 20. Die Triple ist nur 8 mm hoch.');
}
function spielliste(c) {
  return `<div class="stS">${[...c.G].reverse().slice(0, 100).map(g => { const q = auswerten([g], sWer), ich = g.sp.findIndex(n => wer(n) === sWer), s = g.sieg < 0 ? g.m ? 'offen' : '' : g.sp.length < 2 ? 'fertig' : g.sieg === ich ? 'gewonnen' : 'verloren'; return `<div class="stKarte"><button data-s="${g.id}"><span><b>${g.m || 'Training'}</b> ${g.sp.length > 1 ? 'gegen ' + sicher(g.sp.filter((n, i) => i !== ich).join(', ')) : ''}</span><span>${s}</span><small>${kTag(g.t)}${g.mt ? `, Leg ${g.mt.n + 1} ${g.mt.s ? 'im Satz-Match' : 'von Best of ' + g.mt.l}${g.mt.w >= 0 ? `, Match ${g.mt.w === ich ? 'gewonnen' : 'verloren'}` : ''}` : ''}, ${q.darts} Darts</small><b>${g.m ? 'Ø ' + f1(q.avg) : 'Ø ' + f1(q.darts ? q.pos.reduce((a, p) => a + p[0], 0) / q.darts * 3 : null)}</b></button>${sOffen === g.id ? `<div class="stT">${g.v.map(v => `<div><b>${v[2] ? 'Bust' : v[3].reduce((a, w) => a + wPunkte(w[0]), 0)}</b><span>${g.sp.length > 1 ? sicher(g.sp[v[0]]) + ': ' : ''}${v[3].map(w => wName(w[0])).join(' · ')}</span><small>${g.m ? 'von ' + v[1] : ''}</small></div>`).join('')}</div><button class="leise" data-w="${g.id}">Spiel aus der Statistik löschen</button>` : ''}</div>`; }).join('')}</div>`;
}

/* ---------- Diagramme ---------- */
function linie(el, P, zeig, weniger) {       // P: [{ n, v }], eine Linie mit Antippen
  const Q = P.filter(p => p.v !== null && p.v !== undefined && isFinite(p.v)); if (!Q.length) { el.innerHTML = '<p class="stU">Dafür gibt es in diesem Zeitraum noch keine Werte.</p>'; return; }
  const W = Math.max(280, el.clientWidth), H = el.classList.contains('hoch') ? 260 : 170, l = 40, r = 14, o = 14, u = 26; let a = Math.min(...Q.map(p => p.v)), b = Math.max(...Q.map(p => p.v)); const sp = Math.max(b - a, Math.abs(b) * .08, 1); a = Math.max(0, a - sp * .15); b += sp * .15;
  const s0 = (b - a) / 3, e = 10 ** Math.floor(Math.log10(s0)), st = [1, 2, 5, 10].map(k => k * e).find(k => k >= s0), X = i => Q.length < 2 ? (l + W - r) / 2 : l + i / (Q.length - 1) * (W - l - r), Y = v => o + (b - v) / (b - a) * (H - o - u), T = []; for (let v = Math.ceil(a / st) * st; v <= b; v += st) T.push(v);
  // Trend: gleitendes Mittel, damit ein schlechter Tag nicht gleich nach Absturz aussieht
  const n = Math.max(2, Math.round(Q.length / 5)), M = Q.map((p, i) => { const k = Q.slice(Math.max(0, i - n + 1), i + 1); return k.reduce((x, y) => x + y.v, 0) / k.length; }), pf = V => V.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), trend = Q.length >= 6;
  const txt = v => st < 1 ? v.toFixed(1).replace('.', ',') : Math.round(v);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf von ${zeig(Q[0].v)} bis ${zeig(Q[Q.length - 1].v)}">${T.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" class="gi"/><text x="${l - 8}" y="${Y(v)}" text-anchor="end" dominant-baseline="central">${txt(v)}</text>`).join('')}<path d="${pf(Q.map(p => p.v))}" class="${trend ? 'neben' : 'haupt1'}"/>${trend ? `<path d="${pf(M)}" class="haupt1"/>` : ''}${Q.length <= 45 ? Q.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="4"/>`).join('') : ''}<text x="${l}" y="${H - 6}">${Q[0].n.replace('Woche ab ', '')}</text>${Q.length > 1 ? `<text x="${W - r}" y="${H - 6}" text-anchor="end">${Q[Q.length - 1].n.replace('Woche ab ', '')}</text>` : ''}<line class="zeiger" y1="${o}" y2="${H - u}" hidden/></svg><div class="stTip" role="status">${trend ? '<i></i>Trend' : ''}${weniger ? (trend ? ', ' : '') + 'weniger ist besser' : ''}</div>`;
  const tip = el.querySelector('.stTip'), ze = el.querySelector('.zeiger'), zeigBei = ev => { const R = el.getBoundingClientRect(), x = (ev.clientX - R.left) / R.width * W, i = Math.max(0, Math.min(Q.length - 1, Q.length < 2 ? 0 : Math.round((x - l) / (W - l - r) * (Q.length - 1)))); ze.removeAttribute('hidden'); ze.setAttribute('x1', X(i)); ze.setAttribute('x2', X(i)); tip.textContent = `${Q[i].n}: ${zeig(Q[i].v)}`; };
  el.onpointerdown = el.onpointermove = zeigBei;
}
function trefferbild(el, O) {                  // Dichte der Treffer über der Scheibe
  el.innerHTML = `<svg viewBox="-224 -224 448 448">${grund}</svg><canvas width="224" height="224" role="img" aria-label="Trefferbild"></canvas>`;
  const D = new Float32Array(224 * 224), s = 3.6, k = 11; for (const [x, y] of O) { const X = (x + 224) / 2, Y = (y + 224) / 2; for (let j = Math.max(0, Math.floor(Y - k)); j <= Math.min(223, Y + k); j++) for (let i = Math.max(0, Math.floor(X - k)); i <= Math.min(223, X + k); i++) D[j * 224 + i] += Math.exp(-((i - X) ** 2 + (j - Y) ** 2) / (2 * s * s)); }
  const m = Math.max(1, ...[D.reduce((a, b) => Math.max(a, b), 0)]), g = el.querySelector('canvas').getContext('2d'), B = g.createImageData(224, 224); for (let i = 0; i < D.length; i++) { const v = Math.sqrt(D[i] / m); B.data[i * 4] = 25 + 205 * Math.max(0, v - .6) / .4; B.data[i * 4 + 1] = 230; B.data[i * 4 + 2] = 214; B.data[i * 4 + 3] = v < .12 ? 0 : Math.min(235, v * 260); } g.putImageData(B, 0, 0);
}
function nachher(c) {
  const box = $('stInhalt'), { A, art } = abschnitte(c.G), W = k => A.map(x => ({ n: x.n, v: auswerten(x.G, sWer)[k] }));
  for (const el of box.querySelectorAll('.stV')) { const g = GROESSEN[el.dataset.k]; linie(el, W(el.dataset.k), g[1], g[2]); }
  const t = $('stTabelle'); if (t) t.innerHTML = `<table><tr><th>${art}</th><th>${GROESSEN[sGroesse][0]}</th></tr>${W(sGroesse).reverse().map(p => `<tr><td>${p.n}</td><td>${GROESSEN[sGroesse][1](p.v)}</td></tr>`).join('')}</table>`;
  for (const b of box.querySelectorAll('[data-g]')) b.onclick = () => { sGroesse = b.dataset.g; sTeil = 1; zeichneStatistik(); scrollTo(0, 0); };
  for (const b of box.querySelectorAll('#stGroesse button')) b.onclick = () => { sGroesse = b.dataset.k; zeichneStatistik(); };
  for (const b of box.querySelectorAll('[data-s]')) b.onclick = () => { sOffen = sOffen === b.dataset.s ? '' : b.dataset.s; zeichneStatistik(); };
  for (const b of box.querySelectorAll('[data-w]')) b.onclick = () => { if (confirm('Dieses Spiel endgültig löschen?')) { ablegen({ id: b.dataset.w }, true); zeichneStatistik(); } };
  if ($('stBild')) trefferbild($('stBild'), c.z.orte);
}

/* ---------- Sichern und Laden ---------- */
$('stSichern').onclick = async () => {
  const f = new File([JSON.stringify({ app: 'darts', version: 1, spiele: alleSpiele() })], `darts-statistik-${tagVon(Date.now())}.json`, { type: 'application/json' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
};
$('stLaden').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; let n = 0;
  try { const d = JSON.parse(await f.text()); if (d.app !== 'darts' || !Array.isArray(d.spiele)) throw 0; for (const g of d.spiele) if (g && typeof g.id === 'string' && Number.isFinite(g.t) && Array.isArray(g.sp) && g.sp.every(q => typeof q === 'string') && Array.isArray(g.v) && g.v.every(v => Array.isArray(v) && Array.isArray(v[3]) && v[3].length < 4 && v.slice(0, 2).every(Number.isFinite) && v[3].every(w => Array.isArray(w) && Number.isFinite(w[0]))) && !spieleDa.has(g.id)) { ablegen({ id: g.id, t: g.t, e: +g.e || g.t, m: +g.m || 0, d: g.d ? 1 : 0, art: String(g.art), sieg: Number.isInteger(g.sieg) ? g.sieg : -1, sp: g.sp, ...(g.mt && typeof g.mt.i === 'string' && [g.mt.n, g.mt.l, g.mt.s, g.mt.w].every(Number.isInteger) ? { mt: { i: g.mt.i, n: g.mt.n, l: g.mt.l, s: g.mt.s, w: g.mt.w } } : {}), v: g.v }); n++; } alert(n ? `${n} Spiele geladen` : 'Diese Spiele sind alle schon da'); } catch (x) { alert('Das ist keine Statistik-Datei aus dieser App.'); }
  zeichneStatistik();
};
for (const b of document.querySelectorAll('#reiter button')) b.onclick = () => b.dataset.r === 'statistik' ? statistikSeite() : startseite();
oeffne();
