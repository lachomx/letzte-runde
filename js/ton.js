// Leise, eigene Töne über Web Audio. „ambient“ lässt laufende Musik (Spotify) auf dem iPhone weiterspielen.
// Alles hier darf scheitern: ohne Ton läuft das Spiel genauso.
let ctx = null, an = true, rauschen = null, aus = null, letzterStoss = 0;
export const schalte = x => { an = x; };

// Beim ersten Tippen aufrufen: Browser erlauben Ton erst nach einer Eingabe.
export function wecke() {
  if (!an) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    const K = globalThis.AudioContext || globalThis.webkitAudioContext; if (!K) return;
    if (!ctx) {
      ctx = new K(); aus = ctx.createGain(); aus.gain.value = .9; aus.connect(ctx.destination);
      rauschen = ctx.createBuffer(1, ctx.sampleRate * .4, ctx.sampleRate); const d = rauschen.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
const bereit = () => an && ctx && ctx.state === 'running';

function ton(hz, dauer, laut, wann = 0, art = 'sine', ziel = null) {
  const t = ctx.currentTime + wann, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = art; o.frequency.setValueAtTime(hz, t); if (ziel) o.frequency.exponentialRampToValueAtTime(ziel, t + dauer);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
  o.connect(g).connect(aus); o.start(t); o.stop(t + dauer + .02);
}
function hauch(dauer, laut, von, bis) {
  const t = ctx.currentTime, q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  q.buffer = rauschen; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
  q.connect(f).connect(g).connect(aus); q.start(t); q.stop(t + dauer + .02);
}
const versuch = f => { if (bereit()) try { f(); } catch { /* still */ } };
const TONLEITER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];

// Schuss: kurzes Rutschen, größere Gläser tiefer
export const schuss = s => versuch(() => hauch(.16, .05, 1400 - s * 90, 420 - s * 20));
// Stoß: Gläserklirren, größere tiefer, härtere lauter
export const stoss = (s, kraft) => versuch(() => {
  const jetzt = ctx.currentTime; if (jetzt - letzterStoss < .045) return; letzterStoss = jetzt;
  const hz = 3400 * (1 - s * .055), l = .012 + .05 * kraft;
  ton(hz, .09 + s * .012, l); ton(hz * 1.48, .06, l * .5);
});
// Verschmelzen: heller Glockenton, steigt mit jedem Schritt der Kette; große Stufen bekommen einen tiefen Unterton
export const verschmelzen = (s, kette) => versuch(() => {
  const n = TONLEITER[Math.min(TONLEITER.length - 1, s - 2 + (kette - 1))], hz = 392 * 2 ** (n / 12), d = .28 + s * .035;
  ton(hz, d, .075, 0, 'triangle'); ton(hz * 2, d * .6, .022);
  if (s >= 5) ton(hz / 4, d * 1.3, .03 + s * .007);
});
// Stufe 10: kleiner Aufstieg
export const zehn = () => versuch(() => { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => ton(261.6 * 2 ** (n / 12), .55, .06, i * .07, 'triangle')); ton(65.4, 1.1, .09); hauch(.6, .03, 3000, 9000); });
// Bestellung: kurzer Zettel-Ton; serviert: Tresenglocke
export const bestellung = () => versuch(() => { ton(880, .09, .03, 0, 'triangle'); ton(1175, .14, .03, .08, 'triangle'); });
export const serviert = () => versuch(() => { ton(2093, .7, .045); ton(4186 * 1.01, .35, .014); ton(2093, .8, .04, .13); });
// Warnung an der Linie: zwei tiefe Schläge
// Gast geht ohne Getränk: zwei fallende Töne
export const geplatzt = () => versuch(() => { ton(392, .16, .05, 0, 'triangle'); ton(277, .3, .05, .15, 'triangle'); });
export const warnung = () => versuch(() => { ton(170, .12, .09, 0, 'square'); ton(170, .12, .09, .16, 'square'); });
export const gerettet = () => versuch(() => { ton(523, .14, .05, 0, 'triangle'); ton(784, .22, .05, .09, 'triangle'); });
export const ende = () => versuch(() => { ton(392, .3, .07, 0, 'triangle'); ton(311, .3, .07, .2, 'triangle'); ton(196, .7, .08, .4, 'triangle'); });
export const orden = () => versuch(() => { ton(1047, .25, .05, 0, 'triangle'); ton(1568, .4, .05, .1, 'triangle'); });
export const tipp = () => versuch(() => ton(660, .05, .025));
