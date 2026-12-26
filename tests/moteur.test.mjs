import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Jeu, lireQuestions } from '../js/engine.js';
import { THEMES, AVATARS, PROFILS, CARTES } from '../js/config.js';

const questions = Object.keys(THEMES).flatMap(t => lireQuestions(t, readFileSync(new URL(`../questions/${t}.txt`, import.meta.url), 'utf8')));

test('chaque thème a 30 questions avec 4 réponses différentes', () => {
  for (const t of Object.keys(THEMES)) {
    const l = questions.filter(q => q.theme === t); assert.equal(l.length, 30, t);
    for (const q of l) { assert.equal(new Set([q.bonne, ...q.autres]).size, 4, q.q); assert.ok([1, 2, 3].includes(q.niv)); }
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
        if (v.q?.opts) assert.equal(v.q.opts.length, j.fx.moitie ? 2 : PROFILS[j.profil].choix);
        const act = m => jeu.action(j.id, m);
        if (v.phase === 'cartes') {
          const at = v.attaques.find(a => a.etat === 'attente'), d = v.moi.main.find(c => CARTES[c.k].type === 'defense');
          if (at && d) act({ a: 'contre', n: at.n, u: d.u });
          else if (!v.moi.pret) v.moi.jouables.length ? act({ a: 'carte', u: v.moi.jouables[0], vers: v.cibles[0], theme: v.choixThemes[0] }) : act({ a: 'pret' });
        } else if (v.phase === 'mise' && v.moi.mise === null) act({ a: 'mise', v: v.mises[Math.floor(Math.random() * v.mises.length)].v });
        else if (v.phase === 'buzz' && !v.moi.exclu && Math.random() < .5) act({ a: 'buzz', o: v.ouverture, ms: 99999 });
        else if (v.q?.opts && v.moi.rep === null && ['question', 'reponse'].includes(v.phase)) act({ a: 'rep', o: v.ouverture, i: v.q.opts[Math.floor(Math.random() * v.q.opts.length)].i, ms: 99999 });
      }
    };
    jeu = new Jeu({ questions, vitesse: 60, onChange: () => { if (!prevu) { prevu = true; setTimeout(bots, 1); } } });
    const pf = ['adulte', 'enfant', 'expert'];
    for (let i = 0; i < nb; i++) assert.ok(jeu.rejoindre({ id: 'j' + i, nom: 'J' + i, avatar: Object.keys(AVATARS)[i], buzz: 'boing', profil: pf[i % 3] }).ok);
    jeu.reglage('mode', mode); jeu.reglage('longueur', longueur); jeu.demarrer();
    const relance = setInterval(() => { if (jeu.g.phase === 'fin') clearInterval(relance); else if (!prevu) bots(); }, 15); relance.unref();
  });
}
for (let nb = 1; nb <= 6; nb++) test(`partie complète à ${nb}`, async () => { const r = await partie(nb, { longueur: 'longue' }); for (const p of ['cartes', 'mise', 'question', 'buzz', 'reponse', 'solution', 'scores']) assert.ok(r.phases.has(p), p); if (nb === 1) assert.equal(r.usages.size, 0); });
test('partie en équipes', async () => { const r = await partie(5, { mode: 'equipes', longueur: 'normale' }); assert.equal(r.jeu.scoresEquipes().length, 2); });
test('un joueur muet ne bloque pas la partie', () => partie(3, { absents: ['j1'] }));

const pret = (...pf) => { const j = new Jeu({ questions }); pf.forEach((p, i) => j.rejoindre({ id: 'j' + i, nom: 'J' + i, avatar: Object.keys(AVATARS)[i], profil: p })); return j; };
test('un septième joueur est refusé, un avatar pris est remplacé', () => {
  const j = pret('adulte', 'adulte', 'adulte', 'adulte', 'adulte', 'adulte'); assert.ok(j.rejoindre({ id: 'z', nom: 'Z' }).erreur);
  const k = pret('adulte'); k.rejoindre({ id: 'b', nom: 'B', avatar: 'ours' }); assert.notEqual(k.joueur('b').avatar, 'ours');
});
test('enfant et adulte ont chacun leur question à la Mise, et l\'enfant a de l\'avance au buzzer', () => {
  const j = pret('enfant', 'adulte'); j.g.manche = 2; j.g.theme = 'animaux'; j.lancerQuestion();
  const e = j.joueur('j0'), a = j.joueur('j1'); assert.notEqual(j.questionDe(e).id, j.questionDe(a).id);
  assert.equal(j.options(e, j.questionDe(e)).length, 3); assert.equal(j.retardBuzz(e), 0); assert.equal(j.retardBuzz(a), 1500); j.detruire();
});
test('le miroir renvoie l\'attaque et le bouclier l\'annule', () => {
  const j = pret('adulte', 'adulte'), [a, b] = j.g.joueurs; a.main = [{ u: 1, k: 'encre' }, { u: 2, k: 'bouclier' }]; b.main = [{ u: 3, k: 'miroir' }];
  j.phase('cartes', 9000, () => j.apresCartes()); j.action('j0', { a: 'carte', u: 1, vers: 'j1' });
  j.action('j1', { a: 'contre', n: j.g.attaques[0].n, u: 3 }); assert.equal(j.g.attaques[0].vers, 'j0');
  j.action('j0', { a: 'contre', n: j.g.attaques[0].n, u: 2 }); assert.equal(j.g.attaques[0].etat, 'bloquee'); assert.equal(a.fx.encre + b.fx.encre, 0); j.detruire();
});
test('la pause arrête le chrono, et une partie sauvegardée se reprend', async () => {
  const j = pret('adulte'); j.demarrer(); j.pause(true); const r = j.restant(); await new Promise(x => setTimeout(x, 60)); assert.equal(j.restant(), r); j.pause(false);
  const k = new Jeu({ questions }); k.reprendre(j.exporter()); assert.equal(k.g.phase, 'scores'); assert.equal(k.g.joueurs.length, 1); j.detruire(); k.detruire();
});
test('on vanne le dernier, avec modération', () => {
  const j = pret('adulte', 'enfant', 'adulte'); j.g.joueurs.forEach((x, i) => x.score = 100 * i); j.ouvrirVannes(); j.phase('scores', 9000, () => {});
  assert.equal(j.g.cible, 'j0'); for (let i = 0; i < 5; i++) { j.action('j1', { a: 'vanne', i: 0 }); j.action('j1', { a: 'tomate' }); } assert.equal(j.g.vannes.length, 2);
  assert.ok(!j.g.vannes[0].texte.includes('{nom}')); j.action('j0', { a: 'tomate' }); assert.equal(j.joueur('j0').nbTomates, 0); j.action('j0', { a: 'vanne', texte: 'x'.repeat(200) }); assert.equal(j.g.vannes.at(-1).texte.length, 80); j.detruire();
});
