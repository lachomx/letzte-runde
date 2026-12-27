// Drei Burger rollen über die Seite um die Theke, hüpfen um die Ecken und trinken heimlich die Drinks, die dort stehen.
// Stauen sie sich, rollt einer außen herum (oder springt hinüber, wo kein Platz ist) oder dreht um. Mit jedem Drink torkeln sie mehr.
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
  STAU: 0.5,       // so lange steht einer hinter einem anderen, bevor er ausweicht
  AUSSEN: 0.12,    // so weit schert er beim Überholen nach außen aus
  UEBER: 0.15,     // Sprunghöhe über einen anderen hinweg, wo außen kein Platz ist
  FEIER: 2.3,      // großer Jubel nach einer fertigen Bestellung: hochspringen, dann drehen
  VOLL: 4,         // nach so vielen Drinks torkelt er am stärksten
  NUECHTERN: 40,   // Sekunden, bis ein Drink verflogen ist
  KURVE: 0.008,    // Schlangenlinie: Ausschlag je Drink
  WELLE: 40,       // Schlangenlinie: Bogen je Weg (2π / WELLE = Länge einer Welle)
  NEIGEN: 0.16,    // Schwanken im Bogenmaß, wenn er voll ist
  HICKS: 0.4,      // Dauer eines Schluckaufs
};
export const NAMEN = ['Major', '심리', 'Bebiii'];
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
    B, zufall, schuesse: -1, raum: null,   // raum(x, y): ist dort Platz auf dem Bildschirm? Setzt bild.js.
    burger: [[0, .42], [1, .36], [3, .32]].map(([k, t], nr) => ({ nr, s: an(k, t), k, dir: 1, weg: 0, phi: 0, blick: ROLLBLICK[k], art: 'rollt', t: 0, glas: -1, seite: 0, schreck: 0, freude: 0, hoehe: 0, danach: null, von: 0, um: 0, b0: 0, b1: 0,
      aus: 0, stau: 0, ruhe: 0, ziel: 0, weite: 0, hoch: 0, dauer: 1, p0: 0, p1: 0, promille: 0, neig: 0, zeit: nr * 2, hick: 0, hickIn: 3 + nr, gross: false, dreht: false, arme: 0 })),
    drinks: PLATZ.map(([k, t], i) => ({ s: an(k, t), kante: k, art: i % 3, da: i % 2 === 0, leer: false, weg: -1, t: 0, wieder: 4 + i * 1.5, inHand: false })),
  };
}
// Wo ein Burger wirklich steht: auf der Bahn, um b.aus nach außen versetzt
const hier = { x: 0, y: 0 };
export function stelle(b, B) { const o = ort(b.s, B); hier.x = o.x - o.ty * b.aus; hier.y = o.y + o.tx * b.aus; return hier; }
// Ein guter Schuss: alle, die gerade frei sind (oder gleich frei werden), springen hoch, drehen sich und zeigen Daumen hoch.
// gross: eine Bestellung ist fertig, sie jubeln länger und drehen sich im Sprung um sich selbst.
export function juble(w, gross = false) {
  for (const b of w.burger) if (b.art !== 'jubelt' || gross) { b.freude = gross ? 4 : 2.5; b.gross ||= gross; b.schreck = 0; if (b.art === 'trinkt' && b.t < TRINKEN - .3) b.eilig = true; }
}

function huepfe(b, um, blick, danach) { b.art = 'huepft'; b.t = 0; b.von = b.s; b.um = um; b.b0 = b.blick; b.b1 = blick; b.danach = danach; b.phi = 0; }
const TAU = 2 * Math.PI;

