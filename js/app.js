// Eingabe, Ablauf, Speichern und die Blätter (Pause, Ende, Stufen, Orden, Hilfe).
import { K, neueRunde, ziele, schiesse, schritt, ruht, setze } from './regeln.js';
import { lade, sichere, neuerStand } from './speicher.js';
import { STUFEN, ORDEN, RAENGE, rang, pruefeOrden, zielzeile } from './fortschritt.js';
import { erzeuge } from './bild.js';
import * as ton from './ton.js';
import { NAMEN } from './gaeste.js';

const $ = id => document.getElementById(id);
const zahl = n => Math.round(n).toLocaleString('de-DE');
const bildVon = s => `bilder/glas-${String(s).padStart(2, '0')}.webp`;
const feld = $('feld'), zeichner = erzeuge(feld);

let stand = lade(), z = stand.runde ?? null;
let pausiert = true, blatt = null, zurueck = null, zieht = false, zeiger = null, wunsch = false;
let neuerBest = false, rest = 0, letzte = 0, letztesSichern = 0, warRuhig = true, letzteWarnung = 0, endeGezeigt = false;
const ev = [], tasten = new Set(), fehlerZeiten = []; let tipp = { nr: -1, x: 0, y: 0, t: 0 }, sperre = 0;   // sperre: der Klick, der dem Tippen auf einen Gast folgt, soll nicht gleich einen Schalter im neuen Blatt treffen
const bilder = new Float32Array(600), arbeit = new Float32Array(600); let bildNr = 0, echtZuletzt = 0, mittel = 16.7, langsamSeit = 0, schnellSeit = 0;
const ruhigMQ = matchMedia('(prefers-reduced-motion: reduce)');
zeichner.ruhig = ruhigMQ.matches; ruhigMQ.addEventListener?.('change', e => { zeichner.ruhig = e.matches; });
ton.schalte(stand.ton); zeichner.namen = stand.namen;

// ---------- Speichern ----------
function merke() { stand.runde = z; letztesSichern = performance.now(); return sichere(stand); }

