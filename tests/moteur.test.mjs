import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { Jeu, lireQuestions, lireMysteres, lireDuel, lireMots } from '../js/engine.js';
import { THEMES, AVATARS, MANCHES, AGES, COURT } from '../js/config.js';

const chemin = f => new URL('../' + f, import.meta.url), lire = f => readFileSync(chemin(`questions/${f}.txt`), 'utf8');
const questions = Object.keys(THEMES).flatMap(t => lireQuestions(t, lire(t)));
const mysteres = ['images', 'airs'].flatMap(g => lireMysteres(g, lire(g))), duels = ['jeunes', 'anciens'].flatMap(c => lireDuel(c, lire('duel-' + c))), mots = lireMots(lire('mots'));
const contenu = { questions, mysteres, duels, mots };
const pret = (...ages) => { const j = new Jeu(contenu); ages.forEach((a, i) => j.rejoindre({ id: 'j' + i, nom: 'J' + i, avatar: Object.keys(AVATARS)[i], age: a })); return j; };
const aller = (j, id) => { j.g.manche = MANCHES.findIndex(m => m.id === id); j.introManche(); j.finir(); return j; };
const niv = id => questions.find(q => q.id === id).niv;

test('chaque thème a 86 questions avec 4 réponses différentes', () => {
  for (const t of Object.keys(THEMES)) {
    const l = questions.filter(q => q.theme === t); assert.equal(l.length, 86, t); for (const [n, min] of [[0, 12], [1, 16], [2, 20], [3, 14], [4, 14]]) assert.ok(l.filter(q => q.niv === n).length >= min, t + ' niveau ' + n);
    for (const q of l) { assert.equal(new Set([q.bonne, ...q.autres]).size, 4, q.q); assert.ok([0, 1, 2, 3, 4].includes(q.niv)); }
  }
});
test('images, airs, duels et mots : fichiers présents, réponses différentes, pas de doublon', () => {
  for (const q of [...mysteres, ...duels]) assert.equal(new Set([q.bonne, ...q.autres]).size, 4, q.id);
  for (const q of mysteres) assert.ok(existsSync(chemin(q.genre === 'airs' ? `sons/airs/${q.fichier}.mp3` : `images/mystere/${q.fichier}.jpg`)), q.fichier);
  assert.equal(readdirSync(chemin('sons/airs')).filter(f => f.endsWith('.mp3')).length, mysteres.filter(q => q.genre === 'airs').length); assert.equal(readdirSync(chemin('images/mystere')).filter(f => f.endsWith('.jpg')).length, mysteres.filter(q => q.genre === 'images').length);
  for (const l of [mysteres, duels, mots]) assert.equal(new Set(l.map(q => q.id)).size, l.length);
  for (const c of ['jeunes', 'anciens']) assert.equal(duels.filter(q => q.camp === c).length, 40); for (const n of [1, 2, 3]) assert.equal(mots.filter(m => m.niv === n).length, 36);
});

