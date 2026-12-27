// Le plateau : l'écran commun (PC branché à la télé, ou iPad recopié). C'est lui qui fait tourner la partie.
import { TITRE, THEMES, AVATARS, CARTES, EQUIPES, PROFILS, POINTS, DIFFICULTES, LONGUEURS, JOUEURS_MAX, RYTHMES, TYPES } from './config.js';
import { Jeu, lireQuestions } from './engine.js';
import { Salle, nouveauCode } from './net.js';
import { jouer, publicFait, chargerPublic, ambiance, reveiller, couper, muet, baisser } from './audio.js';
import * as V from './voix.js';
import { esc, LETTRE, nb, dessin, poser, stock, surDessin } from './ui.js';
import { creerScene } from './scene.js';
import { creerManette, formulaire } from './manette.js';
import qrcode from '../vendor/qrcode.mjs';

const COULEURS = ['#ff8a2b', '#25c7b7', '#ff5d8f', '#ffc93c', '#7fb2ff', '#b6e05a'];

export async function lancerPlateau(racine, { reprise = null, seul = false } = {}) {
  const textes = await Promise.all(Object.keys(THEMES).map(async t => { const r = await fetch(`questions/${t}.txt`); if (!r.ok) throw new Error('questions ' + t); return lireQuestions(t, await r.text()); }));
  let code = reprise?.code || nouveauCode(), salle, etatNet = { direct: false, secours: false }, scene = null, fini = false, manetteLocale = null, veille = null, qr = {};
  const lien = new Map(), titulaires = new Map(); // appareil -> joueur, joueur -> appareil

  racine.innerHTML = `<div class="plateau ${seul ? 'seul' : ''}"><div class="scene"><canvas></canvas><div class="haut"><header></header><section class="panneau"></section></div><div class="bulle"></div><div class="eclairs-tele" aria-live="polite"></div><div class="noms"></div></div><nav class="regie"></nav>${seul ? '<div class="manette-locale"></div>' : ''}</div>`;
  const $ = s => racine.querySelector(s), entete = $('header'), panneau = $('.panneau'), bulle = $('.bulle'), zoneEclairs = $('.eclairs-tele'), noms = $('.noms'), regie = $('.regie'), boite = $('.scene');

  const jeu = new Jeu({
    questions: textes.flat(), vitesse: window.__VITESSE || 1, vues: new Set(stock('vues') || []), onVue: s => stock('vues', [...s]),
    onChange: () => { dessiner(); diffuser(); }, onFx: effet,
  });
  jeu.sauver = () => { if (!seul) stock('partie', { code, t: Date.now(), g: jeu.exporter() }); };

  // ---------- liaison ----------
  const versJoueur = (cid, id) => { const v = jeu.vue(id); if (v) salle?.envoyer(cid, { t: 'vue', v }); };
  function diffuser() { for (const [id, cid] of titulaires) versJoueur(cid, id); if (manetteLocale) { const v = jeu.vue('local'); if (v) { const copie = JSON.parse(JSON.stringify(v)); queueMicrotask(() => manetteLocale?.recevoir({ t: 'vue', v: copie })); } } }
  function message(cid, m) {
    if (m.t === 'moi' && typeof m.id === 'string' && m.id.length < 40) {
      const connu = jeu.joueur(m.id), avant = titulaires.get(m.id);
      const r = connu && !m.maj ? (jeu.enLigne(m.id, true), { ok: true }) : jeu.rejoindre(m);
      if (r.erreur) return salle.envoyer(cid, { t: 'refus', m: r.erreur });
      if (avant && avant !== cid) lien.delete(avant);
      lien.set(cid, m.id); titulaires.set(m.id, cid); return versJoueur(cid, m.id);
    }
    if (m.t === 'act' && lien.has(cid)) agir(lien.get(cid), m.m);
  }
  function agir(id, m) { if (m?.a === 'suivant' && jeu.chef?.id === id && m.p === jeu.g.phase) V.passer(); jeu.action(id, m); }
  function perdu(cid) { const id = lien.get(cid); lien.delete(cid); if (id && titulaires.get(id) === cid) { titulaires.delete(id); jeu.enLigne(id, false); } }
  function ouvrirSalle() {
    salle = new Salle(code, {
      onMsg: message, onPerdu: perdu, onEtat: e => { etatNet = e; dessiner(); },
      onCodePris: () => { if (reprise || jeu.g.joueurs.length) return false; salle.fermer(); code = nouveauCode(); ouvrirSalle(); dessiner(); return true; },
    });
  }

  // ---------- sons et animations ----------
  function effet(nom, d = {}) {
    if (nom === 'buzz') { jouer(d.son); if (jeu.g.phase === 'risque') publicFait('ooh', .5); scene?.animer(d.id, 'saut'); return; }
    jouer(nom);
    if (nom === 'arrivee') { scene?.animer(d.id, 'saut'); setTimeout(() => { if (jeu.g.phase === 'lobby' && !muet) V.dire([`Bienvenue ${jeu.joueur(d.id)?.nom || ''} !`]); }, 500); }
    if (['intro', 'cartes', 'mise', 'scores'].includes(nom)) scene?.animer('renard', 'parle');
    if (nom === 'attaque') { scene?.animer(d.id, 'choc'); if (!muet) V.dire([`${jeu.joueur(d.de)?.nom} envoie ${CARTES[d.k].nom} à ${jeu.joueur(d.id)?.nom}.`]); }
    if (!muet && nom === 'bouclier') V.dire([`${jeu.joueur(d.id)?.nom} se protège !`]); if (!muet && nom === 'miroir') V.dire([`Miroir ! Retour à l'envoyeur, c'est pour ${jeu.joueur(d.id)?.nom}.`]);
    if (nom === 'eclair') { scene?.animer(d.id, 'saut'); if (d.vers !== d.id) scene?.animer(d.vers, 'choc'); if (!muet) { const a = jeu.joueur(d.de)?.nom, b = jeu.joueur(d.vers)?.nom; V.dire([{ copieur: `${a} copie sur ${b} !`, oeil: `${a} parie que ${b} va se tromper !`, racket: `Racket ! ${a} prend ${d.pts} points à ${b}.`, assurance: `${a} était assuré. Points remboursés !` }[d.k]]); } }
    if (nom === 'miroir' || nom === 'bouclier' || nom === 'joker') scene?.animer(d.id, 'saut');
    if (nom === 'faux') scene?.animer(d.id, 'triste');
    // Les hourras sont pour les gros coups : 300 points ou plus. Les « ooouh » pour les ratés et les coups bas.
    if (nom === 'rate' || nom === 'faux' || (nom === 'eclair' && d.k === 'racket')) publicFait('ooh', .3);
    if (nom === 'bien') { publicFait('applaudir', .15, .8); if (jeu.g.joueurs.some(j => j.gain >= 300)) publicFait('hourra', .1); d.gagnants.forEach(id => scene?.animer(id, 'joie')); scene?.animer('renard', 'saut'); jeu.g.joueurs.filter(j => !d.gagnants.includes(j.id)).forEach(j => scene?.animer(j.id, 'triste')); }
    if (nom === 'rate') { jeu.g.joueurs.forEach(j => scene?.animer(j.id, 'triste')); scene?.animer('renard', 'vexe'); }
    if (nom === 'vanne') scene?.animer(d.id, 'saut');
    if (nom === 'tomate') { scene?.animer(d.id, 'choc'); lancerTomate(d.id); }
    if (nom === 'scores') publicFait('applaudir', .15, .8);
    if (nom === 'fin') { publicFait('ovation', .1); publicFait('hourra', .3); publicFait('hourra', 4, .8); scene?.fete(); jeu.g.joueurs.filter(j => jeu.rang(j) === 1).forEach(j => scene?.animer(j.id, 'joie')); stock('partie', null); }
  }

  function lancerTomate(id) {
    const c = [...noms.children].find(e => e.dataset?.joueur === id); if (!c) return; const t = document.createElement('i'); t.className = 'tomate-vol'; t.textContent = '🍅';
    const r = c.getBoundingClientRect(), b = boite.getBoundingClientRect(); t.style.left = r.left - b.left + r.width / 2 + (Math.random() - .5) * r.width + 'px'; t.style.top = r.top - b.top - r.height * (1 + Math.random() * 1.6) + 'px'; t.style.setProperty('--dx', (Math.random() < .5 ? -1 : 1) * (20 + Math.random() * 30) + 'vw'); boite.append(t);
    setTimeout(() => { t.classList.add('splash'); t.innerHTML = '<svg viewBox="-50 -50 100 100"><path fill="#e0342b" d="M0-34C12-46 22-26 33-24S36-8 44 2 26 16 24 28 6 30-2 42-18 26-30 26-28 8-42 0-26-14-26-26-10-26 0-34Z"/><circle fill="#ff7a6b" cx="-8" cy="-8" r="8"/></svg>'; }, 450); setTimeout(() => t.remove(), 3200);
  }

  // ---------- affichage ----------
  const nom = id => esc(jeu.joueur(id)?.nom || '?');
  const urlJeu = () => location.origin + location.pathname + '?j=' + code;
  function codeQR() { if (qr.url !== urlJeu()) { const q = qrcode(0, 'M'); q.addData(urlJeu()); q.make(); qr = { url: urlJeu(), svg: q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }) }; } return qr.svg; }
  const choix = (k, o, v) => `<div class="choix" role="group">${Object.entries(o).map(([id, x]) => `<button data-reglage="${k}" data-v="${id}" aria-pressed="${v === id}">${x.nom}${x.detail ? `<small>${x.detail}</small>` : ''}</button>`).join('')}</div>`;
  const grille = (q, cls = '') => `<div class="propositions ${cls}">${q.opts.map((t, i) => {
    const g = jeu.g, sol = g.phase === 'solution', montre = sol || g.phase === 'revelation', qui = montre ? g.joueurs.filter(j => jeu.questionDe(j) === q && j.rep && j.rep.i === i) : [];
    return `<div class="prop c${i} ${sol ? (i === q.bon ? 'bonne' : 'mauvaise') : ''} ${g.masque ? 'muette' : ''}"><b>${LETTRE[i]}</b><span>${esc(t)}</span>${qui.length ? `<em>${qui.map(j => `<i>${dessin('avatars', j.avatar, AVATARS[j.avatar].icone)} ${esc(j.nom)}</i>`).join('')}</em>` : ''}</div>`;
  }).join('')}</div>`;
  const suivant = t => `<button class="bouton suivant-tele" data-r="suivant">${t || 'Suivant'} ▸</button>`;
  const attente = () => { const l = jeu.attendus(); return l.length ? `<p class="attente">On attend ${l.map(j => esc(j.nom)).join(', ')}</p>` : ''; };
  const choixVoix = () => { const l = V.voix(), c = V.choisie(); return `<label class="voix">Voix du présentateur ${l.length ? `<select data-voix>${l.slice(0, 14).map(v => `<option value="${esc(v.name)}" ${v === c ? 'selected' : ''}>${esc(V.nomVoix(v))}</option>`).join('')}</select>` : '<span>aucune voix française sur ce navigateur</span>'}</label>`; };
  const ecrans = {
    lobby(g) {
      const err = jeu.peutDemarrer();
      return `<div class="salon">${seul ? `<div class="invite"><h1 class="titre">${TITRE}</h1><p>Entraînement en solo.</p></div>` : `<div class="invite"><div class="qr">${codeQR()}</div><div><p>Scannez avec l'appareil photo,<br>ou ouvrez <b>${esc((location.host + location.pathname).replace(/index\.html$/, '').replace(/\/$/, ''))}</b></p><p class="code-geant" aria-label="Code de la partie">${code}</p><p class="reseau">${etatNet.direct || etatNet.secours ? 'Plateau ouvert' + (etatNet.direct ? '' : ' (par le relais de secours)') : 'Ouverture du plateau… il faut Internet'}</p></div></div>`}
        <div class="reglages"><div class="paire">${seul ? '' : choix('mode', { solo: { nom: 'Chacun pour soi' }, equipes: { nom: 'Deux équipes' } }, g.mode)}${choix('difficulte', DIFFICULTES, g.difficulte)}</div>${choix('type', TYPES, g.type)}<div class="paire">${choix('longueur', LONGUEURS, g.longueur)}${choix('rythme', RYTHMES, g.rythme)}</div>
        <div class="choix themes" role="group" aria-label="Thèmes">${Object.entries(THEMES).map(([k, t]) => `<button data-reglage="themes" data-v="${k}" aria-pressed="${g.themes.includes(k)}" title="${t.nom}">${t.icone} ${t.nom}</button>`).join('')}</div>
        <div class="paire lancer">${choixVoix()}<button class="bouton gros" data-demarrer ${err ? 'disabled' : ''}>${err && g.joueurs.length === 0 ? 'En attente des joueurs' : 'Lancer la partie'}</button></div>${err && g.joueurs.length ? `<p class="note">${err}</p>` : ''}</div></div>`;
    },
    intro: g => `<div class="grand"><p>Épreuve ${g.manche + 1} sur ${g.programme.length}</p><h1 class="titre geant">${jeu.manche.nom}</h1><p class="regle">${jeu.manche.regle}</p></div>`,
    tuto: g => `<div class="grand"><h1 class="titre">Les cartes</h1><div class="familles ${g.joueurs.length > 1 ? '' : 'une'}">${[['attaque', 'Attaques', 'contre un adversaire'], ['defense', 'Défenses', 'quand on t\'attaque'], ['joker', 'Jokers', 'pour t\'aider'], ['eclair', 'Éclairs', 'au bon moment']].filter(f => g.joueurs.length > 1 || ['joker', 'eclair'].includes(f[0])).map(([t, n, q]) => `<div class="famille ${t}"><h2>${n} <small>${q}</small></h2>${Object.entries(CARTES).filter(([, c]) => c.type === t && (g.joueurs.length > 1 || c.type === 'joker' || c.solo)).map(([k, c]) => `<p>${dessin('cartes', k, c.icone)} <b>${c.nom}</b> ${c.effet}</p>`).join('')}</div>`).join('')}</div></div>`,
    theme: g => { const v = jeu.joueur(g.vedette), m = jeu.manche.theme; return `<div class="grand"><h1 class="titre">${m === 'vote' ? 'Votez pour un thème !' : m === 'gril' ? `Quel thème pour ${esc(v?.nom)} ?` : `${esc(v?.nom)} choisit le thème`}</h1>${urnes(g)}${attente()}</div>`; },
    verdict: g => `<div class="grand"><p>Le thème est</p><h1 class="titre geant">${THEMES[g.theme].icone} ${THEMES[g.theme].nom}</h1>${urnes(g)}</div>`,
    cartes: g => `<div class="grand"><p>Prochain thème</p><h1 class="titre">${THEMES[g.theme].icone} ${THEMES[g.theme].nom}</h1>${g.attaques.length ? `<div class="attaques">${g.attaques.map(a => `<div class="attaque ${a.etat}"><span class="carte-tele">${dessin('cartes', a.k, CARTES[a.k].icone, CARTES[a.k].nom)}</span><span>${a.etat === 'bloquee' ? `${nom(a.vers)} bloque ${CARTES[a.k].nom} !` : a.rebonds ? `Miroir ! ${CARTES[a.k].nom} retourne sur ${nom(a.vers)}` : `${nom(a.de)} attaque ${nom(a.vers)} : ${CARTES[a.k].nom}`}<small>${CARTES[a.k].effet}</small></span></div>`).join('')}</div>` : '<p class="regle">Choisissez une carte sur votre téléphone, ou gardez-la.</p>'}${attente()}</div>`,
    mise: g => `<div class="grand"><p>Faites vos jeux</p><h1 class="titre geant">${THEMES[g.theme].icone} ${THEMES[g.theme].nom}</h1><p class="regle">Combien de points pariez-vous sur votre réponse ?</p>${attente()}</div>`,
    lecture: g => (g.risque ? `<p class="qui-repond">${nom(g.risque)} a buzzé à l'aveugle !</p>` : '') + enonce(g, true),
    risque: g => `${compteur()}<p class="buzzez">Buzz à l'aveugle : +${POINTS.risque} ou -${POINTS.erreurRisque} !</p>${enonce(g, true)}`,
    question: g => compteur() + enonce(g, true),
    decompte: g => `<div class="gros-decompte" data-reste></div>${enonce(g, true)}`,
    buzz: g => `<p class="buzzez">Buzzez !</p>${enonce(g, true)}`,
    reponse: g => `${compteur()}<p class="qui-repond">${nom(g.repond)} ${g.risque ? 'a buzzé à l\'aveugle' : 'a buzzé'} !</p>${enonce(g, true)}`,
    revelation: g => enonce(g, true) + muets(g),
    solution: g => { const l = [...new Set(g.joueurs.map(j => jeu.questionDe(j)))].map(q => q?.info).filter(Boolean); const multi = Object.keys(g.qs).length > 1; return enonce(g, true) + (multi ? '' : `<p class="gains">${g.joueurs.filter(j => j.gain).map(j => `<span class="${j.gain > 0 ? '' : 'moins'}">${esc(j.nom)} ${j.gain > 0 ? '+' : ''}${nb(j.gain)}</span>`).join('') || 'Personne ne marque.'}</p>`) + (l.length ? `<p class="info">${esc(l[0])}</p>` : ''); },
    scores: () => `<div class="grand"><h1 class="titre">Les scores</h1>${tableau()}${vannes()}</div>`,
    fin(g) { const t = jeu.scoresEquipes(), l = g.joueurs.filter(j => jeu.rang(j) === 1); const v = g.mode === 'equipes' ? (t[0] === t[1] ? 'Égalité parfaite !' : `${EQUIPES[t[0] > t[1] ? 0 : 1].nom} gagnent !`) : l.length > 1 ? `Égalité : ${l.map(j => esc(j.nom)).join(' et ')}` : `${esc(l[0]?.nom)} remporte la partie !`; return `<div class="grand"><h1 class="titre">${v}</h1>${tableau()}<div class="prix">${jeu.prix().map(p => `<span><small>${p.titre}</small>${nom(p.id)}</span>`).join('')}</div>${g.cible ? `<p class="gage"><b>Gage :</b> ${nom(g.cible)} ${esc(g.gage)}.</p>` : ''}${vannes(1)}<button class="bouton gros" data-salon>Rejouer</button></div>`; },
  };
  const urnes = g => `<div class="urnes">${g.options.map((t, i) => { const q = g.joueurs.filter(j => g.votes[j.id] === t); return `<div class="prop c${i} ${g.phase === 'verdict' ? (t === g.theme ? 'bonne' : 'mauvaise') : ''}"><span>${THEMES[t].icone} ${THEMES[t].nom}</span><em>${q.map(j => `<i>${esc(j.nom)}</i>`).join('')}</em></div>`; }).join('')}</div>`;
  const compteur = () => '<div class="compteur"><b data-reste></b></div>';
  const muets = g => { const l = jeu.manche.type === 'buzz' ? [] : jeu.repondeurs.filter(j => !j.rep); return l.length ? `<p class="info">Pas de réponse : ${l.map(j => esc(j.nom)).join(', ')}</p>` : ''; };
  function enonce(g, avec) {
    const l = Object.entries(g.qs); const t = `<p class="theme">${jeu.manche.type === 'gril' ? nom(g.vedette) + ' sur le gril · ' : ''}${THEMES[g.theme].icone} ${THEMES[g.theme].nom}</p>`;
    if (l.length === 1) return `${t}<h1 class="question ${l[0][1].q.length > 70 ? 'longue' : ''}">${esc(l[0][1].q)}</h1>${avec ? grille(l[0][1]) : ''}`;
    return `${t}<div class="colonnes n${l.length}">${l.map(([p, q]) => `<div><p class="niveau">${PROFILS[p].nom}</p><h1 class="question">${esc(q.q)}</h1>${avec ? grille(q, 'serre') : ''}</div>`).join('')}</div>`;
  }
  const texteEclair = e => { const a = nom(e.de), b = nom(e.vers); return { copieur: `${a} copie sur ${b} !`, oeil: !e.juge ? `${a} parie que ${b} va se tromper` : e.pts > 0 ? `${a} gagne son pari : +${nb(e.pts)}` : `${a} perd son pari${e.pts ? ` : ${nb(e.pts)}` : ''}`, racket: `${a} prend ${nb(e.pts)} points à ${b} !`, assurance: `${a} récupère ${nb(e.pts)} points` }[e.k]; };
  const vannes = (n = 3) => { const l = jeu.g.vannes.slice(-n); return l.length ? `<div class="vannes-tele">${l.map((x, i) => `<p class="${i === l.length - 1 ? 'neuve' : ''}"><b>${nom(x.de)}</b> ${esc(x.texte)}</p>`).join('')}</div>` : ''; };
  function tableau() {
    const g = jeu.g; const l = g.mode === 'equipes' ? jeu.scoresEquipes().map((s, i) => ({ nom: EQUIPES[i].nom, score: s, couleur: EQUIPES[i].couleur })) : g.joueurs.map((j, i) => ({ nom: esc(j.nom), score: j.score, couleur: COULEURS[i % 6] }));
    l.sort((a, b) => b.score - a.score); const m = Math.max(1, ...l.map(x => x.score));
    return `<div class="tableau">${l.map(x => `<div><span>${x.nom}</span><i style="width:${8 + 52 * x.score / m}%;background:${x.couleur}"></i><b>${nb(x.score)}</b></div>`).join('')}${g.mode === 'equipes' ? '<small>Score d\'équipe : moyenne de ses joueurs, pour rester juste à nombre inégal.</small>' : ''}</div>`;
  }
  function dessiner() {
    if (fini) return; const g = jeu.g, enPartie = !['lobby', 'fin'].includes(g.phase); $('.plateau').dataset.phase = g.phase;
    poser(entete, enPartie ? `<b>${jeu.manche.nom}</b><span>${['intro', 'scores', 'tuto'].includes(g.phase) ? '' : `Question ${Math.min(g.num + 1, jeu.nbQuestions)} sur ${jeu.nbQuestions}`}</span>${g.duree ? '<div class="barre"><i></i></div>' : ''}${!g.pause && jeu.peutAvancer() ? suivant(jeu.attendus().length ? 'Ne plus attendre' : '') : ''}` : '');
    poser(panneau, g.pause ? '<div class="grand"><h1 class="titre geant">Pause</h1></div>' : ecrans[g.phase](g));
    poser(bulle, esc(g.replique)); poser(zoneEclairs, enPartie ? g.eclairs.slice(-3).map(e => `<p>${dessin('cartes', e.k, CARTES[e.k].icone)} ${texteEclair(e)}</p>`).join('') : '');
    const l = g.joueurs.map((j, i) => ({ id: j.id, avatar: j.avatar, enLigne: j.enLigne, couleur: g.mode === 'equipes' ? EQUIPES[j.equipe].couleur : COULEURS[i % 6] }));
    const s = JSON.stringify(l); if (scene && scene.sig !== s) { scene.sig = s; scene.maj(l); placerNoms(); }
    poser(noms, g.joueurs.map((j, i) => {
      const signe = !j.enLigne ? '💤' : g.phase === 'question' && j.rep ? '✓' : (g.phase === 'mise' && j.mise !== null) || (g.phase === 'risque' && j.passe) || (g.phase === 'theme' && g.votes[j.id]) ? '✓' : g.phase === 'cartes' && j.pret ? '✓' : g.phase === 'solution' && j.gain ? (j.gain > 0 ? '+' : '') + nb(j.gain) : '';
      return `<button class="nom ${g.repond === j.id || (g.vedette === j.id && enPartie && g.phase !== 'scores') ? 'parle' : ''} ${j.enLigne ? '' : 'absent'}" data-joueur="${esc(j.id)}" ${g.phase === 'lobby' && !seul ? 'title="Toucher pour retirer du plateau"' : ''} style="--c:${l[i].couleur}">${scene ? '' : dessin('avatars', j.avatar, AVATARS[j.avatar].icone)}<span class="etiquette" style="--k:${l.length > 4 ? Math.min(1, 8.5 / j.nom.length) : 1}">${esc(j.nom)}</span>${g.phase === 'lobby' ? `<small>${PROFILS[j.profil].nom}</small>` : `<b>${nb(j.score)}</b>`}${signe ? `<em class="${j.gain < 0 ? 'moins' : ''}">${signe}</em>` : ''}</button>`;
    }).join('') + (g.phase === 'lobby' && !g.joueurs.length ? `<p class="vide">Le plateau attend ses candidats (${JOUEURS_MAX} maximum)</p>` : '')); placerNoms();
    poser(regie, `${enPartie ? `<button data-r="pause">${g.pause ? 'Reprendre' : 'Pause'}</button><button data-r="passer">Passer</button>` : ''}<button data-r="son" aria-pressed="${!muet}">Son ${muet ? 'coupé' : 'actif'}</button><button data-r="voix" aria-pressed="${V.active}">Présentateur ${V.active ? 'à voix haute' : 'muet'}</button>${document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen ? '<button data-r="plein">Plein écran</button>' : ''}<button data-r="quitter">${quitte ? 'Confirmer ?' : 'Quitter'}</button>`);
    ambiance(g.pause ? null : ['lobby', 'fin', 'scores', 'cartes', 'mise', 'tuto', 'intro', 'theme', 'verdict'].includes(g.phase) ? 'groove' : ['question', 'reponse', 'buzz', 'decompte', 'risque'].includes(g.phase) ? 'suspense' : null);
    parler();
  }
  // Ce que dit le présentateur à chaque étape.
  let cleDite = '', dejaLue = '';
  function parler() {
    const g = jeu.g, cle = g.pause ? 'pause' : `${g.phase}:${g.manche}:${g.num}:${g.ouverture}:${g.phase === 'reponse' ? g.repond : ['scores', 'fin'].includes(g.phase) ? g.vannes.at(-1)?.n || '' : ''}`;
    if (cle === cleDite) return; const avant = cleDite; cleDite = cle; const qs = g.qs ? Object.entries(g.qs) : [], n = id => jeu.joueur(id)?.nom || '';
    if (g.pause || !avant) return V.taire();
    if (avant === 'pause' && g.phase !== 'lecture') return;
    if (['scores', 'fin'].includes(g.phase) && g.vannes.length) { const x = g.vannes.at(-1); if (!muet) V.dire([`${n(x.de)} a dit : ${x.texte}`]); return; }
    const t = {
      lobby: () => [g.replique], intro: () => [`${g.manche === g.programme.length - 1 ? 'Dernière épreuve' : `Épreuve ${g.manche + 1}`} : ${jeu.manche.nom}.`, jeu.manche.regle], tuto: () => [g.replique],
      theme: () => [{ vote: 'Votez pour un thème !', joueur: `${n(g.vedette)}, à toi de choisir le thème.`, gril: `${n(g.vedette)} passe sur le gril. Les autres, imposez-lui un thème !` }[jeu.manche.theme]], verdict: () => [`Ce sera : ${THEMES[g.theme].nom}.`],
      cartes: () => [jeu.manche.theme ? '' : `Prochain thème : ${THEMES[g.theme].nom}.`, g.num === 0 ? 'Choisissez une carte, ou gardez-la.' : ''], mise: () => [`${THEMES[g.theme].nom}. Combien pariez-vous ?`],
      lecture: () => { if (!g.masque) return [g.risque ? `${n(g.risque)} prend le risque !` : 'Voici les réponses.']; return [/^(cartes|mise|verdict|pause)/.test(avant) ? '' : `Thème : ${THEMES[g.theme].nom}.`, ...qs.flatMap(([p, q]) => [qs.length > 1 ? `Question ${PROFILS[p].nom}.` : '', q.q])]; },
      question: () => [jeu.manche.type === 'gril' ? `À toi, ${n(g.vedette)} !` : 'À vous !'], risque: () => [g.replique], reponse: () => [g.risque ? `À toi, ${n(g.repond)} !` : `${n(g.repond)} !`], decompte: () => g.exclus.length ? [g.replique] : [], revelation: () => [jeu.manche.type === 'gril' ? 'Voyons ça.' : 'Voyons vos réponses.'],
      solution: () => [...(qs.length > 1 ? qs.map(([p, q]) => `Question ${PROFILS[p].nom} : ${q.opts[q.bon]}.`) : [`La bonne réponse : ${qs[0][1].opts[qs[0][1].bon]}.`]), qs.length > 1 ? '' : qs[0][1].info || g.replique],
      scores: () => { const l = [...g.joueurs].sort((a, b) => b.score - a.score); return [g.replique, !g.cible && l.length > 1 && l[0].score > l[1].score ? `${l[0].nom} est en tête.` : '']; },
      fin: () => { const l = g.joueurs.filter(j => jeu.rang(j) === 1); return [g.mode === 'equipes' ? 'La partie est terminée !' : l.length === 1 ? `Victoire de ${l[0].nom} !` : 'Égalité !', g.cible ? `Et le gage : ${n(g.cible)} ${g.gage}.` : g.replique]; },
    }[g.phase]?.();
    const fini = () => { if (cleDite === cle) jeu.finLecture(); };
    if (g.phase === 'lecture' && !jeu.voix) return;
    if (!t?.length || muet || !V.dire(t, fini)) { if (g.phase === 'lecture') setTimeout(fini, 6000 + qs[0][1].q.length * 60); }
  }
  const majVoix = () => { jeu.voix = V.active && !muet && !!V.choisie(); };
  V.surVoix(() => { majVoix(); dessiner(); }); V.surParole(oui => { baisser(oui); scene?.parler(oui); }); majVoix();
  // Compte à rebours affiché, avec un « tic » sur les dernières secondes.
  let derniere = 0;
  function seconde() {
    const g = jeu.g, el = panneau.querySelector('[data-reste]'); if (!el || !g.duree) { derniere = 0; return; }
    const s = Math.max(g.phase === 'decompte' ? 1 : 0, Math.ceil(jeu.restant() / 1000 * jeu.vitesse)); if (s === derniere) return; derniere = s; el.textContent = s; el.parentElement.classList.toggle('urgent', s <= 5);
    if (!g.pause && s > 0 && (g.phase === 'decompte' || s <= 5)) jouer('tic');
  }
  let quitte = false;
  function placerNoms() { if (!scene) return; const r = scene.reperes(); for (const p of r) { const el = [...noms.children].find(e => e.dataset?.joueur === p.id); if (el) { el.style.left = p.x + '%'; el.style.top = p.y + '%'; el.style.maxWidth = Math.min(20, 78 / r.length) + '%'; } } }
  function unite() { const w = boite.clientWidth, h = boite.clientHeight; boite.style.setProperty('--u', Math.min(w / (seul ? 62 : 100), h / 56) + 'px'); requestAnimationFrame(placerNoms); }
  const obs = new ResizeObserver(unite); obs.observe(boite); unite();
  (function anime() { if (fini) return; requestAnimationFrame(anime); const i = entete.querySelector('i'); if (i && jeu.g.duree) i.style.transform = `scaleX(${jeu.restant() / jeu.g.duree})`; seconde(); })();

  // On n'attend pas la fin du discours, mais la phrase en cours n'est jamais coupée.
  function avancer(f) { V.passer(); f(); }
  document.addEventListener('keydown', e => { if (!fini && !e.repeat && [' ', 'Enter', 'ArrowRight', 'PageDown'].includes(e.key) && !e.target.closest('button, input, select') && jeu.peutAvancer()) { e.preventDefault(); avancer(() => jeu.avancer()); } });
  racine.onclick = e => {
    if (e.target.closest('.manette-locale')) return; reveiller(); chargerPublic(); V.preparer(); const q = s => e.target.closest(s); let b;
    if ((b = q('[data-reglage]'))) return jeu.reglage(b.dataset.reglage, b.dataset.v);
    if (q('[data-demarrer]')) return jeu.demarrer();
    if (q('[data-salon]')) return jeu.salon();
    if ((b = q('[data-joueur]')) && !seul && (jeu.g.phase === 'lobby' || !jeu.joueur(b.dataset.joueur)?.enLigne)) {
      if (!b.classList.contains('retirer')) { b.classList.add('retirer'); setTimeout(() => b.classList.remove('retirer'), 2500); return; }
      const id = b.dataset.joueur, cid = titulaires.get(id); titulaires.delete(id); if (cid) { salle.envoyer(cid, { t: 'refus', m: 'Tu as quitté le plateau.' }); lien.delete(cid); } return jeu.retirer(id);
    }
    if (!(b = q('[data-r]'))) return; const r = b.dataset.r;
    if (r === 'pause') jeu.pause(); if (r === 'suivant') avancer(() => jeu.avancer()); if (r === 'passer' && !jeu.g.pause && !jeu.buzzTimer) avancer(() => jeu.finir());
    if (r === 'son' || r === 'voix') { if (r === 'son') { couper(!muet); if (muet) V.taire(); } else V.activer(!V.active); majVoix(); dessiner(); if (jeu.g.phase === 'lecture' && !jeu.voix) { const c = jeu.cle; setTimeout(() => jeu.cle === c && jeu.finLecture(), 6000); } }
    if (r === 'plein') { const d = document, x = d.documentElement; (d.fullscreenElement || d.webkitFullscreenElement) ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (x.requestFullscreen || x.webkitRequestFullscreen).call(x); }
    if (r === 'quitter') { if (!quitte) { quitte = true; dessiner(); setTimeout(() => { quitte = false; dessiner(); }, 3000); } else { stock('partie', null); location.href = location.pathname; } }
  };
  racine.onchange = e => { if (e.target.matches('[data-voix]')) { V.choisir(e.target.value); V.activer(true); majVoix(); V.dire(['Bonsoir, je suis votre présentateur. Un renard, pas un chat.']); dessiner(); } };
  // Empêche l'écran de s'endormir tant que le plateau est ouvert.
  const eveil = async () => { try { if (!document.hidden) veille = await navigator.wakeLock?.request('screen'); } catch { /* pas grave */ } }; eveil();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { eveil(); reveiller(); } });
  surDessin(() => { scene?.fond(); dessiner(); });

  try { scene = creerScene(boite.querySelector('canvas')); } catch (e) { console.warn('Scène indisponible', e); }
  if (!scene) boite.classList.add('plat');
  if (reprise) jeu.reprendre(reprise.g);
  if (seul) {
    const loc = $('.manette-locale');
    const inscrire = () => formulaire(loc, { demandeCode: false, bouton: 'Monter sur scène', surRetour: () => { location.href = location.pathname; }, surOk: f => {
      jeu.rejoindre({ id: 'local', ...f }); manetteLocale?.arreter(); manetteLocale = creerManette(loc, { envoyer: m => agir('local', m.m), surModifier: inscrire }); diffuser();
    } });
    inscrire();
  } else ouvrirSalle();
  dessiner();
  window.__plateau = { jeu, get scene() { return scene; }, get code() { return code; }, get etat() { return etatNet; } };
}
