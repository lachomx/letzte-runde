// Drei Burger rollen über die Seite um die Theke, hüpfen um die Ecken und trinken heimlich die Drinks, die dort stehen.
// Reines Beiwerk: gehört nicht zum Spielstand, wird nicht gespeichert und ändert keine Regel.
import { K } from './regeln.js';

export const G = {
  R: 0.05,         // Radius eines Burgers
  RAND: 0.03,      // Thekenkante bis Außenkante der Messingleiste
  LUFT: -0.004,    // Abstand zur Leiste
  ECKE: 0.05,      // Rundung der Bahn
  TEMPO: 0.17,     // Thekenlängen je Sekunde
  GREIF: 0.074,    // Mitte Burger bis Mitte Glas beim Greifen, wie gerendert (werkzeuge/major)
  HUEPF: 0.5,      // Dauer eines Sprungs
  SPRUNG: 0.055,   // Höhe eines Sprungs
  JUBEL: 1.5,      // Dauer eines Jubels
  SCHRECK: 0.45,   // so lange tut ein Burger unschuldig, wenn geschossen wird
  BODEN: -0.05,    // Höhe des Bodens neben der Theke
};
// Trinken: Bild und Dauer. Greifen, heben, dreimal nippen, leer absetzen.
export const ABLAUF = [[0, .22], [1, .3], [2, .13], [3, .13], [4, .45], [5, .6], [4, .4], [5, .25], [6, .6], [5, .2], [4, .35], [6, .22], [7, .85], [8, .4], [9, .14], [10, .14], [11, .3]];
export const TRINKEN = ABLAUF.reduce((s, a) => s + a[1], 0);

// Bahn: Rechteck mit runden Ecken um die Theke, s = Weg ab der Mitte vorn, im Uhrzeigersinn von oben gesehen
const xa = () => -(G.RAND + G.LUFT + G.R), xb = () => K.BREITE + G.RAND + G.LUFT + G.R;
const ya = () => -(.035 + G.LUFT + G.R), yb = () => K.LAENGE + G.RAND + G.LUFT + G.R;
export function bahn() {
  const e = G.ECKE, b = xb() - xa() - 2 * e, l = yb() - ya() - 2 * e, q = Math.PI / 2 * e, lang = 2 * (b + l) + 4 * q;
  // Kanten in Laufrichtung: Anfang, Ende. 0 vorn, 1 links, 2 hinten, 3 rechts. An jedem Ende wird um die Ecke gehüpft.
  const kanten = [[-b / 2, b / 2], [b / 2 + q, b / 2 + q + l], [b / 2 + 2 * q + l, 1.5 * b + 2 * q + l], [1.5 * b + 3 * q + l, 1.5 * b + 3 * q + 2 * l]];
  return { b, l, q, lang, kanten, xa: xa(), xb: xb(), ya: ya(), yb: yb() };
}
const aus = { x: 0, y: 0, tx: 0, ty: 0 };
// Ort und Fahrtrichtung an der Stelle s
export function ort(s, B = bahn()) {
  const e = G.ECKE; s = ((s % B.lang) + B.lang) % B.lang;
  const bogen = (mx, my, w0, t) => { const w = w0 - t / e; aus.x = mx + e * Math.cos(w); aus.y = my + e * Math.sin(w); aus.tx = Math.sin(w); aus.ty = -Math.cos(w); return aus; };
  const gerade = (x, y, tx, ty, t) => { aus.x = x + tx * t; aus.y = y + ty * t; aus.tx = tx; aus.ty = ty; return aus; };
  // vorn von der Mitte nach links, dann links nach hinten, hinten nach rechts, rechts nach vorn
  if (s < B.b / 2) return gerade((B.xa + B.xb) / 2, B.ya, -1, 0, s); s -= B.b / 2;
  if (s < B.q) return bogen(B.xa + e, B.ya + e, -Math.PI / 2, s); s -= B.q;
  if (s < B.l) return gerade(B.xa, B.ya + e, 0, 1, s); s -= B.l;
  if (s < B.q) return bogen(B.xa + e, B.yb - e, Math.PI, s); s -= B.q;
  if (s < B.b) return gerade(B.xa + e, B.yb, 1, 0, s); s -= B.b;
  if (s < B.q) return bogen(B.xb - e, B.yb - e, Math.PI / 2, s); s -= B.q;
  if (s < B.l) return gerade(B.xb, B.yb - e, 0, -1, s); s -= B.l;
  if (s < B.q) return bogen(B.xb - e, B.ya + e, 0, s); s -= B.q;
  return gerade(B.xb - e, B.ya, -1, 0, s);
}

