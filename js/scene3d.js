// Le plateau en 3D. Les personnages sont des formes simples fabriquées ici, en attendant mieux.
import * as T from '../vendor/three.min.js';
import { cheminDessin } from './ui.js';

const TAU = Math.PI * 2, geo = {};
const G = {
  boule: () => geo.b ||= new T.SphereGeometry(1, 28, 20), cone: () => geo.c ||= new T.ConeGeometry(1, 1, 20), cyl: () => geo.y ||= new T.CylinderGeometry(1, 1, 1, 28),
  capsule: () => geo.k ||= new T.CapsuleGeometry(1, 1, 6, 16), pique: () => geo.p ||= new T.ConeGeometry(1, 1, 6), tore: () => geo.t ||= new T.TorusGeometry(1, .28, 10, 28),
};
let palier; const mats = {};
function mat(c) {
  if (!palier) { palier = new T.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, T.RedFormat); palier.minFilter = palier.magFilter = T.NearestFilter; palier.needsUpdate = true; }
  return mats[c] ||= new T.MeshToonMaterial({ color: c, gradientMap: palier });
}
function forme(p, g, c, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]) { const m = new T.Mesh(G[g](), mat(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; p.add(m); return m; }
const paire = (f) => { f(-1); f(1); };

const ANIMAUX = {
  renard:     { corps: '#f0762a', ventre: '#fff1dc', pattes: '#4a2418', museau: '#fff1dc', oreilles: 'pointe', boutOreille: '#4a2418', queue: 'touffue', joues: '#fff1dc' },
  ours:       { corps: '#9a5f38', ventre: '#d9a877', pattes: '#7d4a2a', museau: '#e3bb8f', oreilles: 'ronde', boutOreille: '#d9a877', queue: 'pompon' },
  lapin:      { corps: '#efe6ee', ventre: '#ffffff', pattes: '#e2d3e0', museau: '#ffffff', oreilles: 'longue', boutOreille: '#ff9db8', queue: 'pompon', dents: 1 },
  grenouille: { corps: '#57b848', ventre: '#d9f2a4', pattes: '#3f9a37', museau: null, oreilles: 'yeux', queue: null, bouche: 1 },
  hibou:      { corps: '#8a6bb0', ventre: '#e9d8f5', pattes: '#6d4f94', museau: null, oreilles: 'aigrette', queue: null, bec: 1 },
  herisson:   { corps: '#e2b98a', ventre: '#f7e2c4', pattes: '#b98a5c', museau: '#f7e2c4', oreilles: 'ronde', boutOreille: '#b98a5c', queue: null, piques: '#6b4630' },
  panda:      { corps: '#ffffff', ventre: '#ffffff', pattes: '#2b2733', museau: '#ffffff', oreilles: 'ronde', boutOreille: '#2b2733', oreilleC: '#2b2733', queue: 'pompon', cernes: '#2b2733' },
  chat:       { corps: '#8d93a5', ventre: '#e6e8ef', pattes: '#6d7387', museau: '#e6e8ef', oreilles: 'pointe', boutOreille: '#ff9db8', queue: 'fine', moustaches: 1 },
  loutre:     { corps: '#7a5236', ventre: '#d8b48c', pattes: '#5f3d27', museau: '#d8b48c', oreilles: 'petite', boutOreille: '#5f3d27', queue: 'plate', moustaches: 1 },
};

function personnage(id, couleur) {
  const a = ANIMAUX[id], r = new T.Group(), corps = new T.Group(), tete = new T.Group(); r.add(corps); corps.add(tete); tete.position.y = 1.32;
  forme(corps, 'boule', a.corps, [0, .55, 0], [.5, .58, .44]); forme(corps, 'boule', a.ventre, [0, .52, .12], [.38, .46, .36]);
  paire(s => forme(corps, 'boule', a.pattes, [s * .24, .06, .16], [.19, .11, .27]));
  const bras = {}; paire(s => { const b = new T.Group(); b.position.set(s * .42, .86, .05); forme(b, 'capsule', a.corps, [0, -.2, 0], [.11, .19, .11]); forme(b, 'boule', a.pattes, [0, -.44, .02], [.13, .13, .13]); b.rotation.z = s * .5; corps.add(b); bras[s] = b; });
  forme(tete, 'boule', a.corps, [0, 0, 0], [.56, .5, .5]);
  if (a.joues) paire(s => forme(tete, 'boule', a.joues, [s * .27, -.14, .24], [.27, .22, .24]));
  if (a.museau) { const l = id === 'renard' ? .34 : id === 'herisson' ? .3 : .2; forme(tete, 'boule', a.museau, [0, -.14, .42], [.2, .15, l]); forme(tete, 'boule', '#2b1a22', [0, -.08, .42 + l * .95], [.075, .06, .06]); }
  if (a.cernes) paire(s => forme(tete, 'boule', a.cernes, [s * .22, .06, .4], [.15, .17, .1], [0, 0, s * -.4]));
  const yeux = []; const haut = a.oreilles === 'yeux';
  paire(s => {
    const o = new T.Group(); o.position.set(s * (haut ? .3 : .21), haut ? .46 : .08, haut ? .22 : .45); tete.add(o);
    if (haut) forme(tete, 'boule', a.corps, [s * .3, .4, .1], [.2, .2, .2]);
    const g = id === 'hibou' ? 1.6 : 1;
    if (id === 'hibou') forme(o, 'boule', '#ffd76a', [0, .02, -.05], [.2, .2, .09]); else forme(o, 'boule', '#ffffff', [0, 0, -.03], [.115, .135, .08]);
    forme(o, 'boule', '#1d1024', [0, 0, .03 + (g - 1) * .02], [.07 * g, .09 * g, .05]); forme(o, 'boule', '#ffffff', [.025, .035, .08], [.022, .022, .015]); yeux.push(o);
  });
  if (a.oreilles === 'pointe') paire(s => { forme(tete, 'cone', a.corps, [s * .34, .5, 0], [.2, .46, .13], [0, 0, -s * .28]); forme(tete, 'cone', a.boutOreille, id === 'renard' ? [s * .385, .65, 0] : [s * .335, .47, .07], id === 'renard' ? [.092, .2, .07] : [.12, .3, .08], [0, 0, -s * .28]); });
  if (a.oreilles === 'ronde' || a.oreilles === 'petite') paire(s => { const k = a.oreilles === 'petite' ? .11 : .19; forme(tete, 'boule', a.oreilleC || a.corps, [s * .4, .38 - (k < .15 ? .08 : 0), 0], [k, k, k * .6]); forme(tete, 'boule', a.boutOreille, [s * .4, .38 - (k < .15 ? .08 : 0), k * .35], [k * .6, k * .6, k * .4]); });
  if (a.oreilles === 'longue') paire(s => { forme(tete, 'boule', a.corps, [s * .2, .82, -.02], [.13, .46, .09], [0, 0, -s * .16]); forme(tete, 'boule', a.boutOreille, [s * .2, .82, .05], [.07, .34, .05], [0, 0, -s * .16]); });
  if (a.oreilles === 'aigrette') paire(s => forme(tete, 'cone', a.pattes, [s * .36, .48, .02], [.12, .36, .1], [0, 0, -s * .55]));
  if (a.bec) forme(tete, 'cone', '#ff9f2e', [0, -.1, .56], [.09, .22, .09], [Math.PI * .85, 0, 0]);
  if (a.bouche) forme(tete, 'tore', '#2c6b27', [0, -.06, .38], [.24, .1, .1], [.3, 0, 0]);
  if (a.dents) forme(tete, 'boule', '#ffffff', [0, -.29, .5], [.06, .08, .03]);
  if (a.moustaches) paire(s => [-.1, .06].forEach(h => forme(tete, 'cyl', '#ffffff', [s * .34, -.13 + h * .4, .48], [.008, .3, .008], [0, 0, Math.PI / 2 + s * h * 2])));
  if (a.piques) for (let i = 0; i < 46; i++) { const u = i / 46, th = i * 2.4, y = 1 - u * 1.5, q = Math.sqrt(Math.max(0, 1 - y * y)), v = new T.Vector3(Math.cos(th) * q, y, -Math.abs(Math.sin(th) * q) * .9 - .1).normalize(); for (const [p, k, dy] of [[tete, .53, 0], [corps, .5, .58]]) { if (p === tete && v.y < -.2) continue; const m = forme(p, 'pique', a.piques, [v.x * k, v.y * k + dy, v.z * k], [.06, .26, .06]); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); } }
  let queue = null;
  if (a.queue) {
    queue = new T.Group(); queue.position.set(0, .3, -.36); corps.add(queue);
    if (a.queue === 'pompon') forme(queue, 'boule', a.corps, [0, 0, -.06], [.16, .16, .16]);
    if (a.queue === 'touffue') { forme(queue, 'boule', a.corps, [.42, .28, -.1], [.24, .52, .24], [0, 0, -.7]); forme(queue, 'boule', a.ventre, [.72, .62, -.1], [.17, .27, .17], [0, 0, -.5]); }
    if (a.queue === 'fine') { forme(queue, 'capsule', a.corps, [.3, .1, -.05], [.06, .28, .06], [0, 0, -1.1]); forme(queue, 'capsule', a.corps, [.56, .42, -.05], [.06, .22, .06], [0, 0, 0]); }
    if (a.queue === 'plate') forme(queue, 'boule', a.pattes, [.3, -.08, -.12], [.42, .12, .08], [0, 0, .3]);
  }
  // Nœud papillon pour l'animateur, foulard de couleur pour les candidats
  if (id === 'renard') { forme(corps, 'boule', '#7a2ea0', [0, 1, .4], [.06, .06, .06]); paire(s => forme(corps, 'cone', '#a43fd0', [s * .12, 1, .4], [.11, .17, .06], [0, 0, s * Math.PI / 2])); forme(corps, 'cyl', '#30283a', [.52, .62, .42], [.035, .3, .035], [.5, 0, 0]); forme(corps, 'boule', '#c9c2d6', [.52, .77, .5], [.08, .08, .08]); }
  else { const f = forme(corps, 'tore', couleur, [0, .99, .02], [.32, .3, .5], [Math.PI / 2, 0, 0]); f.name = 'foulard'; }
  return { r, corps, tete, bras, yeux, queue, id, anim: 'repos', t0: 0, phase: Math.random() * 9 };
}

export function creerScene(canvas) {
  const rendu = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio || 1, 1.5); rendu.setPixelRatio(ratio); rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color('#2b0f3d'); const cam = new T.PerspectiveCamera(30, 16 / 9, .1, 60);
  scene.add(new T.HemisphereLight('#fff0d8', '#5a2a78', 1.7));
  const soleil = new T.DirectionalLight('#ffffff', 2.1); soleil.position.set(3, 8, 8); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); Object.assign(soleil.shadow.camera, { left: -9, right: 9, top: 6, bottom: -3 }); scene.add(soleil);
  const uni = c => new T.MeshBasicMaterial({ color: c });
  const sol = new T.Mesh(new T.CircleGeometry(14, 48), new T.MeshLambertMaterial({ color: '#7a2f7e' })); sol.rotation.x = -Math.PI / 2; sol.position.z = -2; sol.receiveShadow = true; scene.add(sol);
  // Décor provisoire : un grand soleil rayé façon années 70. images/decor/plateau.png le remplace.
  const decor = new T.Group(); scene.add(decor); decor.position.set(0, .6, -7);
  ['#4a1a5e', '#8c2f6b', '#d4483f', '#ff8a2b', '#ffc93c'].forEach((c, i) => { const m = new T.Mesh(new T.CircleGeometry(8.4 - i * 1.35, 56), uni(c)); m.position.z = i * .03; decor.add(m); });
  const ampoules = []; const gA = new T.SphereGeometry(.1, 10, 8);
  // Des ampoules seulement sur les côtés : en haut, elles gêneraient la lecture.
  for (let i = 0; i < 16; i++) { const an = (i % 2 ? 0 : Math.PI) + (i % 2 ? 1 : -1) * Math.floor(i / 2) * .1, m = new T.Mesh(gA, uni('#fff3dc')); m.position.set(Math.cos(an) * 7.75, Math.sin(an) * 7.75, .2); decor.add(m); ampoules.push(m); }
  let fondPose = false; const texLoader = new T.TextureLoader();
  function fond() { const s = cheminDessin('decor', 'plateau'); if (s && !fondPose) { fondPose = true; texLoader.load(s, t => { t.colorSpace = T.SRGBColorSpace; scene.background = t; decor.visible = false; }); } }

  const socles = new Map(), gens = new Map(); let larg = 14;
  const renard = personnage('renard'); scene.add(renard.r); gens.set('renard', renard);
  const estrade = new T.Mesh(G.cyl(), mat('#a43fd0')); estrade.scale.set(.95, .3, .8); estrade.receiveShadow = true; scene.add(estrade);
  const confettis = new T.InstancedMesh(new T.PlaneGeometry(.12, .18), new T.MeshBasicMaterial({ side: T.DoubleSide }), 160); confettis.visible = false; confettis.frustumCulled = false; scene.add(confettis);
  const cs = Array.from({ length: 160 }, (_, i) => { confettis.setColorAt(i, new T.Color(['#ff8a2b', '#25c7b7', '#ff5d8f', '#ffc93c', '#ffffff'][i % 5])); return { x: 0, y: -9, z: 0, v: 0, r: 0 }; });

  function taille() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; rendu.setSize(w, h, false); cam.aspect = w / h;
    // Les personnages occupent le bas de l'image, les questions le haut.
    const haut = 8; cam.fov = 30; cam.position.set(0, 3.62, haut / 2 / Math.tan(Math.PI / 12)); cam.updateProjectionMatrix(); larg = haut * cam.aspect; placer();
  }
  let liste = [];
  function placer() {
    const gauche = -larg / 2 + 1.45; renard.r.position.set(gauche, .3, .4); renard.r.scale.setScalar(.95); estrade.position.set(gauche, .15, .4);
    const n = liste.length, dispo = larg - 3.2, pas = Math.min(2.5, dispo / Math.max(n, 1)), mil = -larg / 2 + 2.9 + dispo / 2, k = Math.min(.9, pas / 1.45);
    liste.forEach((j, i) => { const x = mil + (i - (n - 1) / 2) * pas, p = gens.get(j.id), s = socles.get(j.id); p.r.position.set(x, .95 * k, 0); p.r.scale.setScalar(k); p.base = { x, y: .95 * k }; s.position.set(x, .475 * k, 0); s.scale.set(.62 * k, .95 * k, .5 * k); });
  }
  function maj(joueurs) {
    for (const id of [...gens.keys()]) if (id !== 'renard' && !joueurs.some(j => j.id === id && gens.get(id).id === j.avatar && gens.get(id).couleur === j.couleur)) { scene.remove(gens.get(id).r, socles.get(id)); gens.delete(id); socles.delete(id); }
    for (const j of joueurs) if (!gens.has(j.id)) { const p = personnage(j.avatar, j.couleur); p.couleur = j.couleur; p.r.traverse(o => { if (o.name === 'foulard') o.material = mat(j.couleur); }); scene.add(p.r); gens.set(j.id, p); const s = new T.Mesh(G.cyl(), mat(j.couleur)); s.receiveShadow = true; scene.add(s); socles.set(j.id, s); animer(j.id, 'saut'); }
    liste = joueurs; for (const j of joueurs) gens.get(j.id).absent = !j.enLigne; placer(); fond();
  }
  let h = 0;
  const animer = (id, nom) => { const p = gens.get(id); if (p && !(p === renard && nom === 'parle' && !DUREE.parle)) { p.anim = nom; p.t0 = h; } };
  const fete = () => { confettis.visible = true; cs.forEach(c => { c.x = (Math.random() - .5) * larg; c.y = 7 + Math.random() * 6; c.z = -1 + Math.random() * 4; c.v = 1.5 + Math.random() * 1.5; c.r = Math.random() * 6; }); };
  const DUREE = { saut: .9, joie: 2.6, triste: 3, choc: .9, parle: 2.6, vexe: 3 };
  function pose(p) {
    const t = h - p.t0, s = h + p.phase, { corps, tete, bras, yeux, queue } = p; let y = Math.abs(Math.sin(s * 2)) * .03, rz = 0, ry = 0, sy = 1 + Math.sin(s * 4) * .012, tx = Math.sin(s * .9) * .05, tz = Math.sin(s * .7) * .06, b = .5 + Math.sin(s * 2) * .06, bx = 0, oeil = (s % 3.7) < .12 ? .1 : 1;
    if (t > (DUREE[p.anim] ?? 1e9)) p.anim = p === renard && DUREE.parle > 1e8 ? 'parle' : 'repos';
    if (p.anim === 'saut') { const u = t / .9; y = Math.sin(u * Math.PI) * .7; b = 2.5; sy = 1 + Math.sin(u * TAU) * .08; }
    if (p.anim === 'joie') { y = Math.abs(Math.sin(t * 6)) * .45; ry = t < 1.05 ? t / 1.05 * TAU : 0; b = 2.4 + Math.sin(t * 16) * .3; tz = Math.sin(t * 8) * .15; }
    if (p.anim === 'triste') { tx = .45; b = .12; sy = .93; oeil = .45; tz = Math.sin(t * 3) * .1; }
    if (p.anim === 'choc') { rz = Math.sin(t * 40) * .12 * (1 - t / .9); sy = .85; b = 1.4; oeil = 1.35; }
    if (p.anim === 'parle') { tx = Math.sin(t * 11) * .08; b = .9 + Math.sin(t * 6) * .4; bx = -.4; }
    if (p.anim === 'vexe') { ry = -.5; tz = -.15; b = .9; oeil = .4; }
    if (p.anim === 'actif') { y = Math.abs(Math.sin(t * 5)) * .1; b = 1.1; tx = -.1; }
    if (p.absent) { tx = .5; oeil = .08; b = .1; }
    corps.position.y = y; corps.rotation.set(0, ry, rz); corps.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); tete.rotation.set(tx, 0, tz); bras[-1].rotation.set(bx, 0, -b); bras[1].rotation.set(bx, 0, b); yeux.forEach(o => o.scale.y = oeil); if (queue) queue.rotation.z = Math.sin(s * 3) * .12;
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), U = new T.Vector3(1, 1, 1);
  let der = 0, vivant = true, mesure = { n: 0, t: 0 }, niveau = 0;
  function image(dt) {
    h += dt; for (const p of gens.values()) pose(p);
    ampoules.forEach((m, i) => m.scale.setScalar(Math.sin(h * 4 + i * 1.1) > 0 ? 1.25 : .7));
    if (confettis.visible) { let actif = 0; cs.forEach((c, i) => { c.y -= c.v * dt; c.r += dt * 4; if (c.y > -1) actif = 1; M.compose(V.set(c.x + Math.sin(c.r) * .2, c.y, c.z), Q.setFromEuler(E.set(c.r, c.r * .7, 0)), U); confettis.setMatrixAt(i, M); }); confettis.instanceMatrix.needsUpdate = true; if (!actif) confettis.visible = false; }
    cam.position.x = Math.sin(h * .15) * .12; cam.lookAt(0, 3.62, 0); rendu.render(scene, cam);
  }
  function tour(ts) {
    if (!vivant) return; requestAnimationFrame(tour); const dt = Math.min(.1, (ts - der) / 1000 || 0); der = ts; if (document.hidden) return;
    image(dt);
    // Machine modeste : on allège tout seul, d'abord la finesse, puis les ombres.
    mesure.n++; mesure.t += dt; if (mesure.t > 3) { const ips = mesure.n / mesure.t; mesure = { n: 0, t: 0 }; if (ips < 38 && niveau < 3) { niveau++; if (niveau === 1) ratio = Math.min(1, ratio); if (niveau === 2) { rendu.shadowMap.enabled = false; soleil.castShadow = false; scene.traverse(o => o.material && (o.material.needsUpdate = true)); } if (niveau === 3) ratio = .7; rendu.setPixelRatio(ratio); taille(); } }
  }
  const obs = new ResizeObserver(taille); obs.observe(canvas); taille(); fond();
  if (!window.__SANS_BOUCLE) requestAnimationFrame(tour);
  // Position à l'écran (en %) du socle de chacun, pour y accrocher nom et score.
  const reperes = () => { cam.updateMatrixWorld(); return liste.map(j => { const p = gens.get(j.id).base; V.set(p.x, p.y * .5, .5).project(cam); return { id: j.id, x: (V.x + 1) * 50, y: (1 - V.y) * 50 }; }); };
  // Tant que la voix parle, le renard gesticule.
  const parler = oui => { DUREE.parle = oui ? 1e9 : 0; if (oui && ['repos', 'parle'].includes(renard.anim)) animer('renard', 'parle'); };
  return { parler, maj, animer, fete, image, reperes, fond, arreter() { vivant = false; obs.disconnect(); rendu.dispose(); } };
}
