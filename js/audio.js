// Les bruitages et la musique sont fabriqués par le code. Seul le public vient de vrais enregistrements libres de droits.
let ctx, sortie, salle, musique, tempsM = 0, pas = 0, boucle, morceau = null;
export let muet = false;
export function reveiller() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); const comp = ctx.createDynamicsCompressor(); sortie = ctx.createGain(); sortie.gain.value = muet ? 0 : .8; sortie.connect(comp).connect(ctx.destination);
    musique = ctx.createGain(); musique.gain.value = .32; musique.connect(sortie);
    salle = ctx.createGain(); salle.gain.value = .8; salle.connect(sortie);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function couper(oui) { muet = oui; if (sortie) sortie.gain.setTargetAtTime(oui ? 0 : .8, ctx.currentTime, .02); }

function note(f, t = 0, d = .2, { type = 'square', v = .2, vers, filtre, dest = sortie, attaque = .005 } = {}) {
  const t0 = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0);
  if (vers) o.frequency.exponentialRampToValueAtTime(vers, t0 + d);
  g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + attaque); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
  let n = o; if (filtre) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(filtre, t0); b.frequency.exponentialRampToValueAtTime(Math.max(80, filtre / 4), t0 + d); b.Q.value = 6; o.connect(b); n = b; }
  n.connect(g).connect(dest); o.start(t0); o.stop(t0 + d + .05); return o;
}
let bruitB;
function bruit(t = 0, d = .1, { v = .2, f = 4000, type = 'highpass', dest = sortie, vers } = {}) {
  if (!bruitB) { bruitB = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const x = bruitB.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const t0 = ctx.currentTime + t, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruitB; s.loop = true;
  b.type = type; b.frequency.setValueAtTime(f, t0); if (vers) b.frequency.exponentialRampToValueAtTime(vers, t0 + d);
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); s.connect(b).connect(g).connect(dest); s.start(t0); s.stop(t0 + d + .02);
}
function vibrer(o, f, prof) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = f; g.gain.value = prof; l.connect(g).connect(o.frequency); l.start(); l.stop(ctx.currentTime + 2); }