// ---------- Anzeige ----------
let gezeigt = { punkte: -1, naechstes: 0, hoechste: 0, ziel: '', best: -1, orden: -1 };
function zeigeStand(sofort) {
  zeigeBestellung(sofort);
  if (z.punkte !== gezeigt.punkte) {
    const p = $('punkte'); p.textContent = zahl(z.punkte);
    if (!sofort && gezeigt.punkte >= 0) { p.classList.remove('neu'); void p.offsetWidth; p.classList.add('neu'); }
    gezeigt.punkte = z.punkte;
    const zl = zielzeile(z.punkte, stand.best), e = $('zielzeile');
    if (zl.text !== gezeigt.ziel) { e.textContent = zl.text; e.classList.toggle('best', zl.best); gezeigt.ziel = zl.text; }
  }
  if (z.naechstes !== gezeigt.naechstes) { const i = $('naechstes'); i.src = bildVon(z.naechstes); i.alt = STUFEN[z.naechstes]; i.classList.remove('neu'); void i.offsetWidth; i.classList.add('neu'); gezeigt.naechstes = z.naechstes; }
  const hoch = Math.max(K.GEWICHT.length - 1, z.hoechste);
  if (hoch !== gezeigt.hoechste) {
    gezeigt.hoechste = hoch;
    for (const li of document.querySelectorAll('[data-stufe]')) li.classList.toggle('da', +li.dataset.stufe <= hoch);
  }
  const no = Object.keys(stand.orden).length;
  if (stand.best !== gezeigt.best || no !== gezeigt.orden) {
    gezeigt.best = stand.best; gezeigt.orden = no;
    $('seite-links').innerHTML = `<p><strong>${rang(stand.best)[1]}</strong>Rang</p><p><strong>${zahl(stand.best)}</strong>Bestwert</p><p><strong>${no} von ${ORDEN.length}</strong>Orden</p>`;
  }
}
// ---------- Bestellung ----------
const haken = '<svg class="haken" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5"/></svg>';
let zettel = '-', geduldZuletzt = 1; const fluege = new Set();
function zeigeBestellung(sofort) {
  const b = z.bestellung, e = $('bestellung'), schluessel = b?.drinks.length ? b.nr + ':' + b.drinks.map(d => d.s) : '';
  if (schluessel !== zettel) {
    zettel = schluessel; e.hidden = !schluessel; e.classList.remove('raus', 'rein');
    if (schluessel) {
      e.innerHTML = b.drinks.map(d => `<div class="drink${d.fertig ? ' fertig' : ''}"><img src="${bildVon(d.s)}" alt="">${haken}<div><strong>${STUFEN[d.s]}</strong><small>+${zahl(K.TRINKGELD[d.s])}</small></div></div>`).join('') + '<i class="geduld"><b></b></i>';
      if (!sofort) { void e.offsetWidth; e.classList.add('rein'); }
    }
  }
  if (b?.warte > 0 && b.warte < .3 && schluessel) e.classList.add('raus');
  // Geduld des Gastes: der Balken läuft ab, im letzten Viertel in der Warnfarbe
  if (schluessel && b.voll > 0) { const teil = b.drinks.every(d => d.fertig) ? geduldZuletzt : Math.max(0, b.geduld / b.voll); geduldZuletzt = teil; e.lastElementChild.firstElementChild.style.transform = `scaleX(${teil.toFixed(3)})`; e.classList.toggle('knapp', teil < .25); }
}
const hakeAb = i => { $('bestellung').children[i]?.classList.add('fertig'); };
// Das fertige Glas fliegt von der Theke auf den Zettel
function fliege(e) {
  const nr = zettel, ziel = $('bestellung').children[e.platz]?.firstElementChild;
  if (!ziel || zeichner.ruhig || !ziel.animate) return hakeAb(e.platz);
  const p = zeichner.punkt(e.x, e.y), q = zeichner.punkt(e.x + K.RADIUS[e.s], e.y), r = ziel.getBoundingClientRect(), gross = Math.max(1, (q.x - p.x) * 2.7 / r.width);
  const bild = new Image(); bild.src = ziel.src; bild.alt = ''; bild.className = 'flug'; bild.style.width = r.width + 'px'; bild.style.height = r.height + 'px'; bild.style.objectFit = 'contain';
  const ort = (x, y, s) => `translate(${x - r.width * s / 2}px, ${y - r.height * s / 2}px) scale(${s})`, x1 = r.left + r.width / 2, y1 = r.top + r.height / 2, y0 = p.y - r.height * gross * .22;
  document.body.append(bild); fluege.add(bild);
  const a = bild.animate([{ transform: ort(p.x, y0, gross) }, { transform: ort((p.x * .55 + x1 * .45), Math.min(y0, y1) + Math.abs(y0 - y1) * .3, (gross + 1) / 2), offset: .55 }, { transform: ort(x1, y1, 1) }], { duration: 460, easing: 'cubic-bezier(.45, 0, .3, 1)' });
  const da = () => { if (!fluege.delete(bild)) return; bild.remove(); if (nr === zettel) hakeAb(e.platz); };
  a.onfinish = da; a.oncancel = da; setTimeout(da, 900);
}
function leereBestellung() { for (const b of fluege) b.remove(); fluege.clear(); zettel = '-'; }

function baueLeisten() {
  $('stufenleiste').innerHTML = STUFEN.slice(1).map((n, i) => `<li data-stufe="${i + 1}"><img src="${bildVon(i + 1)}" alt="${n}" title="${n}"></li>`).join('');
  $('seite-rechts').innerHTML = `<ol class="liste">${STUFEN.slice(1).map((n, i) => `<li data-stufe="${i + 1}"><img src="${bildVon(i + 1)}" alt=""><span>${n}</span></li>`).join('')}</ol>`;
}
function passe() {
  const r = $('platz').getBoundingClientRect();
  zeichner.passe(r, innerWidth, innerHeight, devicePixelRatio);
}

