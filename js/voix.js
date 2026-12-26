// La voix du présentateur : celles que le navigateur propose déjà, sans fichier ni abonnement.
// Les plus naturelles sont celles de Microsoft Edge sur PC (il leur faut Internet).
import { stock } from './ui.js';
const S = window.speechSynthesis;
// DEBIT : vitesse de parole (1 = normale). SILENCE : pause après chaque phrase, en millisecondes.
const DEBIT = 1.07, SILENCE = 350;
let tour = 0, minuterie = null; const abonnes = new Set();
export const surVoix = f => abonnes.add(f);
export let active = stock('voix-active') ?? true;
export function activer(oui) { active = oui; stock('voix-active', oui); if (!oui) taire(); }

const note = v => {
  const n = v.name; let s = /^fr[-_]FR/i.test(v.lang) ? 20 : 0;
  if (/natural/i.test(n)) s += 100; if (/r[eé]my/i.test(n)) s += 9; if (/vivienne/i.test(n)) s += 8; if (/henri/i.test(n)) s += 7; if (/denise/i.test(n)) s += 6;
  if (/premium|enhanced|améliorée/i.test(n)) s += 60; if (/google/i.test(n)) s += 45; if (/audrey|thomas|aurélie/i.test(n)) s += 25;
  if (/eddy|flo\b|grandma|grandpa|mamie|papi|reed|rocko|sandy|shelley|jacques/i.test(n)) s -= 40; return s;
};
export const voix = () => (S?.getVoices() || []).filter(v => /^fr/i.test(v.lang || '') && v.name && !/undefined/.test(v.name)).sort((a, b) => note(b) - note(a));
export const nomVoix = v => v.name.replace(/^Microsoft /, '').replace(/ Online \(Natural\)/, ' (naturelle)').replace(/ - .*/, '').replace(/Multilingual/, '');
export const choisie = () => { const l = voix(), n = stock('voix'); return l.find(v => v.name === n) || l[0]; };
export const choisir = n => stock('voix', n);
S?.addEventListener?.('voiceschanged', () => abonnes.forEach(f => f()));

// Les phrases attendent leur tour. Une phrase commencée va toujours au bout : seuls la pause et le bouton Son l'arrêtent.
let file = [], enCours = null;
export function taire() { tour++; clearTimeout(minuterie); file = []; enCours = null; S?.cancel(); parle?.(false); }
// « Suivant » : on oublie ce qui n'est pas encore commencé, sans couper la phrase en cours.
export function passer() { file = []; }
let parle = null; export const surParole = f => parle = f;
let pret = false;
// iPad et iPhone n'autorisent la voix qu'après un premier toucher.
export function preparer() { if (pret || !S) return; pret = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; S.speak(u); }

// Ajoute des phrases à la file. Une phrase est un texte, ou { t, avant } pour agir quand elle commence. « fin » est appelé après la dernière.
export function dire(phrases, fin) {
  if (!active || !S || !choisie()) return false;
  const l = [phrases].flat().filter(Boolean).map(p => typeof p === 'string' ? { t: p } : p); if (!l.length) return false;
  l[l.length - 1] = { ...l[l.length - 1], fin }; file.push(...l); if (!enCours) suite(); return true;
}
function suite() {
  const p = file.shift(); enCours = p || null; if (!p) return parle?.(false); parle?.(true); const moi = tour, v = choisie(); p.avant?.();
  const u = new SpeechSynthesisUtterance(p.t.replace(/[«»]/g, '').replace(/\s+/g, ' ').replace(/…/g, '...').trim()); if (v) { u.voice = v; u.lang = v.lang; } u.rate = DEBIT; let vu = false;
  // Petit silence après chaque phrase : certains navigateurs annoncent la fin un peu avant le dernier mot.
  const apres = () => { if (vu || moi !== tour) return; vu = true; clearTimeout(minuterie); minuterie = setTimeout(() => { if (moi !== tour) return; p.fin?.(); suite(); }, SILENCE); };
  // Filet de sécurité si le navigateur oublie de prévenir.
  let essais = 0; const garde = () => { if (S.speaking && essais++ < 4) minuterie = setTimeout(garde, 4000); else apres(); };
  u.onend = u.onerror = apres; dire.u = u; minuterie = setTimeout(garde, 7000 + p.t.length * 150); S.speak(u);
}
