// La manette : ce que chaque joueur voit sur son téléphone. Elle affiche la vue envoyée par l'écran et renvoie des actions.
import { AVATARS, AGES, CARTES, THEMES, EQUIPES, POINTS } from './config.js';
import { BUZZ, jouer, reveiller } from './audio.js';
import { esc, LETTRE, nb, dessin, poser, stock, surDessin } from './ui.js';

const vibre = d => navigator.vibrate?.(d);

export function formulaire(racine, { code = '', demandeCode = true, bouton = 'Rejoindre', surOk, surRetour, erreur = '' }) {
  const s = stock('profil') || {}; const f = { nom: s.nom || '', avatar: s.avatar || Object.keys(AVATARS)[Math.floor(Math.random() * Object.keys(AVATARS).length)], buzz: s.buzz || 'klaxon', age: s.age || '', expert: !!s.expert, code, erreur };
  const dessiner = () => {
    racine.innerHTML = `<form class="inscription"><h1 class="titre">Ton candidat</h1>
      <div class="ins-ligne">${demandeCode ? `<label>Code de la partie<input name="code" class="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(f.code)}" placeholder="ABCD"></label>` : ''}
      <label>Ton nom<input name="nom" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(f.nom)}" placeholder="12 lettres maximum"></label></div>
      <fieldset><legend>Ton animal</legend><div class="grille avatars">${Object.entries(AVATARS).map(([k, a]) => `<button type="button" data-k="avatar" data-v="${k}" aria-pressed="${f.avatar === k}">${dessin('avatars', k, a.icone)}<small>${a.nom}</small></button>`).join('')}</div></fieldset>
      <fieldset><legend>Ton bruit de buzz (touche pour écouter)</legend><div class="grille buzz">${Object.entries(BUZZ).map(([k, b]) => `<button type="button" data-k="buzz" data-v="${k}" aria-pressed="${f.buzz === k}">${b.nom}</button>`).join('')}</div></fieldset>
      <fieldset><legend>Ton âge (pour choisir tes questions)</legend><div class="grille ages">${Object.entries(AGES).map(([k, a]) => `<button type="button" data-k="age" data-v="${k}" aria-pressed="${f.age === k}">${a.nom}</button>`).join('')}</div></fieldset>
      <button type="button" class="defi" data-defi aria-pressed="${f.expert}"><b>J'aime le défi</b><small>À partir de 13 ans : questions plus dures à la Mise et sur le gril, moins de temps, 25 % de points en plus</small></button>
      <p class="erreur" role="alert">${esc(f.erreur)}</p>
      <div class="ins-bas">${surRetour ? '<button type="button" class="bouton discret" data-retour>Retour</button>' : ''}<button class="bouton">${bouton}</button></div></form>`;
  };
  dessiner();
  racine.oninput = e => { f[e.target.name] = e.target.name === 'code' ? (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '')) : e.target.value; };
  racine.onclick = e => {
    if (e.target.closest('[data-retour]')) return surRetour();
    const d = e.target.closest('[data-defi]'); if (d) { f.expert = !f.expert; return d.setAttribute('aria-pressed', f.expert); }
    const b = e.target.closest('[data-k]'); if (!b) return; f[b.dataset.k] = b.dataset.v;
    racine.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); reveiller(); if (b.dataset.k === 'buzz') jouer(f.buzz);
  };
  racine.onsubmit = e => {
    e.preventDefault(); const err = m => { racine.querySelector('.erreur').textContent = m; };
    if (demandeCode && !/^[A-Z]{4}$/.test(f.code)) return err('Le code affiché sur l\'écran a 4 lettres.');
    if (!f.nom.trim()) return err('Il te faut un nom de scène.');
    if (!f.age) return err('Choisis ta tranche d\'âge.');
    stock('profil', { nom: f.nom, avatar: f.avatar, buzz: f.buzz, age: f.age, expert: f.expert }); racine.onclick = racine.oninput = racine.onsubmit = null; surOk({ ...f, nom: f.nom.trim() });
  };
}

