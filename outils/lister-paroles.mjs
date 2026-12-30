// Écrit la liste des phrases du renard : clé, tabulation, texte. Usage : node outils/lister-paroles.mjs > paroles.tsv
import { readFileSync } from 'node:fs';
import { THEMES } from '../js/config.js'; import { lireQuestions, lireMysteres, lireDuel, lireMots } from '../js/engine.js'; import { toutes } from '../js/paroles.js';
const lire = f => readFileSync(new URL(`../questions/${f}.txt`, import.meta.url), 'utf8');
const questions = [...Object.keys(THEMES).flatMap(t => lireQuestions(t, lire(t))), ...['jeunes', 'anciens'].flatMap(c => lireDuel(c, lire('duel-' + c))), ...['images', 'airs'].flatMap(g => lireMysteres(g, lire(g)))];
for (const [k, t] of toutes({ questions, mots: lireMots(lire('mots')) })) console.log(k + '\t' + t);
