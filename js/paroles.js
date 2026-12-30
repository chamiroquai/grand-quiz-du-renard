// Tout ce que dit le renard. Ses phrases sont enregistrées d'avance (dossier sons/renard/), c'est pourquoi il appelle
// les joueurs par leur animal : un prénom ne peut pas être enregistré à l'avance.
// Si tu changes une phrase ici, dans config.js ou dans questions/, son enregistrement manque : la voix du navigateur la lit à la place.
import { AVATARS, MANCHES, THEMES, REPLIQUES, VANNES, RIPOSTES, GAGES } from './config.js';

const ARTICLES = { ours: 'l\'Ours', loutre: 'la Loutre', grenouille: 'la Grenouille' };
export const animal = a => ARTICLES[a] || 'le ' + (AVATARS[a]?.nom || 'Mystère');
// « à le Panda » devient « au Panda », et la phrase garde sa majuscule.
export const avecAnimal = (t, a) => { t = t.replaceAll('{nom}', animal(a)).replace(/\bde le /g, 'du ').replace(/à le /g, 'au ').replace(/À le /g, 'Au '); return t[0].toUpperCase() + t.slice(1); };

export const P = {
  bienvenue: 'Bienvenue, {nom} !', manche: i => `${i === MANCHES.length - 1 ? 'Dernière manche' : `Manche ${i + 1}`} : ${MANCHES[i].nom}.`, theme: t => `${THEMES[t].nom}.`,
  parti: 'C\'est parti !', univers: c => `L'univers des ${c}.`, campAVous: c => `${c}, à vous !`, aVous: 'À vous !', surtoutToi: 'À vous ! Et surtout à toi, {nom}.',
  buzz: '{nom} a buzzé !', voyons: 'Voyons vos réponses.', finiPour: 'C\'est fini pour {nom} !', bilan: n => n ? `${n} bonne${n > 1 ? 's' : ''} réponse${n > 1 ? 's' : ''} !` : 'Aucune bonne réponse !',
  bravo: 'Bravo {nom} !', mot: m => `Le mot était : ${m}.`, reponse: r => `La bonne réponse : ${r}.`, enTete: '{nom} est en tête.',
  terminee: 'La partie est terminée !', victoire: 'Victoire de {nom} !', egalite: 'Égalité !', gagePour: 'Et maintenant, le gage de {nom}...', gage: g => `${g[0].toUpperCase()}${g.slice(1)}.`,
  aDit: '{nom} a dit :', essai: 'Bonsoir, je suis votre présentateur. Un renard, pas un chat.', retour: 'Me revoilà ! On reprend où on en était.',
};
export const propre = t => t.replace(/[«»]/g, '').replace(/…/g, '...').replace(/\s+/g, ' ').trim();
// Le nom du fichier vient du texte de la phrase.
export function cle(t) { let a = 5381, b = 52711; for (const c of propre(t)) { const n = c.codePointAt(0); a = (a * 33 ^ n) >>> 0; b = (b * 31 + n) >>> 0; } return a.toString(36) + b.toString(36); }

// La liste complète des phrases à enregistrer (outils/lister-paroles.mjs).
export function toutes({ questions, mots }) {
  const l = [], tous = Object.keys(AVATARS), dire = (...t) => l.push(...t), pour = t => t.includes('{nom}') ? tous.forEach(a => l.push(avecAnimal(t, a))) : l.push(t);
  for (const v of Object.values(P)) if (typeof v === 'string') pour(v);
  MANCHES.forEach((m, i) => dire(P.manche(i), ...[m.regle, m.regleSeul, m.regleEquipes].filter(Boolean)));
  Object.keys(THEMES).forEach(t => dire(P.theme(t))); ['jeunes', 'anciens'].forEach(c => dire(P.univers(c))); ['Les Jeunes', 'Les Anciens'].forEach(c => dire(P.campAVous(c)));
  Object.values(REPLIQUES).flat().forEach(pour); VANNES.forEach(pour); dire(...RIPOSTES, ...GAGES.map(P.gage)); for (let n = 0; n <= 30; n++) dire(P.bilan(n));
  for (const m of mots) dire(P.mot(m.mot));
  for (const q of questions) { if (!q.genre) dire(q.q); dire(P.reponse(q.bonne)); if (q.info) dire(q.info); }
  return [...new Map(l.map(t => [cle(t), propre(t)])).entries()];
}
