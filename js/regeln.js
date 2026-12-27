// Spielregeln und Physik. Kein Zugriff auf den Bildschirm, läuft auch in Node (Tests, Simulation).
// Einheit: die Thekenlänge der Vorlage = 1. y = 0 ist die vordere Kante, y = K.LAENGE die hintere. Der Zustand ist reines JSON.

// Alle Werte, die das Spielgefühl prägen. In Klammern die Zeile im Regelblatt.
export const K = {
  DT: 1 / 120,          // fester Rechenschritt
  BREITE: 0.68,         // Thekenbreite
  LAENGE: 1.3,          // Thekenlänge
  START_Y: 0.105,       // hier steht das bereite Glas (1)
  LINIE: 0.235,         // weiße Linie (21)
  V0: 2.21,             // Starttempo: gemessen 1,7 Thekenlängen/s, mal LAENGE (5)
  BREMSE: 1.69,         // Bremsen des geschossenen Glases: gemessen 1,3, mal LAENGE (6)
  LADEZEIT: 0.6,        // nächstes Glas bereit, gemessen (13)
  KETTENSCHRITT: 0.09,  // Abstand der Schritte einer Kette; gemessen 0,13, auf Wunsch schneller (11)
  KETTENFENSTER: 0.5,   // so lange zählt ein neues Glas noch zur laufenden Kette
  WACHSEN: 0.09,        // so lange wächst ein neues Glas auf seine Größe (18)
  FEIER: 0.9,           // so lange bleibt Stufe 10 stehen (22)
  FRIST: 3,             // Warnzeit an der Linie
  // Radius je Stufe (19). Index 0 ist unbenutzt.
  RADIUS: [0, 0.049, 0.059, 0.07, 0.082, 0.098, 0.142, 0.164, 0.198, 0.229, 0.258],
  // Nachschub: Gewicht je Stufe, nur 1–6, kleine oft (14, 15). Stufen 7–10 entstehen nur durch Verschmelzen.
  GEWICHT: [0, 30, 25, 19, 13, 8, 5],
  // Nachschub wächst mit den Punkten: ab so vielen Punkten kommt die Stufe dazu
  AB: [0, 0, 0, 800, 3000, 9000, 25000],
  PUNKTE: [0, 0, 10, 20, 40, 80, 150, 300, 600, 1200, 5000],
  KETTENBONUS: 0.25, KETTENBONUS_MAX: 1,
  MASSE: 2,             // Masse ~ Radius hoch MASSE: größere stoßen mehr und rutschen weniger (7)
  SCHUB: 4,             // das geschossene Glas zählt beim Stoßen so viel schwerer: es schiebt sich nach hinten durch
  PRALL: 0.2,           // wie stark Gläser voneinander abprallen
  WAND: 0.3,            // Abprall an der Seitenwand
  DAEMPF: 5.4,           // gestoßene Gläser: Weg = Tempo / DAEMPF, sie gleiten kurz aus
  MAX_WEG: 3,         // ein Stoß schiebt höchstens so viele eigene Breiten
  FEST: 0.12,           // langsamer als das nach einem Stoß: das geschossene Glas steckt fest und rutscht nicht weiter
  RUHE_V: 0.02,
  BERUEHR: 0.003,       // so nah gilt als Berührung: was nebeneinander aussieht, verschmilzt auch
  SOG: 0.02,            // gleiche Gläser, die so nah stehen, ziehen sich an und rutschen zusammen
  ZUG: 4,               // Stärke dieses Zugs
  ZUGZEIT: 0.5,         // so lange zieht es höchstens; kommt etwas dazwischen, geben die Gläser Ruhe bis zum nächsten Stoß
  DREIER: 2,            // drei auf einmal: gleiches Ergebnis, so viel mal die Punkte
  // Bestellungen: Stufen von–bis je Bestellung, die letzte Zeile gilt für alle weiteren
  BESTELLUNG: [[5, 5], [6, 6], [6, 7], [7, 8], [7, 8], [8, 9], [8, 10]],
  DOPPELT_AB: 3, DOPPELT: 0.45,   // ab der vierten Bestellung so oft zwei Getränke auf einmal
  TRINKGELD: [0, 0, 0, 0, 0, 100, 200, 400, 900, 2000, 3000],
  SERVIEREN: 0.4,       // so lange steht ein bestelltes Getränk noch auf der Theke, dann geht es zum Gast
  BESTELLPAUSE: 2.2,    // danach kommt die nächste Bestellung
  // Geduld des Gastes in Sekunden je bestellter Stufe; bei zwei Getränken zählt das größere mal GEDULD_DOPPELT
  GEDULD: [0, 0, 0, 0, 0, 32, 40, 50, 70, 100, 150], GEDULD_DOPPELT: 1.25,
  STRAFE: 0.035, STRAFE_MAX: 5,   // geht ein Gast, rückt die weiße Linie so weit vor (höchstens so oft); jede fertige Bestellung holt einen Schritt zurück
  MITNAHME: 0.6,        // so viel vom Schwung der beiden nimmt das neue Glas mit und rutscht damit weiter
};

