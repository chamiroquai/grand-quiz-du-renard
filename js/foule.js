// La foule du plateau : applaudissements et cris de joie calculés une fois, sans fichier son ni droit d'auteur.
export const TAUX = 22050;
const alea = (a, b) => a + Math.random() * (b - a);
const deux = s => [new Float32Array(Math.ceil(s * TAUX)), new Float32Array(Math.ceil(s * TAUX))];
// Fondu d'entrée et de sortie, puis volume ramené à un même maximum.
// « serre » rapproche les sons faibles des sons forts, pour une foule plus dense.
function finition(canaux, monte, descend, serre = 1) {
  const n = canaux[0].length, m = monte * TAUX, d = descend * TAUX; let max = 0;
  for (const c of canaux) for (let i = 0; i < n; i++) { c[i] *= Math.min(1, i / m) * Math.min(1, (n - i) / d) ** 1.5; max = Math.max(max, Math.abs(c[i])); }
  for (const c of canaux) for (let i = 0; i < n; i++) c[i] = .9 * Math.tanh(serre * c[i] / max) / Math.tanh(serre);
  return canaux;
}
// Résonance : laisse passer une bande autour de f, comme la paume des mains ou la bouche.
const resonance = () => { let a = 0, b = 0; return (x, f, q) => { const r = Math.exp(-Math.PI * f / q / TAUX), y = (1 - r) * x + 2 * r * Math.cos(2 * Math.PI * f / TAUX) * a - r * r * b; b = a; a = y; return y; }; };

export function applaudissements(duree = 4, gens = 75) {
  const [g, d] = deux(duree);
  for (let p = 0; p < gens; p++) {
    // Chacun a ses mains (timbre), son rythme et sa place dans la salle.
    const r1 = resonance(), r2 = resonance(), n = Math.round(.03 * TAUX), clap = new Float32Array(n), f = alea(700, 1900);
    for (let i = 0; i < n; i++) { const x = (Math.random() * 2 - 1) * Math.exp(-i / (.0045 * TAUX)); clap[i] = r1(x, f, 2.5) + .6 * r2(x, f * 2.3, 3) + .12 * x; }
    const pas = alea(.17, .29), place = Math.random(), fort = alea(.35, 1), arret = duree - alea(0, duree * .4);
    for (let t = alea(0, .5); t < arret; t += pas * alea(.88, 1.12)) { const o = Math.floor(t * TAUX), v = fort * alea(.7, 1); for (let i = 0; i < n && o + i < g.length; i++) { g[o + i] += clap[i] * v * (1 - place * .7); d[o + i] += clap[i] * v * (.3 + place * .7); } }
  }
  return finition([g, d], .15, duree * .35, 3);
}

// Voyelles : les trois bandes de résonance de la bouche. « ouais » glisse de ou vers a puis è, « wouhou » reste sur ou, « hourra » finit sur a.
const V = { ou: [320, 800, 2300], a: [760, 1300, 2600], e: [560, 1850, 2600] };
const CRIS = [{ v: ['ou', 'a', 'e', 'e'], h: [1, 1.35, 1.25, .95] }, { v: ['ou', 'ou', 'ou', 'ou'], h: [1, 1.2, 1.75, 1.3] }, { v: ['ou', 'ou', 'a', 'a'], h: [1, 1.05, 1.45, 1.2] }];
export function vivas(duree = 2.6, gens = 22) {
  const [g, d] = deux(duree), entre = (l, x) => { const k = Math.min(l.length - 2, Math.floor(x * (l.length - 1))), r = x * (l.length - 1) - k; return l[k] + (l[k + 1] - l[k]) * r; };
  for (let p = 0; p < gens; p++) {
    const cri = CRIS[p % 3], long = alea(.9, 1.7), n = Math.floor(long * TAUX), o = Math.floor(alea(0, Math.max(.1, duree - long - .1)) * (p < gens * .6 ? .35 : 1) * TAUX);
    const base = [alea(130, 190), alea(230, 320), alea(320, 420)][Math.floor(Math.random() * 3)], taille = alea(.94, 1.18), place = Math.random(), fort = alea(.4, 1), vib = alea(4, 7), r = [resonance(), resonance(), resonance()]; let ph = 0, avant = 0;
    for (let i = 0; i < n && o + i < g.length; i++) {
      const x = i / n, f = base * entre(cri.h, x) * (1 + .02 * Math.sin(2 * Math.PI * vib * i / TAUX) + .015 * (Math.random() - .5)); ph = (ph + f / TAUX) % 1;
      const s = (1 - 2 * ph) + .35 * (Math.random() * 2 - 1); let y = 0; for (let k = 0; k < 3; k++) y += r[k](s, entre(cri.v.map(q => V[q][k]), x) * taille, [5, 8, 9][k]) * [1, .9, .5][k];
      const brut = y; y = brut - .93 * avant; avant = brut; // allège les graves, comme une voix qui porte
      y *= fort * Math.min(1, x * 12) * Math.min(1, (1 - x) * 4); g[o + i] += y * (1 - place * .7); d[o + i] += y * (.3 + place * .7);
    }
  }
  // Quelques sifflets
  for (let p = 0; p < 3; p++) { const o = Math.floor(alea(.2, duree - .9) * TAUX), n = Math.floor(alea(.35, .6) * TAUX), f0 = alea(1700, 2300), place = Math.random(); let ph = 0; for (let i = 0; i < n && o + i < g.length; i++) { const x = i / n; ph += 2 * Math.PI * f0 * (1 + .45 * Math.sin(Math.PI * Math.min(1, x * 1.4))) / TAUX; const y = Math.sin(ph) * .05 * Math.sin(Math.PI * x); g[o + i] += y * (1 - place); d[o + i] += y * place; } }
  return finition([g, d], .03, .6, 1.5);
}