const rund = (s, lang) => ((s % lang) + lang) % lang, vor = (von, nach, lang) => rund(nach - von, lang);   // Weg nach vorn von a nach b
// Blickwinkel in Grad, 0 = zur Kamera, + = nach rechts. Beim Rollen seitlich zur Fahrt (das Gesicht berührt nie den Boden), beim Trinken zum Glas.
export const ROLLBLICK = [0, 90, 0, -90], TRINKBLICK = [-60, 0, 60, 0];
const LAENGS = G.GREIF * Math.sin(Math.PI / 3), QUER = G.GREIF * Math.cos(Math.PI / 3);
export function kante(s, B) { for (let k = 0; k < 4; k++) if (vor(B.kanten[k][0], s, B.lang) < B.kanten[k][1] - B.kanten[k][0] - 1e-9) return k; return -1; }   // -1: in einer Ecke oder genau am Ende
// Vorn und hinten steht das Glas ein Stück näher zur Kamera, damit man das Trinken von der Seite sieht
export function glasOrt(d, B) { const o = ort(d.s, B); return { x: o.x, y: o.y - (d.kante % 2 ? 0 : QUER) }; }
const PLATZ = [[0, .22], [0, .68], [1, .22], [1, .55], [1, .84], [2, .5], [3, .2], [3, .5], [3, .8]];

export function neu(zufall = Math.random) {
  const B = bahn(), an = (k, t) => rund(B.kanten[k][0] + (B.kanten[k][1] - B.kanten[k][0]) * t, B.lang);
  return {
    B, zufall, schuesse: -1,
    burger: [[0, .42], [1, .36], [3, .32]].map(([k, t]) => ({ s: an(k, t), k, weg: 0, phi: 0, blick: ROLLBLICK[k], art: 'rollt', t: 0, glas: -1, schreck: 0, freude: 0, hoehe: 0, danach: null, von: 0, um: 0, b0: 0, b1: 0 })),
    drinks: PLATZ.map(([k, t], i) => ({ s: an(k, t), kante: k, art: i % 3, da: i % 2 === 0, leer: false, weg: -1, t: 0, wieder: 4 + i * 1.5, inHand: false })),
  };
}
// Ein guter Schuss: alle, die gerade frei sind (oder gleich frei werden), springen hoch, drehen sich und zeigen Daumen hoch
export function juble(w) {
  for (const b of w.burger) if (b.art !== 'jubelt') { b.freude = 2.5; b.schreck = 0; if (b.art === 'trinkt' && b.t < TRINKEN - .3) b.eilig = true; }
}

function huepfe(b, um, blick, danach) { b.art = 'huepft'; b.t = 0; b.von = b.s; b.um = um; b.b0 = b.blick; b.b1 = blick; b.danach = danach; b.phi = 0; }
const TAU = 2 * Math.PI;

