import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Jeu, lireQuestions } from '../js/engine.js';
import { THEMES, AVATARS, PROFILS, CARTES } from '../js/config.js';

const questions = Object.keys(THEMES).flatMap(t => lireQuestions(t, readFileSync(new URL(`../questions/${t}.txt`, import.meta.url), 'utf8')));

test('chaque thème a 86 questions avec 4 réponses différentes', () => {
  for (const t of Object.keys(THEMES)) {
    const l = questions.filter(q => q.theme === t); assert.equal(l.length, 86, t); for (const [niv, min] of [[0, 12], [1, 16], [2, 20], [3, 14], [4, 14]]) assert.ok(l.filter(q => q.niv === niv).length >= min, t + ' niveau ' + niv);
    for (const q of l) { assert.equal(new Set([q.bonne, ...q.autres]).size, 4, q.q); assert.ok([0, 1, 2, 3, 4].includes(q.niv)); }
  }
});

function partie(nb, { mode = 'solo', longueur = 'courte', absents = [] } = {}) {
  return new Promise((ok, ko) => {
    const phases = new Set(), usages = new Set(); let jeu;
    const garde = setTimeout(() => { jeu.detruire(); ko(new Error('partie bloquée en phase ' + jeu.g.phase)); }, 20000);
    let prevu = false;
    const bots = () => {
      prevu = false; const g = jeu.g; phases.add(g.phase);
      for (const a of g.attaques) usages.add(a.k + ':' + a.etat);
      if (g.phase === 'fin') { clearTimeout(garde); return ok({ jeu, phases, usages }); }
      for (const j of [...g.joueurs]) {
        if (absents.includes(j.id)) continue;
        const v = jeu.vue(j.id); if (!v) continue;
        assert.ok(v.moi.score >= 0, 'score négatif');
        if (v.q && v.phase !== 'solution') assert.equal(v.q.bon, null, 'la réponse fuit');
        if (v.q?.opts) assert.equal(v.q.opts.length, j.fx.moitie ? 2 : jeu.profil(j).choix);
        const act = m => jeu.action(j.id, m);
        if (v.suivant && !v.attendus.length) act({ a: 'suivant', p: v.phase, k: v.cle });
        if (v.moi.eclairs.length && Math.random() < .5) { usages.add('eclair:' + v.moi.main.find(c => c.u === v.moi.eclairs[0]).k); act({ a: 'eclair', u: v.moi.eclairs[0] }); continue; }
        if (v.phase === 'risque' && !v.moi.passe) act(Math.random() < .3 ? { a: 'buzz', o: v.ouverture, ms: 99999 } : { a: 'passe' });
        if (v.phase === 'cartes') {
          const at = v.attaques.find(a => a.etat === 'attente'), d = v.moi.main.find(c => CARTES[c.k].type === 'defense');
          if (at && d) act({ a: 'contre', n: at.n, u: d.u });
          else if (!v.moi.pret) v.moi.jouables.length ? act({ a: 'carte', u: v.moi.jouables[0], vers: v.cibles[0], theme: v.choixThemes[0] }) : act({ a: 'pret' });
        } else if (v.phase === 'theme') { if (v.options && !v.vote) act({ a: 'theme', v: v.options[0] }); }
        else if (v.phase === 'mise' && v.moi.mise === null) act({ a: 'mise', v: v.mises[Math.floor(Math.random() * v.mises.length)].v });
        else if (v.phase === 'buzz' && !v.moi.exclu && Math.random() < .5) act({ a: 'buzz', o: v.ouverture, ms: 99999 });
        else if (v.q?.opts && v.moi.rep === null && (v.phase === 'question' || v.repond === j.id)) act({ a: 'rep', o: v.ouverture, i: v.q.opts[Math.floor(Math.random() * v.q.opts.length)], ms: 99999 });
      }
    };
    jeu = new Jeu({ questions, vitesse: 60, onChange: () => { if (!prevu) { prevu = true; setTimeout(bots, 1); } } });
    const pf = ['a59', 'a12', 'a17', 'a9', 'a39', 'a99'];
    for (let i = 0; i < nb; i++) assert.ok(jeu.rejoindre({ id: 'j' + i, nom: 'J' + i, avatar: Object.keys(AVATARS)[i], buzz: 'boing', age: pf[i], expert: i === 4 }).ok);
    jeu.reglage('mode', mode);  jeu.reglage('longueur', longueur); jeu.demarrer();
    const relance = setInterval(() => { if (jeu.g.phase === 'fin') clearInterval(relance); else if (!prevu) bots(); }, 15); relance.unref();
  });
}
for (let nb = 1; nb <= 6; nb++) test(`partie complète à ${nb}`, async () => { const r = await partie(nb, { longueur: 'longue' }); if (nb > 1) for (const p of ['theme', 'verdict']) assert.ok(r.phases.has(p), p); for (const p of ['tuto', 'decompte', 'revelation', 'cartes', 'mise', 'question', 'buzz', 'reponse', 'solution', 'scores']) assert.ok(r.phases.has(p), p); if (nb === 1) assert.deepEqual([...r.usages].filter(u => u !== 'eclair:assurance'), []); });
test('partie en équipes', async () => { const r = await partie(5, { mode: 'equipes', longueur: 'normale' }); assert.equal(r.jeu.scoresEquipes().length, 2); });
test('le chef peut ne plus attendre un joueur muet', () => {
  const j = pret('adulte', 'adulte'); j.demarrer(); j.g.programme = ['echauffement', 'finale']; j.g.nbq = 3; for (const x of j.g.joueurs) x.main = [{ u: 1, k: 'encre' }]; const s = () => j.action('j0', { a: 'suivant', p: j.g.phase, k: j.cle }); s(); assert.equal(j.g.phase, 'tuto'); s(); assert.equal(j.g.phase, 'cartes');
  j.action('j0', { a: 'pret' }); assert.equal(j.g.phase, 'cartes'); j.action('j1', { a: 'suivant', p: 'cartes', k: j.cle }); assert.equal(j.g.phase, 'cartes'); const vieux = j.cle; s(); assert.equal(j.g.phase, 'lecture');
  j.action('j0', { a: 'suivant', p: 'cartes', k: vieux }); assert.equal(j.g.phase, 'lecture'); j.detruire();
});
test('la vitesse ne rapporte rien, et on montre les réponses avant les points', () => {
  const j = pret('adulte', 'adulte'); j.g.programme = ['echauffement', 'finale']; j.g.theme = 'sport'; j.lancerQuestion(); j.finir(); const b = j.g.qs.tous.bon; j.joueur('j0').rep = { i: b, ms: 100 }; j.joueur('j1').rep = { i: b, ms: 25000 };
  j.verifier(); assert.equal(j.g.phase, 'revelation'); assert.equal(j.joueur('j0').score, 0); j.finir(); assert.equal(j.g.phase, 'solution'); assert.equal(j.joueur('j0').score, 100); assert.equal(j.joueur('j1').score, 100); j.detruire();
});

