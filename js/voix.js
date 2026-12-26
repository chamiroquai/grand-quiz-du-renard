// La voix du présentateur : celles que le navigateur propose déjà, sans fichier ni abonnement.
// Les plus naturelles sont celles de Microsoft Edge sur PC (il leur faut Internet).
import { stock } from './ui.js';
const S = window.speechSynthesis;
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

export function taire() { tour++; clearTimeout(minuterie); S?.cancel(); parle?.(false); }
let parle = null; export const surParole = f => parle = f;
let pret = false;
// iPad et iPhone n'autorisent la voix qu'après un premier toucher.
export function preparer() { if (pret || !S) return; pret = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; S.speak(u); }

// Dit les phrases l'une après l'autre, puis appelle « fin ». Phrases courtes : Chrome se bloque au-delà de 14 secondes.
export function dire(phrases, fin) {
  taire(); const moi = tour; phrases = [phrases].flat().filter(Boolean).map(p => p.replace(/[«»]/g, '').replace(/…/g, '...'));
  const v = choisie(); if (!active || !S || !v) return false; parle?.(true);
  const suite = i => {
    if (moi !== tour) return; if (i >= phrases.length) { parle?.(false); return fin?.(); }
    const u = new SpeechSynthesisUtterance(phrases[i]); u.voice = v; u.lang = v.lang; u.rate = 1.03; let vu = false;
    const apres = () => { if (vu || moi !== tour) return; vu = true; clearTimeout(minuterie); suite(i + 1); };
    u.onend = u.onerror = apres; dire.u = u; minuterie = setTimeout(apres, 3500 + phrases[i].length * 110); S.speak(u);
  };
  suite(0); return true;
}