export function creerManette(racine, { envoyer, surQuitter, surModifier }) {
  let v = null, etat = 'connexion', essais = 0, choix = null, cle = '', horloge = null, taches = {}, ordre = [0, 1, 2, 3], envoye = null, alerte = '', fini = false;
  racine.innerHTML = '<div class="manette"><aside></aside><main></main></div><div class="voile" hidden></div>';
  const cote = racine.querySelector('aside'), zone = racine.querySelector('main'), voile = racine.querySelector('.voile');
  const act = m => envoyer({ t: 'act', m });
  const nomDe = id => esc(v.joueurs.find(j => j.id === id)?.nom || 'Quelqu\'un');
  // Chrono local : mesure le temps depuis que la question est apparue ICI.
  const ecoule = () => !horloge ? 0 : horloge.pause ? horloge.a : performance.now() - horloge.t0;

  function recevoir(m) {
    if (m.t === 'refus') { alerte = m.m; return dessinerVoile(); }
    if (m.t !== 'vue') return; const av = v; v = m.v; v.fin = performance.now() + v.reste; etat = 'ok'; alerte = '';
    const k = `${v.phase}:${v.ouverture}:${v.manche?.nom}:${v.phase === 'reponse' ? v.repond : ''}`;
    if (k !== cle) {
      cle = k; choix = null; envoye = null; taches = {}; ordre = [0, 1, 2, 3]; horloge = { t0: performance.now() - (av ? 0 : v.duree - v.reste), pause: false, a: 0 };
      if (v.moi.fx.encre && v.q?.opts) v.q.opts.forEach(i => taches[i] = 3);
      if (v.phase === 'reponse' && v.repond === v.moi.id) vibre([60, 40, 60]); if (v.phase === 'solution') vibre(v.moi.gain > 0 ? [40, 40, 40, 40, 120] : 200);
    }
    if (v.pause && !horloge.pause) { horloge.a = ecoule(); horloge.pause = true; } else if (!v.pause && horloge.pause) { horloge.t0 = performance.now() - horloge.a; horloge.pause = false; }
    if (v.attaques.filter(a => a.etat === 'attente').length > (av?.attaques.filter(a => a.etat === 'attente').length || 0)) vibre([100, 50, 100]);
    dessiner();
  }
  const carte = (c, extra = '') => { const d = CARTES[c.k || c]; return `<span class="carte ${d.type}" ${extra}>${dessin('cartes', c.k || c, d.icone)}<b>${d.nom}</b><small>${d.effet}</small></span>`; };

  const ecrans = {
    lobby() {
      return `<h2>${v.chef ? 'C\'est toi le chef de plateau !' : 'Tu es dans la partie !'}</h2>
        ${v.mode === 'equipes' ? `<p>Choisis ton équipe :</p><div class="duo">${EQUIPES.map((e, i) => `<button class="bouton equipe${i}" data-act='{"a":"equipe","v":${i}}' aria-pressed="${v.moi.equipe === i}">${v.moi.equipe === i ? '✓ ' : ''}${e.nom}</button>`).join('')}</div>` : `<p>${v.chef ? 'Lance la partie quand tout le monde est là.' : 'Regarde l\'écran, ça va commencer.'}</p>`}
        ${v.chef ? `<button class="bouton gros" data-act='{"a":"demarrer"}' ${v.bloque ? 'disabled' : ''}>Lancer la partie</button><p class="note">${v.bloque || `${v.joueurs.length} joueur${v.joueurs.length > 1 ? 's' : ''} sur le plateau`}</p>` : ''}
        <p><button class="lien" data-modif>Changer mon nom, mon animal ou mon buzz</button></p>`;
    },
    tuto: () => `<h2>Tes cartes de départ</h2><div class="main-cartes">${v.moi.main.map(c => carte(c)).join('')}</div><p class="note">Tu pourras en jouer une avant chaque question.${v.moi.main.some(c => CARTES[c.k].type === 'eclair') ? ' La violette s\'allumera quand elle pourra servir.' : ''}</p>`,
    intro: () => regarde(v.manche.nom),
    theme() {
      if (!v.options) return regarde(v.vedette === v.moi.id ? 'Les autres choisissent ton thème…' : `${nomDe(v.vedette)} choisit le thème`);
      if (v.vote) return `<h2>${THEMES[v.vote].icone} ${THEMES[v.vote].nom}</h2>${attente()}`;
      return `<h2>${v.vedette === v.moi.id ? 'Choisis le thème !' : v.vedette ? `Quel thème pour ${nomDe(v.vedette)} ?` : 'Vote pour un thème !'}</h2><div class="couleurs votes">${v.options.map((t, i) => `<button class="couleur c${i}" data-act='${JSON.stringify({ a: 'theme', v: t })}'><span>${THEMES[t].icone}<small>${THEMES[t].nom}</small></span></button>`).join('')}</div>`;
    },
    verdict: () => regarde('Le thème est choisi !'),
    cartes() {
      const att = v.attaques.filter(a => a.etat === 'attente' && !a.subie), def = v.moi.main.filter(c => CARTES[c.k].type === 'defense');
      if (att.length && def.length) { const a = att[0]; return `<h2 class="alarme">${nomDe(a.de)} t'attaque : ${CARTES[a.k].nom} !</h2><p>${CARTES[a.k].subi}</p><p>Tu te défends ?</p><div class="main-cartes">${def.map(c => `<button data-act='{"a":"contre","n":${a.n},"u":${c.u}}'>${carte(c)}</button>`).join('')}</div><button class="bouton discret" data-act='{"a":"subir","n":${a.n}}'>Non, j'encaisse</button>`; }
      const subi = v.attaques.map(a => `<p class="note">${a.etat === 'bloquee' ? `Tu as bloqué ${CARTES[a.k].nom} !` : `${nomDe(a.de)} t'envoie ${CARTES[a.k].nom}. ${CARTES[a.k].subi}`}</p>`).join('');
      if (choix && v.moi.jouables.includes(choix)) {
        const c = v.moi.main.find(c => c.u === choix), d = CARTES[c.k];
        const l = d.type === 'attaque' ? v.cibles.map(id => { const j = v.joueurs.find(j => j.id === id); return `<button class="bouton cible" data-act='${JSON.stringify({ a: 'carte', u: c.u, vers: id })}'>${dessin('avatars', j.avatar, AVATARS[j.avatar].icone)} ${esc(j.nom)}</button>`; }) : c.k === 'theme' ? v.choixThemes.map(t => `<button class="bouton cible" data-act='${JSON.stringify({ a: 'carte', u: c.u, theme: t })}'>${THEMES[t].icone} ${THEMES[t].nom}</button>`) : [`<button class="bouton gros" data-act='${JSON.stringify({ a: 'carte', u: c.u })}'>Jouer cette carte</button>`];
        return `<div class="detail">${carte(c)}<div><h2>${d.type === 'attaque' ? 'Contre qui ?' : c.k === 'theme' ? 'Quel thème ?' : d.nom}</h2><p>${d.effet}</p><div class="cibles">${l.join('')}</div><button class="lien" data-annule>Choisir une autre carte</button></div></div>`;
      }
      if (v.moi.pret) return `<h2>${v.moi.joue ? 'Carte jouée !' : 'C\'est noté !'}</h2>${subi}${attente()}`;
      return `<h2>Tu joues une carte ?</h2><div class="main-cartes">${v.moi.main.map(c => `<button data-carte="${c.u}" ${v.moi.jouables.includes(c.u) ? '' : 'disabled'}>${carte(c)}${CARTES[c.k].type === 'defense' ? '<em>Garde-la : elle sert quand on t\'attaque</em>' : CARTES[c.k].type === 'eclair' ? '<em>Elle s\'allumera au bon moment</em>' : ''}</button>`).join('')}</div>${subi}<button class="bouton discret" data-act='{"a":"pret"}'>Je garde mes cartes</button>`;
    },
    mise: () => v.moi.mise !== null ? `<h2>Tu mises ${nb(v.moi.mise)} points</h2>${attente()}` : `<h2>Combien paries-tu ?</h2><p>Bonne réponse : tu les gagnes. Erreur : tu les perds.</p><div class="mises">${v.mises.map(m => `<button class="bouton" data-act='${JSON.stringify({ a: 'mise', v: m.v })}'>${m.v === 'tapis' ? '<small>Tapis</small> ' : ''}${nb(m.pts)}</button>`).join('')}</div>`,
    lecture: () => v.passif ? regarde(`${nomDe(v.vedette)} est sur le gril`) : v.masque ? regarde('Écoute la question…') : v.repond && v.repond !== v.moi.id ? regarde(`${nomDe(v.repond)} a buzzé à l'aveugle !`) : boutons(v.repond ? 'À toi ! Écoute les réponses…' : 'Écoute bien…', false),
    question: () => v.passif ? regarde(`${nomDe(v.vedette)} est sur le gril`) : boutons(v.moi.rep !== null || envoye !== null ? 'C\'est noté !' : `${v.moi.copie ? `${esc(v.moi.copie.nom)} a répondu ${LETTRE[v.moi.copie.i]} ` : ''}<b class="secondes" data-secondes></b>`, v.moi.rep === null && envoye === null),
    decompte: () => v.moi.exclu ? regarde('Tu ne peux plus répondre') : `<button class="buzzer attend" disabled><span><b data-reste></b></span></button>`,
    risque() {
      if (v.moi.passe) return regarde('Tu attends les réponses');
      return `<div class="risque">${rond('Buzz risqué')}<div><h2>Tu buzzes sans voir les réponses ?</h2><p>Juste : <b>+${POINTS.risque}</b><br>Faux : <b>-${POINTS.erreurRisque} et une carte</b></p>${envoye ? '' : '<button class="bouton discret" data-act=\'{"a":"passe"}\'>J\'attends les réponses</button>'}</div></div>`;
    },
    buzz: () => v.moi.exclu ? regarde('Tu ne peux plus répondre') : rond('BUZZ'),
    reponse: () => v.repond !== v.moi.id ? regarde(`${nomDe(v.repond)} répond`) : boutons(envoye !== null ? 'C\'est noté !' : 'À toi ! <b class="secondes" data-secondes></b>', envoye === null),
    revelation: () => v.passif ? regarde(`${nomDe(v.vedette)} est sur le gril`) : boutons('Voyons les réponses…', false),
    solution() {
      const g = v.moi.gain; return `<h2 class="points ${g > 0 ? 'gagne' : ''}">${g > 0 ? `+${nb(g)}` : g < 0 ? nb(g) : v.passif ? 'Bien résisté…' : v.manche.type === 'buzz' && v.moi.rep === null ? 'Rien pour toi' : v.moi.rep === null ? 'Pas de réponse' : 'Raté !'}</h2>${v.moi.nouvelle && v.moi.eclairs.length ? `<p>Tu gagnes la carte <b>${CARTES[v.moi.nouvelle].nom}</b>.</p>` : v.moi.nouvelle ? `<div class="detail"><p>Tu gagnes une carte :</p>${carte(v.moi.nouvelle)}</div>` : ''}${v.moi.perdue ? `<p>Tu perds ta carte <b>${CARTES[v.moi.perdue].nom}</b>.</p>` : ''}`;
    },
    scores: () => v.vanne ? vannes() : `<h2>Tu es ${v.moi.rang === 1 ? 'en tête' : `${v.moi.rang}e`}</h2><p class="enorme">${nb(v.moi.score)}</p>`,
    fin: () => `<h2 class="titre">${v.moi.rang === 1 ? 'Victoire !' : `${v.moi.rang}e place`}</h2>${v.vanne ? vannes() : `<p class="enorme">${nb(v.moi.score)}</p>`}${v.chef ? `<button class="bouton gros" data-act='{"a":"demarrer"}'>Revenir au salon</button>` : '<p>Le chef de plateau peut relancer une partie.</p>'}`,
  };
  function rond(texte) {
    const r = v.retard - ecoule(); if (r > 0) return `<button class="buzzer gele" disabled><span>${v.moi.fx.gel ? '🧊 Gelé' : 'Avance aux enfants'}<b>${Math.ceil(r / 1000)}</b></span></button>`;
    return `<button class="buzzer ${envoye ? 'presse' : ''}" data-buzz><span>${envoye ? 'Buzzé !' : texte}</span></button>`;
  }
  // Les cartes éclair n'apparaissent que lorsqu'elles peuvent servir.
  const eclairs = () => { const l = v.moi.main.filter(c => v.moi.eclairs.includes(c.u) && !(CARTES[c.k] === CARTES.copieur && envoye !== null)); return l.length ? `<div class="eclairs">${l.map(c => { const d = CARTES[c.k]; return `<button class="eclair" data-act='{"a":"eclair","u":${c.u}}'>${dessin('cartes', c.k, d.icone)}<span><b>${d.nom}</b><small>${d.effet}</small></span></button>`; }).join('')}</div>` : ''; };
  function vannes() {
    const x = v.vanne; const gage = x.gage ? `<p><b>${x.moi ? 'Ton gage' : `Le gage de ${nomDe(x.cible)}`} :</b> ${esc(x.gage)}.</p>` : '';
    if (x.reste <= 0 && (x.moi || x.tomates <= 0)) return `<h2>${x.moi ? 'Bien répondu !' : 'Tu as vidé ton sac !'}</h2>${gage}`;
    return `<h2>${x.moi ? 'Tu es dernier. Défends-toi !' : `Vanne ${nomDe(x.cible)} !`}</h2>${gage}
      ${x.reste > 0 ? `<div class="vannes">${x.choix.map((t, i) => `<button data-act='{"a":"vanne","i":${i}}'>${esc(t)}</button>`).join('')}</div><form class="libre"><input name="vanne" maxlength="80" placeholder="Ou écris la tienne" autocomplete="off" aria-label="Ta vanne"><button class="bouton">Envoyer</button></form>` : ''}
      ${x.moi ? '' : `<button class="bouton tomate" data-act='{"a":"tomate"}' ${x.tomates > 0 ? '' : 'disabled'}>🍅 Tomate (${x.tomates})</button>`}`;
  }
  const regarde = t => `<h2>${t}</h2><p class="tele">📺 Regarde la télé</p>`;
  const attente = () => { const l = v.attendus.filter(id => id !== v.moi.id).map(nomDe); return l.length ? `<p>On attend ${l.join(', ')}.</p>` : '<p class="tele">📺 Regarde la télé</p>'; };
  // Quatre couleurs aux mêmes places que sur l'écran. Les textes se lisent sur la télé.
  function boutons(titre, actif) {
    const gel = actif ? v.gel - ecoule() : 0; if (gel > 0) return `<div class="gele-bloc">🧊<b>${Math.ceil(gel / 1000)}</b></div>`;
    const pris = v.moi.rep ?? (envoye === true ? null : envoye), l = v.moi.fx.melange && actif ? ordre : [0, 1, 2, 3];
    return `<p class="titre-boutons">${v.q.niveau ? `<span class="niveau">Question ${v.q.niveau}</span> ` : ''}${titre}</p><div class="couleurs ${actif ? '' : 'inactif'}">${l.map(i => v.q.opts.includes(i) ? `<button class="couleur c${i} ${pris === i ? 'pris' : ''}" data-rep="${i}" ${actif ? '' : 'disabled'} aria-label="Réponse ${LETTRE[i]}"><b>${LETTRE[i]}</b>${actif && taches[i] ? `<i class="tache t${taches[i]}" data-tache="${i}"><em>Frotte !</em></i>` : ''}</button>` : '<span class="couleur vide-c" aria-hidden="true">✕</span>').join('')}</div>`;
  }
  function dessiner() {
    if (!v) return dessinerVoile(); const j = v.moi, a = AVATARS[j.avatar];
    racine.firstElementChild.dataset.phase = v.phase; racine.firstElementChild.dataset.issue = v.phase === 'solution' ? (j.gain > 0 ? 'gagne' : 'perd') : ''; racine.firstElementChild.classList.toggle('eq0', v.mode === 'equipes' && j.equipe === 0); racine.firstElementChild.classList.toggle('eq1', v.mode === 'equipes' && j.equipe === 1);
    poser(cote, `<div class="qui">${dessin('avatars', j.avatar, a.icone, a.nom)}<div><b>${esc(j.nom)}</b><strong>${nb(j.score)}</strong></div></div>
      ${v.phase === 'lobby' ? '' : `<div class="mini-main">${j.main.map(c => `<span class="mini ${CARTES[c.k].type}" title="${CARTES[c.k].nom}">${dessin('cartes', c.k, CARTES[c.k].icone, CARTES[c.k].nom)}</span>`).join('') || '<small>Pas de carte</small>'}</div>`}
      ${j.fx.double && v.phase !== 'lobby' ? '<small class="actif">✨ Gains doublés</small>' : ''}
      <div class="cote-bas">${v.chef && !['lobby', 'fin'].includes(v.phase) ? `<button class="lien" data-act='{"a":"pause"}'>${v.pause ? 'Reprendre' : 'Pause'}</button>` : ''}${surQuitter ? '<button class="lien" data-quitte>Quitter</button>' : ''}</div>`);
    // On garde la vanne en cours d'écriture quand l'écran se met à jour.
    const suite = v.suivant ? `<div class="suivant">${v.phase === 'theme' && v.options && !v.vote ? '@' : v.phase === 'cartes' || v.phase === 'mise' ? ((v.phase === 'cartes' ? v.moi.pret && !v.attendus.includes(v.moi.id) : v.moi.mise !== null) ? '' : '@') : ''}<button class="bouton" data-act='${JSON.stringify({ a: 'suivant', p: v.phase, k: v.cle })}'>${v.attendus.length ? 'Ne plus attendre' : 'Suivant'} ▸</button></div>` : '';
    const champ = zone.querySelector('[name=vanne]'), texte = champ?.value, actif = document.activeElement === champ && champ;
    if (poser(zone, (ecrans[v.phase]?.() || '') + eclairs() + (suite.includes('@') ? '' : suite)) && texte) { const c = zone.querySelector('[name=vanne]'); if (c) { c.value = texte; if (actif) c.focus(); } }
    dessinerVoile();
  }
  function dessinerVoile() {
    let h = '';
    if (alerte) h = `<h2>${esc(alerte)}</h2><button class="bouton" data-quitte>Retour</button>`;
    else if (etat !== 'ok') h = `<div class="patte">🐾</div><h2>${v ? 'Connexion perdue, je te rebranche…' : 'Connexion au plateau…'}</h2>${essais > 1 ? '<p>Ça coince ? Vérifie que l\'écran affiche bien le même code et que ton téléphone a Internet.</p>' : ''}${surQuitter ? '<button class="lien" data-quitte>Annuler</button>' : ''}`;
    else if (v?.pause) h = `<h2>Pause</h2>${v.chef ? `<button class="bouton" data-act='{"a":"pause"}'>Reprendre</button>` : '<p>Va chercher des chips.</p>'}`;
    voile.hidden = !h; poser(voile, h);
  }
  const buzzer = e => { const b = e.target.closest('[data-buzz]'); if (!b || envoye || v.pause) return; e.preventDefault(); envoye = true; act({ a: 'buzz', o: v.ouverture, ms: Math.round(ecoule()) }); vibre(80); dessiner(); };
  racine.onpointerdown = buzzer;
  racine.onsubmit = e => { e.preventDefault(); const i = e.target.elements.vanne; if (i?.value.trim()) { act({ a: 'vanne', texte: i.value }); i.value = ''; i.blur(); } };
  racine.onclick = e => {
    const q = s => e.target.closest(s); let b;
    if (q('[data-buzz]')) return buzzer(e);
    if (q('[data-quitte]')) return surQuitter?.();
    if (q('[data-modif]')) return surModifier?.();
    if (q('[data-annule]')) { choix = null; return dessiner(); }
    if ((b = q('[data-tache]'))) { taches[b.dataset.tache]--; vibre(20); return dessiner(); }
    if ((b = q('[data-rep]'))) { if (envoye !== null) return; envoye = +b.dataset.rep; act({ a: 'rep', o: v.ouverture, i: envoye, ms: Math.round(ecoule()) }); vibre(40); return dessiner(); }
    if ((b = q('[data-carte]'))) { choix = +b.dataset.carte; return dessiner(); }
    if ((b = q('[data-act]'))) act(JSON.parse(b.dataset.act));
  };
  const lent = setInterval(() => {
    if (!v || v.pause) return;
    if (v.moi.fx.melange && v.q?.opts && envoye === null && (v.phase === 'question' || v.repond === v.moi.id)) { const d = Math.floor(ecoule() / 2500); if (d !== ordre.d) { ordre = [0, 1, 2, 3].sort(() => Math.random() - .5); ordre.d = d; } }
    if (['question', 'buzz', 'risque', 'reponse'].includes(v.phase)) dessiner();
  }, 200);
  (function anime() {
    if (fini) return; requestAnimationFrame(anime);
    if (v?.q) for (const i of zone.querySelectorAll('[data-secondes]')) i.textContent = Math.max(0, Math.ceil((v.q.temps - ecoule()) / 1000));
    if (v) for (const i of zone.querySelectorAll('[data-reste]')) i.textContent = Math.max(1, Math.ceil((v.fin - performance.now()) / 1000));
  })();
  surDessin(() => !fini && dessiner()); dessinerVoile();
  return { recevoir, etat(e, x) { etat = e === 'ok' ? (v ? 'ok' : 'connexion') : e; if (e !== 'ok') essais = x; dessinerVoile(); }, arreter() { fini = true; clearInterval(lent); racine.onclick = racine.onpointerdown = racine.onsubmit = null; } };
}