// dt in Sekunden; schuesse = Zähler des Spiels (ein neuer Schuss erschreckt die Trinkenden)
export function schritt(w, dt, schuesse = 0) {
  const { B } = w, frei = 2.5 * G.R, L = B.lang;
  if (w.schuesse >= 0 && schuesse > w.schuesse) for (const b of w.burger) if (b.art === 'trinkt') b.schreck = G.SCHRECK;
  w.schuesse = schuesse;
  for (const d of w.drinks) {
    d.t += dt;
    if (d.leer && d.da) { d.wieder -= dt; if (d.wieder <= 0) { d.da = false; d.t = 0; d.wieder = 9 + w.zufall() * 12; } }
    else if (!d.da) { d.wieder -= dt; if (d.wieder <= 0 && w.burger.every(b => Math.min(vor(b.s, d.s, L), vor(d.s, b.s, L)) > .28)) { d.da = true; d.leer = false; d.t = 0; d.art = Math.floor(w.zufall() * 3) % 3; } }
  }
  for (const b of w.burger) {
    if (b.art !== 'trinkt') b.freude = Math.max(0, b.freude - dt);   // wer trinkt, jubelt danach
    // Platz nach vorn; ein Springer belegt schon seinen Landeplatz
    let luft = L; for (const a of w.burger) if (a !== b) luft = Math.min(luft, vor(b.s, a.s, L) - frei);
    if (b.art === 'huepft') {
      b.t += dt; const p = Math.min(1, b.t / G.HUEPF), q = p * p * (3 - 2 * p);
      b.s = rund(b.von + b.um * q, L); b.blick = b.b0 + (b.b1 - b.b0) * q; b.hoehe = Math.sin(Math.PI * p) * G.SPRUNG;
      if (p >= 1) { b.hoehe = 0; b.k = kante(b.s, B) < 0 ? b.k : kante(b.s, B); b.art = b.danach; b.t = 0; if (b.art === 'trinkt') w.drinks[b.glas].inHand = true; }
      continue;
    }
    if (b.art === 'trinkt') {
      if (b.schreck > 0) { b.schreck -= dt; continue; }
      b.t += dt * (b.eilig ? 3 : 1); const d = w.drinks[b.glas];   // nach einem guten Schuss trinkt er schnell aus
      if (b.t >= TRINKEN) {
        b.eilig = false; d.inHand = false; d.leer = true; d.wieder = 2.5; d.t = 9;
        // Links steht das Glas schon hinter ihm, sonst hüpft er darüber hinweg
        const um = b.k === 1 ? 0 : 2 * (b.k % 2 ? G.GREIF : LAENGS); b.art = 'wartet'; b.um = um; b.t = 0;
      }
      continue;
    }
    if (b.art === 'wartet') { if (luft >= b.um) { huepfe(b, b.um, ROLLBLICK[b.k], 'rollt'); b.glas = -1; } continue; }
    if (b.art === 'jubelt') {
      b.t += dt; const p = Math.min(1, b.t / G.JUBEL), auf = Math.min(1, p / .5); b.hoehe = Math.sin(Math.PI * auf) * G.SPRUNG * 2;
      b.blick = b.b0 * (1 - Math.min(1, auf * 2)) + 0; if (p > .9) b.blick = ROLLBLICK[b.k] * (p - .9) / .1;
      if (p >= 1) { b.art = 'rollt'; b.hoehe = 0; b.blick = ROLLBLICK[b.k]; } continue;
    }
    // rollt: nächster Halt ist das Ende der Kante oder ein volles Glas
    const ende = vor(b.s, rund(B.kanten[b.k][1], L), L); let bis = ende < L / 2 ? ende : 0, ziel = -1;
    w.drinks.forEach((d, i) => {
      if (d.kante !== b.k || !d.da || d.inHand) return;
      const v = vor(b.s, d.s, L) - (b.k % 2 ? G.GREIF : LAENGS);
      if (v > -1e-6 && v < bis) { bis = Math.max(0, v); ziel = i; }
    });
    const halt = Math.min(bis, Math.max(0, luft)), weit = Math.min(G.TEMPO * (b.freude > 0 ? 2 : 1) * dt, halt)   /* vor dem Jubel schnell noch aufrollen */;
    if (weit > 0) {   // so abrollen, dass er am Halt genau aufrecht steht
      const rest = bis / G.R, n = Math.max(1, Math.round((b.phi + rest) / TAU)); let dreh = (n * TAU - b.phi) / bis * weit;
      dreh = Math.min(dreh, 2 * weit / G.R); b.phi += dreh; b.s = rund(b.s + weit, L); b.weg += weit;
    }
    const steht = Math.abs(b.phi - TAU * Math.round(b.phi / TAU)) < .14;
    if (b.freude > 0 && steht) { b.art = 'jubelt'; b.t = 0; b.freude = 0; b.phi = 0; b.b0 = b.blick; continue; }
    if (bis - weit > 1e-6) continue;
    b.phi = 0;
    if (ziel >= 0) {
      const d = w.drinks[ziel];
      if (d.leer) { if (luft >= 2 * G.GREIF) huepfe(b, 2 * (b.k % 2 ? G.GREIF : LAENGS), ROLLBLICK[b.k], 'rollt'); }   // leeres Glas: drüberhüpfen
      else if (b.k !== 1) { b.glas = ziel; d.inHand = false; huepfe(b, 0, TRINKBLICK[b.k], 'trinkt'); }
      else if (luft >= 2 * G.GREIF) { b.glas = ziel; huepfe(b, 2 * G.GREIF, TRINKBLICK[1], 'trinkt'); }   // links rollt er von der Kamera weg: über das Glas springen, umdrehen, dann trinken
    } else if (luft >= B.q + .002) { const k = (b.k + 1) % 4; huepfe(b, B.q + .001, ROLLBLICK[k], 'rollt'); }
  }
}
// Welches Bild des Trinkablaufs gerade dran ist
export function trinkbild(t) { for (const [nr, d] of ABLAUF) { if (t < d) return nr; t -= d; } return 11; }