function partie(ages, { mode = 'solo', absent = null } = {}) {
  return new Promise((ok, ko) => {
    const phases = new Set(), tours = {}, durees = {}; let jeu, prevu = false, derniere = '';
    const garde = setTimeout(() => { jeu.detruire(); ko(new Error('partie bloquée en phase ' + jeu.g.phase)); }, 40000);
    const compter = () => {
      const g = jeu.g; if (!g.vedette || !['niveau', 'choixq', 'mot', 'pret'].includes(g.phase) || derniere === jeu.cle) return;
      derniere = jeu.cle; const c = tours[jeu.manche.id] ||= {}; c[g.vedette] = (c[g.vedette] || 0) + 1;
    };
    const bots = () => {
      prevu = false; const g = jeu.g; phases.add(`${jeu.manche.id}:${g.phase}`);
      if (g.phase === 'fin') { clearTimeout(garde); return ok({ jeu, phases, tours, durees }); }
      if (g.phase !== 'scores') durees[jeu.manche.id] = jeu.ecoule;
      if (absent && g.manche === 1) jeu.enLigne(absent, false);
      for (const j of [...g.joueurs]) {
        const v = jeu.vue(j.id); if (!v || !j.enLigne) continue; const moi = v.vedette === j.id, act = m => jeu.action(j.id, m), hasard = l => l[Math.floor(Math.random() * l.length)];
        if (v.q && v.phase !== 'solution' && !v.flash) assert.equal(v.q.bon, null, 'la réponse fuit');
        if (v.q) assert.equal(v.q.opts.length, jeu.profil(j).choix); if (!moi) { assert.equal(v.mot, null, 'le mot fuit'); assert.equal(v.choix, null); }
        if (v.suivant && !v.attendus.length) act({ a: 'suivant', p: v.phase, k: v.cle });
        if (v.phase === 'niveau' && moi) act({ a: 'niveau', v: hasard([1, 2, 3]) }); else if (v.phase === 'choixq' && moi) act({ a: 'choixq', v: hasard([1, 2, 3]) });
        else if (v.phase === 'mot' && moi) act({ a: 'facon', v: hasard(['mime', 'dessin']) }); else if (v.phase === 'pret' && moi) act({ a: 'go' });
        else if (v.phase === 'devine' && moi && Math.random() < .2) act({ a: 'trouve', v: hasard(v.devins) });
        else if (v.phase === 'indice' && !v.moi.exclu && Math.random() < .3) act({ a: 'buzz', o: v.ouverture, ms: 99999 });
        else if (v.q && v.moi.rep === null && (v.phase === 'sprint' ? moi && !v.flash : v.phase === 'question' ? !v.passif : v.phase === 'reponse' && v.repond === j.id)) act({ a: 'rep', o: v.ouverture, i: hasard(v.q.opts) });
      }
    };
    jeu = new Jeu({ ...contenu, vitesse: 60, onChange: () => { compter(); if (!prevu) { prevu = true; setTimeout(bots, 1); } } });
    ages.forEach((a, i) => assert.ok(jeu.rejoindre({ id: 'j' + i, nom: 'J' + i, avatar: Object.keys(AVATARS)[i], buzz: 'boing', age: a }).ok));
    jeu.reglage('mode', mode); jeu.demarrer();
    const relance = setInterval(() => { if (jeu.g.phase === 'fin') clearInterval(relance); else if (!prevu) bots(); }, 15); relance.unref();
  });
}
const AGE = ['a59', 'a12', 'a17', 'a9', 'a39', 'a99'];
// Les parties se jouent en même temps : elles passent surtout leur temps à attendre.
describe('parties complètes', { concurrency: true }, () => {
for (let nb = 1; nb <= 6; nb++) test(`partie complète à ${nb}`, async () => {
  const r = await partie(AGE.slice(0, nb));
  for (const p of ['echauffement:indice', 'echauffement:reponse', 'niveau:niveau', 'niveau:question', 'niveau:solution', 'duel:question', 'finale:pret', 'finale:sprint', 'finale:solution', ...(nb > 1 ? ['duel:choixq', 'mime:mot', 'mime:devine'] : ['mime:indice'])]) assert.ok(r.phases.has(p), p);
  // Chacun a joué autant de tours que les autres.
  for (const m of ['niveau', 'finale', ...(nb > 1 ? ['mime'] : [])]) { const l = Object.values(r.tours[m]); assert.equal(l.length, nb, m); assert.equal(new Set(l).size, 1, m + ' ' + l); }
  if (process.env.DUREES) console.log(nb, Object.entries(r.durees).map(([k, v]) => `${k} ${(v / 60000).toFixed(1)} min`).join(', '), JSON.stringify(r.tours));
  for (const j of r.jeu.g.joueurs) assert.ok(j.score >= 0 && Number.isInteger(j.score));
});
test('partie en équipes', async () => { const r = await partie(AGE.slice(0, 5), { mode: 'equipes' }); assert.equal(r.jeu.scoresEquipes().length, 2); });
test('un joueur qui décroche ne bloque pas la partie', async () => { await partie(AGE.slice(0, 3), { absent: 'j2' }); });
});

