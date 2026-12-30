// Règles du jeu. Ce fichier ne connaît ni l'écran ni le réseau : il reçoit des actions et prévient quand l'état change.
import { PROFILS, DIFFICULTES, MANCHES, POINTS, JOUEURS_MAX, TEMPS, AVATARS, THEMES, AVANCE_ENFANT, REPLIQUES, VANNES, RIPOSTES, GAGES, VANNES_PAR_PAUSE, TOMATES_PAR_PAUSE, RYTHMES, AGES, COURT, FACONS, CRAYONS } from './config.js';
import { avecAnimal, P } from './paroles.js';

const lignes = t => t.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split('|'));
export function lireQuestions(theme, texte) {
  return lignes(texte).map(([niv, q, bonne, a, b, c, info, pub = '']) => {
    // Public visé : « 40+ » = à partir de 40 ans, « -17 » = jusqu'à 17 ans.
    const min = /^\d+\+$/.test(pub) ? parseInt(pub) : 0, max = /^-\d+$/.test(pub) ? -parseInt(pub) : 999;
    return { id: theme + ':' + q, theme, niv: +niv, q, bonne, autres: [a, b, c], info: info || '', min, max, vise: !!pub };
  }).filter(q => q.autres[2]);
}
// Les images et les airs de l'Échauffement. genre : « images » ou « airs ».
export const lireMysteres = (genre, texte) => lignes(texte).map(([niv, fichier, bonne, a, b, c, info]) => ({ id: genre + ':' + fichier, genre, niv: +niv, fichier, q: genre === 'airs' ? 'Quel est cet air ?' : 'Que voit-on sur cette image ?', bonne, autres: [a, b, c], info: info || '' })).filter(q => q.autres[2]);
export const lireDuel = (camp, texte) => lignes(texte).map(([q, bonne, a, b, c, info]) => ({ id: camp + ':' + q, camp, q, bonne, autres: [a, b, c], info: info || '' })).filter(q => q.autres[2]);
export const lireMots = texte => lignes(texte).map(([niv, mot]) => ({ id: 'mots:' + mot, niv: +niv, mot }));

export const CAMPS = { jeunes: 'Les Jeunes', anciens: 'Les Anciens' };
// Étapes sans chrono : on avance avec « Suivant ».
const LIBRES = ['intro', 'niveau', 'choixq', 'mot', 'pret', 'solution', 'scores'];

export class Jeu {
  constructor({ questions, mysteres = [], duels = [], mots = [], onChange = () => {}, onFx = () => {}, rng = Math.random, vues = new Set(), onVue = () => {}, vitesse = 1 }) {
    Object.assign(this, { questions, mysteres, duels, mots, onChange, onFx, rng, vues, onVue, vitesse });
    this.timer = null; this.buzzTimer = null; this.eclair = null; this.cands = [];
    this.g = {
      phase: 'lobby', n: 0, pause: false, joueurs: [], mode: 'solo', difficulte: 'mixte', rythme: 'pose', themes: Object.keys(THEMES),
      manche: 0, num: 0, ordre: [], camps: { jeunes: [], anciens: [] }, vedette: null, theme: null, valeur: 0, choix: [], q: null, masque: false, avance: 0, ouverture: 0, repond: null, exclus: [],
      mot: null, facon: null, change: false, trouve: null, traits: [], serie: { bon: 0, total: 0 }, flash: null, passe: 0, depuis: 0,
      vannes: [], cible: null, gage: '', fin: 0, duree: 0, replique: this.phrase('lobby'), seq: 1,
    };
  }

