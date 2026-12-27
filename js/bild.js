// Zeichnet Theke, Gläser und Effekte auf die Leinwand. Gerechnet wird flach (regeln.js),
// hier wird nur mit derselben Kamera wie in werkzeuge/szene.py in die schräge Ansicht umgerechnet.
import { K, linie } from './regeln.js';
import { SZENE } from './szene.js';
import { G, NAMEN, bahn, ort, stelle, glasOrt, trinkbild, juble, neu as neueGaeste, schritt as gaesteSchritt } from './gaeste.js';

const [BX, HY] = SZENE.bild;
// Kamera wie in Blender: Blick entlang f, r nach rechts, o nach oben
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ORT = SZENE.kamera.ort, F_ = norm(sub(SZENE.kamera.blick, ORT)), R_ = norm(kreuz(F_, [0, 0, 1])), O_ = kreuz(R_, F_);
const TAN = Math.tan(SZENE.kamera.vfov * Math.PI / 360), SEITE = BX / HY;
const FLACH = Math.abs(F_[2]); // so stark ist ein Kreis auf der Theke gestaucht
const aus = [0, 0, 0];
// Punkt auf der Theke (x, y, Höhe) → Bildpunkt (u, v) im ganzen Szenenbild und Tiefe
function proj(x, y, h = 0) {
  const dx = x - K.BREITE / 2 - ORT[0], dy = y - ORT[1], dz = h - ORT[2];
  const zc = dx * F_[0] + dy * F_[1] + dz * F_[2];
  aus[0] = ((dx * R_[0] + dy * R_[1] + dz * R_[2]) / (zc * TAN * SEITE) + 1) / 2 * BX;
  aus[1] = (1 - (dx * O_[0] + dy * O_[1] + dz * O_[2]) / (zc * TAN)) / 2 * HY;
  aus[2] = zc; return aus;
}
const TIEFE_REF = proj(SZENE.ref[0], SZENE.ref[1])[2];
const TIEFE_BODEN = proj(SZENE.ref[0], SZENE.ref[1], G.BODEN)[2];
const PX_REF = Math.abs(proj(SZENE.ref[0] + .5, SZENE.ref[1])[0] - proj(SZENE.ref[0] - .5, SZENE.ref[1])[0]); // Bildpunkte je Thekenlänge am Bezugspunkt

// Farben für die Kreis-Fassung (ohne Bilder) und für Effekte
const FARBE = [null, '#E9A51B', '#B3121E', '#9FD9D2', '#F26A12', '#3A2014', '#8CC043', '#1C7FDB', '#F3E6B4', '#6B1247', '#F0738F'];
const MAX_EFFEKTE = 40;