export const BUZZ = {
  klaxon:    { nom: 'Klaxon',    f: () => { for (const t of [0, .2]) { note(349, t, .16, { type: 'sawtooth', v: .2 }); note(440, t, .16, { type: 'sawtooth', v: .2 }); } } },
  coin:      { nom: 'Coin-coin', f: () => { for (const t of [0, .18]) note(520, t, .13, { type: 'sawtooth', v: .35, vers: 260, filtre: 1800 }); } },
  boing:     { nom: 'Boing',     f: () => vibrer(note(140, 0, .7, { type: 'sine', v: .5, vers: 420 }), 14, 60) },
  laser:     { nom: 'Laser',     f: () => { for (const t of [0, .12, .24]) note(1800, t, .14, { type: 'square', v: .15, vers: 180 }); } },
  sirene:    { nom: 'Sirène',    f: () => vibrer(note(750, 0, .9, { type: 'square', v: .15 }), 4, 250) },
  miaou:     { nom: 'Miaou',     f: () => { note(480, 0, .18, { type: 'sawtooth', v: .25, vers: 900, filtre: 2600 }); note(900, .16, .45, { type: 'sawtooth', v: .3, vers: 380, filtre: 2600 }); } },
  prout:     { nom: 'Prout',     f: () => vibrer(note(110, 0, .6, { type: 'sawtooth', v: .4, vers: 55, filtre: 900 }), 23, 35) },
  cloche:    { nom: 'Cloche',    f: () => { for (const [k, v] of [[1, .3], [2.76, .15], [5.4, .08]]) note(660 * k, 0, 1.2, { type: 'sine', v }); } },
  robot:     { nom: 'Robot',     f: () => [220, 330, 196, 440, 262].forEach((f, i) => note(f, i * .08, .07, { type: 'square', v: .2 })) },
  trompette: { nom: 'Trompette ratée', f: () => { note(466, 0, .16, { type: 'sawtooth', v: .25, filtre: 3000 }); note(440, .18, .6, { type: 'sawtooth', v: .25, vers: 300, filtre: 2200 }); } },
  funk:      { nom: 'Basse funk', f: () => [[73, 0], [73, .12], [147, .2], [131, .32], [110, .42]].forEach(([f, t]) => note(f, t, .13, { type: 'sawtooth', v: .45, filtre: 1500 })) },
  fusee:     { nom: 'Fusée',     f: () => { bruit(0, .9, { f: 300, vers: 5000, type: 'bandpass', v: .6 }); note(80, 0, .9, { type: 'sawtooth', v: .15, vers: 900 }); } },
};
const accord = (l, t, d, v = .1) => l.forEach(f => note(f, t, d, { type: 'sawtooth', v, filtre: 3500 }));
const SONS = {
  arrivee: () => [523, 659, 784].forEach((f, i) => note(f, i * .07, .15, { type: 'triangle', v: .3 })),
  intro: () => { [[294, 0], [349, .12], [392, .24], [440, .36]].forEach(([f, t]) => accord([f, f * 1.5], t, .14)); accord([294, 440, 587, 698], .52, .9, .12); bruit(.52, .7, { v: .25, f: 5000 }); },
  choix: () => [880, 988, 1175].forEach((f, i) => note(f, i * .09, .2, { type: 'triangle', v: .2 })),
  jeton: () => { note(1400, 0, .06, { type: 'triangle', v: .25 }); note(1900, .06, .12, { type: 'triangle', v: .2 }); },
  question: () => { note(196, 0, .3, { type: 'triangle', v: .35 }); note(294, .15, .4, { type: 'triangle', v: .3 }); },
  top: () => { note(880, 0, .12, { type: 'square', v: .12 }); note(1175, .1, .25, { type: 'square', v: .12 }); },
  tic: () => note(660, 0, .1, { type: 'square', v: .16 }),
  valide: () => note(700, 0, .08, { type: 'triangle', v: .25, vers: 1000 }),
  bien: () => { [523, 659, 784, 1047].forEach((f, i) => accord([f, f * 1.25], i * .09, i === 3 ? .7 : .12, .1)); bruit(.27, .9, { v: .08, f: 3000 }); },
  rate: () => { [392, 370, 349].forEach((f, i) => note(f, i * .22, .2, { type: 'sawtooth', v: .2, filtre: 1600 })); note(330, .66, .8, { type: 'sawtooth', v: .22, vers: 240, filtre: 1500 }); },
  faux: () => { note(150, 0, .5, { type: 'sawtooth', v: .3, vers: 110 }); note(158, 0, .5, { type: 'square', v: .2, vers: 112 }); },
  juste: () => [784, 1175].forEach((f, i) => note(f, i * .07, .16, { type: 'triangle', v: .3 })),
  rouge: () => note(185, 0, .28, { type: 'sawtooth', v: .22, vers: 130, filtre: 1200 }),
  tomate: () => { bruit(0, .18, { f: 700, vers: 250, type: 'lowpass', v: .9 }); note(170, .02, .18, { type: 'sine', v: .5, vers: 60 }); },
  vanne: () => { [330, 330, 262].forEach((f, i) => note(f, i * .13, .12, { type: 'square', v: .15 })); bruit(.4, .35, { v: .3, f: 6000 }); },
  scores: () => { for (let i = 0; i < 24; i++) bruit(i * .045, .05, { v: .06 + i * .008, f: 200, type: 'lowpass' }); accord([392, 494, 587], 1.1, .8, .12); },
  fin: () => { [[392, 0], [392, .15], [392, .3], [523, .45], [659, .75], [784, 1.05]].forEach(([f, t]) => accord([f, f * 1.26, f * 1.5], t, .28, .1)); accord([523, 659, 784, 1047], 1.4, 1.6, .12); bruit(1.4, 1.4, { v: .2, f: 4000 }); },
};
export function jouer(nom) { if (!ctx || ctx.state !== 'running') return; try { (BUZZ[nom]?.f || SONS[nom])?.(); } catch { /* un son raté n'arrête pas la partie */ } }