test('un septième joueur est refusé, un avatar pris est remplacé', () => {
  const j = pret('a39', 'a39', 'a39', 'a39', 'a39', 'a39'); assert.ok(j.rejoindre({ id: 'z', nom: 'Z' }).erreur);
  const k = pret('a39'); k.rejoindre({ id: 'b', nom: 'B', avatar: 'ours' }); assert.notEqual(k.joueur('b').avatar, 'ours');
});
test('Échauffement : on buzze avant de voir les réponses, une erreur relance pour les autres', () => {
  const j = aller(pret('a39', 'a12'), 'echauffement'); assert.equal(j.g.phase, 'lecture'); j.finir(); assert.equal(j.g.phase, 'indice'); assert.equal(j.vue('j0').q, null);
  assert.ok(j.retardBuzz(j.joueur('j0')) > 0); assert.equal(j.retardBuzz(j.joueur('j1')), 0);
  const buzz = id => { j.g.repond = id; j.g.masque = false; j.g.ouverture++; j.g.avance = 9000; j.phase('reponse', 9000, () => j.jugerBuzz(null)); };
  buzz('j0'); const q = j.g.q; j.action('j1', { a: 'rep', o: j.g.ouverture, i: q.bon }); assert.equal(j.g.phase, 'reponse'); j.action('j0', { a: 'rep', o: j.g.ouverture, i: (q.bon + 1) % 4 });
  assert.equal(j.g.phase, 'indice'); assert.equal(j.peutBuzzer(j.joueur('j0')), false); assert.ok(j.g.duree <= 21000);
  buzz('j1'); j.action('j1', { a: 'rep', o: j.g.ouverture, i: q.bon }); assert.equal(j.g.phase, 'solution'); assert.deepEqual(j.g.joueurs.map(x => x.score), [0, 1]); j.detruire();
});
test('Choix du niveau : le joueur gagne sa mise, sinon ceux qui ont trouvé prennent 1 point', () => {
  for (const juste of [true, false]) {
    const j = aller(pret('a39', 'a59', 'a39'), 'niveau'), v = j.g.vedette, autres = j.g.joueurs.filter(x => x.id !== v); assert.equal(j.g.phase, 'niveau');
    j.action(autres[0].id, { a: 'niveau', v: 1 }); assert.equal(j.g.phase, 'niveau'); j.action(v, { a: 'niveau', v: 3 }); assert.equal(j.g.phase, 'lecture'); assert.equal(niv(j.g.q.id), 4); assert.equal(j.vue(v).q, null); j.finir();
    const b = j.g.q.bon, o = j.g.ouverture; j.action(v, { a: 'rep', o, i: juste ? b : (b + 1) % 4 }); j.action(autres[0].id, { a: 'rep', o, i: b }); assert.equal(j.g.phase, 'question'); j.action(autres[1].id, { a: 'rep', o, i: (b + 1) % 4 });
    assert.equal(j.g.phase, 'revelation'); j.finir(); assert.equal(j.g.phase, 'solution'); assert.equal(j.joueur(v).score, juste ? 3 : 0); assert.equal(autres[0].score, juste ? 0 : 1); assert.equal(autres[1].score, 0); j.detruire();
  }
});
test('la difficulté des enfants est entre l\'ancienne et la dernière version', () => {
  const j = pret('a12', 'a39'), [e, a] = j.g.joueurs, moy = l => l.reduce((s, x) => s + x, 0) / l.length;
  assert.deepEqual([1, 2, 3].map(n => j.profil(e).points[n]), [[1], [2], [3]]); assert.deepEqual([1, 2, 3].map(n => j.profil(a).points[n]), [[2], [3], [4]]);
  const m = moy(j.profil(e).finale); assert.ok(m > 2 / 3 && m < 4 / 3, m); assert.equal(j.options(e, { id: 'x', bon: 0 }).length, 3);
  j.g.difficulte = 'costaud'; assert.deepEqual(j.niveaux([1, 4]), [2, 4]); j.g.difficulte = 'facile'; assert.deepEqual(j.niveaux([0, 3]), [0, 2]);
});
test('Duel : les camps se forment par âge, une seule génération est coupée en deux', () => {
  const c = (...a) => { const j = pret(...a), r = j.camps(); return [r.jeunes, r.anciens].map(l => l.map(id => AGES[j.joueur(id).age].ans).sort((x, y) => x - y)); };
  assert.deepEqual(c('a39', 'a12', 'a17', 'a99'), [[11, 15], [30, 65]]); assert.deepEqual(c('a39', 'a99', 'a39'), [[30, 30], [65]]); assert.deepEqual(c('a12', 'a17'), [[11], [15]]); assert.deepEqual(c('a39', 'a39', 'a39').map(l => l.length), [1, 2]); assert.deepEqual(c('a9', 'a9', 'a9', 'a9').map(l => l.length), [2, 2]);
});
test('Duel : seul le camp interrogé répond, et personne n\'a trouvé profite à celui qui demande', () => {
  const j = aller(pret('a12', 'a39', 'a59'), 'duel'); assert.equal(j.g.phase, 'choixq'); assert.equal(j.g.vedette, 'j0'); assert.equal(j.vue('j0').choix.length, 3); assert.equal(j.vue('j1').choix, null);
  const t = j.g.choix[1]; j.action('j0', { a: 'choixq', v: 2 }); assert.equal(j.g.q.q, t); j.finir(); const o = j.g.ouverture, b = j.g.q.bon; j.action('j0', { a: 'rep', o, i: b }); assert.equal(j.joueur('j0').rep, null);
  j.action('j1', { a: 'rep', o, i: (b + 1) % 4 }); j.action('j2', { a: 'rep', o, i: (b + 1) % 4 }); j.finir(); assert.deepEqual(j.g.joueurs.map(x => x.score), [2, 0, 0]);
  j.finir(); assert.ok(['j1', 'j2'].includes(j.g.vedette)); j.action(j.g.vedette, { a: 'choixq', v: 1 }); assert.ok(duels.find(q => q.id === j.g.q.id).camp === 'anciens'); j.finir(); j.action('j0', { a: 'rep', o: j.g.ouverture, i: j.g.q.bon }); j.finir(); assert.equal(j.joueur('j0').score, 4); j.detruire();
});
test('Mime ou dessin : 3, 2 ou 1 point selon la vitesse, pour celui qui joue et celui qui trouve', () => {
  for (const [reste, pts] of [[40000, 3], [20000, 2], [5000, 1]]) {
    const j = aller(pret('a39', 'a39', 'a12'), 'mime'), v = j.g.vedette, a = j.g.joueurs.find(x => x.id !== v); assert.equal(j.g.phase, 'mot'); assert.ok(j.vue(v).mot); assert.equal(j.vue(a.id).mot, null);
    const m = j.g.mot; j.action(v, { a: 'autre' }); const m2 = j.g.mot; assert.notEqual(m, m2); j.action(v, { a: 'autre' }); assert.equal(j.g.mot, m2);
    j.action(v, { a: 'facon', v: 'dessin' }); assert.equal(j.g.phase, 'devine'); j.action(v, { a: 'trait', n: 1, c: '#e0342b', p: [10, 2000, -5, 40] }); assert.deepEqual(j.g.traits, [{ n: 1, c: '#e0342b', p: [10, 1000, 0, 40] }]); j.action(a.id, { a: 'trait', n: 2, p: [1, 1] }); assert.equal(j.g.traits.length, 1);
    j.g.fin = Date.now() + reste; j.action(v, { a: 'trouve', v }); assert.equal(j.g.phase, 'devine'); j.action(v, { a: 'trouve', v: a.id }); assert.equal(j.g.phase, 'solution'); assert.deepEqual([j.joueur(v).score, a.score], [pts, pts]); j.detruire();
  }
  const e = pret('a39', 'a39', 'a39', 'a39'); e.g.mode = 'equipes'; e.g.joueurs.forEach((x, i) => { x.equipe = i % 2; }); aller(e, 'mime'); const v = e.joueur(e.g.vedette); assert.deepEqual(e.devins.map(x => x.equipe), [v.equipe]); e.detruire();
});
test('Finale : le dernier commence, questions courtes, 2 points par bonne réponse', async () => {
  const j = pret('a39', 'a12'); j.joueur('j0').score = 9; j.vitesse = 40; aller(j, 'finale'); assert.equal(j.g.vedette, 'j1'); j.action('j1', { a: 'go' }); assert.equal(j.g.phase, 'sprint');
  for (let i = 0; i < 4; i++) { const q = j.g.q; assert.ok(q.q.length <= COURT.question); assert.ok(niv(q.id) <= 2); const o = j.g.ouverture; j.action('j0', { a: 'rep', o, i: q.bon }); j.action('j1', { a: 'rep', o, i: i ? q.bon : j.options(j.joueur('j1'), q).find(x => x !== q.bon) }); j.action('j1', { a: 'rep', o, i: q.bon }); await new Promise(r => setTimeout(r, 60)); }
  const s = j.joueur('j1'); j.finir(); assert.equal(j.g.phase, 'solution'); assert.equal(s.score, 6); assert.deepEqual(j.g.serie, { bon: 3, total: j.g.serie.total }); assert.equal(j.joueur('j0').score, 9); j.detruire();
});
test('les questions de Finale ne manquent à aucun niveau', () => { for (const a of Object.keys(AGES)) { const j = pret(a), v = new Set(); for (let i = 0; i < 60; i++) v.add(j.tirer(j.profil(j.g.joueurs[0]).finale, j.g.joueurs, j.g.themes, true).id); assert.equal(v.size, 60, a); } });
test('la pause arrête les chronos, et une partie sauvegardée se reprend', async () => {
  const j = aller(pret('a39'), 'niveau'); j.finir(); j.pause(true); const r = j.restant(), e = j.ecoule; await new Promise(x => setTimeout(x, 60)); assert.equal(j.restant(), r); assert.equal(j.ecoule, e); j.pause(false); assert.ok(j.g.depuis);
  const k = new Jeu(contenu); k.reprendre(j.exporter()); assert.equal(k.g.phase, 'scores'); assert.equal(k.g.manche, 1); assert.equal(k.g.joueurs.length, 1); k.g.joueurs[0].enLigne = true; k.finir(); assert.equal(k.g.phase, 'niveau'); j.detruire(); k.detruire();
  const x = new Jeu(contenu); x.reprendre('{"phase":"cartes","programme":["buzzer"],"joueurs":[]}'); assert.equal(x.g.phase, 'lobby');
});
test('le chef peut ne plus attendre un joueur muet', () => {
  const j = aller(pret('a39', 'a39'), 'niveau'); const s = (p = j.g.phase, k = j.cle) => j.action('j0', { a: 'suivant', p, k }); const k = j.cle; j.action('j1', { a: 'suivant', p: 'niveau', k }); assert.equal(j.g.phase, 'niveau'); s(); assert.equal(j.g.phase, 'lecture'); assert.equal(j.g.valeur, 1); s('niveau', k); assert.equal(j.g.phase, 'lecture'); j.detruire();
  const m = aller(pret('a39', 'a39'), 'mime'); m.avancer(); assert.equal(m.g.phase, 'solution'); m.detruire();
});
test('on vanne le dernier, avec modération', () => {
  const j = pret('a39', 'a12', 'a39'); j.g.joueurs.forEach((x, i) => { x.score = i; }); j.ouvrirVannes(); j.phase('scores', 9000, () => {});
  assert.equal(j.g.cible, 'j0'); for (let i = 0; i < 5; i++) { j.action('j1', { a: 'vanne', i: 0 }); j.action('j1', { a: 'tomate' }); } assert.equal(j.g.vannes.length, 2);
  assert.ok(!j.g.vannes[0].texte.includes('{nom}')); j.action('j0', { a: 'tomate' }); assert.equal(j.joueur('j0').nbTomates, 0); j.action('j0', { a: 'vanne', texte: 'x'.repeat(200) }); assert.equal(j.g.vannes.at(-1).texte.length, 80); j.detruire();
});
test('les questions de génération ne vont qu\'aux bons âges, et aucune ne revient avant épuisement', () => {
  const j = pret('a12', 'a59'), vu = new Set();
  for (let i = 0; i < 300; i++) for (const p of j.g.joueurs) { const q = j.tirer([1, 2, 3], [p], [Object.keys(THEMES)[i % 15]]); assert.ok(j.age(p) >= q.min && j.age(p) <= q.max); }
  const k = pret('a59'); for (let i = 0; i < 40; i++) { const r = k.tirer([1, 2, 3], k.g.joueurs, ['sport']); assert.ok(!vu.has(r.id)); vu.add(r.id); }
});

