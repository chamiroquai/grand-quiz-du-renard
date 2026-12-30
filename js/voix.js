// La voix du présentateur. Par défaut, les phrases enregistrées du renard (sons/renard/, liste dans paroles.js).
// Une phrase sans enregistrement, comme une vanne tapée au téléphone, est lue par la voix du navigateur.
import { stock } from './ui.js';
import { cle } from './paroles.js';
import { lireSon, sonPret, parole } from './audio.js';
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
export const choisie = () => { const l = voix(), n = stock('voix2'); return l.find(v => v.name === n) || l[0]; };
export const choisir = n => stock('voix2', n);
export const RENARD = 'renard';
export let catalogue = null;
fetch('sons/renard/liste.txt').then(r => r.ok ? r.text() : Promise.reject(r.status)).then(t => { catalogue = new Set(t.split(/\s+/).filter(Boolean)); abonnes.forEach(f => f()); }).catch(() => { /* sans enregistrements, le navigateur parle */ });
export const enregistree = () => !!catalogue && (stock('voix2') || RENARD) === RENARD;
export const prete = () => enregistree() || !!(S && choisie());
// Les sons déjà chargés. On garde les derniers seulement.
const sons = new Map();
function charger(k) {
  if (!sons.has(k)) {
    sons.set(k, fetch(`sons/renard/${k}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(lireSon)); sons.get(k).catch(() => sons.delete(k));
    if (sons.size > 60) sons.delete(sons.keys().next().value);
  }
  return sons.get(k);
}
const dispo = t => { if (!enregistree()) return null; const k = cle(t); return catalogue.has(k) ? k : null; };
export function preparerPhrases(l) { if (active && sonPret()) for (const t of l) { const k = t && dispo(t); if (k) charger(k).catch(() => {}); } }
S?.addEventListener?.('voiceschanged', () => abonnes.forEach(f => f()));

// Les phrases attendent leur tour. Une phrase commencée va toujours au bout : seuls la pause et le bouton Son l'arrêtent.
let file = [], enCours = null;
let arreter = null;
export function taire() { tour++; arreter?.(); arreter = null; clearTimeout(minuterie); file = []; enCours = null; S?.cancel(); parle?.(false); }
// « Suivant » : on oublie ce qui n'est pas encore commencé, sans couper la phrase en cours.
export function passer() { file = []; }
let parle = null; export const surParole = f => parle = f;
let pret = false;
// iPad et iPhone n'autorisent la voix qu'après un premier toucher.
export function preparer() { if (pret || !S) return; pret = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; S.speak(u); }

// Ajoute des phrases à la file. Une phrase est un texte, ou { t, avant } pour agir quand elle commence. « fin » est appelé après la dernière.
export function dire(phrases, fin) {
  if (!active || !prete()) return false;
  const l = [phrases].flat().filter(Boolean).map(p => typeof p === 'string' ? { t: p } : p); if (!l.length) return false;
  l[l.length - 1] = { ...l[l.length - 1], fin }; file.push(...l); preparerPhrases(l.map(p => p.t)); if (!enCours) suite(); return true;
}
function suite() {
  const p = file.shift(); enCours = p || null; if (!p) return parle?.(false); parle?.(true); const moi = tour, k = dispo(p.t); p.avant?.();
  if (!k) { window.__sansVoix?.push(p.t); return synthese(p, moi); }
  if (!sonPret()) return silence(p, moi); // personne n'a encore touché l'écran : le navigateur bloque le son
  let parti = false; const secours = () => { if (!parti && moi === tour) { parti = true; synthese(p, moi); } };
  clearTimeout(minuterie); minuterie = setTimeout(secours, 4000); // connexion trop lente : le navigateur lit la phrase
  charger(k).then(b => {
    if (parti || moi !== tour) return; parti = true; clearTimeout(minuterie); let vu = false;
    const apres = () => { if (vu || moi !== tour) return; vu = true; arreter = null; clearTimeout(minuterie); minuterie = setTimeout(() => { if (moi !== tour) return; p.fin?.(); suite(); }, 220); };
    arreter = parole(b, apres); minuterie = setTimeout(apres, b.duration * 1000 + 1500);
  }, secours);
}
// Sans voix, on laisse le temps de lire.
function silence(p, moi) { clearTimeout(minuterie); minuterie = setTimeout(() => { if (moi !== tour) return; p.fin?.(); suite(); }, 1200 + p.t.length * 60); }
function synthese(p, moi) {
  const v = choisie(); if (!S || !v) return silence(p, moi);
  const u = new SpeechSynthesisUtterance(p.t.replace(/[«»]/g, '').replace(/\s+/g, ' ').replace(/…/g, '...').trim()); if (v) { u.voice = v; u.lang = v.lang; } u.rate = DEBIT; let vu = false;
  // Petit silence après chaque phrase : certains navigateurs annoncent la fin un peu avant le dernier mot.
  const apres = () => { if (vu || moi !== tour) return; vu = true; clearTimeout(minuterie); minuterie = setTimeout(() => { if (moi !== tour) return; p.fin?.(); suite(); }, SILENCE); };
  // Filet de sécurité si le navigateur oublie de prévenir.
  let essais = 0; const garde = () => { if (S.speaking && essais++ < 4) minuterie = setTimeout(garde, 4000); else apres(); };
  u.onend = u.onerror = apres; dire.u = u; minuterie = setTimeout(garde, 7000 + p.t.length * 150); S.speak(u);
}