const pret = (...pf) => { const j = new Jeu({ questions }); pf.forEach((p, i) => j.rejoindre({ id: 'j' + i, nom: 'J' + i, avatar: Object.keys(AVATARS)[i], age: { adulte: 'a39', enfant: 'a12' }[p] || p })); return j; };
test('un septième joueur est refusé, un avatar pris est remplacé', () => {
  const j = pret('adulte', 'adulte', 'adulte', 'adulte', 'adulte', 'adulte'); assert.ok(j.rejoindre({ id: 'z', nom: 'Z' }).erreur);
  const k = pret('adulte'); k.rejoindre({ id: 'b', nom: 'B', avatar: 'ours' }); assert.notEqual(k.joueur('b').avatar, 'ours');
});
test('enfant et adulte ont chacun leur question à la Mise, et l\'enfant a de l\'avance au buzzer', () => {
  const j = pret('enfant', 'adulte'); j.g.programme = ['mise', 'finale']; j.g.theme = 'animaux'; j.lancerQuestion();
  const e = j.joueur('j0'), a = j.joueur('j1'); assert.notEqual(j.questionDe(e).id, j.questionDe(a).id);
  assert.equal(j.options(e, j.questionDe(e)).length, 3); assert.equal(j.retardBuzz(e), 0); assert.equal(j.retardBuzz(a), 1500); j.detruire();
});
test('le miroir renvoie l\'attaque et le bouclier l\'annule', () => {
  const j = pret('adulte', 'adulte'), [a, b] = j.g.joueurs; a.main = [{ u: 1, k: 'encre' }, { u: 2, k: 'bouclier' }]; b.main = [{ u: 3, k: 'miroir' }];
  j.phase('cartes', 0, () => j.apresCartes()); j.action('j0', { a: 'carte', u: 1, vers: 'j1' });
  j.action('j1', { a: 'contre', n: j.g.attaques[0].n, u: 3 }); assert.equal(j.g.attaques[0].vers, 'j0');
  j.action('j0', { a: 'contre', n: j.g.attaques[0].n, u: 2 }); assert.equal(j.g.attaques[0].etat, 'bloquee'); assert.equal(a.fx.encre + b.fx.encre, 0); j.detruire();
});
test('la pause arrête le chrono, et une partie sauvegardée se reprend', async () => {
  const j = pret('adulte'); j.g.theme = 'sport'; j.lancerQuestion(); j.pause(true); const r = j.restant(); await new Promise(x => setTimeout(x, 60)); assert.equal(j.restant(), r); j.pause(false);
  const k = new Jeu({ questions }); k.reprendre(j.exporter()); assert.equal(k.g.phase, 'scores'); assert.equal(k.g.joueurs.length, 1); j.detruire(); k.detruire();
});
test('on vanne le dernier, avec modération', () => {
  const j = pret('adulte', 'enfant', 'adulte'); j.g.joueurs.forEach((x, i) => x.score = 100 * i); j.ouvrirVannes(); j.phase('scores', 9000, () => {});
  assert.equal(j.g.cible, 'j0'); for (let i = 0; i < 5; i++) { j.action('j1', { a: 'vanne', i: 0 }); j.action('j1', { a: 'tomate' }); } assert.equal(j.g.vannes.length, 2);
  assert.ok(!j.g.vannes[0].texte.includes('{nom}')); j.action('j0', { a: 'tomate' }); assert.equal(j.joueur('j0').nbTomates, 0); j.action('j0', { a: 'vanne', texte: 'x'.repeat(200) }); assert.equal(j.g.vannes.at(-1).texte.length, 80); j.detruire();
});
test('le programme suit le type de partie et finit par la finale', () => {
  for (const [type, interdits] of [['famille', ['buzzer', 'mise']], ['nerfs', ['echauffement', 'vote', 'antenne']]]) for (let i = 0; i < 30; i++) {
    const j = pret('adulte', 'enfant'); j.g.type = type; j.g.longueur = 'longue'; j.tirerProgramme(); const p = j.g.programme; assert.equal(p.length, 7); assert.equal(p[6], 'finale'); assert.ok(!p.some(x => interdits.includes(x))); for (let k = 1; k < 7; k++) assert.notEqual(p[k], p[k - 1]);
  }
  const s = pret('adulte'); s.g.longueur = 'longue'; s.tirerProgramme(); assert.ok(!s.g.programme.some(x => ['vote', 'gril'].includes(x)));
});
test('sur le gril : les autres votent, seule la vedette répond, les piégeurs marquent', () => {
  const j = pret('adulte', 'adulte', 'enfant'); j.g.programme = ['gril', 'finale']; j.introManche(); j.g.ordre = ['j0', 'j1', 'j2']; for (const x of j.g.joueurs) x.main = []; j.preparer();
  assert.equal(j.g.phase, 'theme'); assert.equal(j.vue('j0').options, null); const [a, b] = j.g.options; j.action('j0', { a: 'theme', v: a }); assert.deepEqual(j.g.votes, {});
  j.action('j1', { a: 'theme', v: b }); j.action('j2', { a: 'theme', v: b }); assert.equal(j.g.phase, 'verdict'); assert.equal(j.g.theme, b); j.finir(); assert.equal(j.g.phase, 'lecture'); j.finir();
  assert.equal(j.vue('j1').q, null); const q = j.questionDe(j.joueur('j0')); j.action('j1', { a: 'rep', o: j.g.ouverture, i: q.bon }); assert.equal(j.g.phase, 'question');
  j.action('j0', { a: 'rep', o: j.g.ouverture, i: (q.bon + 1) % 4, ms: 5 }); j.finir(); assert.deepEqual(j.g.joueurs.map(x => x.score), [0, 100, 100]); j.detruire();
});
test('les questions de génération ne vont qu\'aux bons âges, et aucune ne revient avant épuisement', () => {
  const j = pret('a12', 'a59'), [e, a] = j.g.joueurs, vu = new Set(); let vises = 0;
  for (let i = 0; i < 300; i++) for (const pour of [[e], [a], [e, a]]) { const t = Object.keys(THEMES)[i % Object.keys(THEMES).length], r = j.tirer(t, [1, 2, 3], pour), q = questions.find(x => x.id === r.id); for (const p of pour) assert.ok(j.age(p) >= q.min && j.age(p) <= q.max, q.q); if (q.vise) vises++; }
  assert.ok(vises > 5); const k = pret('a59'); for (let i = 0; i < 40; i++) { const r = k.tirer('sport', [1, 2, 3], k.g.joueurs); assert.ok(!vu.has(r.id)); vu.add(r.id); }
});
test('quatre profils à la Mise tiennent en trois questions', () => {
  const j = pret('a9', 'a12', 'a17', 'a59'); j.g.programme = ['mise', 'finale']; j.g.theme = 'bd'; j.lancerQuestion(); assert.equal(Object.keys(j.g.qs).length, 3); assert.equal(j.questionDe(j.joueur('j2')), j.questionDe(j.joueur('j1'))); j.detruire();
});
test('buzz à l\'aveugle : réponses cachées, gros gain ou grosse perte avec une carte', () => {
  const lance = () => { const j = pret('adulte', 'adulte'); j.g.programme = ['buzzer', 'finale']; j.g.theme = 'sport'; j.g.joueurs.forEach(x => { x.score = 500; x.main = [{ u: 1, k: 'encre' }]; }); j.lancerQuestion(); return j; };
  for (const juste of [true, false]) {
    const j = lance(), a = j.joueur('j0'); assert.equal(j.vue('j0').q, null); j.finir(); assert.equal(j.g.phase, 'risque'); assert.equal(j.vue('j0').q, null);
    j.g.repond = 'j0'; j.g.risque = 'j0'; j.devoiler(); assert.ok(j.vue('j0').q); j.finir(); assert.equal(j.g.phase, 'reponse'); const b = j.g.qs.tous.bon;
    j.action('j0', { a: 'rep', i: juste ? b : (b + 1) % 4 }); assert.equal(a.score, juste ? 900 : 200); assert.equal(a.main.length, juste ? 2 : 0); assert.equal(j.g.phase, juste ? 'solution' : 'decompte');
    if (!juste) { j.finir(); assert.equal(j.g.phase, 'buzz'); assert.ok(!j.peutBuzzer(a)); } j.detruire();
  }
  const k = lance(); k.finir(); k.action('j0', { a: 'passe' }); assert.equal(k.g.phase, 'risque'); k.action('j1', { a: 'passe' }); assert.equal(k.g.phase, 'lecture'); k.finir(); assert.equal(k.g.phase, 'decompte'); k.detruire();
});
test('les cartes éclair ne marchent qu\'au bon moment, une par question', () => {
  const j = pret('adulte', 'adulte', 'adulte'), [a, b, c] = j.g.joueurs; j.g.programme = ['echauffement', 'finale']; j.g.theme = 'sport'; j.lancerQuestion();
  a.main = [{ u: 1, k: 'copieur' }, { u: 2, k: 'racket' }]; c.main = [{ u: 3, k: 'racket' }]; assert.deepEqual(j.vue('j0').moi.eclairs, []); j.finir(); const bon = j.g.qs.tous.bon;
  j.action('j1', { a: 'rep', o: j.g.ouverture, i: bon, ms: 1 }); assert.deepEqual(j.vue('j0').moi.eclairs, [1]); j.action('j0', { a: 'eclair', u: 1 }); assert.deepEqual(a.copie, { nom: b.nom, i: bon }); assert.equal(j.vue('j2').moi.copie, null);
  j.solution(); j.action('j0', { a: 'eclair', u: 2 }); assert.equal(a.main.length, 1); j.action('j2', { a: 'eclair', u: 3 }); assert.deepEqual([b.score, c.score], [50, 50]); j.detruire();
  const k = pret('adulte', 'adulte'), [d, e] = k.g.joueurs; k.g.programme = ['buzzer', 'finale']; k.g.theme = 'sport'; d.score = e.score = 500; d.main = [{ u: 1, k: 'assurance' }]; e.main = [{ u: 2, k: 'oeil' }]; k.lancerQuestion(); k.finir(); k.g.repond = k.g.risque = 'j0'; k.devoiler();
  d.main = []; k.action('j1', { a: 'eclair', u: 2 }); k.finir(); k.action('j0', { a: 'rep', i: (k.g.qs.tous.bon + 1) % 4 }); assert.deepEqual([d.score, e.score], [200, 650]); k.solution(true); d.main = [{ u: 1, k: 'assurance' }]; k.action('j0', { a: 'eclair', u: 1 }); assert.equal(d.score, 500); k.detruire();
});
test('les réponses restent cachées pendant la question, puis arrivent toutes ensemble', () => {
  const j = pret('adulte', 'enfant'); j.g.theme = 'sport';
  for (const id of ['echauffement', 'mise', 'buzzer']) { j.g.programme = [id, 'finale']; j.preparer(); j.lancerQuestion(); assert.equal(j.g.phase, 'lecture'); assert.ok(j.g.masque); assert.equal(j.vue('j0').q, null); j.finir(); if (id === 'buzzer') j.finir(); assert.ok(!j.g.masque); assert.ok(j.vue('j0').q); }
  // Au buzzer, la voix ne raccourcit pas le temps laissé pour lire les réponses.
  assert.equal(j.g.phase, 'lecture'); j.finLecture(); assert.equal(j.g.phase, 'lecture'); j.detruire();
});