// ---------- Blätter ----------
const knopf = (tat, text, haupt) => `<button type="button" class="knopf${haupt ? ' haupt' : ''}" data-tat="${tat}">${text}</button>`;
const ordenBild = (id, name, hat) => `<figure${hat ? '' : ' style="opacity:.3;filter:grayscale(1)"'}><img src="bilder/orden.webp" alt="" width="56" height="56">${name}</figure>`;
const INHALT = {
  hilfe: () => `<h1 id="blatt-titel" tabindex="-1">Letzte Runde</h1>
    <ol class="schritte"><li>Zieh das Glas nach links oder rechts und lass los: Es rutscht die Theke hinauf.</li><li>Zwei gleiche Gläser, die sich berühren, werden zum nächstgrößeren.</li><li>Oben steht, was gerade bestellt ist. Ist das Getränk fertig, geht es sofort raus und bringt Trinkgeld.</li><li>Der Balken darunter ist die Geduld des Gastes. Läuft er ab, geht der Gast und die weiße Linie rückt vor. Jede fertige Bestellung holt sie ein Stück zurück.</li><li>Bleibt ein Glas über der weißen Linie stehen, ist Schluss.</li></ol>
    <div class="knoepfe">${knopf('weiter', z && z.schuesse ? 'Weiter' : 'Los', true)}</div>`,
  pause: () => `<h1 id="blatt-titel" tabindex="-1">Pause</h1><p>${zahl(z.punkte)} Punkte, Bestwert ${zahl(Math.max(stand.best, z.punkte))}</p>
    <div class="knoepfe">${knopf('weiter', 'Weiter', true)}${knopf('frage', 'Neue Runde')}
    <div class="reihe">${knopf('stufen', 'Stufen')}${knopf('orden', 'Orden')}</div><div class="reihe">${knopf('ton', stand.ton ? 'Ton aus' : 'Ton an')}${knopf('hilfe', 'Hilfe')}</div></div>`,
  frage: () => `<h1 id="blatt-titel" tabindex="-1">Neue Runde beginnen?</h1><p>Die laufende Runde mit ${zahl(z.punkte)} Punkten endet. Bestwert und Orden bleiben.</p>
    <div class="knoepfe">${knopf('neu', 'Neue Runde', true)}${knopf('zurueck', 'Zurück')}</div>`,
  ende: () => {
    const neuBest = neuerBest, o = stand.ordenRunde;
    return `<h1 id="blatt-titel" tabindex="-1">Feierabend</h1><p class="gross">${zahl(z.punkte)}</p>
    <p class="${neuBest ? 'signal' : ''}">${neuBest ? 'Neuer Bestwert' : 'Bestwert ' + zahl(stand.best)}, Rang ${rang(stand.best)[1]}</p>
    ${z.serviert ? `<p>${zahl(z.serviert)} ${z.serviert === 1 ? 'bestelltes Getränk' : 'bestellte Getränke'} serviert</p>` : ''}
    ${o.length ? `<div class="orden-reihe">${o.map(id => ordenBild(id, ORDEN.find(x => x[0] === id)?.[1] ?? '', true)).join('')}</div>` : ''}
    <div class="knoepfe">${knopf('neu', 'Nochmal', true)}<div class="reihe">${knopf('stufen', 'Stufen')}${knopf('orden', 'Orden')}</div></div>`;
  },
  stufen: () => `<h1 id="blatt-titel" tabindex="-1">Die zehn Stufen</h1><ol class="liste">${STUFEN.slice(1).map((n, i) => `<li><img src="${bildVon(i + 1)}" alt=""><span><strong>${n}</strong><small>Stufe ${i + 1}</small></span><span class="wert">${i ? zahl(K.PUNKTE[i + 1]) : ''}</span></li>`).join('')}</ol>
    <p>Kette: je Schritt 25 % mehr, höchstens doppelt.</p><div class="knoepfe unten">${knopf('zurueck', 'Zurück', true)}</div>`,
  orden: () => { const nr = RAENGE.find(r => r[0] > stand.best); return `<h1 id="blatt-titel" tabindex="-1">Orden</h1><p>Dein Rang: ${rang(stand.best)[1]}.${nr ? ` ${nr[1]} wirst du ab ${zahl(nr[0])} Punkten.` : ''}</p><p>${stand.zehner} ${stand.zehner === 1 ? 'Bowle' : 'Bowlen'} bisher gemixt.</p>
    <ol class="liste">${ORDEN.map(([id, n, was]) => `<li class="${stand.orden[id] ? '' : 'zu'}"><img src="bilder/orden.webp" alt="${stand.orden[id] ? 'erreicht' : 'offen'}"><span><strong>${n}</strong><small>${was}</small></span></li>`).join('')}</ol>
    <div class="knoepfe unten">${knopf('zurueck', 'Zurück', true)}</div>`; },
  gaeste: () => `<h1 id="blatt-titel" tabindex="-1">Die Gäste</h1><p>Wer soll sein Namensschild tragen?</p>
    <div class="schalter">${NAMEN.map((n, i) => `<button type="button" role="switch" aria-checked="${!!stand.namen[i]}" data-tat="name${i}"><span>${n}</span><i></i></button>`).join('')}</div>
    <div class="knoepfe">${knopf('weiter', 'Fertig', true)}</div>`,
  fehler: () => `<h1 id="blatt-titel" tabindex="-1">Kurz gestolpert</h1><p>Der letzte gespeicherte Stand ist wieder da.</p><div class="knoepfe">${knopf('weiter', 'Weiter', true)}${knopf('neu', 'Neue Runde')}</div>`,
};
function zeige(art) {
  if (blatt && art !== blatt && ['stufen', 'orden', 'frage', 'hilfe'].includes(art) && !['stufen', 'orden', 'frage'].includes(blatt)) zurueck = blatt;
  blatt = art; pausiert = true; zieht = false; zeiger = null; tasten.clear(); feld.classList.remove('zieht');
  const b = $('blatt'); b.innerHTML = INHALT[art](); b.hidden = false; $('schleier').hidden = false; b.scrollTop = 0;
  (b.querySelector('.haupt') ?? b.querySelector('h1')).focus({ preventScroll: true });
  merke();
}
function schliesse() { blatt = null; zurueck = null; $('blatt').hidden = true; $('schleier').hidden = true; if (!z.aus) { pausiert = false; letzte = 0; } }
function tat(t) {
  ton.wecke(); ton.tipp();
  if (t === 'weiter') { if (blatt === 'hilfe') { stand.hilfe = true; merke(); if (zurueck) return zeige(zurueck); } schliesse(); }
  else if (t === 'zurueck') zeige(zurueck ?? (z.aus ? 'ende' : 'pause'));
  else if (t === 'neu') starte();
  else if (t.startsWith('name')) { const i = +t.slice(4); stand.namen[i] = !stand.namen[i]; zeichner.namen = stand.namen; document.querySelector(`[data-tat="${t}"]`)?.setAttribute('aria-checked', stand.namen[i]); merke(); }
  else if (t === 'ton') { stand.ton = !stand.ton; ton.schalte(stand.ton); if (stand.ton) ton.wecke(); zeige('pause'); }
  else if (INHALT[t]) zeige(t);
}
$('blatt').addEventListener('click', e => { const k = e.target.closest('[data-tat]'); if (k && performance.now() > sperre) tat(k.dataset.tat); });
$('schleier').addEventListener('click', () => { if (performance.now() < sperre) return; if (blatt === 'pause' || blatt === 'gaeste') tat('weiter'); else if (['stufen', 'orden', 'frage'].includes(blatt)) tat('zurueck'); });
$('pause').addEventListener('click', () => { if (!blatt) { ton.wecke(); zeige(z.aus ? 'ende' : 'pause'); } });