  // ---------- outils ----------
  rand(n) { return Math.floor(this.rng() * n); }
  pick(l) { return l[this.rand(l.length)]; }
  melanger(l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = this.rand(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  // Le renard appelle les joueurs par leur animal (voir paroles.js).
  phrase(k, j) { const t = this.pick(REPLIQUES[k]); return j ? avecAnimal(t, j.avatar) : t; }
  joueur(id) { return this.g.joueurs.find(j => j.id === id); }
  get manche() { return MANCHES[this.g.manche] || MANCHES[0]; }
  get regle() { const m = this.manche; return this.g.joueurs.length < 2 ? m.regleSeul : (this.g.mode === 'equipes' && m.regleEquipes) || m.regle; }
  get seul() { return this.g.joueurs.length < 2; }
  // Ceux qui répondent à la question en cours.
  repond(j) {
    const g = this.g, m = this.manche.id;
    if (m === 'duel') return this.seul || g.camps[this.campAdverse].includes(j.id);
    if (m === 'finale') return j.id === g.vedette;
    return true;
  }
  get repondeurs() { return this.g.joueurs.filter(j => this.repond(j)); }
  // Le camp qui pose la question : les jeunes commencent, puis on alterne.
  get campPose() { return this.g.num % 2 ? 'anciens' : 'jeunes'; }
  get campAdverse() { return this.g.num % 2 ? 'jeunes' : 'anciens'; }
  get cle() { return `${this.g.manche}-${this.g.num}-${this.g.phase}`; }
  get actifs() { return this.g.joueurs.filter(j => j.enLigne); }
  profil(j) { return PROFILS[j.profil] || PROFILS.adulte; }
  estEnfant(j) { return this.profil(j).choix < 4; }
  age(j) { return (AGES[j.age] || AGES.a39).ans; }
  get plusJeune() { return PROFILS[Object.keys(PROFILS).find(p => this.g.joueurs.some(j => j.profil === p)) || 'adulte']; }
  get mixte() { const p = this.g.joueurs; return p.some(j => this.estEnfant(j)) && p.some(j => !this.estEnfant(j)); }
  // Le réglage de difficulté décale tous les niveaux d'un cran.
  niveaux(l, min = 0, max = 4) { const d = DIFFICULTES[this.g.difficulte].decalage; return l.map(n => Math.min(max, Math.max(min, n + d))); }
  change() { this.g.n++; this.onChange(this.g); }
  restant() { return this.g.pause ? this.g.fin : Math.max(0, this.g.fin - Date.now()); }

  // Le chrono de la manche. Il s'arrête pendant l'annonce, les scores et la pause.
  get ecoule() { return (this.g.passe + (this.g.depuis ? Date.now() - this.g.depuis : 0)) * this.vitesse; }
  get resteManche() { return Math.max(0, this.manche.minutes * 60000 - this.ecoule); }
  chrono(oui) { const g = this.g; if (g.depuis) g.passe += Date.now() - g.depuis; g.depuis = oui ? Date.now() : 0; }

  // Lance une phase avec sa durée et ce qui se passe à la fin.
  phase(nom, ms, suite) {
    clearTimeout(this.timer); this.suite = suite;
    ms = ms / this.vitesse;
    Object.assign(this.g, { phase: nom, duree: ms, fin: Date.now() + ms, pause: false });
    this.chrono(!['lobby', 'intro', 'scores', 'fin'].includes(nom));
    if (ms) this.timer = setTimeout(() => this.suite(), ms);
    this.change();
  }
  finir() { clearTimeout(this.timer); const s = this.suite; if (s) s(); }
  // Le chef de plateau : le premier joueur connecté. S'il décroche, le suivant prend le relais.
  get chef() { return this.g.joueurs.find(j => j.enLigne) || this.g.joueurs[0]; }
  peutAvancer() { return LIBRES.includes(this.g.phase) && !this.g.pause; }
  avancer() { if (this.peutAvancer()) this.finir(); }
  // Ceux qu'on attend.
  attendus() {
    const g = this.g; if (['niveau', 'choixq', 'mot', 'pret'].includes(g.phase)) return this.actifs.filter(j => j.id === g.vedette);
    if (g.phase === 'question') return this.actifs.filter(j => this.repond(j) && !j.rep); return [];
  }
  pause(oui = !this.g.pause) {
    const g = this.g;
    if (oui === g.pause || ['lobby', 'fin'].includes(g.phase) || this.buzzTimer) return;
    if (oui) { clearTimeout(this.timer); g.fin = this.restant(); g.pause = true; this.enCours = !!g.depuis; this.chrono(false); }
    else { const r = g.fin; g.pause = false; g.fin = Date.now() + r; if (g.duree) this.timer = setTimeout(() => this.suite(), r); if (this.enCours) this.chrono(true); }
    this.change();
  }
  detruire() { clearTimeout(this.timer); clearTimeout(this.buzzTimer); clearTimeout(this.eclair); }

  // ---------- joueurs ----------
  neuf() { return { rapide: 99999, bonnes: 0, artiste: 0, devin: 0, serie: 0, lots: 0 }; }
  rejoindre({ id, nom, avatar, buzz, age }) {
    const g = this.g; let j = this.joueur(id);
    const propre = String(nom || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 12) || 'Mystère';
    if (!AVATARS[avatar] || g.joueurs.some(x => x !== j && x.avatar === avatar)) {
      if (j) avatar = j.avatar;
      else avatar = Object.keys(AVATARS).find(a => !g.joueurs.some(x => x.avatar === a));
    }
    if (!AGES[age]) age = 'a39';
    if (!j) {
      if (g.joueurs.length >= JOUEURS_MAX) return { erreur: 'La partie est complète (6 joueurs).' };
      const min = g.phase === 'lobby' ? 0 : Math.min(...g.joueurs.map(x => x.score), Infinity);
      const e0 = g.joueurs.filter(x => x.equipe === 0).length, e1 = g.joueurs.length - e0;
      j = { id, score: Number.isFinite(min) ? min : 0, equipe: e0 <= e1 ? 0 : 1, rep: null, gain: 0, stats: this.neuf() };
      g.joueurs.push(j); this.onFx('arrivee', { id });
    }
    Object.assign(j, { nom: propre, avatar, buzz: String(buzz || 'klaxon').slice(0, 20), enLigne: true });
    if (g.phase === 'lobby' || !j.profil) Object.assign(j, { age, profil: AGES[age].profil });
    // Arrivé en cours de partie : il prend son tour après les autres, dans le camp le moins fourni.
    if (g.phase !== 'lobby' && !g.ordre.includes(id)) { g.ordre.push(id); const c = g.camps; (c.jeunes.length < c.anciens.length ? c.jeunes : c.anciens).push(id); }
    this.change(); return { ok: true };
  }
  enLigne(id, oui) { const j = this.joueur(id); if (j && j.enLigne !== oui) { j.enLigne = oui; if (!oui) this.verifier(); this.change(); } }
  retirer(id) {
    const g = this.g; if (g.cible === id) g.cible = null; g.joueurs = g.joueurs.filter(j => j.id !== id); for (const c of Object.values(g.camps)) if (c.includes(id)) c.splice(c.indexOf(id), 1);
    if (g.repond === id || (g.vedette === id && !['lobby', 'solution', 'scores', 'fin'].includes(g.phase))) this.finir(); else this.verifier(); this.change();
  }
  reglage(k, v) {
    const g = this.g; if (g.phase !== 'lobby') return;
    if (k === 'themes') { g.themes = g.themes.includes(v) ? g.themes.filter(t => t !== v) : [...g.themes, v]; if (g.themes.length < 3) g.themes = [...g.themes, v]; g.themes = [...new Set(g.themes)]; }
    else if (['mode', 'difficulte', 'rythme'].includes(k)) g[k] = v;
    this.change();
  }

  // ---------- déroulé ----------
  peutDemarrer() {
    const g = this.g; if (!this.actifs.length) return 'Il faut au moins un joueur.';
    if (g.mode === 'equipes' && ![0, 1].every(e => g.joueurs.some(j => j.equipe === e))) return 'Il faut au moins un joueur dans chaque équipe.';
    return '';
  }
  demarrer() {
    const g = this.g; if (!['lobby', 'fin'].includes(g.phase) || this.peutDemarrer()) return;
    for (const j of g.joueurs) Object.assign(j, { score: 0, gain: 0, stats: this.neuf() });
    g.manche = 0; g.dernierTheme = null; this.introManche();
  }
  salon() { this.detruire(); this.buzzTimer = null; const g = this.g; g.joueurs = g.joueurs.filter(j => j.enLigne); g.replique = this.phrase('lobby'); this.phase('lobby', 0); }
  introManche() {
    const g = this.g; g.num = 0; g.passe = 0; g.depuis = 0; g.vedette = null; g.replique = this.phrase('intro'); this.nettoyer();
    g.ordre = this.melanger(g.joueurs.map(j => j.id));
    // En Finale, le dernier commence et le premier passe à la fin.
    if (this.manche.id === 'finale') g.ordre.sort((a, b) => this.joueur(a).score - this.joueur(b).score);
    g.camps = this.camps(); this.onFx('intro'); this.phase('intro', 0, () => this.tour());
  }
  nettoyer() { const g = this.g; Object.assign(g, { q: null, masque: false, avance: 0, repond: null, exclus: [], mot: null, facon: null, change: false, trouve: null, traits: [], flash: null, valeur: 0, choix: [], serie: { bon: 0, total: 0 } }); for (const j of g.joueurs) Object.assign(j, { rep: null, gain: 0 }); }

  // Deux camps selon l'âge : les moins de 18 ans contre les autres. Si tout le monde est du même côté, on coupe la table en deux, du plus jeune au plus âgé.
  camps() {
    const l = this.melanger(this.g.joueurs).sort((a, b) => this.age(a) - this.age(b)); let n = l.filter(j => this.age(j) < 18).length;
    if (!n || n === l.length) {
      n = Math.floor(l.length / 2); let ecart = 0;
      for (let i = 1; i < l.length; i++) { const e = this.age(l[i]) - this.age(l[i - 1]); if (e > ecart) { ecart = e; n = i; } }
    }
    return { jeunes: l.slice(0, n).map(j => j.id), anciens: l.slice(n).map(j => j.id) };
  }
  // Combien de joueurs doivent passer avant que tout le monde ait joué autant.
  get cercle() { return this.manche.id === 'duel' ? 2 : this.manche.id === 'echauffement' ? 1 : Math.max(1, this.g.ordre.length); }
  // Encore une question ? La durée de la manche décide, mais on ne s'arrête jamais au milieu d'un tour de table.
  encore() {
    const g = this.g, m = this.manche.id, c = this.cercle;
    if (m === 'finale') return g.num < c * (c > 2 ? 1 : 2);
    if (m === 'mime') return g.num < (this.seul ? 5 : c > 2 ? c : 4);
    if (g.num % c) return true;
    return this.resteManche > .6 * this.ecoule / (g.num / c);
  }
  // Un nouveau tour. Celui qui est absent passe son tour.
  tour() {
    const g = this.g, m = this.manche.id; this.nettoyer(); g.vedette = null; this.sauver?.();
    if (m === 'echauffement') return this.mystere(g.num % 2 ? 'airs' : 'images');
    if (m === 'mime' && this.seul) return this.mystere('images');
    if (m === 'duel') return this.duel();
    const v = this.joueur(g.ordre[g.num % g.ordre.length]);
    if (!v || (!v.enLigne && this.actifs.length)) return this.suivante();
    g.vedette = v.id;
    if (m === 'niveau') {
      g.theme = this.pick(g.themes.filter(t => t !== g.dernierTheme)); g.dernierTheme = g.theme; g.replique = this.phrase('niveau', v); this.onFx('choix');
      return this.phase('niveau', 0, () => { g.valeur ||= 1; this.poser(this.tirer(this.niveaux(this.profil(v).points[g.valeur]), [v], [g.theme])); });
    }
    if (m === 'mime') { this.nouveauMot(v); g.replique = this.phrase('mot', v); this.onFx('choix'); return this.phase('mot', 0, () => g.facon ? this.deviner() : this.solution()); }
    g.replique = this.phrase('pret', v); this.onFx('choix'); this.phase('pret', 0, () => this.sprint());
  }

  // ---------- tirage ----------
  // Parmi « l », une carte jamais vue d'un des niveaux demandés. Quand tout a été vu, on recommence.
  neuve(l, niveaux) {
    const niv = niveaux && this.pick(niveaux), bon = q => !niveaux || niveaux.includes(q.niv), libres = l.filter(q => !this.vues.has(q.id));
    let c = libres.filter(q => !niveaux || q.niv === niv);
    if (!c.length) c = libres.filter(bon);
    if (!c.length) { for (const q of l) if (bon(q)) this.vues.delete(q.id); c = l.filter(bon); }
    if (!c.length) c = l;
    const vise = c.filter(q => q.vise), q = this.pick(vise.length && this.rng() < .5 ? vise : c); this.vues.add(q.id); this.onVue(this.vues); return q;
  }
  carte(q) { const opts = this.melanger([q.bonne, ...q.autres]); return { id: q.id, genre: q.genre || 'texte', fichier: q.fichier, theme: q.theme, q: q.q, info: q.info, opts, bon: opts.indexOf(q.bonne) }; }
  // « pour » : ceux qui auront la question. Une question de génération doit convenir à chacun, et passe alors en priorité.
  tirer(niveaux, pour, themes, courte = false) {
    const ages = pour.map(j => this.age(j));
    return this.neuve(this.questions.filter(q => themes.includes(q.theme) && ages.every(a => a >= q.min && a <= q.max) && (!courte || (q.q.length <= COURT.question && [q.bonne, ...q.autres].every(r => r.length <= COURT.reponse)))), niveaux);
  }
  // Les réponses proposées à un joueur : 3 pour un enfant, 4 sinon.
  options(j, q) {
    const n = this.profil(j).choix; if (n >= 4) return [0, 1, 2, 3];
    const graine = [...j.id + q.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const faux = [0, 1, 2, 3].filter(i => i !== q.bon); const r = graine % 3;
    return [q.bon, ...[...faux.slice(r), ...faux.slice(0, r)].slice(0, n - 1)].sort();
  }

  // ---------- question posée à tous ou à un camp ----------
  poser(q) {
    const g = this.g; g.q = this.carte(q); g.replique = this.phrase('question');
    // On lit la question avant de lancer le chrono. Avec la voix, c'est elle qui dit quand elle a fini (finLecture).
    // Les réponses restent cachées pendant ce temps, puis apparaissent toutes d'un coup.
    g.masque = true; this.onFx('question');
    this.phase('lecture', this.voix ? 0 : 3000 + g.q.q.length * 60, () => this.ouvrirReponses());
  }
  finLecture() { if (this.g.phase === 'lecture' && !this.g.duree && !this.g.pause) this.finir(); }
  // Même temps pour tous, celui du joueur le plus lent, pour que le compte à rebours de la télé soit vrai pour chacun.
  temps(l, base) { return base * Math.max(1, ...l.map(x => this.profil(x).temps)); }
  ouvrirReponses() {
    const g = this.g; g.masque = false; g.ouverture++;
    this.onFx('top'); this.phase('question', this.temps(this.repondeurs, RYTHMES[g.rythme].ms), () => this.revelation());
  }
  // D'abord qui a répondu quoi, ensuite la bonne réponse et les points.
  revelation() { this.phase('revelation', TEMPS.revelation, () => { this.compter(); this.solution(); }); }
  compter() {
    const g = this.g, m = this.manche.id, ok = j => !!j?.rep && j.rep.i === g.q.bon, l = this.repondeurs, v = this.joueur(g.vedette);
    if (m === 'niveau') { if (ok(v)) this.gagner(v, g.valeur); else for (const j of l) if (j !== v && ok(j)) { this.gagner(j, POINTS.lot); j.stats.lots++; } }
    else { for (const j of l) if (ok(j)) this.gagner(j, POINTS.duel); if (v && !l.some(ok)) this.gagner(v, POINTS.duel, false); }
  }

  // ---------- image floue et blind test ----------
  mystere(genre) {
    const g = this.g, q = this.neuve(this.mysteres.filter(m => m.genre === genre), this.niveaux(this.plusJeune.mystere, 1, 3));
    g.q = this.carte(q); g.masque = true; g.replique = this.phrase(genre === 'airs' ? 'air' : 'image'); this.onFx('question');
    this.phase('lecture', this.voix ? 0 : 2500, () => { this.onFx('top'); this.indice(); });
  }
  // L'image devient nette petit à petit (ou l'air se joue). Le buzz arrête tout, une erreur relance pour les autres.
  indice() {
    const g = this.g; g.repond = null; g.ouverture++; this.cands = [];
    if (!this.actifs.some(j => this.peutBuzzer(j))) return this.solution();
    this.phase('indice', Math.max(8000, TEMPS.mystere - g.avance), () => { g.avance = TEMPS.mystere; this.solution(); });
  }
  get progres() { const g = this.g; return Math.min(1, (g.avance + (g.phase === 'indice' ? (g.duree - this.restant()) * this.vitesse : 0)) / TEMPS.mystere); }
  peutBuzzer(j) { return !this.g.exclus.includes(j.id); }
  retardBuzz(j) { return this.mixte && !this.estEnfant(j) && !this.g.avance ? AVANCE_ENFANT / this.vitesse : 0; }
  buzzer(j, ms) {
    const g = this.g; if (g.phase !== 'indice' || g.pause || !this.peutBuzzer(j) || this.cands.some(c => c.id === j.id)) return;
    const reel = g.duree - this.restant();
    // Le téléphone mesure lui-même le temps de réaction : un wifi lent ne pénalise personne.
    const t = Math.min(reel, Math.max(reel - 1500, Number(ms) || 0));
    if (t < this.retardBuzz(j) - 50) return;
    this.cands.push({ id: j.id, t });
    if (this.buzzTimer) return;
    clearTimeout(this.timer); const avance = Math.min(TEMPS.mystere, g.avance + reel * this.vitesse);
    this.buzzTimer = setTimeout(() => {
      this.buzzTimer = null; if (g.phase !== 'indice') return;
      const c = this.cands.sort((a, b) => a.t - b.t).find(c => this.joueur(c.id)); g.avance = avance; if (!c) return this.solution();
      const w = this.joueur(c.id); g.repond = w.id; w.rep = null; g.masque = false; g.ouverture++; this.onFx('buzz', { id: w.id, son: w.buzz });
      this.phase('reponse', this.temps([w], TEMPS.reponseBuzz), () => this.jugerBuzz(null));
    }, 250);
  }
  jugerBuzz(i) {
    const g = this.g, j = this.joueur(g.repond); clearTimeout(this.timer); if (!j) return this.indice();
    j.rep = { i, ms: 0 };
    if (i === g.q.bon) {
      const t = g.avance / TEMPS.mystere; j.stats.rapide = Math.min(j.stats.rapide, g.avance);
      this.gagner(j, this.manche.id === 'mime' ? this.enjeu(t) : POINTS.echauffement); return this.solution();
    }
    g.exclus.push(j.id);
    if (g.mode === 'equipes') for (const a of g.joueurs) if (a.equipe === j.equipe && a !== j) g.exclus.push(a.id);
    g.replique = this.phrase('faux', j); this.onFx('faux', { id: j.id }); this.indice();
  }
  // 3 points au premier tiers du temps, 2 au deuxième, 1 au dernier.
  enjeu(t) { return t < 1 / 3 ? 3 : t < 2 / 3 ? 2 : 1; }

  // ---------- duel de générations ----------
  duel() {
    const g = this.g, camp = this.campPose, l = this.duels.filter(q => q.camp === camp);
    if (this.seul) return this.poser(this.neuve(l));
    const ids = g.camps[camp], la = ids.filter(id => this.joueur(id)?.enLigne), v = this.joueur((la.length ? la : ids)[Math.floor(g.num / 2) % (la.length || ids.length)]);
    if (!v) return this.poser(this.neuve(l));
    g.vedette = v.id; const vues = new Set(this.vues); this.duelChoix = [];
    // Les questions proposées mais pas choisies pourront revenir.
    while (this.duelChoix.length < 3) { const q = this.neuve(l.filter(q => !this.duelChoix.includes(q))); this.duelChoix.push(q); }
    for (const q of this.duelChoix) if (!vues.has(q.id)) this.vues.delete(q.id);
    g.choix = this.duelChoix.map(q => q.q); g.replique = this.phrase('duel', v); this.onFx('choix');
    this.phase('choixq', 0, () => { const q = this.duelChoix[g.valeur - 1] || this.pick(this.duelChoix); this.vues.add(q.id); this.onVue(this.vues); this.poser(q); });
  }

  // ---------- mime ou dessin ----------
  // Des mots plus corsés pour les adultes, sauf quand un enfant doit les deviner.
  nouveauMot(v) {
    const enfants = this.g.joueurs.some(j => this.estEnfant(j)), n = this.estEnfant(v) ? [1] : enfants || v.profil === 'ado' ? [1, 2, 2] : [2, 3];
    this.g.mot = this.neuve(this.mots, this.niveaux(n, 1, 3)).mot;
  }
  deviner() { const g = this.g; g.replique = this.phrase('devine'); this.onFx('top'); this.phase('devine', TEMPS.mot, () => this.solution()); }
  // Ceux qui peuvent trouver : tout le monde, ou son équipe quand on joue en équipes.
  get devins() {
    const g = this.g, v = this.joueur(g.vedette), l = g.joueurs.filter(j => j !== v), e = l.filter(j => j.equipe === v?.equipe);
    return g.mode === 'equipes' && e.length ? e : l;
  }
  trait({ n, c, p }) {
    const g = this.g; if (g.facon !== 'dessin' || !Array.isArray(p) || !p.length || p.length > 400) return;
    const pts = p.map(x => Math.min(1000, Math.max(0, Math.round(Number(x) || 0)))); if (pts.length % 2) pts.pop();
    if (g.traits.reduce((s, t) => s + t.p.length, 0) > 20000) return;
    let t = g.traits.at(-1); if (!t || t.n !== n) g.traits.push(t = { n, c: CRAYONS.includes(c) ? c : CRAYONS[0], p: [] });
    t.p.push(...pts); this.onFx('trait');
  }

  // ---------- finale ----------
  sprint() { const g = this.g; g.serie = { bon: 0, total: 0 }; this.onFx('top'); this.sprintSuite(false); this.phase('sprint', TEMPS.finale, () => { clearTimeout(this.eclair); g.flash = null; this.solution(); }); }
  sprintSuite(prevenir = true) {
    const g = this.g, v = this.joueur(g.vedette); if (!v) return; g.flash = null; g.ouverture++; v.rep = null;
    g.q = this.carte(this.tirer(this.niveaux(this.profil(v).finale), [v], g.themes, true)); if (prevenir) this.change();
  }
  sprintReponse(j, i) {
    const g = this.g, ok = i === g.q.bon; j.rep = { i, ms: 0 }; g.serie.total++; if (ok) { g.serie.bon++; this.gagner(j, POINTS.finale); }
    j.stats.serie = Math.max(j.stats.serie, g.serie.bon); g.flash = ok ? 'juste' : 'faux'; this.onFx(ok ? 'juste' : 'rouge'); this.change();
    // Un instant pour voir la bonne réponse, puis on enchaîne.
    clearTimeout(this.eclair); this.eclair = setTimeout(() => { if (g.phase === 'sprint') this.sprintSuite(); }, (ok ? TEMPS.eclair / 2 : TEMPS.eclair) / this.vitesse);
  }

  // ---------- points ----------
  gagner(j, pts, bonne = true) { j.score += pts; j.gain += pts; if (bonne) j.stats.bonnes++; }
  solution() {
    const g = this.g; g.repond = null; g.masque = false;
    const gagnants = g.joueurs.filter(j => j.gain > 0).map(j => j.id);
    g.replique = this.phrase(gagnants.length ? 'bien' : 'rate'); this.onFx(gagnants.length ? 'bien' : 'rate', { gagnants });
    this.phase('solution', 0, () => this.suivante());
  }
  suivante() {
    const g = this.g; g.num++; if (this.encore()) return this.tour();
    this.nettoyer(); g.vedette = null;
    if (g.manche >= MANCHES.length - 1) { g.replique = this.phrase('fin'); this.ouvrirVannes(); g.gage = g.cible ? this.pick(GAGES) : ''; this.onFx('fin'); return this.phase('fin', 0); }
    this.ouvrirVannes(); g.replique = g.cible ? this.phrase('dernier', this.joueur(g.cible)) : this.phrase('scores'); this.onFx('scores');
    this.phase('scores', 0, () => { g.manche++; this.introManche(); });
  }
  // ---------- la minute vannes ----------
  ouvrirVannes() {
    const g = this.g; g.vannes = []; g.cible = null;
    const min = Math.min(...g.joueurs.map(j => j.score)), bas = g.joueurs.filter(j => j.score === min);
    if (g.joueurs.length > 1 && bas.length < g.joueurs.length) g.cible = this.pick(bas).id;
    for (const j of g.joueurs) { j.nbVannes = 0; j.nbTomates = 0; j.choixVannes = this.melanger(j.id === g.cible ? RIPOSTES : VANNES).slice(0, 3); }
  }
  vanner(j, m) {
    const g = this.g; if (!g.cible || !['scores', 'fin'].includes(g.phase) || j.nbVannes >= VANNES_PAR_PAUSE) return;
    const c = this.joueur(g.cible); let t = j.choixVannes?.[m.i];
    if (typeof m.texte === 'string') t = m.texte.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80);
    if (!t || !c) return; const dit = avecAnimal(t, c.avatar); t = t.replaceAll('{nom}', c.nom); j.nbVannes++;
    g.vannes = [...g.vannes, { n: g.seq++, de: j.id, texte: t, dit }].slice(-3); this.onFx('vanne', { id: j.id, texte: t });
    this.change();
  }
  tomate(j) {
    const g = this.g; if (!g.cible || j.id === g.cible || !['scores', 'fin'].includes(g.phase) || j.nbTomates >= TOMATES_PAR_PAUSE) return;
    j.nbTomates++; this.onFx('tomate', { id: g.cible, de: j.id }); this.change();
  }

  // Si tout le monde a fini, inutile d'attendre le chrono.
  verifier() {
    const g = this.g; if (!this.actifs.length || g.pause) return;
    if (g.phase === 'question' && !this.attendus().length) this.finir();
    else if (g.phase === 'reponse' && !this.joueur(g.repond)?.enLigne) this.finir();
  }

  // ---------- actions venues des téléphones ----------
  action(id, m) {
    const g = this.g, j = this.joueur(id); if (!j || !m) return;
    const chef = this.chef === j, vedette = g.vedette === id;
    if (m.a === 'pause' && chef) return this.pause();
    if (m.a === 'demarrer' && chef) return g.phase === 'lobby' ? this.demarrer() : g.phase === 'fin' ? this.salon() : null;
    if (m.a === 'equipe' && g.phase === 'lobby') { j.equipe = m.v ? 1 : 0; return this.change(); }
    if (g.pause) return;
    // La phase voyage avec l'appui : un double appui ne saute pas deux étapes.
    if (m.a === 'suivant' && chef) return m.p === g.phase && m.k === this.cle ? this.avancer() : null;
    if (m.a === 'vanne') return this.vanner(j, m);
    if (m.a === 'tomate') return this.tomate(j);
    if (m.a === 'niveau' && g.phase === 'niveau' && vedette && [1, 2, 3].includes(m.v)) { g.valeur = m.v; this.onFx('jeton'); return this.finir(); }
    if (m.a === 'choixq' && g.phase === 'choixq' && vedette && [1, 2, 3].includes(m.v)) { g.valeur = m.v; this.onFx('jeton'); return this.finir(); }
    if (m.a === 'autre' && g.phase === 'mot' && vedette && !g.change) { g.change = true; this.nouveauMot(j); return this.change(); }
    if (m.a === 'facon' && g.phase === 'mot' && vedette && FACONS[m.v]) { g.facon = m.v; return this.finir(); }
    if (g.phase === 'devine' && vedette) {
      if (m.a === 'trait') return this.trait(m);
      if (m.a === 'gomme') { g.traits = []; return this.onFx('trait'); }
      const t = m.a === 'trouve' && this.devins.find(x => x.id === m.v);
      if (t) { const pts = this.enjeu(1 - this.restant() / g.duree); g.trouve = t.id; this.gagner(t, pts); this.gagner(j, pts, false); t.stats.devin++; j.stats.artiste++; return this.finir(); }
      return;
    }
    if (m.a === 'go' && g.phase === 'pret' && vedette) return this.finir();
    if (m.a === 'buzz') return m.o === g.ouverture ? this.buzzer(j, m.ms) : null;
    if (m.a === 'rep') {
      if (!g.q || g.masque || m.o !== g.ouverture || !this.options(j, g.q).includes(m.i)) return;
      if (g.phase === 'reponse' && g.repond === id) return this.jugerBuzz(m.i);
      if (g.phase === 'sprint' && vedette && !j.rep) return this.sprintReponse(j, m.i);
      if (g.phase !== 'question' || j.rep || !this.repond(j)) return;
      j.rep = { i: m.i, ms: 0 }; this.onFx('valide', { id }); this.change(); return this.verifier();
    }
  }

  // ---------- classements ----------
  scoresEquipes() { return [0, 1].map(e => { const l = this.g.joueurs.filter(j => j.equipe === e); return l.length ? Math.round(l.reduce((s, j) => s + j.score, 0) / l.length * 10) / 10 : 0; }); }
  rang(j) { return 1 + this.g.joueurs.filter(a => a.score > j.score).length; }
  prix() {
    const l = this.g.joueurs, r = []; if (l.length < 2) return r;
    const max = (f, titre) => { const b = [...l].sort((a, b) => f(b) - f(a))[0]; if (f(b) > 0) r.push({ titre, id: b.id }); };
    max(j => j.stats.rapide < 99999 ? 1e6 - j.stats.rapide : 0, 'Réflexes de félin'); max(j => j.stats.artiste, 'Artiste de la soirée'); max(j => j.stats.devin, 'Lit dans les pensées');
    max(j => j.stats.serie, 'Roi de la minute'); max(j => j.stats.lots, 'Charognard officiel'); return r.slice(0, 4);
  }

  // Ce qu'un téléphone a le droit de savoir. La bonne réponse n'y figure qu'après la solution, et le mot à deviner seulement chez celui qui le joue.
  vue(id) {
    const g = this.g, j = this.joueur(id); if (!j) return null;
    const m = this.manche, vedette = g.vedette === id, montrer = ['question', 'reponse', 'revelation', 'solution', 'sprint'].includes(g.phase) && !g.masque, q = montrer ? g.q : null;
    return {
      n: g.n, phase: g.phase, pause: g.pause, reste: this.restant(), duree: g.duree, ouverture: g.ouverture, manche: g.phase === 'lobby' ? null : { id: m.id, nom: m.nom },
      vedette: g.vedette, passif: !this.repond(j), mode: g.mode, theme: g.theme, repond: g.repond, chef: this.chef === j, bloque: g.phase === 'lobby' ? this.peutDemarrer() : '',
      moi: { id, nom: j.nom, avatar: j.avatar, profil: j.profil, equipe: j.equipe, score: j.score, gain: j.gain, rep: j.rep && j.rep.i, rang: this.rang(j), exclu: g.exclus.includes(id), camp: m.id === 'duel' && !this.seul ? (g.camps.jeunes.includes(id) ? 'jeunes' : 'anciens') : null },
      joueurs: g.joueurs.map(a => ({ id: a.id, nom: a.nom, avatar: a.avatar, equipe: a.equipe, score: a.score, enLigne: a.enLigne })),
      vanne: ['scores', 'fin'].includes(g.phase) && g.cible ? { cible: g.cible, moi: g.cible === id, choix: (j.choixVannes || []).map(t => t.replaceAll('{nom}', this.joueur(g.cible)?.nom || '')), reste: VANNES_PAR_PAUSE - j.nbVannes, tomates: TOMATES_PAR_PAUSE - j.nbTomates, gage: g.phase === 'fin' ? g.gage : '' } : null,
      cle: this.cle, suivant: this.chef === j && this.peutAvancer(), attendus: this.attendus().map(a => a.id),
      choix: g.phase === 'choixq' && vedette ? g.choix : null, mot: ['mot', 'devine'].includes(g.phase) && vedette ? g.mot : null, change: g.change, facon: g.facon, devins: g.phase === 'devine' && vedette ? this.devins.map(a => a.id) : null,
      serie: g.serie, flash: g.flash,
      // Le téléphone ne reçoit que les lettres possibles : les textes se lisent sur l'écran.
      q: q ? { opts: this.options(j, q), temps: g.duree, bon: g.phase === 'solution' || (g.phase === 'sprint' && g.flash) ? q.bon : null } : null,
      retard: g.phase === 'indice' ? this.retardBuzz(j) : 0,
    };
  }

  // ---------- reprise après un rechargement de page ----------
  exporter() { return JSON.stringify({ ...this.g, passe: this.ecoule / this.vitesse, depuis: 0 }); }
  reprendre(json) {
    const s = JSON.parse(json); if (!s.camps) return; // partie enregistrée par une ancienne version du jeu
    Object.assign(this.g, s); for (const j of this.g.joueurs) j.enLigne = false;
    this.g.pause = false; this.g.replique = P.retour; this.g.cible = null; this.g.vannes = [];
    if (['lobby', 'fin'].includes(this.g.phase)) this.phase('lobby', 0); else this.phase('scores', 0, () => this.tour());
  }
}