// dt in Sekunden; schuesse = Zähler des Spiels (ein neuer Schuss erschreckt die Trinkenden)
export function schritt(w, dt, schuesse = 0) {
  const { B } = w, frei = 2.5 * G.R, L = B.lang;
  // Weg in Fahrtrichtung von b bis zur Stelle s
  const vd = (b, s) => b.dir > 0 ? vor(b.s, s, L) : vor(s, b.s, L);
  // Platz nach vorn. Wer gerade überholt, belegt erst noch seinen Platz und schon seinen Landeplatz.
  const luftVon = b => { let l = L; for (const a of w.burger) if (a !== b) {
    if (a.art !== 'umfaehrt') l = Math.min(l, vd(b, a.s) - frei);
    else { if (a.t < .35 * a.dauer) l = Math.min(l, vd(b, a.s) - frei); l = Math.min(l, vd(b, a.ziel) - frei); }
  } return l; };
  if (w.schuesse >= 0 && schuesse > w.schuesse) for (const b of w.burger) if (b.art === 'trinkt') b.schreck = G.SCHRECK;
  w.schuesse = schuesse;
  for (const d of w.drinks) {
    d.t += dt;
    if (d.leer && d.da) { d.wieder -= dt; if (d.wieder <= 0) { d.da = false; d.t = 0; d.wieder = 9 + w.zufall() * 12; } }
    else if (!d.da) { d.wieder -= dt; if (d.wieder <= 0 && w.burger.every(b => Math.min(vor(b.s, d.s, L), vor(d.s, b.s, L)) > .28)) { d.da = true; d.leer = false; d.t = 0; d.art = Math.floor(w.zufall() * 3) % 3; } }
  }
  for (const b of w.burger) {
    if (b.art !== 'trinkt') { b.freude = Math.max(0, b.freude - dt); if (b.freude <= 0 && b.art !== 'jubelt') b.gross = false; }   // wer trinkt, jubelt danach
    // Rausch: verfliegt langsam, lässt ihn schwanken und ab und zu hicksen
    b.promille = Math.max(0, b.promille - dt / G.NUECHTERN); b.zeit += dt; b.ruhe = Math.max(0, b.ruhe - dt);
    const rausch = Math.min(1, b.promille / G.VOLL), ruhig = b.art === 'rollt' || b.art === 'trinkt' || b.art === 'wartet';
    b.neig += ((ruhig ? Math.sin(b.zeit * 2.6) * G.NEIGEN * rausch : 0) - b.neig) * Math.min(1, dt * 8);
    if (b.hick > 0) b.hick = Math.max(0, b.hick - dt);
    else if (b.promille >= 2.5 && (b.art === 'rollt' || b.art === 'wartet')) { b.hickIn -= dt; if (b.hickIn <= 0) { b.hick = G.HICKS; b.hickIn = 2.5 + w.zufall() * 5; } }
    if (b.art !== 'rollt' && b.art !== 'umfaehrt') b.aus *= Math.max(0, 1 - dt * 10);
    const luft = luftVon(b), d = b.dir;
    if (b.art === 'huepft') {
      b.t += dt; const p = Math.min(1, b.t / G.HUEPF), q = p * p * (3 - 2 * p);
      b.s = rund(b.von + b.um * q, L); b.blick = b.b0 + (b.b1 - b.b0) * q; b.hoehe = Math.sin(Math.PI * p) * G.SPRUNG;
      if (p >= 1) { b.hoehe = 0; b.k = kante(b.s, B) < 0 ? b.k : kante(b.s, B); b.art = b.danach; b.t = 0; if (b.art === 'trinkt') w.drinks[b.glas].inHand = true; }
      continue;
    }
    if (b.art === 'umfaehrt') {   // außen im Bogen vorbei oder, wo kein Platz ist, im Salto hinüber; er rollt dabei weiter
      b.t += dt; const p = Math.min(1, b.t / b.dauer), q = p * p * (3 - 2 * p), bogen = Math.sin(Math.PI * p);
      b.s = rund(b.von + b.um * q, L); b.aus = b.weite * (1 - (1 - bogen) ** 2); b.hoehe = b.hoch * bogen; b.phi = b.p0 + (b.p1 - b.p0) * q;
      if (p >= 1) { b.art = 'rollt'; b.t = 0; b.aus = 0; b.hoehe = 0; b.phi = 0; b.stau = 0; b.ruhe = 1; }
      continue;
    }
    if (b.art === 'trinkt') {
      if (b.schreck > 0) { b.schreck -= dt; continue; }
      b.t += dt * (b.eilig ? 3 : 1); const g = w.drinks[b.glas];   // nach einem guten Schuss trinkt er schnell aus
      if (b.t >= TRINKEN) {
        b.eilig = false; g.inHand = false; g.leer = true; g.wieder = 2.5; g.t = 9; b.promille = Math.min(G.VOLL + 1, b.promille + 1);
        // Rollt er von der Kamera weg, steht das Glas schon hinter ihm, sonst hüpft er darüber hinweg
        const fort = (b.k === 1 && d > 0) || (b.k === 3 && d < 0); b.art = 'wartet'; b.um = fort ? 0 : d * 2 * (b.k % 2 ? G.GREIF : LAENGS); b.t = 0;
      }
      continue;
    }
    if (b.art === 'wartet') { if (luft >= Math.abs(b.um)) { huepfe(b, b.um, ROLLBLICK[b.k], 'rollt'); b.glas = -1; } continue; }
    if (b.art === 'jubelt') {
      b.t += dt; const p = Math.min(1, b.t / (b.gross ? G.FEIER : G.JUBEL));
      if (!b.gross) {
        const auf = Math.min(1, p / .5); b.arme = auf; b.hoehe = Math.sin(Math.PI * auf) * G.SPRUNG * 2;
        b.blick = b.b0 * (1 - Math.min(1, auf * 2)) + 0; if (p > .9) b.blick = ROLLBLICK[b.k] * (p - .9) / .1;
      } else {   // erst hochspringen und jubeln, dann in zwei Sprüngen um sich selbst wirbeln (das Blatt hat nur die vordere Hälfte, also wischt das Gesicht viermal durch)
        const auf = Math.min(1, p / .3), u = Math.min(1, Math.max(0, (p - .3) / .55)); b.arme = auf; b.dreht = u > 0 && u < 1;
        b.hoehe = (u > 0 ? Math.abs(Math.sin(TAU * u)) * 1.3 : Math.sin(Math.PI * auf) * 2) * G.SPRUNG;
        b.blick = b.dreht ? (720 * u + 90) % 180 - 90 : u <= 0 ? b.b0 * (1 - Math.min(1, auf * 2)) : ROLLBLICK[b.k] * Math.max(0, (p - .9) / .1);
      }
      if (p >= 1) { b.art = 'rollt'; b.hoehe = 0; b.blick = ROLLBLICK[b.k]; b.gross = false; b.dreht = false; } continue;
    }
    // rollt: nächster Halt ist das Ende der Kante oder ein volles Glas
    const ab = b.k % 2 ? G.GREIF : LAENGS, kn = B.kanten[b.k], ende = vd(b, rund(d > 0 ? kn[1] : kn[0], L)); let bis = ende < L / 2 ? ende : 0, ziel = -1;
    w.drinks.forEach((g, i) => {
      if (g.kante !== b.k || !g.da || g.inHand) return;
      const v = vd(b, g.s) - ab;
      if (v > -1e-6 && v < bis) { bis = Math.max(0, v); ziel = i; }
    });
    const halt = Math.min(bis, Math.max(0, luft)), weit = Math.min(G.TEMPO * (b.freude > 0 ? 2 : 1) * dt, halt)   /* vor dem Jubel schnell noch aufrollen */;
    if (weit > 0) {   // so abrollen, dass er am Halt genau aufrecht steht
      const rest = bis / G.R, n = Math.max(1, Math.round((b.phi + rest) / TAU)); let dreh = (n * TAU - b.phi) / bis * weit;
      dreh = Math.min(dreh, 2 * weit / G.R); b.phi += dreh; b.s = rund(b.s + d * weit, L); b.weg += weit;
    }
    // Schlangenlinie: nur nach außen (innen ist die Theke), vor jedem Halt läuft sie aus
    b.aus += (G.KURVE * Math.min(b.promille, G.VOLL) * (.5 - .5 * Math.cos(b.weg * G.WELLE)) * Math.min(1, halt / .06) - b.aus) * Math.min(1, dt * 10);
    const steht = Math.abs(b.phi - TAU * Math.round(b.phi / TAU)) < .14;
    if (b.freude > 0 && steht) { b.art = 'jubelt'; b.t = 0; b.freude = 0; b.phi = 0; b.b0 = b.blick; b.stau = 0; continue; }
    let fest = luft < .004 && bis > .004;   // steht hinter einem anderen
    if (bis - weit <= 1e-6) {
      b.phi = 0;
      if (ziel >= 0) {
        const g = w.drinks[ziel], fort = (b.k === 1 && d > 0) || (b.k === 3 && d < 0);
        if (g.leer) { if (luft >= 2 * G.GREIF) huepfe(b, d * 2 * ab, ROLLBLICK[b.k], 'rollt'); }   // leeres Glas: drüberhüpfen
        else if (!fort) { b.glas = ziel; b.seite = b.k % 2 ? 0 : TRINKBLICK[b.k] * d; g.inHand = false; huepfe(b, 0, b.seite, 'trinkt'); }
        else if (luft >= 2 * G.GREIF) { b.glas = ziel; b.seite = 0; huepfe(b, d * 2 * G.GREIF, 0, 'trinkt'); }   // er rollt von der Kamera weg: über das Glas springen, umdrehen, dann trinken
      } else if (luft >= B.q + .002) { const k = (b.k + (d > 0 ? 1 : 3)) % 4; huepfe(b, d * (B.q + .001), ROLLBLICK[k], 'rollt'); }
      fest = b.art === 'rollt';   // am Halt und kommt nicht weiter
    }
    b.stau = fest ? b.stau + dt : 0;
    if (b.stau < G.STAU || b.ruhe > 0) continue;
    // Stau: wer steht im Weg? Mal rollt er außen herum, mal dreht er um.
    let wer = null, nah = L; for (const a of w.burger) if (a !== b) { const v = vd(b, a.s); if (v < nah) { nah = v; wer = a; } }
    b.stau = 0; if (!wer || nah > L / 2 || wer.art === 'umfaehrt' || wer.art === 'huepft') continue;
    const land = rund(wer.s + d * frei * 1.06, L), weite = vd(b, land); let rum = weite < ende - .01;
    for (const c of w.burger) if (c !== b && c !== wer) { const x = c.art === 'umfaehrt' ? c.ziel : c.s, v = vor(land, x, L); if (Math.min(v, L - v) < frei * 1.1 || vd(b, x) < weite) rum = false; }
    for (const g of w.drinks) if (g.kante === b.k && g.da && !g.inHand) { const v = vor(land, g.s, L); if (Math.min(v, L - v) < ab) rum = false; }
    b.dir = -d; let um = luftVon(b) > .08;   // umdrehen nur, wenn dahinter Platz ist und er nicht gleich über ein Glas rollt
    for (const g of w.drinks) if (g.kante === b.k && g.da && !g.inHand && vd(b, g.s) < ab) um = false;
    b.dir = d;
    if (!rum && !um) { b.stau = G.STAU / 2; continue; }
    if (rum && (!um || w.zufall() < .5)) {
      const aussen = s => { const o = ort(s, B); return w.raum(o.x - o.ty * G.AUSSEN, o.y + o.tx * G.AUSSEN); };
      const platz = !w.raum || (aussen(b.s) && aussen(land) && aussen(b.s + d * weite / 2));
      b.art = 'umfaehrt'; b.t = 0; b.von = b.s; b.um = d * weite; b.ziel = land; b.weite = platz ? G.AUSSEN : 0; b.hoch = platz ? 0 : G.UEBER; b.dauer = platz ? Math.max(1, weite / G.TEMPO * .75) : .8;
      b.p0 = b.phi % TAU; b.p1 = Math.ceil((b.p0 + weite / G.R * .8) / TAU) * TAU;
    } else { b.dir = -d; b.phi = (TAU - b.phi % TAU) % TAU; b.ruhe = 2; }   // kehrt: er rollt einfach zurück
  }
}
// Welches Bild des Trinkablaufs gerade dran ist
export function trinkbild(t) { for (const [nr, d] of ABLAUF) { if (t < d) return nr; t -= d; } return 11; }