test('le renard appelle les joueurs par leur animal, avec les bons articles', async () => {
  const { avecAnimal, P, cle, toutes } = await import('../js/paroles.js');
  assert.equal(avecAnimal('À {nom} de jouer.', 'panda'), 'Au Panda de jouer.'); assert.equal(avecAnimal('À {nom} de jouer.', 'loutre'), 'À la Loutre de jouer.');
  assert.equal(avecAnimal(P.victoire, 'ours'), 'Victoire de l\'Ours !'); assert.equal(avecAnimal(P.victoire, 'hibou'), 'Victoire du Hibou !'); assert.equal(avecAnimal('{nom} dort.', 'chat'), 'Le Chat dort.');
  const l = toutes({ questions: [{ q: 'Oui ?', bonne: 'Non', info: '' }], mots: [{ mot: 'chat' }] });
  assert.equal(new Set(l.map(x => x[0])).size, l.length); assert.ok(l.every(([k, t]) => k === cle(t) && !t.includes('{nom}') && !/undefined/.test(t)));
});

test('chaque phrase du renard a son enregistrement', async () => {
  const { execFileSync } = await import('node:child_process'), { existsSync, readFileSync } = await import('node:fs'); const ici = f => new URL('../' + f, import.meta.url);
  const cles = execFileSync('node', [ici('outils/lister-paroles.mjs').pathname], { encoding: 'utf8', maxBuffer: 1e7 }).trim().split('\n').map(l => l.split('\t')[0]), liste = new Set(readFileSync(ici('sons/renard/liste.txt'), 'utf8').split(/\s+/));
  assert.deepEqual(cles.filter(k => !liste.has(k) || !existsSync(ici(`sons/renard/${k}.mp3`))), []);
});
