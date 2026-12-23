// Namen der Stufen, Ränge und Orden. Reine Daten und Rechnungen, ohne Bildschirm.
export const STUFEN = [null, 'Kurzer', 'Negroni', 'Gin Tonic', 'Spritz', 'Espresso Martini', 'Mojito', 'Blue Lagoon', 'Piña Colada', 'Sangria', 'Bowle'];

export const RAENGE = [[0, 'Aushilfe'], [3000, 'Tresenkraft'], [10000, 'Barkeeper'], [30000, 'Barchef'], [75000, 'Meistermixer'], [150000, 'Barlegende']];
export const rang = best => RAENGE.findLast(r => best >= r[0]);
export const naechsterRang = punkte => RAENGE.find(r => r[0] > punkte) ?? null;

// r: laufende Runde, s: gespeicherter Stand (mit s.zehner = alle Bowlen bisher, die laufende Runde eingerechnet)
export const ORDEN = [
  ['s6', 'Mojito', 'Stufe 6 gemixt', r => r.hoechste >= 6],
  ['s7', 'Blue Lagoon', 'Stufe 7 gemixt', r => r.hoechste >= 7],
  ['s8', 'Piña Colada', 'Stufe 8 gemixt', r => r.hoechste >= 8],
  ['s9', 'Sangria', 'Stufe 9 gemixt', r => r.hoechste >= 9],
  ['s10', 'Erste Bowle', 'Stufe 10 gemixt', r => r.zehner >= 1],
  ['k3', 'Dreierkette', 'Drei in einem Zug', r => r.ketteMax >= 3],
  ['k5', 'Fünferkette', 'Fünf in einem Zug', r => r.ketteMax >= 5],
  ['p5', 'Guter Abend', '5.000 Punkte in einer Runde', r => r.punkte >= 5000],
  ['p20', 'Volles Haus', '20.000 Punkte in einer Runde', r => r.punkte >= 20000],
  ['n300', 'Lange Nacht', '300 Gläser in einer Runde', r => r.schuesse >= 300],
  ['z2', 'Doppelte Bowle', 'Zwei Bowlen in einer Runde', r => r.zehner >= 2],
  ['z10', 'Bowlenmeister', 'Zehn Bowlen insgesamt', (r, s) => s.zehner >= 10],
];

// Trägt neu verdiente Orden ein und gibt ihre Kennungen zurück.
export function pruefeOrden(r, s) {
  const neu = [];
  for (const [id, , , ok] of ORDEN) if (!s.orden[id] && ok(r, s)) { s.orden[id] = true; neu.push(id); }
  return neu;
}

// Das nächste Ziel für die Zeile unter den Punkten.
export function zielzeile(punkte, best) {
  const nr = naechsterRang(punkte), zahl = n => n.toLocaleString('de-DE');
  if (best > 0 && punkte >= best && punkte > 0) return { text: 'Neuer Bestwert', best: true };
  const bisBest = best > punkte ? best - punkte : Infinity, bisRang = nr ? nr[0] - punkte : Infinity;
  if (bisBest <= bisRang && bisBest < Infinity) return { text: `Noch ${zahl(bisBest)} bis zum Bestwert`, best: false };
  if (nr) return { text: `Noch ${zahl(bisRang)} bis ${nr[1]}`, best: false };
  return { text: '', best: false };
}
