// Règles du jeu. Ce fichier ne connaît ni l'écran ni le réseau : il reçoit des actions et prévient quand l'état change.
import { PROFILS, DIFFICULTES, LONGUEURS, MANCHES, POINTS, MISES, MAIN_MAX, JOUEURS_MAX, TEMPS, CARTES, AVATARS, THEMES, AVANCE_ENFANT, REPLIQUES, VANNES, RIPOSTES, GAGES, VANNES_PAR_PAUSE, TOMATES_PAR_PAUSE, RYTHMES, CARTES_DEPART, TYPES, FINALE, AGES, EXPERT } from './config.js';

const fx0 = () => ({ encre: 0, melange: 0, chrono: 0, gel: 0, moitie: 0, double: 0 });

export function lireQuestions(theme, texte) {
  return texte.split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => {
    const [niv, q, bonne, a, b, c, info, pub = ''] = l.trim().split('|');
    // Public visé : « 40+ » = à partir de 40 ans, « -17 » = jusqu'à 17 ans.
    const min = /^\d+\+$/.test(pub) ? parseInt(pub) : 0, max = /^-\d+$/.test(pub) ? -parseInt(pub) : 999;
    return { id: theme + ':' + q, theme, niv: +niv, q, bonne, autres: [a, b, c], info: info || '', min, max, vise: !!pub };
  }).filter(q => q.autres[2]);
}

export class Jeu {
  constructor({ questions, onChange = () => {}, onFx = () => {}, rng = Math.random, vues = new Set(), onVue = () => {}, vitesse = 1 }) {
    Object.assign(this, { questions, onChange, onFx, rng, vues, onVue, vitesse });
    this.timer = null; this.buzzTimer = null;
    this.g = {
      phase: 'lobby', n: 0, pause: false, joueurs: [], mode: 'solo', difficulte: 'mixte', longueur: 'courte', rythme: 'pose', type: 'surprise', programme: [], nbq: 0, ordre: [], vedette: null, options: [], votes: {}, tutoVu: false,
      themes: Object.keys(THEMES), manche: 0, num: 0, theme: null, choixThemes: [], attaques: [], eclairs: [], masque: false, risque: null, ouverture: 0,
      qs: null, repond: null, exclus: [], vannes: [], cible: null, gage: '', fin: 0, duree: 0, replique: this.phrase('lobby'), resultat: null, seq: 1,
    };
  }

