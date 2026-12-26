// Règles du jeu. Ce fichier ne connaît ni l'écran ni le réseau : il reçoit des actions et prévient quand l'état change.
import { PROFILS, DIFFICULTES, LONGUEURS, MANCHES, POINTS, MISES, MAIN_MAX, JOUEURS_MAX, TEMPS, CARTES, AVATARS, THEMES, AVANCE_ENFANT, REPLIQUES, VANNES, RIPOSTES, GAGES, VANNES_PAR_PAUSE, TOMATES_PAR_PAUSE } from './config.js';

const fx0 = () => ({ encre: 0, melange: 0, chrono: 0, gel: 0, moitie: 0, double: 0 });

export function lireQuestions(theme, texte) {
  return texte.split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => {
    const [niv, q, bonne, a, b, c, info] = l.trim().split('|');
    return { id: theme + ':' + q, theme, niv: +niv, q, bonne, autres: [a, b, c], info: info || '' };
  }).filter(q => q.autres[2]);
}

export class Jeu {
  constructor({ questions, onChange = () => {}, onFx = () => {}, rng = Math.random, vues = new Set(), onVue = () => {}, vitesse = 1 }) {
    Object.assign(this, { questions, onChange, onFx, rng, vues, onVue, vitesse });
    this.timer = null; this.buzzTimer = null;
    this.g = {
      phase: 'lobby', n: 0, pause: false, joueurs: [], mode: 'solo', difficulte: 'mixte', longueur: 'courte',
      themes: Object.keys(THEMES), manche: 0, num: 0, theme: null, choixThemes: [], attaques: [], ouverture: 0,
      qs: null, repond: null, exclus: [], vannes: [], cible: null, gage: '', fin: 0, duree: 0, replique: this.phrase('lobby'), resultat: null, seq: 1,
    };
  }

