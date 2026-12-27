// Personnages 2D : les dessins de Guillaume en papier souple, avec un visage qui change selon l'humeur.
// Coordonnées dans un dessin de 1228 × 1540. Les calques (corps, yeux, sourcils, bouche) sont dans images/personnages/.
const L = 1228, H = 1540, N = '#0e0810', TAU = Math.PI * 2;
// y : yeux ; b : bouche [x, y, demi-largeur] ; e : taille des yeux ; d : ouverture de la bouche ; cache : blancs des yeux à recouvrir ; clos : yeux dessinés déjà fermés
const VISAGES = {
  loutre: { y: [[500, 560], [658, 570]], b: [545, 778, 74], calques: ['sourcils', 'bouche'] },
  herisson: { y: [[528, 651], [679, 691]], b: [598, 850, 60], calques: ['bouche'] },
  grenouille: { y: [[492, 382], [915, 500]], b: [628, 725, 118], e: 1.25, calques: ['bouche'] },
  ours: { y: [[496, 625], [706, 638]], b: [578, 852, 74], e: 1.15, clos: 1, calques: ['bouche'] },
  panda: { y: [[495, 611], [686, 614]], b: [578, 858, 58], cache: [[493, 600, 40, 53], [693, 603, 38, 51]], blanc: 1, e: 1.1, calques: ['bouche'] },
  hibou: { y: [[552, 604], [675, 601]], b: [612, 762, 46], bec: 1, e: .95, calques: ['bouche'] },
  lapin: { y: [[521, 668], [665, 687]], b: [576, 832, 56], dents: 1, calques: ['bouche'] },
  chien: { y: [[428, 606], [617, 642]], b: [470, 850, 66], calques: ['bouche'] },
  cochon: { y: [[522, 609], [687, 618]], b: [585, 862, 60], d: .62, calques: [] },
  chat: { y: [[507, 578], [652, 576]], b: [566, 728, 76], e: 1.15, calques: ['sourcils', 'bouche'] },
  renard: { y: [[470, 672], [603, 676]], b: [545, 838, 82], e: 1.1, calques: ['sourcils', 'bouche'] },
};
const image = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
const calques = {};
export function charger(id) {
  return calques[id] ||= (async () => {
    const P = VISAGES[id], noms = ['base', 'yeux', ...P.calques], l = await Promise.all(noms.map(c => image(`images/personnages/${id}-${c}.png`)));
    if (l.includes(null)) { delete calques[id]; throw new Error('dessin manquant : ' + id); }
    const p = { id, P, angle: Math.atan2(P.y[1][1] - P.y[0][1], P.y[1][0] - P.y[0][0]) }; noms.forEach((c, i) => { p[c] = l[i]; });
    p.Y = P.y.map(([X, Z]) => ({ X, Z })); p.c = document.createElement('canvas'); p.g = p.c.getContext('2d');
    // Où sont les pieds : dernière ligne opaque du dessin.
    const w = L / 4, h = H / 4, m = Object.assign(document.createElement('canvas'), { width: w, height: h }), z = m.getContext('2d'); z.drawImage(p.base, 0, 0, w, h); const px = z.getImageData(0, 0, w, h).data;
    let bas = h - 1; while (bas && !px.subarray(bas * w * 4, (bas + 1) * w * 4).some((v, i) => i % 4 === 3 && v > 200)) bas--;
    p.pied = (bas + 1) / h; return p;
  })();
}
const doux = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, ressort = t => t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(15 * t);
function trait(g, w, c = N) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); }
function visage(p, h, etat, t) {
  const { g, P, Y, angle } = p, e = P.e || 1, k = ressort(t); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, p.c.width, p.c.height); g.setTransform(p.c.width / L, 0, 0, p.c.height / H, 0, 0); g.drawImage(p.base, 0, 0, L, H);
  const ici = (x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); f(); g.restore(); };
  const cache = () => P.cache?.forEach(([x, y, a, b]) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fillStyle = N; g.fill(); });
  const [bx, by, bw] = P.b, ouvre = (P.d || 1);
  if (etat === 'saut') etat = 'gagne';
  if (['attend', 'parle', 'dort', 'vexe'].includes(etat)) {
    const u = (h * .27 + p.id.length * .31) % 1, cligne = etat === 'dort' ? 0 : !P.clos && u < .045 ? Math.abs(u / .0225 - 1) : 1;
    if (cligne < .3) { cache(); for (const o of Y) ici(o.X, o.Z, angle, () => { g.beginPath(); g.moveTo(-24 * e, 0); g.quadraticCurveTo(0, 12, 24 * e, 0); trait(g, 13, P.blanc ? '#fff' : N); }); } else g.drawImage(p.yeux, 0, 0, L, H);
    if (etat === 'vexe') {
      for (const [i, o] of Y.entries()) ici(o.X, o.Z, angle, () => { const q = i ? 1 : -1; g.beginPath(); g.moveTo(q * 48 * e, -62 * e); g.lineTo(-q * 22 * e, -34 * e); trait(g, 17, P.blanc ? '#fff' : N); });
      if (!P.bec) return ici(bx, by, angle * .8, () => { g.beginPath(); g.moveTo(-bw * .6, 6); g.quadraticCurveTo(0, -20, bw * .6, 10); trait(g, 14); });
    } else if (p.sourcils) g.drawImage(p.sourcils, 0, etat === 'parle' ? -10 * Math.max(0, Math.sin(t * 5)) : 0, L, H);
    if (etat === 'parle') { const o = Math.abs(Math.sin(t * 9) * Math.sin(t * 5.3 + 1)); return ici(bx, by, angle * .8, () => { g.beginPath(); g.ellipse(0, 12, bw * (.62 - .16 * o), 7 + bw * .52 * o, 0, 0, TAU); g.fillStyle = '#8e1f33'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ff7f92'; g.beginPath(); g.ellipse(0, 14 + bw * .62 * o, bw * .4, bw * .3 * o, 0, 0, TAU); g.fill(); g.restore(); g.beginPath(); g.ellipse(0, 12, bw * (.62 - .16 * o), 7 + bw * .52 * o, 0, 0, TAU); trait(g, 13); }); }
    if (p.bouche) g.drawImage(p.bouche, 0, 0, L, H); return;
  }
  if (etat === 'gagne') {
    const rire = .5 + .5 * Math.sin(t * 15);
    for (const [i, o] of Y.entries()) ici(o.X, o.Z, angle, () => { g.globalAlpha = .55 * Math.min(1, k); g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse((i ? 1 : -1) * 34 * e, 74 * e, 38 * e, 22 * e, 0, 0, TAU); g.fill(); g.globalAlpha = 1; });
    cache(); if (p.sourcils) g.drawImage(p.sourcils, 0, -22 * k, L, H);
    for (const o of Y) ici(o.X, o.Z - 4, angle, () => { const w = 34 * e * k; g.beginPath(); g.moveTo(-w, 16 * e); g.quadraticCurveTo(0, -44 * e * k, w, 16 * e); trait(g, 17, P.blanc ? '#fff' : N); });
    ici(bx, by - (P.bec ? 0 : 12), angle * .8, () => {
      const w = bw * k, d = bw * .74 * ouvre * (.9 + .3 * rire) * k, q = new Path2D(); q.moveTo(-w, -8); q.quadraticCurveTo(0, 12, w, -8); q.bezierCurveTo(w * .95, d * .95, w * .4, d * 1.15, 0, d * 1.15); q.bezierCurveTo(-w * .4, d * 1.15, -w * .95, d * .95, -w, -8); q.closePath();
      g.fillStyle = '#8e1f33'; g.fill(q); g.save(); g.clip(q); g.fillStyle = '#ff7f92'; g.beginPath(); g.ellipse(0, d * 1.15, w * .62, d * .5, 0, 0, TAU); g.fill(); if (P.dents) { g.fillStyle = '#fff'; g.fillRect(-20, -4, 40, 28); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 24); g.moveTo(-20, 0); g.lineTo(-20, 24); g.lineTo(20, 24); g.lineTo(20, 0); trait(g, 5); } g.restore(); g.strokeStyle = N; g.lineWidth = 13; g.lineJoin = 'round'; g.stroke(q);
    });
    if (P.bec) g.drawImage(p.bouche, 0, -10 * rire, L, H); return;
  }
  if (etat === 'choc') {
    // Yeux ronds et bouche en « O ».
    cache(); for (const o of Y) ici(o.X, o.Z - 6, angle, () => { const r = 40 * e * k; g.beginPath(); g.ellipse(0, 0, r, r * 1.15, 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); trait(g, 11); g.beginPath(); g.arc(0, 0, 12 * e, 0, TAU); g.fillStyle = N; g.fill(); });
    if (P.bec) return void g.drawImage(p.bouche, 0, 8, L, H);
    return ici(bx, by + 14, angle * .8, () => { g.beginPath(); g.ellipse(0, 0, bw * .36 * k, bw * .5 * k * (P.d || 1), 0, 0, TAU); g.fillStyle = '#8e1f33'; g.fill(); trait(g, 13); });
  }
  const s = Math.sin(t * 22) * 3, m = Math.min(1, k); cache();
  // Yeux mouillés, sourcils en accent circonflexe, bouche qui tremble, larmes.
  for (const [i, o] of Y.entries()) ici(o.X, o.Z + 4, angle, () => {
    const q = i ? 1 : -1, r = 29 * e; g.beginPath(); g.ellipse(0, 0, r * m, r * 1.25 * m, 0, 0, TAU); g.fillStyle = P.blanc ? '#fff' : N; g.fill();
    if (P.blanc) { g.beginPath(); g.ellipse(0, 5, r * .72, r * .9, 0, 0, TAU); g.fillStyle = N; g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-7 * e + s * .5, -12 * e, 9.5 * e * m, 0, TAU); g.fill(); g.beginPath(); g.arc(8 * e - s * .5, 12 * e, 6 * e * m, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(q * 40 * e, -48 * e); g.quadraticCurveTo(q * 8 * e, -62 * e, -q * 20 * e, -74 * e); if (!P.bec) trait(g, 13, P.blanc ? '#fff' : N);
    for (let j = 0; j < 2; j++) { const u = (t * .85 + j * .5 + i * .23) % 1; if (t < .35 + j * .5) continue; const y = 34 * e + u * u * 250, x = q * (22 + 34 * Math.sin(u * 1.6)) * e, a = 1 - doux((u - .75) * 4), z = 17 * Math.min(1, u * 5); g.globalAlpha = a; g.beginPath(); g.moveTo(x, y - z * 1.9); g.bezierCurveTo(x + z * .5, y - z, x + z, y - z * .3, x + z, y + z * .2); g.arc(x, y + z * .2, z, 0, Math.PI); g.bezierCurveTo(x - z, y - z * .3, x - z * .5, y - z, x, y - z * 1.9); g.closePath(); g.fillStyle = '#6fd0ff'; g.fill(); trait(g, 6, '#1c5f9e'); g.globalAlpha = 1; }
  });
  if (P.bec) { g.drawImage(p.bouche, 0, 6 + s, L, H); return; }
  ici(bx, by + 16 * ouvre, angle * .8, () => { const w = bw * .82 * m; g.beginPath(); g.moveTo(-w, 16 + s); g.bezierCurveTo(-w * .55, -26 - s, -w * .2, -20 + s, 0, -8 - s); g.bezierCurveTo(w * .2, -20 + s, w * .55, -26 - s, w, 16 - s); trait(g, 14); });
}
// Dessine le personnage : (x, y) = milieu des pieds, haut = hauteur du dessin entier, h = horloge, t = temps passé dans l'état, finesse = pixels par unité.
export function dessiner(G, p, { x, y, haut, h, etat = 'attend', t = 0, finesse = 1 }) {
  const E = haut / H, W = L * E, ch = Math.min(H / 2, Math.max(120, Math.round(haut * finesse * 1.1 / 20) * 20)); if (p.c.height !== ch) { p.c.height = ch; p.c.width = Math.round(ch * L / H); }
  visage(p, h, etat, t); const f = h + p.id.length * 1.7; let sy = 1 + Math.sin(f * 2.4) * .012, saut = 0, plie = Math.sin(f * 1.3) * .012, tasse = 0, dx0 = 0;
  if (etat === 'gagne') { const u = t * 1.9 % 1, a = Math.min(1, t * 4); saut = Math.sin(u * Math.PI) * .13 * a; sy = 1 + (u < .12 || u > .88 ? -.13 : .06) * a; plie = Math.sin(t * 1.9 * Math.PI) * .05 * a; }
  if (etat === 'saut') { const u = Math.min(1, t / .8); saut = Math.sin(u * Math.PI) * .2; sy = 1 + Math.sin(u * TAU) * .08; }
  if (etat === 'perd') { const a = ressort(t * .8); sy = 1 - .05 * a + Math.sin(t * 9) * .008; tasse = .09 * a; plie = .055 * a + Math.sin(t * 2.2) * .012; }
  if (etat === 'choc') { const a = Math.max(0, 1 - t / .9); dx0 = Math.sin(t * 42) * .03 * a * haut; sy = 1 + .07 * a; plie = -.05 * a; }
  if (etat === 'parle') { plie = Math.sin(t * 3.1) * .022; sy = 1 + Math.abs(Math.sin(t * 6)) * .015; }
  if (etat === 'vexe') plie = -.04 * ressort(t * .8);
  if (etat === 'dort') { sy = .96 + Math.sin(f * 1.5) * .015; tasse = .07; plie = .05; }
  const sx = 1 / Math.sqrt(sy), ombre = 1 - saut * 1.6;
  G.save(); G.translate(x, y); G.fillStyle = 'rgba(20,5,30,.3)'; G.beginPath(); G.ellipse(0, 0, W * .27 * ombre, W * .05 * ombre, 0, 0, TAU); G.fill(); G.translate(dx0, -saut * haut); if (etat === 'dort') G.globalAlpha = .55;
  // Bandes horizontales : le corps se plie, et la tête s'enfonce quand on perd.
  const n = p.c.height, pas = Math.max(2, Math.round(n / 130)), X = -(p.Y[0].X + p.Y[1].X) / 2 * E * sx, chevauche = etat === 'dort' ? 0 : .8 / finesse; let bas = 0;
  for (let j = n - pas; j > -pas; j -= pas) { const a = Math.max(0, j), hh = Math.min(pas, j + pas), v = 1 - j / n, ec = 1 - tasse * 1.9 * Math.exp(-(((v - .42) / .16) ** 2)), dh = hh / n * haut * sy * ec, dx = plie * v * v * haut * 1.3; bas -= dh; G.drawImage(p.c, 0, a, p.c.width, hh, X + dx, bas + (1 - p.pied) * haut * sy, W * sx, dh + chevauche); }
  G.restore();
}