test('les enfants ont des questions faciles, les adultes des questions difficiles', () => {
  const niv = id => questions.find(q => q.id === id).niv;
  for (const [ages, d, min, max] of [[['a12'], 'mixte', 0, 1], [['a9', 'a39'], 'mixte', 0, 1], [['a12', 'a39'], 'costaud', 1, 2], [['a39', 'a59'], 'facile', 2, 3], [['a39', 'a59'], 'mixte', 2, 4], [['a99'], 'costaud', 3, 4]]) {
    const j = pret(...ages); j.g.difficulte = d; j.g.programme = ['echauffement', 'finale'];
    for (const t of Object.keys(THEMES)) for (let i = 0; i < 8; i++) { j.g.theme = t; j.lancerQuestion(); clearTimeout(j.timer); const n = niv(j.g.qs.tous.id); assert.ok(n >= min && n <= max, `${ages} ${d} : ${n}`); } j.detruire();
  }
  const j = pret('a12', 'a39'); j.g.programme = ['mise', 'finale'];
  for (const t of Object.keys(THEMES)) for (let i = 0; i < 8; i++) { j.g.theme = t; j.lancerQuestion(); clearTimeout(j.timer); assert.ok(niv(j.g.qs.enfant.id) <= 1); assert.ok(niv(j.g.qs.adulte.id) >= 3); } j.detruire();
});