function starte() {
  z = neueRunde(); stand.ordenRunde = []; stand.runden++; endeGezeigt = false; rest = 0; ev.length = 0; zeichner.leere(); leereBestellung();
  gezeigt.punkte = -1; gezeigt.naechstes = 0; gezeigt.hoechste = 0; gezeigt.ziel = '\u0000';
  $('warnung').hidden = true; schliesse(); merke(); zeigeStand(true);
}

// ---------- Eingabe ----------
function schuss() {
  if (pausiert || z.aus) return;
  if (schiesse(z, ev)) wunsch = false;
  else if (z.ladezeit < .22) wunsch = true;   // knapp zu früh losgelassen: Schuss folgt, sobald das Glas bereit ist
}
feld.addEventListener('pointerdown', e => {
  ton.wecke();
  if (pausiert || z.aus || zeiger !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
  tipp = { nr: zeichner.gastBei(e.clientX, e.clientY), x: e.clientX, y: e.clientY, t: e.timeStamp };
  zeiger = e.pointerId; zieht = true; feld.classList.add('zieht'); try { feld.setPointerCapture(e.pointerId); } catch { /* egal */ }
  ziele(z, zeichner.xVon(e.clientX)); e.preventDefault();
});
feld.addEventListener('pointermove', e => { if (e.pointerId === zeiger && !pausiert) ziele(z, zeichner.xVon(e.clientX)); });
function lass(e, mitSchuss) {
  if (e.pointerId !== zeiger) return;
  zeiger = null; zieht = false; feld.classList.remove('zieht');
  // kurz auf einen Gast getippt (nicht gezogen): das Blatt mit den Namensschildern, kein Schuss
  if (mitSchuss && !pausiert && tipp.nr >= 0 && e.timeStamp - tipp.t < 400 && Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) < 10) { sperre = performance.now() + 350; return zeige('gaeste'); }
  if (mitSchuss && !pausiert) { ziele(z, zeichner.xVon(e.clientX)); schuss(); }
}
feld.addEventListener('pointerup', e => lass(e, true));
feld.addEventListener('pointercancel', e => lass(e, false));
feld.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (!e.target.closest('#blatt')) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (blatt) { if (e.key === 'Escape' || ((e.key === 'p' || e.key === 'P') && blatt === 'pause')) { e.preventDefault(); if (blatt === 'pause' || blatt === 'gaeste') tat('weiter'); else if (blatt !== 'ende' && blatt !== 'hilfe' && blatt !== 'fehler') tat('zurueck'); } return; }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { tasten.add(e.key); e.preventDefault(); }
  else if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); if (!e.repeat) { ton.wecke(); schuss(); } }
  else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); ton.wecke(); zeige('pause'); }
});
addEventListener('keyup', e => tasten.delete(e.key));
addEventListener('blur', () => tasten.clear());