  // ---------- outils ----------
  rand(n) { return Math.floor(this.rng() * n); }
  pick(l) { return l[this.rand(l.length)]; }
  melanger(l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = this.rand(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  phrase(k, nom = '') { return this.pick(REPLIQUES[k]).replaceAll('{nom}', nom); }
  joueur(id) { return this.g.joueurs.find(j => j.id === id); }
  get manche() { return MANCHES.find(m => m.id === this.g.programme[this.g.manche]) || FINALE; }
  // Ceux qui répondent à la question : tout le monde, sauf quand un joueur est seul sur le gril.
  get repondeurs() { return this.manche.type === 'gril' ? this.g.joueurs.filter(j => j.id === this.g.vedette) : this.g.joueurs; }
  repond(j) { return this.manche.type !== 'gril' || j.id === this.g.vedette; }
  get cle() { return `${this.g.manche}-${this.g.num}-${this.g.phase}`; }
  get actifs() { return this.g.joueurs.filter(j => j.enLigne); }
  get nbQuestions() { return this.g.nbq; }
  // Tirage au sort des épreuves : pas de répétition tant qu'il en reste de nouvelles.
  tirerProgramme() {
    const g = this.g, pool = TYPES[g.type].epreuves.filter(id => (MANCHES.find(m => m.id === id).min || 1) <= g.joueurs.length), n = LONGUEURS[g.longueur].n; let l = [];
    while (l.length < n) { let t = this.melanger(pool); if (t.length > 1 && t[0] === l.at(-1)) t.push(t.shift()); l.push(...t); }
    g.programme = [...l.slice(0, n), 'finale'];
  }
  profil(j) { const p = PROFILS[j.profil] || PROFILS.adulte; return { ...p, points: 1, ...(j.expert && p.choix === 4 ? { points: EXPERT.points, temps: p.temps * EXPERT.temps, niveaux: EXPERT.niveaux } : {}) }; }
  estEnfant(j) { return this.profil(j).choix < 4; }
  age(j) { return (AGES[j.age] || AGES.a39).ans; }
  get mixte() { const p = this.g.joueurs; return p.some(j => this.estEnfant(j)) && p.some(j => !this.estEnfant(j)); }
  adversaires(j) { return this.g.joueurs.filter(a => a !== j && this.repond(a) && (this.g.mode !== 'equipes' || a.equipe !== j.equipe)); }
  change() { this.g.n++; this.onChange(this.g); }
  restant() { return this.g.pause ? this.g.fin : Math.max(0, this.g.fin - Date.now()); }

  // Lance une phase avec sa durée et ce qui se passe à la fin.
  phase(nom, ms, suite) {
    clearTimeout(this.timer); this.suite = suite;
    ms = ms / this.vitesse;
    Object.assign(this.g, { phase: nom, duree: ms, fin: Date.now() + ms, pause: false });
    if (ms) this.timer = setTimeout(() => this.suite(), ms);
    this.change();
  }
  finir() { clearTimeout(this.timer); const s = this.suite; if (s) s(); }
  // Le chef de plateau : le premier joueur connecté. S'il décroche, le suivant prend le relais.
  get chef() { return this.g.joueurs.find(j => j.enLigne) || this.g.joueurs[0]; }
  // Étapes sans chrono : on avance avec « Suivant ».
  peutAvancer() { return ['intro', 'tuto', 'theme', 'cartes', 'mise', 'solution', 'scores'].includes(this.g.phase) && !this.g.pause; }
  avancer() { if (this.peutAvancer()) this.finir(); }
  // Ceux qui n'ont pas encore choisi.
  attendus() {
    const g = this.g; if (g.phase === 'cartes') return this.actifs.filter(j => !j.pret || this.menace(j));
    if (g.phase === 'theme') return this.electeurs.filter(j => !g.votes[j.id]);
    if (g.phase === 'risque') return this.aveugles;
    if (g.phase === 'mise') return this.actifs.filter(j => j.mise === null); if (g.phase === 'question') return this.actifs.filter(j => this.repond(j) && !j.rep); return [];
  }
  get aveugles() { return this.actifs.filter(j => !j.passe); }
  menace(j) { return this.peutContrer(j) && this.g.attaques.some(a => a.vers === j.id && a.etat === 'attente' && !a.subie); }
  pause(oui = !this.g.pause) {
    const g = this.g;
    if (oui === g.pause || ['lobby', 'fin'].includes(g.phase) || this.buzzTimer) return;
    if (oui) { clearTimeout(this.timer); g.fin = this.restant(); g.pause = true; }
    else { const r = g.fin; g.pause = false; g.fin = Date.now() + r; if (g.duree) this.timer = setTimeout(() => this.suite(), r); }
    this.change();
  }
  detruire() { clearTimeout(this.timer); clearTimeout(this.buzzTimer); }

  // ---------- joueurs ----------
  rejoindre({ id, nom, avatar, buzz, age, expert }) {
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
      j = { id, score: Number.isFinite(min) ? min : 0, equipe: e0 <= e1 ? 0 : 1, main: [], fx: fx0(), rep: null, mise: null, pret: false, bonnes: 0, gain: 0, nouvelle: null, stats: { rapide: 99999, bonnes: 0, attaques: 0, subies: 0, tapis: 0 } };
      g.joueurs.push(j); this.onFx('arrivee', { id });
    }
    Object.assign(j, { nom: propre, avatar, buzz: String(buzz || 'klaxon').slice(0, 20), enLigne: true });
    if (g.phase === 'lobby' || !j.profil) Object.assign(j, { age, expert: !!expert, profil: AGES[age].profil });
    this.change(); return { ok: true };
  }
  enLigne(id, oui) { const j = this.joueur(id); if (j && j.enLigne !== oui) { j.enLigne = oui; if (!oui) this.verifier(); this.change(); } }
  retirer(id) { if (this.g.cible === id) this.g.cible = null; this.g.joueurs = this.g.joueurs.filter(j => j.id !== id); if (this.g.repond === id || (this.g.vedette === id && this.g.phase === 'question')) this.finir(); else this.verifier(); this.change(); }
  reglage(k, v) {
    const g = this.g; if (g.phase !== 'lobby') return;
    if (k === 'themes') { g.themes = g.themes.includes(v) ? g.themes.filter(t => t !== v) : [...g.themes, v]; if (g.themes.length < 3) g.themes = [...g.themes, v]; g.themes = [...new Set(g.themes)]; }
    else if (['mode', 'difficulte', 'longueur', 'rythme', 'type'].includes(k)) g[k] = v;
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
    for (const j of g.joueurs) { Object.assign(j, { score: 0, main: [], bonnes: 0, gain: 0, stats: { rapide: 99999, bonnes: 0, attaques: 0, subies: 0, tapis: 0 } }); for (let i = 0; i < CARTES_DEPART; i++) this.piocher(j); j.nouvelle = null; }
    this.tirerProgramme(); g.tutoVu = false; g.manche = 0; g.num = 0; g.dernierTheme = null; this.introManche();
  }
  salon() { this.detruire(); this.buzzTimer = null; const g = this.g; g.joueurs = g.joueurs.filter(j => j.enLigne); g.replique = this.phrase('lobby'); this.phase('lobby', 0); }
  introManche() {
    const g = this.g; g.num = 0; g.nbq = this.manche.q === 'joueurs' ? g.joueurs.length : this.manche.q; g.ordre = this.melanger(g.joueurs.map(j => j.id)); g.replique = this.phrase('intro');
    for (const j of g.joueurs) this.nettoyer(j);
    if (this.manche.id === 'finale' && g.joueurs.length > 1) {
      const tri = [...g.joueurs].sort((a, b) => a.score - b.score).slice(0, Math.floor(g.joueurs.length / 2));
      for (const j of tri) { if (j.main.length >= MAIN_MAX) j.main.shift(); this.piocher(j, 'double'); }
    }
    this.onFx('intro'); this.phase('intro', 0, () => g.tutoVu ? this.preparer() : this.tuto());
  }
  tuto() { const g = this.g; g.tutoVu = true; g.replique = this.phrase(g.joueurs.length > 1 ? 'tuto' : 'tutoSeul'); this.onFx('cartes'); this.phase('tuto', 0, () => { g.replique = this.phrase('cartes'); this.preparer(); }); }
  nettoyer(j) { Object.assign(j, { fx: fx0(), rep: null, mise: null, pret: false, gain: 0, nouvelle: null, perdue: null, joue: false, passe: false, eclair: false, copie: null, oeil: null }); }

  preparer() {
    const g = this.g; g.attaques = []; g.eclairs = []; g.masque = false; g.risque = null; g.qs = null; g.resultat = null; g.exclus = []; g.repond = null;
    for (const j of g.joueurs) this.nettoyer(j);
    const poss = g.themes.filter(t => t !== g.dernierTheme);
    g.theme = this.pick(poss); g.choixThemes = this.melanger(poss.filter(t => t !== g.theme)).slice(0, 3);
    g.votes = {}; g.options = []; g.vedette = null; this.sauver?.();
    if (!this.manche.theme) return this.cartes();
    // Épreuves où l'on choisit le thème. La vedette est le joueur dont c'est le tour, à défaut un autre joueur connecté.
    if (this.manche.theme !== 'vote') { const id = g.ordre[g.num % g.ordre.length], v = this.joueur(id); g.vedette = (v?.enLigne ? v : this.pick(this.actifs.length ? this.actifs : g.joueurs)).id; }
    g.options = this.melanger(poss).slice(0, 4); this.onFx('mise'); this.phase('theme', 0, () => this.verdict());
  }
  get electeurs() {
    const g = this.g, v = this.manche.theme; return this.actifs.filter(j => v === 'vote' || (v === 'joueur' ? j.id === g.vedette : j.id !== g.vedette));
  }
  verdict() {
    const g = this.g, c = g.options.map(t => Object.values(g.votes).filter(v => v === t).length), max = Math.max(...c);
    g.theme = this.pick(g.options.filter((t, i) => c[i] === max)); this.onFx('jeton'); this.phase('verdict', TEMPS.verdict, () => this.cartes());
  }
  cartes() {
    const g = this.g; for (const j of g.joueurs) j.pret = !this.jouables(j).length;
    if (this.actifs.every(j => j.pret)) return this.apresCartes();
    g.replique = this.phrase('cartes'); this.onFx('cartes');
    this.phase('cartes', 0, () => this.apresCartes());
  }
  jouables(j) {
    return j.main.filter(c => { const t = CARTES[c.k].type; return (t === 'joker' && this.repond(j) && !(c.k === 'theme' && this.manche.theme)) || (t === 'attaque' && this.adversaires(j).length); });
  }
  apresCartes() {
    const g = this.g;
    for (const a of g.attaques) if (a.etat === 'attente') {
      a.etat = 'touche'; const c = this.joueur(a.vers), de = this.joueur(a.de); if (!c) continue;
      c.stats.subies++;
      if (a.k === 'vol') { const v = Math.min(POINTS.vol, c.score); c.score -= v; if (de) de.score += v; a.montant = v; }
      else c.fx[a.k] = 1;
    }
    g.dernierTheme = g.theme;
    if (this.manche.type === 'mise') { g.replique = this.phrase('mise'); this.onFx('mise'); this.phase('mise', 0, () => this.lancerQuestion()); }
    else this.lancerQuestion();
  }

  // « pour » : les joueurs qui auront cette question. Une question de génération doit convenir à tous, et passe alors en priorité.
  tirer(theme, niveaux, pour) {
    const ages = pour.map(j => this.age(j)), niv = this.pick(niveaux), l = this.questions.filter(q => q.theme === theme && ages.every(a => a >= q.min && a <= q.max));
    const libres = l.filter(q => !this.vues.has(q.id));
    let c = libres.filter(q => q.niv === niv);
    if (!c.length) c = libres.filter(q => niveaux.includes(q.niv));
    if (!c.length) { for (const q of l) if (niveaux.includes(q.niv)) this.vues.delete(q.id); c = l.filter(q => niveaux.includes(q.niv)); }
    if (!c.length) c = l;
    const vise = c.filter(q => q.vise); const q = this.pick(vise.length && this.rng() < .5 ? vise : c); this.vues.add(q.id); this.onVue(this.vues);
    const opts = this.melanger([q.bonne, ...q.autres]);
    return { id: q.id, q: q.q, info: q.info, opts, bon: opts.indexOf(q.bonne) };
  }
  // Les réponses affichées à un joueur : 3 pour un enfant, 2 après un 50/50.
  options(j, q) {
    const n = j.fx.moitie ? 2 : this.profil(j).choix; if (n >= 4) return [0, 1, 2, 3];
    const graine = [...j.id + q.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const faux = [0, 1, 2, 3].filter(i => i !== q.bon); const r = graine % 3;
    const garde = [...faux.slice(r), ...faux.slice(0, r)].slice(0, n - 1);
    return [q.bon, ...garde].sort();
  }
  questionDe(j) { const q = this.g.qs; return q && this.repond(j) && (q.tous || q[j.profil] || q[this.g.groupes?.[j.profil]] || Object.values(q)[0]); }
  // Même temps pour tous, celui du joueur le plus lent, pour que le compte à rebours de la télé soit vrai pour chacun.
  // Deux exceptions voulues : la carte Chrono et « J'aime le défi ».
  temps(j, base) {
    const p = this.profil(j), defi = j.expert && p.choix === 4;
    return base * (defi ? p.temps : Math.max(...this.g.joueurs.filter(x => !x.expert).map(x => this.profil(x).temps), p.temps)) * (j.fx.chrono ? 0.5 : 1) / this.vitesse;
  }

  lancerQuestion() {
    const g = this.g, m = this.manche; g.qs = {};
    if (m.type === 'gril') { const v = this.joueur(g.vedette) || g.joueurs[0]; g.qs[v.profil] = this.tirer(g.theme, this.profil(v).niveaux, [v]); }
    else if (m.type === 'mise') {
      for (const j of g.joueurs) if (j.mise === null) j.mise = this.valeurMise(j, MISES[0]);
      // Trois questions au plus à l'écran : s'il y a quatre profils, les ados jouent avec les 10-12 ans.
      const pr = [...new Set(g.joueurs.map(j => j.profil))]; g.groupes = Object.fromEntries(pr.map(p => [p, p === 'ado' && pr.length > 3 ? 'enfant' : p]));
      for (const p of new Set(Object.values(g.groupes))) { const l = g.joueurs.filter(j => g.groupes[j.profil] === p); g.qs[p] = this.tirer(g.theme, l.every(j => j.expert) ? this.profil(l[0]).niveaux : PROFILS[p].niveaux, l); }
    } else {
      let niv = DIFFICULTES[g.difficulte].niveaux;
      const max = Math.min(...g.joueurs.map(j => PROFILS[j.profil].max)); niv = niv.map(n => Math.min(n, Math.max(max, 1))); // on se cale sur le plus jeune
      g.qs.tous = this.tirer(g.theme, niv, g.joueurs);
    }
    g.replique = this.phrase('question');
    // On lit tout avant de lancer le chrono. Avec la voix, c'est elle qui dit quand elle a fini (finLecture).
    // Au buzzer, on lit d'abord la question seule : les réponses restent cachées pour ceux qui veulent tenter leur chance.
    g.masque = m.type === 'buzz'; const l = Object.values(g.qs).map(q => (q.q + (g.masque ? '' : q.opts.join(' '))).length).reduce((a, b) => a + b, 0);
    this.onFx('question');
    this.phase('lecture', this.voix ? 0 : 3000 + l * 60, () => m.type === 'buzz' ? this.ouvrirRisque() : this.ouvrirReponses());
  }
  ouvrirReponses() {
    const g = this.g; g.ouverture++; const max = Math.max(5000, ...this.repondeurs.map(j => this.temps(j, this.tempsReponse)));
    this.onFx('top'); this.phase('question', max * this.vitesse, () => this.revelation());
  }
  get tempsReponse() { return RYTHMES[this.g.rythme].ms; }
  // Buzz à l'aveugle : on s'engage avant de voir les réponses.
  ouvrirRisque() {
    const g = this.g; if (!this.aveugles.length) return this.devoiler();
    g.repond = null; g.ouverture++; this.cands = []; g.replique = this.phrase('risque');
    this.onFx('mise'); this.phase('risque', TEMPS.risque, () => this.devoiler());
  }
  // Les réponses apparaissent et sont lues. Ensuite, celui qui a pris le risque répond, sinon le buzzer s'ouvre pour tous.
  devoiler() {
    const g = this.g; g.masque = false; g.ouverture++; g.replique = this.phrase('question');
    this.phase('lecture', this.voix ? 0 : 1500 + g.qs.tous.opts.join(' ').length * 60, () => { const w = this.joueur(g.repond); if (w?.enLigne) this.repondre(w); else this.decompte(); });
  }
  repondre(w) { this.phase('reponse', this.temps(w, TEMPS.reponseBuzz) * this.vitesse, () => this.jugerBuzz(null)); }
  decompte() {
    const g = this.g; g.repond = null; g.risque = null; if (!this.actifs.some(j => this.peutBuzzer(j))) return this.solution();
    this.phase('decompte', TEMPS.decompte, () => this.ouvrirBuzz(TEMPS.buzz));
  }
  // D'abord qui a répondu quoi, ensuite la bonne réponse et les points.
  revelation() { this.phase('revelation', TEMPS.revelation, () => this.solution()); }
  finLecture() { if (this.g.phase === 'lecture' && !this.g.pause) this.finir(); }

  // ---------- buzzer ----------
  ouvrirBuzz(ms) {
    const g = this.g; g.repond = null; g.ouverture++; this.cands = [];
    this.onFx('top'); this.phase('buzz', ms, () => this.solution());
  }
  peutBuzzer(j) { return !this.g.exclus.includes(j.id) && !(this.g.phase === 'risque' && j.passe); }
  retardBuzz(j) { return ((this.mixte && !this.estEnfant(j) ? AVANCE_ENFANT : 0) + (j.fx.gel ? 5000 : 0)) / this.vitesse; }
  buzzer(j, ms) {
    const g = this.g, phase = g.phase; if (!['buzz', 'risque'].includes(phase) || g.pause || !this.peutBuzzer(j) || this.cands.some(c => c.id === j.id)) return;
    const reel = g.duree - this.restant();
    // Le téléphone mesure lui-même le temps de réaction : un wifi lent ne pénalise personne.
    const t = Math.min(reel, Math.max(reel - 1500, Number(ms) || 0));
    if (t < this.retardBuzz(j) - 50) return;
    this.cands.push({ id: j.id, t });
    if (this.buzzTimer) return;
    clearTimeout(this.timer);
    this.buzzTimer = setTimeout(() => {
      this.buzzTimer = null; if (g.phase !== phase) return;
      const c = this.cands.sort((a, b) => a.t - b.t).find(c => this.joueur(c.id)); if (!c) return phase === 'risque' ? this.devoiler() : this.solution();
      const w = this.joueur(c.id); g.repond = w.id; w.rep = null; this.onFx('buzz', { id: w.id, son: w.buzz });
      if (phase === 'risque') { g.risque = w.id; this.devoiler(); } else this.repondre(w);
    }, 250);
  }
  jugerBuzz(i) {
    const g = this.g, j = this.joueur(g.repond); clearTimeout(this.timer);
    if (!j) return this.solution();
    const q = this.questionDe(j), risque = g.risque === j.id; this.jugerOeil(j.id, i === q.bon);
    if (i === q.bon) {
      j.rep = { i, ms: 0 }; this.gagner(j, (risque ? POINTS.risque : POINTS.buzz) * this.profil(j).points * (j.fx.double ? 2 : 1)); this.piocher(j);
      return this.solution(true);
    }
    this.bouger(j, -(risque ? POINTS.erreurRisque : POINTS.erreurBuzz)); j.rep = { i, ms: 0 };
    if (risque && j.main.length) { const c = this.pick(j.main); j.main = j.main.filter(x => x !== c); j.perdue = c.k; }
    g.exclus.push(j.id);
    if (g.mode === 'equipes') for (const a of g.joueurs) if (a.equipe === j.equipe && a !== j) g.exclus.push(a.id);
    g.replique = this.phrase('faux', j.nom); this.onFx('faux', { id: j.id });
    this.decompte();
  }

  // ---------- points ----------
  gagner(j, pts) { pts = Math.round(pts / 5) * 5; j.score += pts; j.gain += pts; j.bonnes++; j.stats.bonnes++; }
  // Points gagnés ou perdus en dehors des bonnes réponses. Un score ne descend jamais sous zéro.
  bouger(j, pts) { pts = Math.max(-j.score, pts); j.score += pts; j.gain += pts; return pts; }
  valeurMise(j, m) { return m === 'tapis' ? Math.max(100, j.score) : Math.min(m, Math.max(100, j.score)); }
  piocher(j, force) {
    if (j.main.length >= MAIN_MAX) return;
    const multi = this.g.joueurs.length > 1;
    const l = Object.entries(CARTES).filter(([, c]) => multi || c.type === 'joker' || c.solo);
    let r = this.rng() * l.reduce((s, [, c]) => s + c.poids, 0);
    const k = force || (l.find(([, c]) => (r -= c.poids) < 0) || l[0])[0];
    j.main.push({ u: this.g.seq++, k }); j.nouvelle = k;
  }
  solution(dejaJuge = false) {
    const g = this.g, m = this.manche; g.repond = null;
    if (m.type !== 'buzz') {
      const bons = [];
      for (const j of this.repondeurs) {
        const q = this.questionDe(j), ok = j.rep && j.rep.i === q.bon, p = this.profil(j), x = (j.fx.double ? 2 : 1) * p.points;
        if (m.type === 'mise') {
          if (ok) this.gagner(j, j.mise * x);
          else { const v = Math.min(j.score, j.mise); j.score -= v; j.gain -= v; }
        } else if (m.type === 'gril') {
          this.jugerOeil(j.id, ok);
          if (ok) this.gagner(j, POINTS.gril * x);
          else for (const a of g.joueurs) if (g.votes[a.id] === g.theme) { a.score += POINTS.piege; a.gain += POINTS.piege; }
        } else if (ok) this.gagner(j, (POINTS.base + POINTS.vitesse * Math.max(0, 1 - j.rep.ms / this.temps(j, this.tempsReponse))) * m.coef * x);
        if (ok) { bons.push(j); j.stats.rapide = Math.min(j.stats.rapide, j.rep.ms); if (j.bonnes % 2 === 0) this.piocher(j); }
      }
    }
    const gagnants = g.joueurs.filter(j => j.gain > 0).map(j => j.id);
    g.resultat = { gagnants }; g.replique = this.phrase(gagnants.length ? 'bien' : 'rate');
    this.onFx(gagnants.length ? 'bien' : 'rate', { gagnants });
    this.phase('solution', 0, () => this.suivante());
  }
  suivante() {
    const g = this.g; g.num++;
    if (g.num < this.nbQuestions) return this.preparer();
    g.qs = null; g.eclairs = []; for (const j of g.joueurs) this.nettoyer(j);
    if (g.manche >= g.programme.length - 1) { g.replique = this.phrase('fin'); this.ouvrirVannes(); g.gage = g.cible ? this.pick(GAGES) : ''; this.onFx('fin'); return this.phase('fin', 0); }
    this.ouvrirVannes(); g.replique = g.cible ? this.phrase('dernier', this.joueur(g.cible).nom) : this.phrase('scores'); this.onFx('scores');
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
    if (!t || !c) return; t = t.replaceAll('{nom}', c.nom); j.nbVannes++;
    g.vannes = [...g.vannes, { n: g.seq++, de: j.id, texte: t }].slice(-3); this.onFx('vanne', { id: j.id, texte: t });
    this.change();
  }
  tomate(j) {
    const g = this.g; if (!g.cible || j.id === g.cible || !['scores', 'fin'].includes(g.phase) || j.nbTomates >= TOMATES_PAR_PAUSE) return;
    j.nbTomates++; this.onFx('tomate', { id: g.cible, de: j.id }); this.change();
  }

  // Si tout le monde a fini, inutile d'attendre le chrono.
  verifier() {
    const g = this.g, a = this.actifs; if (!a.length || g.pause) return;
    if (g.phase === 'cartes' && !this.attendus().length) this.finir();
    else if (['mise', 'theme'].includes(g.phase) && !this.attendus().length) this.finir();
    else if (['question', 'risque'].includes(g.phase) && !this.attendus().length && !this.buzzTimer) this.finir();
    else if (g.phase === 'reponse' && !this.joueur(g.repond)?.enLigne) this.finir();
  }
  peutContrer(j) { return !!j && j.enLigne && j.main.some(c => CARTES[c.k].type === 'defense'); }

  // ---------- actions venues des téléphones ----------
  action(id, m) {
    const g = this.g, j = this.joueur(id); if (!j || !m) return;
    const chef = this.chef === j;
    if (m.a === 'pause' && chef) return this.pause();
    if (m.a === 'demarrer' && chef) return g.phase === 'lobby' ? this.demarrer() : g.phase === 'fin' ? this.salon() : null;
    if (m.a === 'equipe' && g.phase === 'lobby') { j.equipe = m.v ? 1 : 0; return this.change(); }
    if (g.pause) return;
    // La phase voyage avec l'appui : un double appui ne saute pas deux étapes.
    if (m.a === 'suivant' && chef) return m.p === g.phase && m.k === this.cle ? this.avancer() : null;
    if (m.a === 'subir' && g.phase === 'cartes') { for (const a of g.attaques) if (a.n === m.n && a.vers === id) a.subie = true; this.change(); return this.verifier(); }
    if (m.a === 'vanne') return this.vanner(j, m);
    if (m.a === 'tomate') return this.tomate(j);
    if (m.a === 'pret' && g.phase === 'cartes') { j.pret = true; this.change(); return this.verifier(); }
    if (m.a === 'theme' && g.phase === 'theme' && g.options.includes(m.v) && this.electeurs.includes(j) && !g.votes[id]) { g.votes[id] = m.v; this.onFx('valide', { id }); this.change(); return this.verifier(); }
    if (m.a === 'carte' && g.phase === 'cartes') return this.jouerCarte(j, m);
    if (m.a === 'contre' && g.phase === 'cartes') return this.contrer(j, m);
    if (m.a === 'mise' && g.phase === 'mise' && j.mise === null && MISES.includes(m.v)) {
      j.mise = this.valeurMise(j, m.v); if (m.v === 'tapis') j.stats.tapis++; this.onFx('jeton'); this.change(); return this.verifier();
    }
    if (m.a === 'passe' && g.phase === 'risque' && !this.cands.some(c => c.id === id)) { j.passe = true; this.change(); return this.verifier(); }
    if (m.a === 'eclair') return this.jouerEclair(j, m.u);
    if (m.a === 'buzz') return m.o === g.ouverture ? this.buzzer(j, m.ms) : null;
    if (m.a === 'rep') {
      const q = this.questionDe(j); if (!q || !this.options(j, q).includes(m.i)) return;
      if (g.phase === 'reponse' && g.repond === id) return this.jugerBuzz(m.i);
      if (g.phase !== 'question' || j.rep || m.o !== g.ouverture) return;
      const reel = g.duree - this.restant(), ms = Math.min(reel, Math.max(reel - 1500, Number(m.ms) || 0));
      if (ms > this.temps(j, this.tempsReponse) + 300 || ms < (j.fx.gel ? 4900 / this.vitesse : 0)) return;
      j.rep = { i: m.i, ms }; this.onFx('valide', { id }); this.change(); return this.verifier();
    }
  }
  jouerCarte(j, m) {
    const g = this.g, c = this.jouables(j).find(c => c.u === m.u); if (!c || j.joue) return;
    const def = CARTES[c.k];
    if (def.type === 'attaque') {
      const v = this.adversaires(j).find(a => a.id === m.vers); if (!v) return;
      g.attaques.push({ n: g.seq++, k: c.k, de: j.id, vers: v.id, etat: 'attente', rebonds: 0 }); j.stats.attaques++;
      this.onFx('attaque', { id: v.id, de: j.id, k: c.k });
    } else {
      if (c.k === 'theme') { if (!g.choixThemes.includes(m.theme)) return; g.theme = m.theme; }
      else j.fx[c.k] = 1;
      this.onFx('joker', { id: j.id, k: c.k });
    }
    j.main = j.main.filter(x => x !== c); j.joue = true; j.pret = true; this.change(); this.verifier();
  }
  contrer(j, m) {
    const g = this.g, a = g.attaques.find(a => a.n === m.n && a.vers === j.id && a.etat === 'attente');
    const c = j.main.find(c => c.u === m.u && CARTES[c.k].type === 'defense'); if (!a || !c) return;
    j.main = j.main.filter(x => x !== c);
    if (c.k === 'bouclier') { a.etat = 'bloquee'; this.onFx('bouclier', { id: j.id }); }
    else { [a.de, a.vers] = [a.vers, a.de]; a.rebonds++; this.onFx('miroir', { id: a.vers }); a.subie = false; }
    this.change(); this.verifier();
  }

  // ---------- cartes éclair ----------
  allies(a, b) { return a === b || (this.g.mode === 'equipes' && a.equipe === b.equipe); }
  // Sur qui la carte agirait maintenant. Rien si ce n'est pas le bon moment.
  viseEclair(j, k) {
    const g = this.g, l = g.joueurs, premier = (c, f) => c.sort((a, b) => f(b) - f(a) || b.score - a.score)[0];
    if (k === 'copieur') { if (g.phase !== 'question' || j.rep || !this.repond(j)) return; const q = this.questionDe(j), o = this.options(j, q); return premier(l.filter(a => a !== j && a.rep && this.questionDe(a) === q && o.includes(a.rep.i)), a => a.score); }
    if (k === 'oeil') { const gril = this.manche.type === 'gril' && ['lecture', 'question'].includes(g.phase), id = gril ? g.vedette : ['lecture', 'reponse'].includes(g.phase) ? g.repond : null, c = this.joueur(id); return c && !this.allies(j, c) ? c : undefined; }
    if (k === 'racket') return g.phase === 'solution' ? premier(l.filter(a => !this.allies(j, a) && a.gain >= 10), a => a.gain) : undefined;
    if (k === 'assurance') return g.phase === 'solution' && j.gain < 0 ? j : undefined;
  }
  // Une seule carte éclair par question et par joueur.
  eclairs(j) { return j.eclair || this.g.pause ? [] : j.main.filter(c => CARTES[c.k].type === 'eclair' && this.viseEclair(j, c.k)); }
  jouerEclair(j, u) {
    const g = this.g, c = this.eclairs(j).find(c => c.u === u); if (!c) return; const v = this.viseEclair(j, c.k), e = { n: g.seq++, k: c.k, de: j.id, vers: v.id, pts: 0 };
    if (c.k === 'copieur') j.copie = { nom: v.nom, i: v.rep.i };
    if (c.k === 'oeil') j.oeil = v.id;
    if (c.k === 'racket') { e.pts = Math.floor(v.gain / 10) * 5; this.bouger(v, -e.pts); this.bouger(j, e.pts); j.stats.attaques++; v.stats.subies++; }
    if (c.k === 'assurance') { e.pts = -j.gain; this.bouger(j, e.pts); }
    j.main = j.main.filter(x => x !== c); j.eclair = true; g.eclairs.push(e); this.onFx('eclair', { ...e, id: j.id }); this.change();
  }
  jugerOeil(id, reussi) {
    for (const j of this.g.joueurs) if (j.oeil === id) { j.oeil = null; const e = this.g.eclairs.find(e => e.k === 'oeil' && e.de === j.id); const p = this.bouger(j, reussi ? -POINTS.erreurOeil : POINTS.oeil); if (e) Object.assign(e, { pts: p, juge: true }); }
  }

  // ---------- classements ----------
  scoresEquipes() { return [0, 1].map(e => { const l = this.g.joueurs.filter(j => j.equipe === e); return l.length ? Math.round(l.reduce((s, j) => s + j.score, 0) / l.length) : 0; }); }
  rang(j) { return 1 + this.g.joueurs.filter(a => a.score > j.score).length; }
  prix() {
    const l = this.g.joueurs, r = []; if (l.length < 2) return r;
    const max = (f, titre) => { const b = [...l].sort((a, b) => f(b) - f(a))[0]; if (f(b) > 0) r.push({ titre, id: b.id }); };
    max(j => j.stats.rapide < 99999 ? 1e6 - j.stats.rapide : 0, 'Réflexes de félin');
    max(j => j.stats.attaques, 'Le plus fourbe'); max(j => j.stats.subies, 'Souffre-douleur officiel'); max(j => j.stats.tapis, 'Tête brûlée');
    return r;
  }

  // Ce qu'un téléphone a le droit de savoir. La bonne réponse n'y figure qu'après la solution.
  vue(id) {
    const g = this.g, j = this.joueur(id); if (!j) return null;
    const m = this.manche, montrer = ['question', 'reponse', 'solution', 'lecture', 'decompte', 'buzz', 'revelation'].includes(g.phase), q = montrer && !g.masque ? this.questionDe(j) : null;
    const base = m.type === 'buzz' ? TEMPS.reponseBuzz : this.tempsReponse;
    // Le téléphone ne reçoit que les lettres possibles : les textes se lisent sur l'écran.
    const opts = q ? this.options(j, q) : null;
    return {
      n: g.n, phase: g.phase, pause: g.pause, reste: this.restant(), duree: g.duree, ouverture: g.ouverture, manche: g.phase === 'lobby' ? null : { nom: m.nom, type: m.type, regle: m.regle },
      vedette: g.vedette, options: g.phase === 'theme' && this.electeurs.includes(j) ? g.options : null, vote: g.votes[id] || null, passif: !this.repond(j),
      mode: g.mode, theme: g.theme, choixThemes: g.choixThemes, repond: g.repond, chef: this.chef === j, bloque: g.phase === 'lobby' ? this.peutDemarrer() : '',
      moi: { id, nom: j.nom, avatar: j.avatar, profil: j.profil, equipe: j.equipe, score: j.score, main: j.main, jouables: g.phase === 'cartes' && !j.joue ? this.jouables(j).map(c => c.u) : [], fx: j.fx, pret: j.pret, joue: !!j.joue, mise: j.mise, gain: j.gain, nouvelle: j.nouvelle, perdue: j.perdue, passe: !!j.passe, copie: j.copie ?? null, eclairs: this.eclairs(j).map(c => c.u), rep: j.rep && j.rep.i, rang: this.rang(j), exclu: g.exclus.includes(id) },
      joueurs: g.joueurs.map(a => ({ id: a.id, nom: a.nom, avatar: a.avatar, equipe: a.equipe, score: a.score, enLigne: a.enLigne })),
      vanne: ['scores', 'fin'].includes(g.phase) && g.cible ? { cible: g.cible, moi: g.cible === id, choix: (j.choixVannes || []).map(t => t.replaceAll('{nom}', this.joueur(g.cible)?.nom || '')), reste: VANNES_PAR_PAUSE - j.nbVannes, tomates: TOMATES_PAR_PAUSE - j.nbTomates, gage: g.phase === 'fin' ? g.gage : '' } : null,
      cibles: this.adversaires(j).map(a => a.id),
      attaques: g.attaques.filter(a => a.vers === id).map(a => ({ n: a.n, k: a.k, de: a.de, etat: a.etat, subie: !!a.subie })),
      cle: this.cle, suivant: this.chef === j && this.peutAvancer(), attendus: this.attendus().map(a => a.id),
      mises: g.phase === 'mise' ? MISES.map(v => ({ v, pts: this.valeurMise(j, v) })).filter((m, i, l) => l.findIndex(x => x.pts === m.pts) === i || m.v === 'tapis').filter((m, i, l) => m.v === 'tapis' || m.pts !== l[l.length - 1].pts) : null,
      q: q ? { opts, temps: this.temps(j, base), bon: g.phase === 'solution' ? q.bon : null, niveau: Object.keys(g.qs).length > 1 ? this.profil(j).nom : '' } : null,
      gel: j.fx.gel ? 5000 / this.vitesse : 0, masque: g.masque, risque: g.risque, retard: ['buzz', 'risque'].includes(g.phase) ? this.retardBuzz(j) : 0,
    };
  }

  // ---------- reprise après un rechargement de page ----------
  exporter() { return JSON.stringify(this.g); }
  reprendre(json) {
    Object.assign(this.g, JSON.parse(json)); for (const j of this.g.joueurs) j.enLigne = false;
    this.g.pause = false; this.g.replique = 'Me revoilà ! On reprend où on en était.'; this.g.cible = null; this.g.vannes = [];
    if (['lobby', 'fin'].includes(this.g.phase)) this.phase('lobby', 0);
    else { this.g.ordre = this.g.ordre || []; this.phase('scores', 0, () => this.preparer()); }
  }
}
