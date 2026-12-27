// Speichern auf dem Gerät. Ein beschädigter Stand kostet höchstens die laufende Runde, nie Bestwert oder Orden.
export const SCHLUESSEL = 'letzterunde.v1';

export const neuerStand = () => ({ v: 1, best: 0, orden: {}, zehner: 0, runden: 0, ton: true, hilfe: false, runde: null, ordenRunde: [], namen: [false, false, false] });

const zahl = x => Number.isFinite(x);
const glasOk = g => g && Number.isInteger(g.s) && g.s >= 1 && g.s <= 10 && [g.x, g.y, g.vx, g.vy, g.r, g.rz, g.reif, g.kzeit, g.weg, g.kette, g.id].every(zahl) && g.r > 0 && g.rz > 0;
export const rundeOk = r => !!r && r.v === 1 && [r.rng, r.t, r.nid, r.ladezeit, r.zielx, r.punkte, r.gefahr, r.zehner, r.hoechste, r.ketteMax, r.schuesse].every(zahl) &&
  r.punkte >= 0 && Number.isInteger(r.bereit) && r.bereit >= 1 && r.bereit <= 6 && Number.isInteger(r.naechstes) && r.naechstes >= 1 && r.naechstes <= 6 &&
  typeof r.aus === 'boolean' && Array.isArray(r.glaeser) && r.glaeser.length <= 400 && r.glaeser.every(glasOk);

const bestellungOk = b => !!b && [b.rng, b.nr, b.warte].every(zahl) && b.nr >= 0 && Array.isArray(b.drinks) && b.drinks.length <= 2 &&
  b.drinks.every(d => d && Number.isInteger(d.s) && d.s >= 1 && d.s <= 10 && typeof d.fertig === 'boolean') && (b.drinks.length > 0 || b.warte > 0);

// Liest, was noch zu retten ist. Gibt immer einen vollständigen Stand zurück.
export function lies(text) {
  const s = neuerStand(); let heil = true;
  let z; try { z = JSON.parse(text); } catch { return { stand: s, heil: false }; }
  if (!z || typeof z !== 'object' || z.v !== 1) return { stand: s, heil: false };
  if (zahl(z.best) && z.best >= 0) s.best = z.best; else heil = false;
  if (z.orden && typeof z.orden === 'object' && !Array.isArray(z.orden)) { for (const k of Object.keys(z.orden)) if (z.orden[k] === true && k.length < 20) s.orden[k] = true; } else heil = false;
  if (zahl(z.zehner) && z.zehner >= 0) s.zehner = z.zehner;
  if (zahl(z.runden) && z.runden >= 0) s.runden = z.runden;
  if (typeof z.ton === 'boolean') s.ton = z.ton;
  if (typeof z.hilfe === 'boolean') s.hilfe = z.hilfe;
  if (Array.isArray(z.namen)) s.namen = [0, 1, 2].map(i => z.namen[i] === true);
  if (Array.isArray(z.ordenRunde)) s.ordenRunde = z.ordenRunde.filter(k => typeof k === 'string' && k.length < 20).slice(0, 20);
  if (z.runde !== null && z.runde !== undefined) { if (rundeOk(z.runde)) { s.runde = z.runde; if (!bestellungOk(z.runde.bestellung)) delete z.runde.bestellung; if (!zahl(z.runde.serviert)) z.runde.serviert = 0; } else { heil = false; s.ordenRunde = []; } }
  return { stand: s, heil };
}

// Schon der Zugriff auf den Gerätespeicher kann scheitern (gesperrt, privater Modus).
const geraet = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export function lade(ablage = geraet()) {
  let text = null;
  try { text = ablage.getItem(SCHLUESSEL); } catch { return neuerStand(); }
  if (text === null) return neuerStand();
  const { stand, heil } = lies(text);
  if (!heil) try { ablage.setItem(SCHLUESSEL + '.kaputt', text.slice(0, 200000)); } catch { /* Speicher voll oder gesperrt */ }
  return stand;
}

export function sichere(stand, ablage = geraet()) {
  try { ablage.setItem(SCHLUESSEL, JSON.stringify(stand)); return true; } catch { return false; }
}