export function erzeuge(canvas) {
  const c = canvas.getContext('2d', { alpha: true });
  let dpr = 1, b = 0, h = 0, F = 1, ox = 0, oy = 0, kreise = false, sparsam = false, ruhig = false, dunkel = false;
  const bilder = [], theke = new Image(), major = new Image(); let majorDa = false;
  const gaeste = neueGaeste(); let gaesteZeit = 0, namen = [false, false, false], oben = 0, unten = 1e9; const vorn = [], hinten = [], schilder = [];
  const lade = (img, src) => new Promise(ok => { img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => ok(true)); img.onerror = () => ok(false); img.src = src; });
  const geladen = Promise.all([lade(theke, 'bilder/theke.webp'), ...Array.from({ length: 10 }, (_, i) => { const im = new Image(); bilder[i + 1] = im; return lade(im, `bilder/glas-${String(i + 1).padStart(2, '0')}.webp`); })])
    .then(r => {
      kreise = r.includes(false);
      // jedes Glasbild einmal zeichnen, damit das erste große Glas im Spiel keinen Ruckler macht
      if (!kreise) try { const w = document.createElement('canvas'); w.width = w.height = 512; const wc = w.getContext('2d'); for (let s = 1; s <= 10; s++) { wc.drawImage(bilder[s], 0, 0); wc.drawImage(bilder[s], 0, 0, 256, 256); } wc.getImageData(0, 0, 1, 1); } catch { /* nur Vorwärmen */ }
      return !kreise;
    });
  lade(major, 'bilder/major.webp').then(ok => { majorDa = ok; });

  const effekte = Array.from({ length: MAX_EFFEKTE }, () => ({ art: '', x: 0, y: 0, t0: 0, dauer: 0, s: 1, text: '', wert: 0 }));
  let naechster = 0, meldung = '', meldungBis = 0;
  function effekt(art, x, y, jetzt, dauer, s = 1, text = '', wert = 0) {
    const e = effekte[naechster]; naechster = (naechster + 1) % MAX_EFFEKTE;
    e.art = art; e.x = x; e.y = y; e.t0 = jetzt; e.dauer = dauer; e.s = s; e.text = text; e.wert = wert;
  }

  function passe(platz, breit, hoch, pixel) {
    dpr = Math.min(3, pixel || 1); b = breit; h = hoch;
    const bw = Math.round(b * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    // Kasten um die Theke im Szenenbild, oben mit Luft für hohe Gläser
    const B = bahn(), x0 = proj(B.xa - G.R * .85, B.ya, G.BODEN)[0], x1 = proj(B.xb + G.R * .85, B.ya, G.BODEN)[0], y1 = proj(0, B.ya - G.R * .9, G.BODEN)[1] + 4, y0 = proj(K.BREITE / 2, K.LAENGE, .2)[1];
    F = Math.min((platz.width + 26) / (x1 - x0),   // die Burger rollen bis fast an den Bildschirmrand
      platz.height / (y1 - y0));
    ox = platz.left + platz.width / 2 - (x0 + x1) / 2 * F; oy = platz.top + platz.height / 2 - (y0 + y1) / 2 * F; oben = platz.top; unten = platz.bottom;
  }
  const sx = u => ox + u * F, sy = v => oy + v * F;
  function punkt(x, y, hoehe = 0) { const p = proj(x, y, hoehe); return { x: sx(p[0]), y: sy(p[1]) }; }
  // Bildschirm-x → Theken-x auf Höhe des bereiten Glases (dort ist die Umrechnung eine Gerade)
  function xVon(clientX) { const a = sx(proj(0, K.START_Y)[0]), e = sx(proj(K.BREITE, K.START_Y)[0]); return (clientX - a) / (e - a) * K.BREITE; }

  function glas(s, x, y, skala, alpha, hoehe = 0) {
    const p = proj(x, y, hoehe), m = TIEFE_REF / p[2], px = sx(p[0]), py = sy(p[1]);
    if (alpha < 1) c.globalAlpha = alpha;
    if (kreise) {
      const rx = K.RADIUS[s] * PX_REF * m * F * skala;
      c.fillStyle = FARBE[s]; c.beginPath(); c.ellipse(px, py, rx, rx * FLACH, 0, 0, 6.2832); c.fill();
      c.fillStyle = '#fff'; c.font = `600 ${Math.max(9, rx * .9)}px -apple-system, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, px, py);
    } else {
      const g = SZENE.glaeser[s], k = F * m * skala;
      c.drawImage(bilder[s], px - g.ax * k, py - g.ay * k, g.b * k, g.h * k);
    }
    if (alpha < 1) c.globalAlpha = 1;
  }
  function ellipse(x, y, r, breite, farbe, alpha) {
    const p = proj(x, y), m = TIEFE_REF / p[2], rx = r * PX_REF * m * F;
    c.globalAlpha = alpha; c.strokeStyle = farbe; c.lineWidth = breite; c.beginPath(); c.ellipse(sx(p[0]), sy(p[1]), rx, rx * FLACH, 0, 0, 6.2832); c.stroke(); c.globalAlpha = 1;
  }
  function schrift(text, px, py, groesse, alpha, farbe = '#fff') {
    c.globalAlpha = alpha; c.font = `600 ${groesse}px -apple-system, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = Math.max(3, groesse * .22); c.strokeStyle = 'rgba(12,14,16,.7)'; c.lineJoin = 'round'; c.strokeText(text, px, py); c.fillStyle = farbe; c.fillText(text, px, py); c.globalAlpha = 1;
  }
  const raus = t => 1 - (1 - t) ** 3;

  // Ein Burger: das passende Bild vom Blatt, je nachdem ob er rollt, hüpft, trinkt oder jubelt. Reihenfolge der Bilder: werkzeuge/major/bilder.mjs
  // neig: Schräglage um den Fußpunkt. rand: so weit bleibt der Fußpunkt vom Bildschirmrand weg (Bruchteil des Radius).
  const fuss = { x: 0, y: 0, r: 0 };
  function zelle(nr, x, y, hoehe, alpha = 1, spiegel = false, neig = 0, rand = 0) {
    const M = SZENE.major, p = proj(x, y, G.BODEN + hoehe), m = TIEFE_BODEN / p[2], k = F * m * G.R / M.r / M.q, r = G.R * PX_REF * m * F, py = sy(p[1]), z = M.z;
    let px = sx(p[0]); if (rand && b > 2 * rand * r) px = Math.min(b - rand * r, Math.max(rand * r, px));
    if (alpha < 1) c.globalAlpha = alpha;
    if (spiegel || neig) { c.save(); c.translate(px, py); if (neig) c.rotate(neig); if (spiegel) c.scale(-1, 1); c.drawImage(major, nr % M.sp * z, Math.floor(nr / M.sp) * z, z, z, -M.ax * k, -M.ay * k, z * k, z * k); c.restore(); }
    else c.drawImage(major, nr % M.sp * z, Math.floor(nr / M.sp) * z, z, z, px - M.ax * k, py - M.ay * k, z * k, z * k);
    if (alpha < 1) c.globalAlpha = 1;
    fuss.x = px; fuss.y = py; fuss.r = r; return fuss;
  }
  // weicher Schatten am Boden, nach rechts wie bei der Theke; im Sprung kleiner und blasser
  function bodenschatten(x, y, r, hoehe, staerke) {
    const p = proj(x + r * .18, y - r * .05, G.BODEN), m = TIEFE_BODEN / p[2], luft = 1 / (1 + hoehe * 14), rx = r * PX_REF * m * F * (1.25 - .3 * (1 - luft));
    c.save(); c.translate(sx(p[0]), sy(p[1])); c.scale(1, FLACH * .8); const v = c.createRadialGradient(0, 0, rx * .3, 0, 0, rx);
    v.addColorStop(0, `rgba(10,12,16,${staerke * luft})`); v.addColorStop(1, 'rgba(10,12,16,0)'); c.fillStyle = v; c.beginPath(); c.arc(0, 0, rx, 0, 6.2832); c.fill(); c.restore();
  }
  function burger(bg, jetzt) {
    const M = SZENE.major, o = stelle(bg, gaeste.B), x = o.x, y = o.y, mod = (i, n) => ((i % n) + n) % n;
    let nr, spiegel = false;
    if (bg.art === 'trinkt' || bg.art === 'wartet') {
      const seite = bg.seite, d = gaeste.drinks[bg.glas], fest = bg.art === 'wartet';
      if (fest) { nr = M.dreh + Math.round(Math.abs(bg.blick) / 15); spiegel = bg.blick > 0; }
      else { nr = M.trink + (seite ? 3 * M.nt : 0) + d.art * M.nt + trinkbild(bg.t); spiegel = seite > 0; }
    } else if (bg.art === 'jubelt' && !bg.dreht && Math.abs(bg.blick) < 45) nr = M.jubel + mod(Math.round(bg.arme * M.nj), M.nj);
    else if (bg.art !== 'rollt' && bg.art !== 'umfaehrt') { nr = M.dreh + Math.round(Math.min(90, Math.abs(bg.blick)) / 15); spiegel = bg.blick > 0; }
    else {
      const i = Math.round(bg.dir * bg.phi / 6.28319 * M.n);   // rückwärts rollt er andersherum
      nr = bg.k === 0 ? mod(i, M.n) : bg.k === 2 ? mod(-i, M.n) : M.n + mod(bg.k === 1 ? i : -i, M.n); spiegel = bg.k === 1;
    }
    const hicks = bg.hick > 0 ? Math.sin(Math.PI * (1 - bg.hick / G.HICKS)) : 0, h = bg.hoehe + hicks * .016;
    bodenschatten(x, y, G.R, h, .42); const f = zelle(nr, x, y, h, 1, spiegel, bg.neig, .85), gr = Math.min(17, Math.max(11, f.r * .62));
    if (hicks > 0) schilder.push({ text: 'hicks', x: f.x + f.r * .9, y: f.y - f.r * 2.2 - hicks * 6, gr: gr * .85, alpha: Math.min(1, hicks * 1.6), farbe: '#fff' });
    if (namen[bg.nr]) schilder.push({ text: NAMEN[bg.nr], x: f.x, y: f.y - f.r * 2.55 - gr * .5 - Math.sin(jetzt / 520 + bg.nr * 2) * 1.5, gr, alpha: 1, farbe: '#F1CF8C' });
  }
  // Ist an dieser Stelle neben der Theke Platz für einen Burger, ohne dass er aus dem Bild oder unter die Leisten rollt?
  gaeste.raum = (x, y) => { const p = proj(x, y, G.BODEN), r = G.R * PX_REF * TIEFE_BODEN / p[2] * F, px = sx(p[0]), py = sy(p[1]); return px - r * .85 >= 0 && px + r * .85 <= b && py <= unten + 6 && py - 2.2 * r >= oben - 6; };
  // Welcher Burger liegt unter dem Finger? -1: keiner
  function gastBei(cx, cy) {
    for (const bg of gaeste.burger) { const o = stelle(bg, gaeste.B), p = proj(o.x, o.y, G.BODEN + bg.hoehe), r = G.R * PX_REF * TIEFE_BODEN / p[2] * F; if (Math.hypot(cx - sx(p[0]), cy - (sy(p[1]) - r)) < Math.max(22, r * 1.25)) return bg.nr; }
    return -1;
  }
  function drink(d) {   // solange ein Burger das Glas hält, steckt es in seinem Bild
    if (d.inHand) return; const o = glasOrt(d, gaeste.B), alpha = d.da ? Math.min(1, d.t / .4) : 1 - d.t / .4; if (alpha <= 0) return;
    bodenschatten(o.x, o.y, .019, 0, .3 * alpha); zelle(SZENE.major.glas + d.art + (d.leer ? 3 : 0), o.x, o.y, 0, alpha);
  }
  // Gäste hinter der Theke (vor dem Thekenbild) oder daneben und davor (danach)
  function gaesteZeichnen(hinter, jetzt) {
    if (!majorDa || kreise) return;
    const L = hinter ? hinten : vorn; L.length = 0;
    for (const bg of gaeste.burger) { const y = stelle(bg, gaeste.B).y - bg.hoehe * .01; if ((ort(bg.s, gaeste.B).y > K.LAENGE) === hinter) L.push({ y, bg }); }
    for (const d of gaeste.drinks) { const y = glasOrt(d, gaeste.B).y; if ((y > K.LAENGE) === hinter) L.push({ y, d }); }
    L.sort(nachTiefe); for (const e of L) e.bg ? burger(e.bg, jetzt) : drink(e.d);
  }

  let linieY = K.LINIE, linieZeit = 0;
  const ordnung = []; const nachTiefe = (a, b) => b.y - a.y;
  // z: Spielstand. o: { zieht, jetzt (ms), gefahr (0…1) }
  function zeichne(z, o) {
    const jetzt = o.jetzt;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, b, h);
    if (!ruhig) gaesteSchritt(gaeste, Math.min(.05, Math.max(0, (jetzt - gaesteZeit) / 1000)), z.schuesse); gaesteZeit = jetzt;
    schilder.length = 0; gaesteZeichnen(true, jetzt);
    if (kreise) {
      const a = proj(0, 0), ax = sx(a[0]), ay = sy(a[1]), bb = proj(K.BREITE, 0), bx = sx(bb[0]), d = proj(K.BREITE, K.LAENGE), dx = sx(d[0]), dy = sy(d[1]), e = proj(0, K.LAENGE), ex = sx(e[0]);
      c.fillStyle = '#1b1e22'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, ay); c.lineTo(dx, dy); c.lineTo(ex, dy); c.closePath(); c.fill();
    } else c.drawImage(theke, ox, oy, BX * F, HY * F);

    // weiße Linie; bei Gefahr dicker, gestrichelt und in Bewegung (nicht nur an der Farbe erkennbar)
    // die Linie gleitet an ihren neuen Platz, wenn ein Gast gegangen ist oder eine Bestellung sie zurückholt
    const soll = linie(z); linieY = ruhig || Math.abs(soll - linieY) > .3 ? soll : linieY + (soll - linieY) * Math.min(1, (jetzt - linieZeit) / 180); linieZeit = jetzt;
    const l0 = proj(0, linieY), lx0 = sx(l0[0]), ly = sy(l0[1]), lx1 = sx(proj(K.BREITE, linieY)[0]), dick = Math.max(2, 3.2 * F);
    c.lineCap = 'butt'; c.strokeStyle = '#fff';
    if (o.gefahr > 0) {
      const puls = ruhig ? 1 : .65 + .35 * Math.sin(jetzt / 90);
      c.globalAlpha = puls; c.lineWidth = dick * 2.2; c.setLineDash([14, 8]); c.lineDashOffset = ruhig ? 0 : -jetzt / 22;
      c.beginPath(); c.moveTo(lx0, ly); c.lineTo(lx1, ly); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    } else { c.globalAlpha = .92; c.lineWidth = dick; c.beginPath(); c.moveTo(lx0, ly); c.lineTo(lx1, ly); c.stroke(); c.globalAlpha = 1; }

    // Ziellinie bis zum ersten Glas in der Bahn
    if (!z.aus) {
      const r = K.RADIUS[z.bereit]; let ende = K.LAENGE - r, treffer = null;
      for (const g of z.glaeser) { const dx = Math.abs(g.x - z.zielx), rr = g.r + r; if (dx < rr && g.y > K.START_Y) { const y = g.y - Math.sqrt(rr * rr - dx * dx); if (y < ende) { ende = y; treffer = g; } } }
      const p0 = proj(z.zielx, K.START_Y + r), x0 = sx(p0[0]), y0 = sy(p0[1]), p1 = proj(z.zielx, Math.max(K.START_Y + r, ende)), x1 = sx(p1[0]), y1 = sy(p1[1]);
      c.globalAlpha = o.zieht ? .9 : .55; c.lineWidth = Math.max(2.5, 3.4 * F); c.setLineDash([1, 8]); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; c.lineCap = 'butt';
      if (o.zieht) ellipse(z.zielx, Math.max(K.START_Y + r, ende), r, 1.5, '#fff', .55);
    }

    // Effekte unter den Gläsern: Ringe auf der Theke
    if (!sparsam) for (const e of effekte) {
      if (!e.art || e.art === 'text') continue; const t = (jetzt - e.t0) / e.dauer; if (t >= 1 || t < 0) { if (t >= 1) e.art = ''; continue; }
      if (e.art === 'ring') ellipse(e.x, e.y, K.RADIUS[e.s] * (1 + 1.3 * raus(t)), 1.5 + 3 * (1 - t) * F * (1 + e.s * .25), '#fff', (1 - t) * .8);
      else if (e.art === 'stoss') ellipse(e.x, e.y, .012 + .03 * raus(t), 1.5, '#fff', (1 - t) * e.wert * .7);
      else if (e.art === 'zehn') for (let i = 0; i < 3; i++) { const u = t * 1.3 - i * .15; if (u > 0 && u < 1) ellipse(e.x, e.y, K.RADIUS[10] * (1 + 2.6 * raus(u)), 2 + 5 * (1 - u), i === 1 ? '#E6BE72' : '#fff', (1 - u) * .9); }
    }

    // bei Gefahr: Ring um jedes Glas, das über die Linie reicht
    if (o.gefahr > 0) for (const g of z.glaeser) if (!g.flug && !g.weg && g.y - g.r < soll) ellipse(g.x, g.y, g.r * (ruhig ? 1.25 : 1.2 + .12 * Math.sin(jetzt / 90)), Math.max(2.5, 4 * F), '#fff', .9);

    // Gläser von hinten nach vorn, das bereite Glas zuletzt
    ordnung.length = 0; for (const g of z.glaeser) ordnung.push(g); ordnung.sort(nachTiefe);
    for (const g of ordnung) {
      let skala = g.r / K.RADIUS[g.s], alpha = 1;
      if (g.an !== undefined) { if (!ruhig) skala *= 1 + .07 * Math.sin(Math.min(1, 1 - (g.weg - z.t) / K.SERVIEREN) * 3.14); }   // bestellt: gleich fliegt es zum Gast
      else if (g.weg) { const rest = (g.weg - z.t) / K.FEIER; if (!ruhig) skala *= 1 + .05 * Math.sin((1 - rest) * 19); if (rest < .22) { alpha = Math.max(0, rest / .22); if (!ruhig) skala *= 1 + (.22 - rest) * .8; } }
      glas(g.s, g.x, g.y, skala, alpha);
    }
    if (!z.aus) { const p = 1 - z.ladezeit / K.LADEZEIT; glas(z.bereit, z.zielx, K.START_Y, ruhig ? 1 : .86 + .14 * raus(p), Math.min(1, p * 1.8)); }

    gaesteZeichnen(false, jetzt);
    for (const s of schilder) { c.font = `600 ${s.gr}px -apple-system, system-ui, sans-serif`; const halb = c.measureText(s.text).width / 2 + 5; schrift(s.text, Math.min(b - halb, Math.max(halb, s.x)), s.y, s.gr, s.alpha, s.farbe); }

    // Punkte und Kettenanzeige über den Gläsern
    for (const e of effekte) {
      if (e.art !== 'text') continue; const t = (jetzt - e.t0) / e.dauer; if (t >= 1 || t < 0) { if (t >= 1) e.art = ''; continue; }
      const p = proj(e.x, e.y, .05 + e.s * .008), gr = Math.max(13, (15 + e.s * 2.2) * Math.min(1.4, F * 2.6));
      c.font = `600 ${gr}px -apple-system, system-ui, sans-serif`; const halb = c.measureText(e.text).width / 2 + 10;
      const px = Math.min(b - halb, Math.max(halb, sx(p[0]))), py = sy(p[1]) - (ruhig ? 0 : 26 * raus(t)), a = t < .7 ? 1 : (1 - t) / .3;
      schrift(e.text, px, py, gr, a, e.wert >= 3 ? '#F1CF8C' : '#fff');
    }
    if (jetzt < meldungBis) {
      const rest = (meldungBis - jetzt) / 400, p = proj(K.BREITE / 2, .3, .05);
      schrift(meldung, sx(p[0]), sy(p[1]), Math.max(17, 46 * F), Math.min(1, rest), '#F1CF8C');
    }
  }

  // Ereignisse aus regeln.js → Effekte
  function ereignis(e, jetzt) {
    if (!ruhig && (e.art === 'serviert' || (e.art === 'verschmelzen' && (e.kette >= 3 || e.drei || e.s >= 7)))) juble(gaeste, e.art === 'serviert' && e.alle);
    if (e.art === 'serviert') effekt('ring', e.x, e.y, jetzt, ruhig ? 1 : 600, e.s);
    if (e.art === 'verschmelzen') {
      effekt('ring', e.x, e.y, jetzt, ruhig ? 1 : 380 + e.s * 25, e.s);
      for (const a of effekte) if (a.art === 'text' && Math.abs(a.x - e.x) < .3 && Math.abs(a.y - e.y) < .14) a.art = '';
      if (e.s < 10) effekt('text', e.x, e.y, jetzt, 900, e.s, (e.drei ? 'Dreier  ' : '') + (e.kette >= 2 ? `Kette ×${e.kette}  ` : '') + '+' + e.punkte.toLocaleString('de-DE'), e.kette);
    } else if (e.art === 'stoss' && e.kraft > .25 && !ruhig) effekt('stoss', e.x, e.y, jetzt, 220, e.s, '', e.kraft);
    else if (e.art === 'zehn') effekt('zehn', e.x, e.y, jetzt, ruhig ? 1 : 1100, 10);
  }

  return {
    geladen, passe, zeichne, ereignis, punkt, xVon, gaeste, gastBei,
    set namen(x) { namen = x; },
    melde(text, jetzt, ms = 1900) { meldung = text; meldungBis = jetzt + ms; },
    leere() { for (const e of effekte) e.art = ''; meldungBis = 0; },
    set sparsam(x) { sparsam = x; }, get sparsam() { return sparsam; },
    set ruhig(x) { ruhig = x; }, set dunkel(x) { dunkel = x; },
    get kreise() { return kreise; }, set kreise(x) { kreise = x; },
  };
}
