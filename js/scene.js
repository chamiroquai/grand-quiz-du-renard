// Le plateau : décor, podiums, renard et candidats, dessinés en 2D. L'image fait 8 unités de haut.
import { charger, dessiner } from './cartoon.js';
import { cheminDessin } from './ui.js';

const HAUT = 8, TAU = Math.PI * 2, N = '#0e0810', CONFETTIS = ['#ff8a2b', '#25c7b7', '#ff5d8f', '#ffc93c', '#ffffff'];
// Ce que le jeu demande → l'état du personnage et sa durée.
const ETATS = { saut: ['saut', .8], joie: ['gagne', 3.2], triste: ['perd', 3.6], choc: ['choc', .9], parle: ['parle', 2.6], vexe: ['vexe', 3] };
const ombrer = (c, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

export function creerScene(canvas) {
  const G = canvas.getContext('2d', { alpha: false }), fixe = document.createElement('canvas'); if (!G) throw new Error('canvas');
  let ratio = Math.min(window.devicePixelRatio || 1, 1.5), px = 1, larg = 14, h = 0, liste = [], voix = false, image2 = null, confettis = [], ampoules = [], vivant = true;
  const personnage = (id, couleur) => { const p = { id, couleur, etat: 'attend', fin: 0, t0: 0, x: 0, y: 0, haut: 1, d: null }; charger(id).then(d => { p.d = d; }).catch(e => console.warn(e.message)); return p; };
  const gens = new Map(), renard = personnage('renard', '#a43fd0'); gens.set('renard', renard);

  // Podium façon dessin animé : cylindre à plat, trait noir.
  function podium(g, x, haut, bas, rx, ry, c) {
    g.lineWidth = .07; g.strokeStyle = N; g.lineJoin = 'round';
    g.beginPath(); g.ellipse(x, bas, rx, ry, 0, 0, Math.PI); g.lineTo(x - rx, haut); g.lineTo(x + rx, haut); g.closePath(); g.fillStyle = c; g.fill();
    g.save(); g.clip(); g.fillStyle = ombrer(c, .8); g.fillRect(x + rx * .45, haut, rx, bas - haut + ry); g.restore(); g.stroke();
    g.beginPath(); g.ellipse(x, haut, rx, ry, 0, 0, TAU); g.fillStyle = c; g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); g.stroke();
  }
  // Tout ce qui ne bouge pas est dessiné une seule fois.
  function decor() {
    fixe.width = canvas.width; fixe.height = canvas.height; const g = fixe.getContext('2d'); g.scale(px, px); ampoules = [];
    if (image2) { const k = Math.max(larg / image2.width, HAUT / image2.height); g.drawImage(image2, (larg - image2.width * k) / 2, (HAUT - image2.height * k) / 2, image2.width * k, image2.height * k); }
    else {
      const m = larg / 2, sol = 6.55; g.fillStyle = '#2b0f3d'; g.fillRect(0, 0, larg, HAUT);
      ['#4a1a5e', '#8c2f6b', '#d4483f', '#ff8a2b', '#ffc93c'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(m, sol, 5.7 - i * .92, 0, TAU); g.fill(); });
      g.fillStyle = '#7a2f7e'; g.beginPath(); g.ellipse(m, sol + 7, larg * .95, 7.3, 0, 0, TAU); g.fill();
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, a = .06 + (i >> 1) * .1; ampoules.push([m + s * Math.cos(a) * 5.25, sol - Math.sin(a) * 5.25 - .1]); }
    }
    podium(g, renard.x, renard.y, renard.y + .28, 1.12, .2, renard.couleur);
    for (const j of liste) { const p = gens.get(j.id); podium(g, p.x, p.y, HAUT - .42, p.rx, .15, p.couleur); }
  }
  function placer() {
    Object.assign(renard, { x: 1.4, y: HAUT - .62, haut: 2.35 });
    const n = liste.length, dispo = larg - 3.1, pas = Math.min(2.7, dispo / Math.max(n, 1)), mil = 2.85 + dispo / 2;
    liste.forEach((j, i) => Object.assign(gens.get(j.id), { x: mil + (i - (n - 1) / 2) * pas, y: HAUT - 1.05, haut: Math.min(2.45, pas * 1.42), rx: Math.min(.95, pas * .46) })); decor();
  }
  function taille() { const w = canvas.clientWidth || 1, ht = canvas.clientHeight || 1; canvas.width = Math.round(w * ratio); canvas.height = Math.round(ht * ratio); px = canvas.height / HAUT; larg = canvas.width / px; placer(); }
  function maj(joueurs) {
    for (const [id, p] of gens) if (p !== renard && !joueurs.some(j => j.id === id && j.avatar === p.id && j.couleur === p.couleur)) gens.delete(id);
    for (const j of joueurs) { if (!gens.has(j.id)) { gens.set(j.id, personnage(j.avatar, j.couleur)); animer(j.id, 'saut'); } gens.get(j.id).absent = !j.enLigne; }
    liste = joueurs; placer(); fond();
  }
  // images/decor/plateau.png, s'il existe, remplace le décor.
  function fond() { const s = cheminDessin('decor', 'plateau'); if (s && !image2) { const i = new Image(); i.onload = () => { image2 = i; decor(); }; i.src = s; } }
  function animer(id, nom) { const p = gens.get(id), e = ETATS[nom]; if (!p || !e || (p === renard && nom === 'parle' && !voix)) return; p.etat = e[0]; p.t0 = h; p.fin = h + e[1]; }
  const fete = () => { confettis = Array.from({ length: 160 }, (_, i) => ({ x: Math.random() * larg, y: -Math.random() * 6, v: 1.5 + Math.random() * 1.5, r: Math.random() * 6, c: CONFETTIS[i % 5] })); };

  function image(dt) {
    h += dt; G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(fixe, 0, 0); G.setTransform(px, 0, 0, px, 0, 0);
    G.fillStyle = '#fff3dc'; ampoules.forEach(([x, y], i) => { G.beginPath(); G.arc(x, y, Math.sin(h * 4 + i * 1.1) > 0 ? .11 : .065, 0, TAU); G.fill(); });
    for (const p of gens.values()) {
      if (h > p.fin && p.etat !== 'attend') { p.etat = 'attend'; p.t0 = h; }
      if (p === renard && voix && p.etat === 'attend') { p.etat = 'parle'; p.t0 = h; p.fin = Infinity; }
      if (p.d) dessiner(G, p.d, { x: p.x, y: p.y, haut: p.haut, h, etat: p.absent ? 'dort' : p.etat, t: h - p.t0, finesse: px });
    }
    if (confettis.length) { for (const c of confettis) { c.y += c.v * dt; c.r += dt * 4; G.save(); G.translate(c.x + Math.sin(c.r) * .2, c.y); G.rotate(c.r); G.scale(1, Math.cos(c.r * .7)); G.fillStyle = c.c; G.fillRect(-.07, -.1, .14, .2); G.restore(); } confettis = confettis.filter(c => c.y < HAUT + .3); }
  }
  let der = 0, mesure = { n: 0, t: 0 };
  function tour(ts) {
    if (!vivant) return; requestAnimationFrame(tour); const dt = Math.min(.1, (ts - der) / 1000 || 0); der = ts; if (document.hidden) return; image(dt);
    // Machine modeste : on réduit la finesse toute seule.
    mesure.n++; mesure.t += dt; if (mesure.t > 3) { const lent = mesure.n / mesure.t < 38; mesure = { n: 0, t: 0 }; if (lent && ratio > .7) { ratio = ratio > 1 ? 1 : .7; taille(); } }
  }
  const obs = new ResizeObserver(taille); obs.observe(canvas); taille(); fond();
  if (!window.__SANS_BOUCLE) requestAnimationFrame(tour);
  // Position à l'écran (en %) du podium de chacun, pour y accrocher l'étiquette.
  const reperes = () => liste.map(j => ({ id: j.id, x: gens.get(j.id).x / larg * 100, y: (HAUT - .55) / HAUT * 100 }));
  // Tant que la voix parle, le renard aussi.
  const parler = oui => { voix = oui; if (!oui && renard.etat === 'parle') renard.fin = 0; };
  return { parler, maj, animer, fete, image, reperes, fond, arreter() { vivant = false; obs.disconnect(); } };
}
