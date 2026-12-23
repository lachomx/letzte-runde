// Drei Burger rollen um die Theke und trinken heimlich die Drinks, die dort stehen.
// Reines Beiwerk: gehört nicht zum Spielstand, wird nicht gespeichert und ändert keine Regel.
import { K } from './regeln.js';

export const G = {
  R: 0.038,        // Radius eines Burgers
  DRINK: 0.02,     // Radius der kleinen Drinks am Boden
  RAND: 0.03,      // Thekenkante bis Außenkante der Messingleiste
  LUFT: 0.006,     // Abstand zur Leiste
  ECKE: 0.044,     // Rundung der Bahn
  TEMPO: 0.17,     // Thekenlängen je Sekunde
  TRINKEN: 2.4,    // so lange dauert ein Drink
  SCHRECK: 0.9,    // so lange tut ein Burger unschuldig, wenn geschossen wird
  PLAETZE: 8,      // Stellen, an denen ein Drink stehen kann
  BODEN: -0.05,    // Höhe des Bodens neben der Theke
};

// Bahn: Rechteck mit runden Ecken um die Theke, s = Weg ab der Mitte vorn, im Uhrzeigersinn von oben gesehen
const xa = () => -(G.RAND + G.LUFT + G.R), xb = () => K.BREITE + G.RAND + G.LUFT + G.R;
const ya = () => -(.035 + G.LUFT + G.R), yb = () => K.LAENGE + G.RAND + G.LUFT + G.R;
export function bahn() {
  const e = G.ECKE, b = xb() - xa() - 2 * e, l = yb() - ya() - 2 * e, q = Math.PI / 2 * e;
  return { b, l, q, lang: 2 * (b + l) + 4 * q, xa: xa(), xb: xb(), ya: ya(), yb: yb() };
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

export function neu(zufall = Math.random) {
  const B = bahn();
  return {
    B, zufall, schuesse: -1,
    burger: [0, 1, 2].map(i => ({ s: B.lang * (i / 3 + .07), weg: 0, trinkt: -1, fortschritt: 0, schreck: 0, satt: 0 })),
    drinks: Array.from({ length: G.PLAETZE }, (_, i) => ({ s: B.lang * (i + .5) / G.PLAETZE, stufe: 1 + i % 6, da: i % 2 === 0, wieder: 1 + i * 1.3 })),
  };
}
const vor = (von, nach, lang) => ((nach - von) % lang + lang) % lang;   // Weg nach vorn von a nach b

// dt in Sekunden; schuesse = Zähler des Spiels (ein neuer Schuss erschreckt die Trinkenden)
export function schritt(w, dt, schuesse = 0) {
  const { B } = w, halt = G.R + G.DRINK + .004;
  if (w.schuesse >= 0 && schuesse > w.schuesse) for (const b of w.burger) if (b.trinkt >= 0) b.schreck = G.SCHRECK;
  w.schuesse = schuesse;
  for (const d of w.drinks) if (!d.da) {
    d.wieder -= dt;
    if (d.wieder <= 0 && w.burger.every(b => Math.min(vor(b.s, d.s, B.lang), vor(d.s, b.s, B.lang)) > .25)) { d.da = true; d.stufe = 1 + Math.floor(w.zufall() * 6); }
  }
  for (const b of w.burger) {
    if (b.trinkt >= 0) {
      if (b.schreck > 0) { b.schreck -= dt; continue; }
      b.fortschritt += dt / G.TRINKEN;
      if (b.fortschritt >= 1) { const d = w.drinks[b.trinkt]; d.da = false; d.wieder = 7 + w.zufall() * 9; b.trinkt = -1; b.fortschritt = 0; b.satt = 1.2; }
      continue;
    }
    b.satt = Math.max(0, b.satt - dt);
    let weit = G.TEMPO * dt;
    for (const a of w.burger) if (a !== b) weit = Math.min(weit, Math.max(0, vor(b.s, a.s, B.lang) - 2.5 * G.R));   // nicht auffahren
    for (let i = 0; i < w.drinks.length; i++) {
      const d = w.drinks[i]; if (!d.da) continue;
      const bis = vor(b.s, d.s, B.lang) - halt;
      if (bis >= -1e-9 && bis <= weit) { weit = Math.max(0, bis); if (!w.burger.some(a => a.trinkt === i)) { b.trinkt = i; b.fortschritt = 0; } }
    }
    b.s = (b.s + weit) % B.lang; b.weg += weit;
  }
}
