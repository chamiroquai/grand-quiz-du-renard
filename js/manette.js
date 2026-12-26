// La manette : ce que chaque joueur voit sur son téléphone. Elle affiche la vue envoyée par l'écran et renvoie des actions.
import { AVATARS, PROFILS, CARTES, THEMES, EQUIPES } from './config.js';
import { BUZZ, jouer, reveiller } from './audio.js';
import { esc, LETTRE, nb, dessin, poser, stock, surDessin } from './ui.js';

const vibre = d => navigator.vibrate?.(d);

export function formulaire(racine, { code = '', demandeCode = true, bouton = 'Rejoindre', surOk, surRetour, erreur = '' }) {
  const s = stock('profil') || {}; const f = { nom: s.nom || '', avatar: s.avatar || Object.keys(AVATARS)[Math.floor(Math.random() * 8)], buzz: s.buzz || 'klaxon', profil: s.profil || 'adulte', code, erreur };
  const dessiner = () => {
    racine.innerHTML = `<form class="inscription"><h1 class="titre">Ton candidat</h1>
      <div class="ins-ligne">${demandeCode ? `<label>Code de la partie<input name="code" class="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(f.code)}" placeholder="ABCD"></label>` : ''}
      <label>Ton nom<input name="nom" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(f.nom)}" placeholder="12 lettres maximum"></label></div>
      <fieldset><legend>Ton animal</legend><div class="grille avatars">${Object.entries(AVATARS).map(([k, a]) => `<button type="button" data-k="avatar" data-v="${k}" aria-pressed="${f.avatar === k}">${dessin('avatars', k, a.icone)}<small>${a.nom}</small></button>`).join('')}</div></fieldset>
      <fieldset><legend>Ton bruit de buzz (touche pour écouter)</legend><div class="grille buzz">${Object.entries(BUZZ).map(([k, b]) => `<button type="button" data-k="buzz" data-v="${k}" aria-pressed="${f.buzz === k}">${b.nom}</button>`).join('')}</div></fieldset>
      <fieldset><legend>Ton niveau</legend><div class="grille profils">${Object.entries(PROFILS).map(([k, p]) => `<button type="button" data-k="profil" data-v="${k}" aria-pressed="${f.profil === k}"><b>${p.nom}</b><small>${p.detail}</small></button>`).join('')}</div></fieldset>
      <p class="erreur" role="alert">${esc(f.erreur)}</p>
      <div class="ins-bas">${surRetour ? '<button type="button" class="bouton discret" data-retour>Retour</button>' : ''}<button class="bouton">${bouton}</button></div></form>`;
  };
  dessiner();
  racine.oninput = e => { f[e.target.name] = e.target.name === 'code' ? (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '')) : e.target.value; };
  racine.onclick = e => {
    if (e.target.closest('[data-retour]')) return surRetour();
    const b = e.target.closest('[data-k]'); if (!b) return; f[b.dataset.k] = b.dataset.v;
    racine.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); reveiller(); if (b.dataset.k === 'buzz') jouer(f.buzz);
  };
  racine.onsubmit = e => {
    e.preventDefault(); const err = m => { racine.querySelector('.erreur').textContent = m; };
    if (demandeCode && !/^[A-Z]{4}$/.test(f.code)) return err('Le code affiché sur l\'écran a 4 lettres.');
    if (!f.nom.trim()) return err('Il te faut un nom de scène.');
    stock('profil', { nom: f.nom, avatar: f.avatar, buzz: f.buzz, profil: f.profil }); racine.onclick = racine.oninput = racine.onsubmit = null; surOk({ ...f, nom: f.nom.trim() });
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
      if (v.moi.fx.encre && v.q?.opts) v.q.opts.forEach(o => taches[o.i] = 3);
      if (v.phase === 'reponse' && v.repond === v.moi.id) vibre([60, 40, 60]); if (v.phase === 'solution') vibre(v.moi.gain > 0 ? [40, 40, 40, 40, 120] : 200);
    }
    if (v.pause && !horloge.pause) { horloge.a = ecoule(); horloge.pause = true; } else if (!v.pause && horloge.pause) { horloge.t0 = performance.now() - horloge.a; horloge.pause = false; }
    if (v.attaques.filter(a => a.etat === 'attente').length > (av?.attaques.filter(a => a.etat === 'attente').length || 0)) vibre([100, 50, 100]);
    dessiner();
  }
  const carte = (c, extra = '') => { const d = CARTES[c.k || c]; return `<span class="carte ${d.type}" ${extra}>${dessin('cartes', c.k || c, d.icone)}<b>${d.nom}</b><small>${d.effet}</small></span>`; };
  const barre = ms => `<div class="barre"><i data-duree="${ms}"></i></div>`;
  const chrono = () => `<div class="barre"><i data-fin></i></div>`;

  const ecrans = {
    lobby() {
      return `<h2>${v.chef ? 'C\'est toi le chef de plateau !' : 'Tu es dans la partie !'}</h2>
        ${v.mode === 'equipes' ? `<p>Choisis ton équipe :</p><div class="duo">${EQUIPES.map((e, i) => `<button class="bouton equipe${i}" data-act='{"a":"equipe","v":${i}}' aria-pressed="${v.moi.equipe === i}">${v.moi.equipe === i ? '✓ ' : ''}${e.nom}</button>`).join('')}</div>` : `<p>${v.chef ? 'Lance la partie quand tout le monde est là.' : 'Regarde l\'écran, ça va commencer.'}</p>`}
        ${v.chef ? `<button class="bouton gros" data-act='{"a":"demarrer"}' ${v.bloque ? 'disabled' : ''}>Lancer la partie</button><p class="note">${v.bloque || `${v.joueurs.length} joueur${v.joueurs.length > 1 ? 's' : ''} sur le plateau`}</p>` : ''}
        <p><button class="lien" data-modif>Changer mon nom, mon animal ou mon buzz</button></p>`;
    },
    intro: () => `<h2 class="titre">${v.manche.nom}</h2><p class="regle">${v.manche.regle}</p>`,
    cartes() {
      const att = v.attaques.filter(a => a.etat === 'attente'), def = v.moi.main.filter(c => CARTES[c.k].type === 'defense');
      if (att.length && def.length) { const a = att[0]; return `<h2 class="alarme">${nomDe(a.de)} t'attaque : ${CARTES[a.k].nom} !</h2><p>${CARTES[a.k].subi}</p><div class="main-cartes">${def.map(c => `<button data-act='{"a":"contre","n":${a.n},"u":${c.u}}'>${carte(c)}</button>`).join('')}</div>${chrono()}`; }
      const subi = v.attaques.map(a => `<p class="note">${a.etat === 'bloquee' ? `Tu as bloqué ${CARTES[a.k].nom} !` : `${nomDe(a.de)} t'envoie ${CARTES[a.k].nom}. ${CARTES[a.k].subi}`}</p>`).join('');
      if (choix) {
        const c = v.moi.main.find(c => c.u === choix); if (c && v.moi.jouables.includes(c.u)) {
          const l = CARTES[c.k].type === 'attaque' ? v.cibles.map(id => { const j = v.joueurs.find(j => j.id === id); return `<button class="bouton cible" data-act='${JSON.stringify({ a: 'carte', u: c.u, vers: id })}'>${dessin('avatars', j.avatar, AVATARS[j.avatar].icone)} ${esc(j.nom)}</button>`; }) : v.choixThemes.map(t => `<button class="bouton cible" data-act='${JSON.stringify({ a: 'carte', u: c.u, theme: t })}'>${THEMES[t].icone} ${THEMES[t].nom}</button>`);
          return `<h2>${CARTES[c.k].nom} : ${CARTES[c.k].type === 'attaque' ? 'sur qui ?' : 'quel thème ?'}</h2><div class="cibles">${l.join('')}</div><button class="lien" data-annule>Finalement, non</button>${chrono()}`;
        }
      }
      if (v.moi.pret) return `<h2>${v.moi.joue ? 'Carte jouée !' : 'Prêt pour la question'}</h2>${subi || '<p>Prochain thème : <b>' + THEMES[v.theme].nom + '</b></p>'}${chrono()}`;
      return `<h2>Tu joues une carte ?</h2><div class="main-cartes">${v.moi.main.map(c => `<button data-carte="${c.u}" ${v.moi.jouables.includes(c.u) ? '' : 'disabled'}>${carte(c)}</button>`).join('')}</div>${subi}<button class="bouton discret" data-act='{"a":"pret"}'>Je garde mes cartes</button>${chrono()}`;
    },
    mise: () => v.moi.mise !== null ? `<h2>Tu mises ${nb(v.moi.mise)} points</h2><p>Croise les pattes.</p>${chrono()}` : `<h2>${THEMES[v.theme].icone} ${THEMES[v.theme].nom}</h2><p>Combien paries-tu ? La question sera à ton niveau.</p><div class="mises">${v.mises.map(m => `<button class="bouton" data-act='${JSON.stringify({ a: 'mise', v: m.v })}'>${m.v === 'tapis' ? '<small>Tapis</small> ' : ''}${nb(m.pts)}</button>`).join('')}</div>${chrono()}`,
    lecture: () => `<h2>${v.q.texte ? esc(v.q.texte) : 'Lis la question sur l\'écran'}</h2><p>Les réponses arrivent…</p>`,
    question() { if (v.moi.rep !== null || envoye !== null) { const o = v.q.opts.find(o => o.i === (v.moi.rep ?? envoye)); return `<h2>C'est noté !</h2><p class="choisi c${o.i}"><b>${LETTRE[o.i]}</b> ${esc(o.t)}</p>`; } return `<p class="enonce">${esc(v.q.texte)}</p>${reponses()}${barre(v.q.temps)}`; },
    buzz() {
      if (v.moi.exclu) return `<h2>Tu ne peux plus répondre</h2><p>Laisse ramer les autres.</p>`;
      const r = v.retard - ecoule(); if (r > 0) return `<button class="buzzer gele" disabled><span>${v.moi.fx.gel ? '🧊 Gelé' : 'Avance aux enfants'}<b>${Math.ceil(r / 1000)}</b></span></button>`;
      return `<button class="buzzer ${envoye ? 'presse' : ''}" data-buzz><span>${envoye ? 'Buzzé !' : 'BUZZ'}</span></button>`;
    },
    reponse: () => v.repond !== v.moi.id ? `<h2>${nomDe(v.repond)} répond…</h2><p>Garde le doigt prêt, on ne sait jamais.</p>` : `<p class="enonce">À toi ! ${esc(v.q.texte)}</p>${reponses()}${barre(v.q.temps)}`,
    solution() {
      const g = v.moi.gain; return `<h2 class="${g > 0 ? 'gagne' : g < 0 ? 'perd' : ''}">${g > 0 ? `+${nb(g)} points !` : g < 0 ? `${nb(g)} points` : v.moi.rep === null ? 'Pas de réponse' : 'Raté !'}</h2><p>La bonne réponse : <b>${esc(v.q.bonTexte)}</b></p>${v.moi.nouvelle ? `<p class="note">Nouvelle carte !</p>${carte(v.moi.nouvelle)}` : ''}`;
    },
    scores: () => v.vanne ? vannes() : `<h2>Tu es ${v.moi.rang === 1 ? 'en tête' : `${v.moi.rang}e`}</h2><p class="enorme">${nb(v.moi.score)}</p>`,
    fin: () => `<h2 class="titre">${v.moi.rang === 1 ? 'Victoire !' : `${v.moi.rang}e place`}</h2>${v.vanne ? vannes() : `<p class="enorme">${nb(v.moi.score)}</p>`}${v.chef ? `<button class="bouton gros" data-act='{"a":"demarrer"}'>Revenir au salon</button>` : '<p>Le chef de plateau peut relancer une partie.</p>'}`,
  };
  function vannes() {
    const x = v.vanne; const gage = x.gage ? `<p><b>${x.moi ? 'Ton gage' : `Le gage de ${nomDe(x.cible)}`} :</b> ${esc(x.gage)}.</p>` : '';
    if (x.reste <= 0 && (x.moi || x.tomates <= 0)) return `<h2>${x.moi ? 'Bien répondu !' : 'Tu as vidé ton sac !'}</h2>${gage}`;
    return `<h2>${x.moi ? 'Tu es dernier. Défends-toi !' : `Vanne ${nomDe(x.cible)} !`}</h2>${gage}
      ${x.reste > 0 ? `<div class="vannes">${x.choix.map((t, i) => `<button data-act='{"a":"vanne","i":${i}}'>${esc(t)}</button>`).join('')}</div><form class="libre"><input name="vanne" maxlength="80" placeholder="Ou écris la tienne" autocomplete="off" aria-label="Ta vanne"><button class="bouton">Envoyer</button></form>` : ''}
      ${x.moi ? '' : `<button class="bouton tomate" data-act='{"a":"tomate"}' ${x.tomates > 0 ? '' : 'disabled'}>🍅 Tomate (${x.tomates})</button>`}`;
  }
  function reponses() {
    const gel = v.gel - ecoule(); if (gel > 0) return `<div class="gele-bloc">🧊<b>${Math.ceil(gel / 1000)}</b></div>`;
    const l = v.moi.fx.melange ? ordre.map(i => v.q.opts.find(o => o.i === i)).filter(Boolean) : v.q.opts;
    return `<div class="reponses n${l.length}">${l.map(o => `<button class="rep c${o.i}" data-rep="${o.i}"><b>${LETTRE[o.i]}</b><span>${esc(o.t)}</span>${taches[o.i] ? `<i class="tache t${taches[o.i]}" data-tache="${o.i}"><em>Frotte !</em></i>` : ''}</button>`).join('')}</div>`;
  }
  function dessiner() {
    if (!v) return dessinerVoile(); const j = v.moi, a = AVATARS[j.avatar];
    racine.firstElementChild.dataset.phase = v.phase; racine.firstElementChild.dataset.issue = v.phase === 'solution' ? (j.gain > 0 ? 'gagne' : 'perd') : ''; racine.firstElementChild.classList.toggle('eq0', v.mode === 'equipes' && j.equipe === 0); racine.firstElementChild.classList.toggle('eq1', v.mode === 'equipes' && j.equipe === 1);
    poser(cote, `<div class="qui">${dessin('avatars', j.avatar, a.icone, a.nom)}<div><b>${esc(j.nom)}</b><strong>${nb(j.score)}</strong></div></div>
      ${v.phase === 'lobby' ? '' : `<div class="mini-main">${j.main.map(c => `<span class="mini ${CARTES[c.k].type}" title="${CARTES[c.k].nom}">${dessin('cartes', c.k, CARTES[c.k].icone, CARTES[c.k].nom)}</span>`).join('') || '<small>Pas de carte</small>'}</div>`}
      ${j.fx.double && v.phase !== 'lobby' ? '<small class="actif">✨ Gains doublés</small>' : ''}
      <div class="cote-bas">${v.chef && !['lobby', 'fin'].includes(v.phase) ? `<button class="lien" data-act='{"a":"pause"}'>${v.pause ? 'Reprendre' : 'Pause'}</button>` : ''}${surQuitter ? '<button class="lien" data-quitte>Quitter</button>' : ''}</div>`);
    // On garde la vanne en cours d'écriture quand l'écran se met à jour.
    const champ = zone.querySelector('[name=vanne]'), texte = champ?.value, actif = document.activeElement === champ && champ;
    if (poser(zone, ecrans[v.phase]?.() || '') && texte) { const c = zone.querySelector('[name=vanne]'); if (c) { c.value = texte; if (actif) c.focus(); } }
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
    if ((b = q('[data-carte]'))) { const u = +b.dataset.carte, c = v.moi.main.find(c => c.u === u); if (['moitie', 'double'].includes(c.k)) return act({ a: 'carte', u }); choix = u; return dessiner(); }
    if ((b = q('[data-act]'))) act(JSON.parse(b.dataset.act));
  };
  const lent = setInterval(() => {
    if (!v || v.pause) return;
    if (v.moi.fx.melange && v.q?.opts && envoye === null && ['question', 'reponse'].includes(v.phase)) { const d = Math.floor(ecoule() / 1600); if (d !== ordre.d) { ordre = [...ordre].sort(() => Math.random() - .5); ordre.d = d; } }
    if (['question', 'buzz', 'reponse'].includes(v.phase)) dessiner();
  }, 200);
  (function anime() {
    if (fini) return; requestAnimationFrame(anime);
    if (v && !v.pause) for (const i of zone.querySelectorAll('[data-fin]')) i.style.transform = `scaleX(${Math.max(0, (v.fin - performance.now()) / v.duree)})`;
    if (v) for (const i of zone.querySelectorAll('[data-duree]')) i.style.transform = `scaleX(${Math.max(0, 1 - ecoule() / +i.dataset.duree)})`;
  })();
  surDessin(() => !fini && dessiner()); dessinerVoile();
  return { recevoir, etat(e, x) { etat = e === 'ok' ? (v ? 'ok' : 'connexion') : e; if (e !== 'ok') essais = x; dessinerVoile(); }, arreter() { fini = true; clearInterval(lent); racine.onclick = racine.onpointerdown = racine.onsubmit = null; } };
}