  // ---------- outils ----------
  rand(n) { return Math.floor(this.rng() * n); }
  pick(l) { return l[this.rand(l.length)]; }
  melanger(l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = this.rand(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  phrase(k, nom = '') { return this.pick(REPLIQUES[k]).replaceAll('{nom}', nom); }
  joueur(id) { return this.g.joueurs.find(j => j.id === id); }
  get manche() { return MANCHES[this.g.manche]; }
  get actifs() { return this.g.joueurs.filter(j => j.enLigne); }
  get nbQuestions() { return LONGUEURS[this.g.longueur].q[this.g.manche]; }
  profil(j) { return PROFILS[j.profil] || PROFILS.adulte; }
  get mixte() { const p = this.g.joueurs; return p.some(j => j.profil === 'enfant') && p.some(j => j.profil !== 'enfant'); }
  adversaires(j) { return this.g.joueurs.filter(a => a !== j && (this.g.mode !== 'equipes' || a.equipe !== j.equipe)); }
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
  prolonger(ms) {
    ms /= this.vitesse;
    if (this.g.pause || this.restant() >= ms) return;
    clearTimeout(this.timer); this.g.fin = Date.now() + ms; this.g.duree = Math.max(this.g.duree, ms);
    this.timer = setTimeout(() => this.suite(), ms);
  }
  pause(oui = !this.g.pause) {
    const g = this.g;
    if (oui === g.pause || ['lobby', 'fin'].includes(g.phase) || this.buzzTimer) return;
    if (oui) { clearTimeout(this.timer); g.fin = this.restant(); g.pause = true; }
    else { const r = g.fin; g.pause = false; g.fin = Date.now() + r; this.timer = setTimeout(() => this.suite(), r); }
    this.change();
  }
  detruire() { clearTimeout(this.timer); clearTimeout(this.buzzTimer); }

  // ---------- joueurs ----------
  rejoindre({ id, nom, avatar, buzz, profil }) {
    const g = this.g; let j = this.joueur(id);
    const propre = String(nom || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 12) || 'Mystère';
    if (!AVATARS[avatar] || g.joueurs.some(x => x !== j && x.avatar === avatar)) {
      if (j) avatar = j.avatar;
      else avatar = Object.keys(AVATARS).find(a => !g.joueurs.some(x => x.avatar === a));
    }
    if (!PROFILS[profil]) profil = 'adulte';
    if (!j) {
      if (g.joueurs.length >= JOUEURS_MAX) return { erreur: 'La partie est complète (6 joueurs).' };
      const min = g.phase === 'lobby' ? 0 : Math.min(...g.joueurs.map(x => x.score), Infinity);
      const e0 = g.joueurs.filter(x => x.equipe === 0).length, e1 = g.joueurs.length - e0;
      j = { id, score: Number.isFinite(min) ? min : 0, equipe: e0 <= e1 ? 0 : 1, main: [], fx: fx0(), rep: null, mise: null, pret: false, bonnes: 0, gain: 0, nouvelle: null, stats: { rapide: 99999, bonnes: 0, attaques: 0, subies: 0, tapis: 0 } };
      g.joueurs.push(j); this.onFx('arrivee', { id });
    }
    Object.assign(j, { nom: propre, avatar, buzz: String(buzz || 'klaxon').slice(0, 20), enLigne: true });
    if (g.phase === 'lobby' || !j.profil) j.profil = profil;
    this.change(); return { ok: true };
  }
  enLigne(id, oui) { const j = this.joueur(id); if (j && j.enLigne !== oui) { j.enLigne = oui; if (!oui) this.verifier(); this.change(); } }
  retirer(id) { if (this.g.cible === id) this.g.cible = null; this.g.joueurs = this.g.joueurs.filter(j => j.id !== id); if (this.g.repond === id) this.finir(); else this.verifier(); this.change(); }
  reglage(k, v) {
    const g = this.g; if (g.phase !== 'lobby') return;
    if (k === 'themes') { g.themes = g.themes.includes(v) ? g.themes.filter(t => t !== v) : [...g.themes, v]; if (g.themes.length < 3) g.themes = [...g.themes, v]; g.themes = [...new Set(g.themes)]; }
    else if (['mode', 'difficulte', 'longueur'].includes(k)) g[k] = v;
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
    for (const j of g.joueurs) { Object.assign(j, { score: 0, main: [], bonnes: 0, gain: 0, stats: { rapide: 99999, bonnes: 0, attaques: 0, subies: 0, tapis: 0 } }); this.piocher(j); j.nouvelle = null; }
    g.manche = 0; g.num = 0; g.dernierTheme = null; this.introManche();
  }
  salon() { this.detruire(); this.buzzTimer = null; const g = this.g; g.joueurs = g.joueurs.filter(j => j.enLigne); g.replique = this.phrase('lobby'); this.phase('lobby', 0); }
  introManche() {
    const g = this.g; g.num = 0; g.replique = this.phrase('intro');
    for (const j of g.joueurs) this.nettoyer(j);
    if (this.manche.id === 'finale' && g.joueurs.length > 1) {
      const tri = [...g.joueurs].sort((a, b) => a.score - b.score).slice(0, Math.floor(g.joueurs.length / 2));
      for (const j of tri) { if (j.main.length >= MAIN_MAX) j.main.shift(); this.piocher(j, 'double'); }
    }
    this.onFx('intro'); this.phase('intro', TEMPS.intro, () => this.preparer());
  }
  nettoyer(j) { Object.assign(j, { fx: fx0(), rep: null, mise: null, pret: false, gain: 0, nouvelle: null, joue: false }); }

  preparer() {
    const g = this.g; g.attaques = []; g.qs = null; g.resultat = null; g.exclus = []; g.repond = null;
    for (const j of g.joueurs) this.nettoyer(j);
    const poss = g.themes.filter(t => t !== g.dernierTheme);
    g.theme = this.pick(poss); g.choixThemes = this.melanger(poss.filter(t => t !== g.theme)).slice(0, 3);
    for (const j of g.joueurs) j.pret = !this.jouables(j).length;
    this.sauver?.();
    if (this.actifs.every(j => j.pret)) return this.apresCartes();
    g.replique = this.phrase('cartes'); this.onFx('cartes');
    this.phase('cartes', TEMPS.cartes, () => this.apresCartes());
  }
  jouables(j) {
    return j.main.filter(c => { const t = CARTES[c.k].type; return t === 'joker' || (t === 'attaque' && this.adversaires(j).length); });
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
    if (this.manche.type === 'mise') { g.replique = this.phrase('mise'); this.onFx('mise'); this.phase('mise', TEMPS.mise, () => this.lancerQuestion()); }
    else this.lancerQuestion();
  }

  tirer(theme, niveaux) {
    const niv = this.pick(niveaux); const l = this.questions.filter(q => q.theme === theme);
    const libres = l.filter(q => !this.vues.has(q.id));
    let c = libres.filter(q => q.niv === niv);
    if (!c.length) c = libres.filter(q => niveaux.includes(q.niv));
    if (!c.length) { for (const q of l) if (niveaux.includes(q.niv)) this.vues.delete(q.id); c = l.filter(q => niveaux.includes(q.niv)); }
    if (!c.length) c = l;
    const q = this.pick(c); this.vues.add(q.id); this.onVue(this.vues);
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
  questionDe(j) { const q = this.g.qs; return q && (q[j.profil] || q.tous); }
  temps(j, base) { return base * this.profil(j).temps * (j.fx.chrono ? 0.5 : 1) / this.vitesse; }

  lancerQuestion() {
    const g = this.g, m = this.manche; g.qs = {};
    if (m.type === 'mise') {
      for (const j of g.joueurs) if (j.mise === null) j.mise = this.valeurMise(j, MISES[0]);
      for (const p of new Set(g.joueurs.map(j => j.profil))) g.qs[p] = this.tirer(g.theme, PROFILS[p].niveaux);
    } else {
      let niv = DIFFICULTES[g.difficulte].niveaux;
      if (g.joueurs.some(j => j.profil === 'enfant')) niv = niv.map(n => Math.min(n, 2)); // jamais de question d'expert quand un enfant joue
      g.qs.tous = this.tirer(g.theme, niv);
    }
    g.replique = this.phrase('question');
    if (m.type === 'buzz') return this.ouvrirBuzz(TEMPS.buzz);
    const l = Object.values(g.qs).map(q => q.q.length);
    this.onFx('question');
    // Avec la voix, on attend que le présentateur ait fini (finLecture) ; la durée ci-dessous n'est qu'un maximum.
    this.phase('lecture', this.voix ? 4000 + l.reduce((a, b) => a + b + 20, 0) * 95 : 1200 + Math.max(...l) * 35, () => {
      g.ouverture++; const max = Math.max(...g.joueurs.map(j => this.temps(j, TEMPS.question)));
      this.onFx('top'); this.phase('question', max * this.vitesse, () => this.solution());
    });
  }

  finLecture() { if (this.g.phase === 'lecture' && !this.g.pause) this.finir(); }

  // ---------- buzzer ----------
  ouvrirBuzz(ms) {
    const g = this.g; g.repond = null; g.ouverture++; this.cands = [];
    if (!this.actifs.some(j => this.peutBuzzer(j))) return this.solution();
    this.onFx('question'); this.phase('buzz', ms, () => this.solution());
  }
  peutBuzzer(j) { return !this.g.exclus.includes(j.id); }
  retardBuzz(j) { return ((this.mixte && j.profil !== 'enfant' ? AVANCE_ENFANT : 0) + (j.fx.gel ? 3000 : 0)) / this.vitesse; }
  buzzer(j, ms) {
    const g = this.g; if (g.phase !== 'buzz' || g.pause || !this.peutBuzzer(j) || this.cands.some(c => c.id === j.id)) return;
    const reel = g.duree - this.restant();
    // Le téléphone mesure lui-même le temps de réaction : un wifi lent ne pénalise personne.
    const t = Math.min(reel, Math.max(reel - 1500, Number(ms) || 0));
    if (t < this.retardBuzz(j) - 50) return;
    this.cands.push({ id: j.id, t });
    if (this.buzzTimer) return;
    this.resteBuzz = this.restant(); clearTimeout(this.timer);
    this.buzzTimer = setTimeout(() => {
      this.buzzTimer = null; if (g.phase !== 'buzz') return;
      const c = this.cands.sort((a, b) => a.t - b.t).find(c => this.joueur(c.id)); if (!c) return this.solution();
      const w = this.joueur(c.id); g.repond = w.id; w.rep = null; this.onFx('buzz', { id: w.id, son: w.buzz });
      this.phase('reponse', this.temps(w, TEMPS.reponseBuzz) * this.vitesse, () => this.jugerBuzz(null));
    }, 250);
  }
  jugerBuzz(i) {
    const g = this.g, j = this.joueur(g.repond); clearTimeout(this.timer);
    if (!j) return this.solution();
    const q = this.questionDe(j);
    if (i === q.bon) {
      j.rep = { i, ms: 0 }; this.gagner(j, POINTS.buzz * this.profil(j).points * (j.fx.double ? 2 : 1)); this.piocher(j);
      return this.solution(true);
    }
    const perte = Math.min(j.score, POINTS.erreurBuzz); j.score -= perte; j.gain -= perte; j.rep = { i, ms: 0 };
    g.exclus.push(j.id);
    if (g.mode === 'equipes') for (const a of g.joueurs) if (a.equipe === j.equipe && a !== j) g.exclus.push(a.id);
    g.replique = this.phrase('faux', j.nom); this.onFx('faux', { id: j.id });
    this.ouvrirBuzz(Math.max(6000, this.resteBuzz * this.vitesse));
  }

  // ---------- points ----------
  gagner(j, pts) { pts = Math.round(pts / 5) * 5; j.score += pts; j.gain += pts; j.bonnes++; j.stats.bonnes++; }
  valeurMise(j, m) { return m === 'tapis' ? Math.max(100, j.score) : Math.min(m, Math.max(100, j.score)); }
  piocher(j, force) {
    if (j.main.length >= MAIN_MAX) return;
    const multi = this.g.joueurs.length > 1;
    const l = Object.entries(CARTES).filter(([, c]) => multi || c.type === 'joker');
    let r = this.rng() * l.reduce((s, [, c]) => s + c.poids, 0);
    const k = force || (l.find(([, c]) => (r -= c.poids) < 0) || l[0])[0];
    j.main.push({ u: this.g.seq++, k }); j.nouvelle = k;
  }
  solution(dejaJuge = false) {
    const g = this.g, m = this.manche; g.repond = null;
    if (m.type !== 'buzz') {
      const bons = [];
      for (const j of g.joueurs) {
        const q = this.questionDe(j), ok = j.rep && j.rep.i === q.bon, p = this.profil(j), x = (j.fx.double ? 2 : 1) * p.points;
        if (m.type === 'mise') {
          if (ok) this.gagner(j, j.mise * x);
          else { const v = Math.min(j.score, j.mise); j.score -= v; j.gain -= v; }
        } else if (ok) this.gagner(j, (POINTS.base + POINTS.vitesse * Math.max(0, 1 - j.rep.ms / this.temps(j, TEMPS.question))) * m.coef * x);
        if (ok) { bons.push(j); j.stats.rapide = Math.min(j.stats.rapide, j.rep.ms); if (j.bonnes % 2 === 0) this.piocher(j); }
      }
      if (bons.length && g.joueurs.length > 1) { const v = bons.sort((a, b) => a.rep.ms - b.rep.ms)[0]; if (!v.nouvelle) this.piocher(v); }
    }
    const gagnants = g.joueurs.filter(j => j.gain > 0).map(j => j.id);
    g.resultat = { gagnants }; g.replique = this.phrase(gagnants.length ? 'bien' : 'rate');
    this.onFx(gagnants.length ? 'bien' : 'rate', { gagnants });
    const info = Object.values(g.qs).some(q => q.info) ? 2500 : 0;
    this.phase('solution', TEMPS.solution + info, () => this.suivante());
  }
  suivante() {
    const g = this.g; g.num++;
    if (g.num < this.nbQuestions) return this.preparer();
    g.qs = null; for (const j of g.joueurs) this.nettoyer(j);
    if (g.manche >= MANCHES.length - 1) { g.replique = this.phrase('fin'); this.ouvrirVannes(); g.gage = g.cible ? this.pick(GAGES) : ''; this.onFx('fin'); return this.phase('fin', 0); }
    this.ouvrirVannes(); g.replique = g.cible ? this.phrase('dernier', this.joueur(g.cible).nom) : this.phrase('scores'); this.onFx('scores');
    this.phase('scores', g.cible ? TEMPS.vannes : TEMPS.scores, () => { g.manche++; this.introManche(); });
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
    if (g.phase === 'scores') this.prolonger(7000); this.change();
  }
  tomate(j) {
    const g = this.g; if (!g.cible || j.id === g.cible || !['scores', 'fin'].includes(g.phase) || j.nbTomates >= TOMATES_PAR_PAUSE) return;
    j.nbTomates++; this.onFx('tomate', { id: g.cible, de: j.id }); this.change();
  }

  // Si tout le monde a fini, inutile d'attendre le chrono.
  verifier() {
    const g = this.g, a = this.actifs; if (!a.length || g.pause) return;
    if (g.phase === 'cartes' && a.every(j => j.pret) && !g.attaques.some(t => t.etat === 'attente' && this.peutContrer(this.joueur(t.vers)))) this.finir();
    else if (g.phase === 'mise' && a.every(j => j.mise !== null)) this.finir();
    else if (g.phase === 'question' && a.every(j => j.rep)) this.finir();
    else if (g.phase === 'reponse' && !this.joueur(g.repond)?.enLigne) this.finir();
  }
  peutContrer(j) { return !!j && j.enLigne && j.main.some(c => CARTES[c.k].type === 'defense'); }

  // ---------- actions venues des téléphones ----------
  action(id, m) {
    const g = this.g, j = this.joueur(id); if (!j || !m) return;
    const chef = g.joueurs[0] === j;
    if (m.a === 'pause' && chef) return this.pause();
    if (m.a === 'demarrer' && chef) return g.phase === 'lobby' ? this.demarrer() : g.phase === 'fin' ? this.salon() : null;
    if (m.a === 'equipe' && g.phase === 'lobby') { j.equipe = m.v ? 1 : 0; return this.change(); }
    if (g.pause) return;
    if (m.a === 'vanne') return this.vanner(j, m);
    if (m.a === 'tomate') return this.tomate(j);
    if (m.a === 'pret' && g.phase === 'cartes') { j.pret = true; this.change(); return this.verifier(); }
    if (m.a === 'carte' && g.phase === 'cartes') return this.jouerCarte(j, m);
    if (m.a === 'contre' && g.phase === 'cartes') return this.contrer(j, m);
    if (m.a === 'mise' && g.phase === 'mise' && j.mise === null && MISES.includes(m.v)) {
      j.mise = this.valeurMise(j, m.v); if (m.v === 'tapis') j.stats.tapis++; this.onFx('jeton'); this.change(); return this.verifier();
    }
    if (m.a === 'buzz') return m.o === g.ouverture ? this.buzzer(j, m.ms) : null;
    if (m.a === 'rep') {
      const q = this.questionDe(j); if (!q || !this.options(j, q).includes(m.i)) return;
      if (g.phase === 'reponse' && g.repond === id) return this.jugerBuzz(m.i);
      if (g.phase !== 'question' || j.rep || m.o !== g.ouverture) return;
      const reel = g.duree - this.restant(), ms = Math.min(reel, Math.max(reel - 1500, Number(m.ms) || 0));
      if (ms > this.temps(j, TEMPS.question) + 300 || ms < (j.fx.gel ? 2900 / this.vitesse : 0)) return;
      j.rep = { i: m.i, ms }; this.onFx('valide', { id }); this.change(); return this.verifier();
    }
  }
  jouerCarte(j, m) {
    const g = this.g, c = this.jouables(j).find(c => c.u === m.u); if (!c || j.joue) return;
    const def = CARTES[c.k];
    if (def.type === 'attaque') {
      const v = this.adversaires(j).find(a => a.id === m.vers); if (!v) return;
      g.attaques.push({ n: g.seq++, k: c.k, de: j.id, vers: v.id, etat: 'attente', rebonds: 0 }); j.stats.attaques++;
      if (this.peutContrer(v)) this.prolonger(TEMPS.reaction);
      this.onFx('attaque', { id: v.id, k: c.k });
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
    else { [a.de, a.vers] = [a.vers, a.de]; a.rebonds++; this.onFx('miroir', { id: a.vers }); if (this.peutContrer(this.joueur(a.vers))) this.prolonger(TEMPS.reaction); }
    this.change(); this.verifier();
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
    const m = this.manche, montrer = ['question', 'reponse', 'solution', 'lecture'].includes(g.phase), q = montrer ? this.questionDe(j) : null;
    const base = m.type === 'buzz' ? TEMPS.reponseBuzz : TEMPS.question;
    const opts = q && (['question', 'solution'].includes(g.phase) || (g.phase === 'reponse' && g.repond === id)) ? this.options(j, q).map(i => ({ i, t: q.opts[i] })) : null;
    return {
      n: g.n, phase: g.phase, pause: g.pause, reste: this.restant(), duree: g.duree, ouverture: g.ouverture, manche: g.phase === 'lobby' ? null : { nom: m.nom, type: m.type, regle: m.regle },
      mode: g.mode, theme: g.theme, choixThemes: g.choixThemes, repond: g.repond, chef: g.joueurs[0] === j, bloque: g.phase === 'lobby' ? this.peutDemarrer() : '',
      moi: { id, nom: j.nom, avatar: j.avatar, profil: j.profil, equipe: j.equipe, score: j.score, main: j.main, jouables: g.phase === 'cartes' && !j.joue ? this.jouables(j).map(c => c.u) : [], fx: j.fx, pret: j.pret, joue: !!j.joue, mise: j.mise, gain: j.gain, nouvelle: j.nouvelle, rep: j.rep && j.rep.i, rang: this.rang(j), exclu: g.exclus.includes(id) },
      joueurs: g.joueurs.map(a => ({ id: a.id, nom: a.nom, avatar: a.avatar, equipe: a.equipe, score: a.score, enLigne: a.enLigne })),
      vanne: ['scores', 'fin'].includes(g.phase) && g.cible ? { cible: g.cible, moi: g.cible === id, choix: (j.choixVannes || []).map(t => t.replaceAll('{nom}', this.joueur(g.cible)?.nom || '')), reste: VANNES_PAR_PAUSE - j.nbVannes, tomates: TOMATES_PAR_PAUSE - j.nbTomates, gage: g.phase === 'fin' ? g.gage : '' } : null,
      cibles: this.adversaires(j).map(a => a.id),
      attaques: g.attaques.filter(a => a.vers === id).map(a => ({ n: a.n, k: a.k, de: a.de, etat: a.etat })),
      mises: g.phase === 'mise' ? MISES.map(v => ({ v, pts: this.valeurMise(j, v) })).filter((m, i, l) => l.findIndex(x => x.pts === m.pts) === i || m.v === 'tapis').filter((m, i, l) => m.v === 'tapis' || m.pts !== l[l.length - 1].pts) : null,
      q: q ? { texte: g.phase === 'lecture' && m.type !== 'mise' ? '' : q.q, opts, temps: this.temps(j, base), bon: g.phase === 'solution' ? q.bon : null, bonTexte: g.phase === 'solution' ? q.opts[q.bon] : null } : null,
      gel: j.fx.gel ? 3000 / this.vitesse : 0, retard: g.phase === 'buzz' ? this.retardBuzz(j) : 0,
    };
  }

  // ---------- reprise après un rechargement de page ----------
  exporter() { return JSON.stringify(this.g); }
  reprendre(json) {
    Object.assign(this.g, JSON.parse(json)); for (const j of this.g.joueurs) j.enLigne = false;
    this.g.pause = false; this.g.replique = 'Me revoilà ! On reprend où on en était.'; this.g.cible = null; this.g.vannes = [];
    if (['lobby', 'fin'].includes(this.g.phase)) this.phase('lobby', 0);
    else this.phase('scores', 15000, () => this.preparer());
  }
}