// ---------- Hintergrund, Drehen ----------
function inDenHintergrund() { if (!z) return; if (!blatt && !z.aus) { pausiert = true; if (!ruht(z) || z.gefahr > 0) zeige('pause'); } zieht = false; zeiger = null; tasten.clear(); merke(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) inDenHintergrund(); else if (!blatt && z && !z.aus) { pausiert = false; letzte = 0; } });
addEventListener('pagehide', inDenHintergrund);
addEventListener('resize', passe); addEventListener('orientationchange', () => setTimeout(passe, 60));
new ResizeObserver(passe).observe($('platz'));

// ---------- Ablauf ----------
function verarbeite(jetzt) {
  for (const e of ev) {
    zeichner.ereignis(e, jetzt);
    if (e.art === 'schuss') { ton.schuss(e.s); merke(); }
    else if (e.art === 'stoss') ton.stoss(e.s, e.kraft);
    else if (e.art === 'verschmelzen') { if (e.s < 10) ton.verschmelzen(e.s, e.kette); }
    else if (e.art === 'bestellung') ton.bestellung();
    else if (e.art === 'serviert') { ton.serviert(); merke(); }
    else if (e.art === 'geplatzt') { ton.geplatzt(); zeichner.melde('Gast ist gegangen', jetzt, 1600); merke(); }
    else if (e.art === 'weg') { if (e.platz >= 0) fliege(e); }
    else if (e.art === 'zehn') { stand.zehner++; ton.zehn(); zeichner.melde('Bowle!  +' + zahl(K.PUNKTE[10]), jetzt, 1500); }
    else if (e.art === 'gefahr') { $('warnung').hidden = false; letzteWarnung = jetzt; ton.warnung(); }
    else if (e.art === 'gerettet') { $('warnung').hidden = true; ton.gerettet(); }
    else if (e.art === 'aus') { $('warnung').hidden = true; ton.ende(); }
    if (e.art === 'verschmelzen' || e.art === 'schuss') {
      const neu = pruefeOrden(z, stand);
      if (neu.length) { stand.ordenRunde.push(...neu); ton.orden(); if (e.s !== 10) zeichner.melde('Orden: ' + ORDEN.find(o => o[0] === neu[0])[1], jetzt); }
    }
  }
  ev.length = 0;
}
function beende() {
  endeGezeigt = true; neuerBest = z.punkte > stand.best; stand.best = Math.max(stand.best, z.punkte);
  zeige('ende'); zeigeStand(true);
}
function fehler(e) {
  const jetzt = performance.now(); fehlerZeiten.push(jetzt); while (fehlerZeiten[0] < jetzt - 10000) fehlerZeiten.shift();
  console.error('Fehler im Spiel, Stand wird wiederhergestellt:', e);
  ev.length = 0; zeichner.leere(); leereBestellung();
  try { const s = lade(); stand = { ...neuerStand(), ...s, best: Math.max(s.best, stand?.best ?? 0), orden: { ...s.orden, ...(stand?.orden ?? {}) } }; } catch { /* Stand im Speicher behalten */ }
  zeichner.namen = stand.namen;
  z = stand.runde ?? neueRunde(); stand.runde = z; gezeigt.punkte = -1; gezeigt.naechstes = 0; gezeigt.hoechste = 0;
  if (fehlerZeiten.length >= 3) { fehlerZeiten.length = 0; try { zeige('fehler'); } catch { pausiert = true; } }
}