export const punkteFuer = (stufe, kette) => stufe >= 10 ? K.PUNKTE[10]
  : Math.round(K.PUNKTE[stufe] * (1 + Math.min(K.KETTENBONUS_MAX, K.KETTENBONUS * Math.max(0, kette - 1))));

function zufall(z) { // mulberry32, Zustand liegt im Spielstand
  let t = z.rng = (z.rng + 0x6D2B79F5) >>> 0;
  t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function zieh(z) {
  let summe = 0; for (let s = 1; s < K.GEWICHT.length; s++) if (z.punkte >= K.AB[s]) summe += K.GEWICHT[s];
  let x = zufall(z) * summe;
  for (let s = 1; s < K.GEWICHT.length; s++) if (z.punkte >= K.AB[s]) { x -= K.GEWICHT[s]; if (x < 0) return s; }
  return 1;
}

// Die weiße Linie: rückt mit jedem Gast vor, der ohne Getränk geht
export const linie = z => K.LINIE + K.STRAFE * (z.vor || 0);
const geduldFuer = drinks => Math.max(1, ...drinks.map(d => K.GEDULD[d.s])) * (drinks.length > 1 ? K.GEDULD_DOPPELT : 1);

// Eigene Zufallsfolge, damit Bestellungen den Nachschub nicht verändern. warte > 0: gleich kommt die nächste.
const neueBestellung = seed => ({ rng: (seed ^ 0x5bd1e995) >>> 0, nr: 0, drinks: [], warte: 1 });
function bestelle(z) {
  const b = z.bestellung, [von, bis] = K.BESTELLUNG[Math.min(b.nr, K.BESTELLUNG.length - 1)];
  // nie eine Stufe, die schon als Nachschub kommt, und möglichst keine, die schon auf der Theke steht
  let nachschub = 1; for (let s = 1; s < K.GEWICHT.length; s++) if (z.punkte >= K.AB[s]) nachschub = s;
  const waehle = (a, e) => { const alle = []; for (let s = Math.max(a, nachschub + 1); s <= e; s++) alle.push(s);
    const frei = alle.filter(s => !z.glaeser.some(g => g.s === s && !g.weg)), l = frei.length ? frei : alle; return l.length ? l[Math.floor(zufall(b) * l.length)] : 0; };
  const erstes = waehle(von, Math.max(bis, nachschub + 1)), stufen = [erstes];
  if (b.nr >= K.DOPPELT_AB && zufall(b) < K.DOPPELT) { const zweites = waehle(Math.max(5, erstes - 2), erstes - 1); if (zweites) stufen.unshift(zweites); }
  b.drinks = stufen.map(s => ({ s, fertig: false })); b.nr++; b.geduld = b.voll = geduldFuer(b.drinks);
}
// Bestellte Getränke gehen sofort an den Gast: Trinkgeld, das Glas verlässt gleich die Theke
function serviere(z, ev) {
  const b = z.bestellung;
  if (b.warte > 0) { b.warte -= K.DT; if (b.warte > 0) return; b.warte = 0; bestelle(z); ev?.push({ art: 'bestellung', t: z.t }); }
  b.drinks.forEach((d, i) => {
    if (d.fertig) return;
    const g = z.glaeser.find(g => g.s === d.s && !g.flug && (!g.weg || (g.s === 10 && g.an === undefined))); if (!g) return;
    d.fertig = true; g.an = i; if (!g.weg) g.weg = z.t + K.SERVIEREN; g.vx = g.vy = 0;
    const punkte = K.TRINKGELD[d.s]; z.punkte += punkte; z.serviert = (z.serviert || 0) + 1;
    ev?.push({ art: 'serviert', s: d.s, platz: i, x: g.x, y: g.y, punkte, t: z.t, alle: b.drinks.every(x => x.fertig) });
  });
  if (!b.drinks.length) { b.warte = K.BESTELLPAUSE; return; }
  if (b.drinks.every(d => d.fertig)) { b.warte = K.BESTELLPAUSE; if (z.vor > 0) { z.vor--; ev?.push({ art: 'linie', vor: z.vor, t: z.t }); } return; }
  // der Gast wartet nicht ewig: läuft die Geduld ab, geht er, und die Linie rückt vor
  if (!(b.voll > 0)) b.geduld = b.voll = geduldFuer(b.drinks);   // Runde aus einer älteren Fassung
  b.geduld -= K.DT;
  if (b.geduld <= 0) { z.vor = Math.min(K.STRAFE_MAX, (z.vor || 0) + 1); z.geplatzt = (z.geplatzt || 0) + 1; b.drinks = []; b.warte = K.BESTELLPAUSE; ev?.push({ art: 'geplatzt', vor: z.vor, t: z.t }); }
}

export function neueRunde(seed = (Math.random() * 2 ** 32) >>> 0) {
  const z = { v: 1, rng: seed >>> 0, t: 0, nid: 1, glaeser: [], bereit: 1, naechstes: 1, ladezeit: 0, zielx: K.BREITE / 2,
    punkte: 0, gefahr: 0, druck: 0, aus: false, zehner: 0, hoechste: 1, ketteMax: 0, schuesse: 0, serviert: 0, bestellung: neueBestellung(seed) };
  z.bereit = zieh(z); z.naechstes = zieh(z);
  return z;
}

const glas = (z, s, x, y) => ({ id: z.nid++, s, x, y, vx: 0, vy: 0, r: K.RADIUS[s], rz: K.RADIUS[s], flug: false, reif: 0, kette: 0, kzeit: -9, weg: 0 });

// Für Tests und Simulation: ein ruhendes Glas hinstellen.
export function setze(z, s, x, y) { const g = glas(z, s, x, y); z.glaeser.push(g); return g; }

export function ziele(z, x) {
  if (!Number.isFinite(x)) return;
  const r = K.RADIUS[z.bereit]; z.zielx = Math.min(K.BREITE - r, Math.max(r, x));
}

export function schiesse(z, ev) {
  if (z.aus || z.ladezeit > 1e-9) return false;
  ziele(z, z.zielx);
  const g = glas(z, z.bereit, z.zielx, K.START_Y); g.vy = K.V0; g.flug = true; z.glaeser.push(g);
  z.bereit = z.naechstes; z.naechstes = zieh(z); z.ladezeit = K.LADEZEIT; z.schuesse++;
  ziele(z, z.zielx);
  ev?.push({ art: 'schuss', s: g.s, x: g.x, y: g.y, t: z.t });
  return true;
}

export const ruht = z => z.aus || !(z.druck > 3e-4) && z.glaeser.every(g => g.vx === 0 && g.vy === 0 && g.r === g.rz && !g.weg && z.t >= g.reif);

// Gläser, die für die Verlustregel zählen: über der Linie und nicht mehr im freien Flug.
export const zaehlende = z => z.glaeser.filter(g => !g.flug && !g.weg && g.y - g.r < linie(z) - 1e-9);

const masse = g => g.r ** K.MASSE * (g.flug ? K.SCHUB : 1);
function waende(g) {
  if (g.x < g.r) { g.x = g.r; if (g.vx < 0) g.vx = -g.vx * K.WAND; }
  else if (g.x > K.BREITE - g.r) { g.x = K.BREITE - g.r; if (g.vx > 0) g.vx = -g.vx * K.WAND; }
  if (g.y > K.LAENGE - g.r) { g.y = K.LAENGE - g.r; if (g.vy > 0) g.vy = 0; }
  else if (g.y < g.r) { g.y = g.r; if (g.vy < 0) g.vy = 0; }
}

const paare = [];
export function schritt(z, ev) {
  if (z.aus) return;
  const dt = K.DT, G = z.glaeser;
  z.t += dt; if (z.ladezeit > 0) z.ladezeit = Math.max(0, z.ladezeit - dt);

  for (const g of G) {
    if (g.r < g.rz) g.r = Math.min(g.rz, g.r + (g.rz - K.RADIUS[g.s - 1]) / K.WACHSEN * dt);
    const v = Math.hypot(g.vx, g.vy);
    if (v > 0) {
      if (g.flug) { const n = Math.max(0, v - K.BREMSE * dt); g.vx *= n / v; g.vy *= n / v; if (n === 0) g.flug = false; }
      else { const f = Math.exp(-K.DAEMPF * dt); g.vx *= f; g.vy *= f; if (v * f < K.RUHE_V) g.vx = g.vy = 0; }
      g.x += g.vx * dt; g.y += g.vy * dt;
    } else if (g.flug) g.flug = false;
    waende(g);
    if (g.flug && g.vx === 0 && g.vy === 0) g.flug = false;
  }

  // Berührungen: gleiche und reife Gläser merken, alle anderen auseinanderschieben und stoßen
  paare.length = 0; z.druck = 0;
  for (let runde = 0; runde < 4; runde++) {
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const a = G[i], b = G[j], rr = a.r + b.r; let dx = b.x - a.x, dy = b.y - a.y;
      const gleich = a.s === b.s && a.s < 10 && !a.weg && !b.weg, weit = rr + (gleich ? K.SOG : K.BERUEHR);
      if (dx > weit || dx < -weit || dy > weit || dy < -weit) continue;
      let dist = Math.hypot(dx, dy); if (dist > weit) continue;
      if (gleich && z.t >= a.reif && z.t >= b.reif) {
        if (dist <= rr + K.BERUEHR) { if (runde === 0 && !a.fort && !b.fort) { a.fort = b.fort = true; paare.push(a, b); } }
        else if (runde === 0 && dist > 1e-9 && !(a.zug > K.ZUGZEIT) && !(b.zug > K.ZUGZEIT)) { const zug = K.ZUG * dt / dist; a.zug = (a.zug || 0) + dt; b.zug = (b.zug || 0) + dt; if (!a.flug) { a.vx += dx * zug; a.vy += dy * zug; } if (!b.flug) { b.vx -= dx * zug; b.vy -= dy * zug; } }
        continue;
      }
      if (dist > rr + K.BERUEHR) continue;
      if (a.fort || b.fort || dist >= rr) continue;
      if (dist < 1e-9) { dx = 0; dy = 1e-6 * (a.id < b.id ? 1 : -1); dist = Math.abs(dy); }
      const nx = dx / dist, ny = dy / dist, ma = masse(a), mb = masse(b), tief = rr - dist;
      if (runde === 3 && tief > z.druck) z.druck = tief;
      a.x -= nx * tief * mb / (ma + mb); a.y -= ny * tief * mb / (ma + mb);
      b.x += nx * tief * ma / (ma + mb); b.y += ny * tief * ma / (ma + mb);
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) {
        const va = Math.hypot(a.vx, a.vy), vb = Math.hypot(b.vx, b.vy);
        const p = -(1 + K.PRALL) * vn / (1 / ma + 1 / mb);
        a.vx -= p / ma * nx; a.vy -= p / ma * ny; b.vx += p / mb * nx; b.vy += p / mb * ny;
        for (const [g, v0] of [[a, va], [b, vb]]) {
          if (g.flug && Math.hypot(g.vx, g.vy) < K.FEST) g.flug = false;
          if (!g.flug) { const max = K.DAEMPF * K.MAX_WEG * 2 * g.rz, v = Math.hypot(g.vx, g.vy); if (v > max) { g.vx *= max / v; g.vy *= max / v; } }
        }
        if (-vn > 0.15) a.zug = b.zug = 0;
        if (runde === 0 && -vn > 0.15) ev?.push({ art: 'stoss', s: Math.max(a.s, b.s), x: a.x + nx * a.r, y: a.y + ny * a.r, kraft: Math.min(1, -vn / K.V0), t: z.t });
      }
      waende(a); waende(b);
    }
  }

  // Verschmelzen: jedes Glas höchstens einmal je Schritt
  for (let i = 0; i < paare.length; i += 2) {
    const a = paare[i], b = paare[i + 1], s = a.s + 1;
    // ein drittes gleiches Glas ganz in der Nähe geht mit auf: gleiches Ergebnis, mehr Punkte
    let c = null; for (const g of G) if (g !== a && g !== b && g.s === a.s && !g.fort && !g.weg && z.t >= g.reif
      && Math.min(Math.hypot(g.x - a.x, g.y - a.y) - g.r - a.r, Math.hypot(g.x - b.x, g.y - b.y) - g.r - b.r) <= K.SOG) { c = g; c.fort = true; break; }
    const kette = 1 + Math.max(z.t - a.kzeit <= K.KETTENFENSTER ? a.kette : 0, z.t - b.kzeit <= K.KETTENFENSTER ? b.kette : 0);
    const n = glas(z, s, (a.x * b.r + b.x * a.r) / (a.r + b.r), (a.y * b.r + b.y * a.r) / (a.r + b.r));
    if (c) { n.x = (2 * n.x + c.x) / 3; n.y = (2 * n.y + c.y) / 3; }
    n.r = Math.max(a.r, b.r); n.vx = (a.vx + b.vx + (c ? c.vx : 0)) * K.MITNAHME; n.vy = (a.vy + b.vy + (c ? c.vy : 0)) * K.MITNAHME;
    { const max = K.DAEMPF * K.MAX_WEG * 2 * n.rz, v = Math.hypot(n.vx, n.vy); if (v > max) { n.vx *= max / v; n.vy *= max / v; } }
    n.reif = z.t + K.KETTENSCHRITT; n.kette = kette; n.kzeit = z.t;
    const punkte = punkteFuer(s, kette) * (c && s < 10 ? K.DREIER : 1); z.punkte += punkte;
    if (s > z.hoechste) z.hoechste = s; if (kette > z.ketteMax) z.ketteMax = kette;
    G.splice(G.indexOf(a), 1); G.splice(G.indexOf(b), 1); if (c) G.splice(G.indexOf(c), 1); waende(n); G.push(n);
    ev?.push({ art: 'verschmelzen', s, x: n.x, y: n.y, kette, punkte, drei: !!c, t: z.t });
    if (s === 10) { n.weg = z.t + K.FEIER; z.zehner++; ev?.push({ art: 'zehn', x: n.x, y: n.y, nr: z.zehner, t: z.t }); }
  }
  paare.length = 0;
  z.bestellung ??= neueBestellung(z.rng);   // Runde aus einer älteren Fassung
  serviere(z, ev);

  for (let i = G.length - 1; i >= 0; i--) if (G[i].weg && z.t >= G[i].weg) { ev?.push({ art: 'weg', s: G[i].s, x: G[i].x, y: G[i].y, platz: G[i].an ?? -1, t: z.t }); G.splice(i, 1); }

  // Linie
  const grenze = linie(z); let drueber = false; for (const g of G) if (!g.flug && !g.weg && g.y - g.r < grenze - 1e-9) { drueber = true; break; }
  if (drueber) {
    if (z.gefahr === 0) ev?.push({ art: 'gefahr', t: z.t });
    z.gefahr += dt;
    if (z.gefahr >= K.FRIST) { z.aus = true; ev?.push({ art: 'aus', t: z.t, punkte: z.punkte }); }
  } else if (z.gefahr > 0) { z.gefahr = 0; ev?.push({ art: 'gerettet', t: z.t }); }
}