// Petit groupe de funk original : basse, charley, cocottes.
const BASSE = [73.4, 0, 0, 73.4, 0, 87.3, 0, 98, 0, 0, 110, 0, 130.8, 0, 110, 98], BASSE2 = [98, 0, 0, 98, 0, 116.5, 0, 130.8, 0, 0, 146.8, 0, 130.8, 0, 116.5, 87.3];
function programmer() {
  if (!ctx || ctx.state !== 'running' || !morceau) return;
  const dc = 60 / (morceau === 'groove' ? 108 : 120) / 4; if (tempsM < ctx.currentTime) tempsM = ctx.currentTime + .05;
  while (tempsM < ctx.currentTime + .35) {
    const t = tempsM - ctx.currentTime, i = pas % 16, dest = musique;
    if (morceau === 'groove') {
      const b = (Math.floor(pas / 32) % 2 ? BASSE2 : BASSE)[i]; if (b) note(b, t, dc * 1.3, { type: 'sawtooth', v: .5, filtre: 900, dest });
      if (i % 8 === 0) note(120, t, .16, { type: 'sine', v: .8, vers: 45, dest }); if (i % 8 === 4) bruit(t, .13, { v: .3, f: 1800, dest });
      bruit(t, i % 4 === 2 ? .09 : .03, { v: .1, f: 8000, dest });
      if ([3, 6, 11, 14].includes(i)) for (const f of Math.floor(pas / 32) % 2 ? [392, 466, 587] : [349, 440, 523]) note(f, t, .07, { type: 'square', v: .06, filtre: 2500, dest });
    } else {
      if (i % 4 === 0) note(i % 8 ? 880 : 1100, t, .03, { type: 'square', v: .12, dest });
      if (i % 8 === 0) note([73.4, 73.4, 69.3, 77.8][Math.floor(pas / 16) % 4], t, dc * 5, { type: 'sawtooth', v: .3, filtre: 500, dest });
    }
    tempsM += dc; pas++;
  }
}
export function ambiance(nom) { if (nom === morceau) return; morceau = nom; pas = 0; tempsM = 0; boucle ||= setInterval(programmer, 90); }

// Le public : de vrais enregistrements libres (CC0), dans le dossier sons/. Origine de chacun : sons/SOURCES.md.
const PUBLIC = { applaudir: ['applaudir1', 'applaudir2', 'applaudir3'], hourra: ['hourra1', 'hourra2', 'hourra3'], ooh: ['ooh1', 'ooh2', 'ooh3', 'ooh4'], ovation: ['ovation'] };
const pistes = {}, dernier = {}; let charge = false;
export function chargerPublic() {
  if (charge || !ctx) return; charge = true;
  for (const n of Object.values(PUBLIC).flat()) fetch(`sons/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => ctx.decodeAudioData(b)).then(b => { pistes[n] = b; }).catch(() => { /* sans ce son, la partie continue */ });
}
// Une variante au hasard, jamais deux fois la même de suite.
export function publicFait(quoi, t = 0, v = 1) {
  if (!ctx || ctx.state !== 'running') return; chargerPublic();
  let l = PUBLIC[quoi].filter(n => pistes[n]); if (l.length > 1) l = l.filter(n => n !== dernier[quoi]); if (!l.length) return;
  const n = dernier[quoi] = l[Math.floor(Math.random() * l.length)], s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pistes[n]; g.gain.value = v; s.connect(g).connect(salle); s.start(ctx.currentTime + t);
}

// Les airs du blind test : partitions du domaine public, jouées par des instruments enregistrés. Voir sons/airs/SOURCES.md.
let lecture = null;
export function airStop() { if (!lecture) return; const { s, g } = lecture; lecture = null; if (!s) return; g.gain.setTargetAtTime(0, ctx.currentTime, .06); s.stop(ctx.currentTime + .4); }
export function air(nom, depart = 0) {
  if (lecture?.nom === nom || !ctx) return; airStop(); const moi = lecture = { nom }, t0 = ctx.currentTime;
  fetch(`sons/airs/${nom}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => ctx.decodeAudioData(b)).then(b => {
    if (lecture !== moi) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = .9; s.connect(g).connect(salle);
    s.start(0, (depart + ctx.currentTime - t0) % b.duration); Object.assign(moi, { s, g });
  }).catch(() => { /* sans cet air, on peut passer à la suite */ });
}

// Une phrase enregistrée du renard. « fin » est appelé quand elle est finie, et la fonction rendue l'arrête.
export const lireSon = b => ctx ? ctx.decodeAudioData(b) : Promise.reject(new Error('son fermé'));
export const sonPret = () => ctx?.state === 'running';
export function parole(son, fin) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = son; g.gain.value = 1.5; s.connect(g).connect(sortie); s.onended = fin; s.start();
  return () => { s.onended = null; try { s.stop(); } catch { /* déjà finie */ } };
}

// La musique et le public baissent quand le présentateur parle.
export function baisser(oui) { salle?.gain.setTargetAtTime(oui ? .3 : .8, ctx.currentTime, .15); musique?.gain.setTargetAtTime(oui ? .09 : .32, ctx.currentTime, .12); }