function bild(jetzt) {
  requestAnimationFrame(bild);
  try {
    const echt = performance.now();   // echte Uhr für die Messung, `jetzt` ist die Bildzeit
    let dt = letzte ? (jetzt - letzte) / 1000 : 0; letzte = jetzt;
    if (echtZuletzt) { bilder[bildNr % bilder.length] = echt - echtZuletzt; mittel += (echt - echtZuletzt - mittel) * .05; } echtZuletzt = echt;
    if (dt > .1) dt = .1;   // nach einer Pause oder einem Hänger nicht nachrennen
    if (!pausiert && !z.aus) {
      if (tasten.size) ziele(z, z.zielx + ((tasten.has('ArrowRight') ? 1 : 0) - (tasten.has('ArrowLeft') ? 1 : 0)) * .55 * dt);
      if (wunsch && z.ladezeit <= 0) { wunsch = false; schiesse(z, ev); }
      rest += dt; let n = 0;
      while (rest >= K.DT && n < 14) { schritt(z, ev); rest -= K.DT; n++; }
      if (n === 14) rest = 0;
      if (ev.length) verarbeite(jetzt);
      const still = ruht(z);
      if ((still && !warRuhig) || (!still && jetzt - letztesSichern > 400) || (z.gefahr > 0 && jetzt - letztesSichern > 400)) merke();
      warRuhig = still;
      if (z.gefahr > 0) {
        $('warnung').firstElementChild.nextElementSibling.firstElementChild.style.transform = `scaleX(${Math.max(0, 1 - z.gefahr / K.FRIST).toFixed(3)})`;
        if (jetzt - letzteWarnung > 1000) { letzteWarnung = jetzt; ton.warnung(); }
      }
      zeigeStand(false);
    }
    if (z.aus && !endeGezeigt && !blatt) beende();
    // wird es eng, fallen zuerst die Effekte weg
    if (mittel > 24) { schnellSeit = 0; langsamSeit ||= jetzt; if (jetzt - langsamSeit > 2000) zeichner.sparsam = true; }
    else if (mittel < 19) { langsamSeit = 0; schnellSeit ||= jetzt; if (jetzt - schnellSeit > 5000) zeichner.sparsam = false; }
    zeichner.zeichne(z, { zieht, jetzt, gefahr: z.gefahr });
    arbeit[bildNr++ % arbeit.length] = performance.now() - echt;
  } catch (e) { fehler(e); }
}

// ---------- Start ----------
async function los() {
  baueLeisten();
  if (!z) { z = neueRunde(); stand.runde = z; stand.runden++; }
  passe(); zeigeStand(true);
  await zeichner.geladen;
  if (new URLSearchParams(location.search).has('kreise')) zeichner.kreise = true;
  passe(); $('lade').classList.add('weg'); setTimeout(() => $('lade').remove(), 400);
  if (!stand.hilfe) zeige('hilfe');
  else if (z.aus) { endeGezeigt = true; neuerBest = z.punkte > 0 && z.punkte >= stand.best; stand.best = Math.max(stand.best, z.punkte); zeige('ende'); }
  else if (!ruht(z) || z.gefahr > 0) zeige('pause');
  else pausiert = false;
  if (z.gefahr > 0 && !z.aus) $('warnung').hidden = false;
  requestAnimationFrame(bild);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Lesezugriff für Tests und für den Vergleich mit der Vorlage
window.__spiel = {
  K, get z() { return z; }, get stand() { return stand; }, get pausiert() { return pausiert; }, get blatt() { return blatt; },
  punkt: (x, y) => zeichner.punkt(x, y), setze: (s, x, y) => setze(z, s, x, y), ruht: () => ruht(z), zeichner,
  bilder: () => Array.from(bilder.subarray(0, Math.min(bildNr, bilder.length))), arbeit: () => Array.from(arbeit.subarray(0, Math.min(bildNr, arbeit.length))), leereBilder() { bildNr = 0; bilder.fill(0); arbeit.fill(0); },
};
los().catch(e => { console.error(e); $('lade')?.remove(); });
