// Le plateau : l'écran commun (PC branché à la télé, ou iPad recopié). C'est lui qui fait tourner la partie.
import { TITRE, THEMES, AVATARS, EQUIPES, PROFILS, DIFFICULTES, JOUEURS_MAX, RYTHMES, MANCHES, FACONS } from './config.js';
import { Jeu, lireQuestions, lireMysteres, lireDuel, lireMots, CAMPS } from './engine.js';
import { Salle, nouveauCode } from './net.js';
import { jouer, publicFait, chargerPublic, ambiance, reveiller, couper, muet, baisser, air, airStop } from './audio.js';
import * as V from './voix.js';
import { P, avecAnimal } from './paroles.js';
import { esc, LETTRE, nb, pts, dessin, poser, stock, surDessin } from './ui.js';
import { creerScene } from './scene.js';
import { creerManette, formulaire } from './manette.js';
import qrcode from '../vendor/qrcode.mjs';

const COULEURS = ['#ff8a2b', '#25c7b7', '#ff5d8f', '#ffc93c', '#7fb2ff', '#b6e05a'];

export async function lancerPlateau(racine, { reprise = null, seul = false } = {}) {
  const lire = async f => { const r = await fetch(`questions/${f}.txt`); if (!r.ok) throw new Error('questions ' + f); return r.text(); };
  const [textes, mysteres, duels, mots] = await Promise.all([
    Promise.all(Object.keys(THEMES).map(async t => lireQuestions(t, await lire(t)))), Promise.all(['images', 'airs'].map(async g => lireMysteres(g, await lire(g)))),
    Promise.all(Object.keys(CAMPS).map(async c => lireDuel(c, await lire('duel-' + c)))), lire('mots').then(lireMots)]);
  let code = reprise?.code || nouveauCode(), salle, etatNet = { direct: false, secours: false }, scene = null, fini = false, manetteLocale = null, veille = null, qr = {};
  const lien = new Map(), titulaires = new Map(); // appareil -> joueur, joueur -> appareil

  racine.innerHTML = `<div class="plateau ${seul ? 'seul' : ''}"><div class="scene"><canvas></canvas><div class="haut"><header></header><section class="panneau"></section></div><div class="bulle"></div><div class="noms"></div></div><nav class="regie"></nav>${seul ? '<div class="manette-locale"></div>' : ''}</div>`;
  const $ = s => racine.querySelector(s), entete = $('header'), panneau = $('.panneau'), bulle = $('.bulle'), noms = $('.noms'), regie = $('.regie'), boite = $('.scene');

  const jeu = new Jeu({
    questions: textes.flat(), mysteres: mysteres.flat(), duels: duels.flat(), mots, vitesse: window.__VITESSE || 1, vues: new Set(stock('vues') || []), onVue: s => stock('vues', [...s]),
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
    if (nom === 'trait') return peindre();
    if (nom === 'buzz') { jouer(d.son); scene?.animer(d.id, 'saut'); return; }
    jouer(nom);
    if (nom === 'arrivee') { scene?.animer(d.id, 'saut'); setTimeout(() => { if (jeu.g.phase === 'lobby' && !muet) jeu.joueur(d.id) && V.dire([avecAnimal(P.bienvenue, jeu.joueur(d.id).avatar)]); }, 500); }
    if (['intro', 'choix', 'scores'].includes(nom)) scene?.animer('renard', 'parle');
    if (nom === 'juste') scene?.animer(jeu.g.vedette, 'saut'); if (nom === 'rouge') scene?.animer(jeu.g.vedette, 'choc');
    if (nom === 'faux') scene?.animer(d.id, 'triste');
    // Les hourras sont pour les gros coups. Les « ooouh » pour les ratés.
    if (nom === 'rate' || nom === 'faux') publicFait('ooh', .3);
    if (nom === 'bien') { publicFait('applaudir', .15, .8); if (jeu.g.joueurs.some(j => j.gain >= (jeu.manche.id === 'finale' ? 10 : 3))) publicFait('hourra', .1); d.gagnants.forEach(id => scene?.animer(id, 'joie')); scene?.animer('renard', 'saut'); jeu.repondeurs.filter(j => !d.gagnants.includes(j.id)).forEach(j => scene?.animer(j.id, 'triste')); }
    if (nom === 'rate') { jeu.repondeurs.forEach(j => scene?.animer(j.id, 'triste')); scene?.animer('renard', 'vexe'); }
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
    const g = jeu.g, sol = g.phase === 'solution' || (g.phase === 'sprint' && !!g.flash), montre = g.phase === 'solution' || g.phase === 'revelation', qui = montre ? g.joueurs.filter(j => j.rep && j.rep.i === i && jeu.repond(j)) : [];
    return `<div class="prop c${i} ${sol ? (i === q.bon ? 'bonne' : 'mauvaise') : ''} ${g.masque ? 'muette' : ''}"><b>${LETTRE[i]}</b><span>${esc(t)}</span>${qui.length ? `<em>${qui.map(j => `<i>${dessin('avatars', j.avatar, AVATARS[j.avatar].icone)} ${esc(j.nom)}</i>`).join('')}</em>` : ''}</div>`;
  }).join('')}</div>`;
  const suivant = t => `<button class="bouton suivant-tele" data-r="suivant">${t || 'Suivant'} ▸</button>`;
  const attente = () => { const l = jeu.attendus(); return l.length ? `<p class="attente">On attend ${l.map(j => esc(j.nom)).join(', ')}</p>` : ''; };
  const choixVoix = () => { const l = V.voix(), c = V.enregistree() ? null : V.choisie(); return `<label class="voix">Voix du présentateur ${l.length || V.catalogue ? `<select data-voix>${V.catalogue ? `<option value="${V.RENARD}" ${c ? '' : 'selected'}>Le renard</option>` : ''}${l.slice(0, 14).map(v => `<option value="${esc(v.name)}" ${v === c ? 'selected' : ''}>${esc(V.nomVoix(v))}</option>`).join('')}</select>` : '<span>aucune voix française sur ce navigateur</span>'}</label>`; };
  const ecrans = {
    lobby(g) {
      const err = jeu.peutDemarrer();
      return `<div class="salon">${seul ? `<div class="invite"><h1 class="titre">${TITRE}</h1><p>Entraînement en solo.</p></div>` : `<div class="invite"><div class="qr">${codeQR()}</div><div><p>Scannez avec l'appareil photo,<br>ou ouvrez <b>${esc((location.host + location.pathname).replace(/index\.html$/, '').replace(/\/$/, ''))}</b></p><p class="code-geant" aria-label="Code de la partie">${code}</p><p class="reseau">${etatNet.direct || etatNet.secours ? 'Plateau ouvert' + (etatNet.direct ? '' : ' (par le relais de secours)') : 'Ouverture du plateau… il faut Internet'}</p></div></div>`}
        <div class="reglages"><div class="paire">${seul ? '' : choix('mode', { solo: { nom: 'Chacun pour soi' }, equipes: { nom: 'Deux équipes' } }, g.mode)}${choix('difficulte', DIFFICULTES, g.difficulte)}</div>${choix('rythme', RYTHMES, g.rythme)}<ol class="programme">${MANCHES.map(m => `<li>${m.nom} <small>${m.minutes} min</small></li>`).join('')}</ol>
        <div class="choix themes" role="group" aria-label="Thèmes">${Object.entries(THEMES).map(([k, t]) => `<button data-reglage="themes" data-v="${k}" aria-pressed="${g.themes.includes(k)}" title="${t.nom}">${t.icone} ${t.nom}</button>`).join('')}</div>
        <div class="paire lancer">${choixVoix()}<button class="bouton gros" data-demarrer ${err ? 'disabled' : ''}>${err && g.joueurs.length === 0 ? 'En attente des joueurs' : 'Lancer la partie'}</button></div>${err && g.joueurs.length ? `<p class="note">${err}</p>` : ''}</div></div>`;
    },
    intro: g => `<div class="grand"><p>Manche ${g.manche + 1} sur ${MANCHES.length}</p><h1 class="titre geant">${jeu.manche.nom}</h1><p class="regle">${jeu.regle}</p>${jeu.manche.id === 'duel' && !jeu.seul ? camps(g) : ''}</div>`,
    niveau: g => `<div class="grand"><p>Thème : ${THEMES[g.theme].icone} ${THEMES[g.theme].nom}</p><h1 class="titre">${nom(g.vedette)}, combien de points ?</h1><div class="paris">${[1, 2, 3].map(n => `<div class="c${n - 1}"><b>${n}</b>${['Facile', 'Moyen', 'Difficile'][n - 1]}</div>`).join('')}</div>${attente()}</div>`,
    choixq: g => `<div class="grand">${camps(g)}<h1 class="titre">${nom(g.vedette)} choisit la question</h1><p class="regle">${CAMPS[jeu.campAdverse]}, préparez-vous !</p>${attente()}</div>`,
    mot: g => `<div class="grand"><h1 class="titre">${nom(g.vedette)} découvre son mot</h1><p class="regle">Mime ou dessin ? ${g.mode === 'equipes' && jeu.devins.every(j => j.equipe === jeu.joueur(g.vedette)?.equipe) ? `C'est à son équipe de deviner : ${jeu.devins.map(j => esc(j.nom)).join(', ')}.` : 'Tous les autres devinent, à voix haute !'}</p>${attente()}</div>`,
    devine: g => g.facon === 'dessin' ? `<div class="duo-tele"><canvas class="ardoise" width="1000" height="625"></canvas><div class="cote-tele">${compteur()}<h1 class="titre">${nom(g.vedette)} dessine</h1><p class="regle">Criez vos réponses !</p><p class="enjeu" data-enjeu></p></div></div>` : `${compteur()}<div class="grand"><h1 class="titre geant">${nom(g.vedette)} mime</h1><p class="regle">Regardez bien, et criez vos réponses !</p><p class="enjeu" data-enjeu></p></div>`,
    pret: g => `<div class="grand"><p>60 secondes, 2 points par bonne réponse</p><h1 class="titre geant">${nom(g.vedette)}</h1><p class="regle">On lit la question ici, on répond avec les couleurs. Les autres, chut !</p>${attente()}</div>`,
    sprint: g => `${compteur()}<p class="theme">${nom(g.vedette)} · ${g.serie.bon} bonne${g.serie.bon > 1 ? 's' : ''} réponse${g.serie.bon > 1 ? 's' : ''}</p>${titreQ(g.q)}${grille(g.q)}`,
    lecture: g => enonce(g),
    indice: g => enonce(g),
    reponse: g => enonce(g, `<div class="buzz-tele">${compteur()}<p class="qui-repond">${nom(g.repond)} a buzzé !</p></div>`),
    question: g => compteur() + enonce(g),
    revelation: g => enonce(g) + muets(g),
    solution: g => {
      const gains = `<p class="gains">${g.joueurs.filter(j => j.gain).map(j => `<span>${esc(j.nom)} +${nb(j.gain)}</span>`).join('') || 'Personne ne marque.'}</p>`;
      if (jeu.manche.id === 'finale') return `<div class="grand"><p>${nom(g.vedette)}</p><h1 class="titre geant">${g.serie.bon} bonne${g.serie.bon > 1 ? 's' : ''} réponse${g.serie.bon > 1 ? 's' : ''}</h1><p class="regle">sur ${g.serie.total} question${g.serie.total > 1 ? 's' : ''}, soit ${pts(g.serie.bon * 2)}.</p></div>`;
      if (g.mot) return `<div class="${g.traits.length ? 'duo-tele' : 'grand'}">${g.traits.length ? '<canvas class="ardoise" width="1000" height="625"></canvas>' : ''}<div class="cote-tele"><p>${g.trouve ? `Trouvé par ${nom(g.trouve)} !` : g.facon ? 'Personne n\'a trouvé.' : 'Tour passé.'} Le mot était</p><h1 class="titre">${esc(g.mot)}</h1>${gains}</div></div>`;
      return enonce(g, '', gains) + (g.q.info && g.q.genre === 'texte' ? `<p class="info">${esc(g.q.info)}</p>` : '');
    },
    scores: () => `<div class="grand"><h1 class="titre">Les scores</h1>${tableau()}${vannes()}</div>`,
    fin(g) { const t = jeu.scoresEquipes(), l = g.joueurs.filter(j => jeu.rang(j) === 1); const v = g.mode === 'equipes' ? (t[0] === t[1] ? 'Égalité parfaite !' : `${EQUIPES[t[0] > t[1] ? 0 : 1].nom} gagnent !`) : l.length > 1 ? `Égalité : ${l.map(j => esc(j.nom)).join(' et ')}` : `${esc(l[0]?.nom)} remporte la partie !`; return `<div class="grand"><h1 class="titre">${v}</h1>${tableau()}<div class="prix">${jeu.prix().map(p => `<span><small>${p.titre}</small>${nom(p.id)}</span>`).join('')}</div>${g.cible ? `<p class="gage"><b>Gage :</b> ${nom(g.cible)} ${esc(g.gage)}.</p>` : ''}${vannes(1)}<button class="bouton gros" data-salon>Rejouer</button></div>`; },
  };
  const compteur = () => '<div class="compteur"><b data-reste></b></div>';
  const camps = g => `<div class="camps">${Object.entries(CAMPS).map(([k, t], i) => `<div class="c${i ? 0 : 1} ${g.phase === 'intro' || k === jeu.campPose ? '' : 'attend'}"><b>${t}</b>${g.camps[k].map(id => nom(id)).join(', ')}</div>`).join('<i>contre</i>')}</div>`;
  const muets = () => { const l = jeu.repondeurs.filter(j => !j.rep); return l.length ? `<p class="info">Pas de réponse : ${l.map(j => esc(j.nom)).join(', ')}</p>` : ''; };
  const titreQ = q => `<h1 class="question ${q.q.length > 70 ? 'longue' : ''}">${esc(q.q)}</h1>`;
  function surtitre(g) {
    const v = nom(g.vedette);
    if (jeu.manche.id === 'niveau') return `${jeu.seul ? '' : v + ' joue '}${jeu.seul ? pts(g.valeur) : 'pour ' + pts(g.valeur)} · ${THEMES[g.theme].icone} ${THEMES[g.theme].nom}`;
    if (jeu.manche.id === 'duel') return jeu.seul ? `L'univers des ${jeu.campPose}` : `${v} interroge ${CAMPS[jeu.campAdverse].toLowerCase()}`;
    return '';
  }
  function enonce(g, haut = '', bas = '') {
    const q = g.q; if (q.genre === 'texte') return `<p class="theme">${surtitre(g)}</p>${titreQ(q)}${grille(q)}${bas}`;
    // Image ou air mystère : l'indice à gauche, la question et les réponses à droite.
    const visuel = q.genre === 'images' ? `<div class="mystere"><img src="images/mystere/${q.fichier}.jpg" alt=""></div>` : `<div class="mystere disque"><i></i><div class="ondes">${'<b></b>'.repeat(9)}</div></div>`;
    return `<div class="duo-tele">${visuel}<div class="cote-tele">${g.phase === 'solution' ? bas : haut || (jeu.manche.id === 'mime' ? '<p class="enjeu" data-enjeu></p>' : g.masque ? `<p class="theme">${pts(1)}</p>` : '')}${g.phase === 'indice' || g.phase === 'lecture' ? `<h1 class="question">${q.q}</h1>` : ''}${g.masque ? '<p class="regle">Buzzez dès que vous avez trouvé !</p>' : grille(q, 'serre une')}${g.phase === 'solution' && q.info ? `<p class="info">${esc(q.info)}</p>` : ''}</div></div>`;
  }
  // Le dessin en cours, retracé sur l'ardoise de la télé.
  function peindre() {
    const c = panneau.querySelector('.ardoise'); if (!c) return; const x = c.getContext('2d'); x.clearRect(0, 0, 1000, 625); x.lineCap = x.lineJoin = 'round'; x.lineWidth = 11;
    for (const t of jeu.g.traits) { x.strokeStyle = t.c; x.beginPath(); for (let i = 0; i < t.p.length; i += 2) x[i ? 'lineTo' : 'moveTo'](t.p[i], t.p[i + 1] * .625); if (t.p.length === 2) x.lineTo(t.p[0] + .1, t.p[1] * .625); x.stroke(); }
  }
  const vannes = (n = 3) => { const l = jeu.g.vannes.slice(-n); return l.length ? `<div class="vannes-tele">${l.map((x, i) => `<p class="${i === l.length - 1 ? 'neuve' : ''}"><b>${nom(x.de)}</b> ${esc(x.texte)}</p>`).join('')}</div>` : ''; };
  function tableau() {
    const g = jeu.g; const l = g.mode === 'equipes' ? jeu.scoresEquipes().map((s, i) => ({ nom: EQUIPES[i].nom, score: s, couleur: EQUIPES[i].couleur })) : g.joueurs.map((j, i) => ({ nom: esc(j.nom), score: j.score, couleur: COULEURS[i % 6] }));
    l.sort((a, b) => b.score - a.score); const m = Math.max(1, ...l.map(x => x.score));
    return `<div class="tableau">${l.map(x => `<div><span>${x.nom}</span><i style="width:${8 + 52 * x.score / m}%;background:${x.couleur}"></i><b>${nb(x.score)}</b></div>`).join('')}${g.mode === 'equipes' ? '<small>Score d\'équipe : moyenne de ses joueurs, pour rester juste à nombre inégal.</small>' : ''}</div>`;
  }
  function dessiner() {
    if (fini) return; const g = jeu.g, enPartie = !['lobby', 'fin'].includes(g.phase); $('.plateau').dataset.phase = g.phase;
    poser(entete, enPartie ? `<b>${jeu.manche.nom}</b><span>${['intro', 'scores'].includes(g.phase) ? '' : ['mime', 'finale'].includes(jeu.manche.id) ? `Tour ${g.num + 1}` : 'Reste <b data-manche></b>'}</span>${g.duree ? '<div class="barre"><i></i></div>' : ''}${!g.pause && jeu.peutAvancer() ? suivant(jeu.attendus().length ? 'Ne plus attendre' : '') : ''}` : '');
    if (poser(panneau, g.pause ? '<div class="grand"><h1 class="titre geant">Pause</h1></div>' : ecrans[g.phase](g))) { peindre(); vivre(); }
    poser(bulle, esc(g.replique));
    const l = g.joueurs.map((j, i) => ({ id: j.id, avatar: j.avatar, enLigne: j.enLigne, couleur: g.mode === 'equipes' ? EQUIPES[j.equipe].couleur : COULEURS[i % 6] }));
    const s = JSON.stringify(l); if (scene && scene.sig !== s) { scene.sig = s; scene.maj(l); placerNoms(); }
    poser(noms, g.joueurs.map((j, i) => {
      const signe = !j.enLigne ? '💤' : g.phase === 'question' && j.rep ? '✓' : ['solution', 'sprint'].includes(g.phase) && j.gain ? '+' + nb(j.gain) : '';
      return `<button class="nom ${g.repond === j.id || (g.vedette === j.id && enPartie && g.phase !== 'scores') ? 'parle' : ''} ${j.enLigne ? '' : 'absent'}" data-joueur="${esc(j.id)}" ${g.phase === 'lobby' && !seul ? 'title="Toucher pour retirer du plateau"' : ''} style="--c:${l[i].couleur}">${scene ? '' : dessin('avatars', j.avatar, AVATARS[j.avatar].icone)}<span class="etiquette" style="--k:${l.length > 4 ? Math.min(1, 8.5 / j.nom.length) : 1}">${esc(j.nom)}</span>${g.phase === 'lobby' ? `<small>${PROFILS[j.profil].nom}</small>` : `<b>${nb(j.score)}</b>`}${signe ? `<em>${signe}</em>` : ''}</button>`;
    }).join('') + (g.phase === 'lobby' && !g.joueurs.length ? `<p class="vide">Le plateau attend ses candidats (${JOUEURS_MAX} maximum)</p>` : '')); placerNoms();
    poser(regie, `${enPartie ? `<button data-r="pause">${g.pause ? 'Reprendre' : 'Pause'}</button><button data-r="passer">Passer</button>` : ''}<button data-r="son" aria-pressed="${!muet}">Son ${muet ? 'coupé' : 'actif'}</button><button data-r="voix" aria-pressed="${V.active}">Présentateur ${V.active ? 'à voix haute' : 'muet'}</button>${document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen ? '<button data-r="plein">Plein écran</button>' : ''}<button data-r="quitter">${quitte ? 'Confirmer ?' : 'Quitter'}</button>`);
    const ecoute = g.phase === 'indice' && g.q.genre === 'airs' && !g.pause; if (ecoute) air(g.q.fichier, g.avance / 1000); else airStop();
    ambiance(g.pause || ecoute ? null : ['lobby', 'fin', 'scores', 'intro', 'niveau', 'choixq', 'mot', 'pret'].includes(g.phase) ? 'groove' : ['question', 'reponse', 'indice', 'devine', 'sprint'].includes(g.phase) ? 'suspense' : null);
    parler();
  }
  // Ce que dit le présentateur à chaque étape.
  let cleDite = '';
  function parler() {
    const g = jeu.g, cle = g.pause ? 'pause' : `${g.phase}:${g.manche}:${g.num}:${g.phase === 'sprint' ? '' : g.ouverture}:${['scores', 'fin'].includes(g.phase) ? g.vannes.at(-1)?.n || '' : ''}`;
    if (cle === cleDite) return; const avant = cleDite; cleDite = cle; const q = g.q, m = jeu.manche.id, de = (t, id) => jeu.joueur(id) ? avecAnimal(t, jeu.joueur(id).avatar) : '';
    if (q && m !== 'finale') V.preparerPhrases([q.genre === 'texte' && q.q, P.reponse(q.opts[q.bon]), q.info, g.replique]);
    if (g.pause || !avant) return V.taire();
    if (avant === 'pause' && g.phase !== 'lecture') return;
    if (['scores', 'fin'].includes(g.phase) && g.vannes.length) { const x = g.vannes.at(-1); if (!muet) V.dire([de(P.aDit, x.de), x.dit]); return; }
    const t = {
      lobby: () => [g.replique], intro: () => [P.manche(g.manche), jeu.regle],
      niveau: () => [P.theme(g.theme), g.replique], choixq: () => [g.replique], mot: () => [g.replique], pret: () => [g.replique], sprint: () => [P.parti],
      lecture: () => [q.genre !== 'texte' ? g.replique : m === 'duel' && jeu.seul ? P.univers(jeu.campPose) : '', q.genre === 'texte' ? q.q : ''],
      question: () => [m === 'duel' && !jeu.seul ? P.campAVous(CAMPS[jeu.campAdverse]) : m === 'niveau' && !jeu.seul ? de(P.surtoutToi, g.vedette) : P.aVous],
      indice: () => g.exclus.length ? [g.replique] : [], reponse: () => [de(P.buzz, g.repond)], devine: () => [g.replique], revelation: () => [P.voyons],
      solution: () => m === 'finale' ? [de(P.finiPour, g.vedette), P.bilan(g.serie.bon)] : g.mot ? [g.trouve ? de(P.bravo, g.trouve) : '', P.mot(g.mot)] : [P.reponse(q.opts[q.bon]), q.info || g.replique],
      scores: () => { const l = [...g.joueurs].sort((a, b) => b.score - a.score); return [g.replique, !g.cible && l.length > 1 && l[0].score > l[1].score ? de(P.enTete, l[0].id) : '']; },
      fin: () => { const l = g.joueurs.filter(j => jeu.rang(j) === 1); return [g.mode === 'equipes' || jeu.seul ? P.terminee : l.length === 1 ? de(P.victoire, l[0].id) : P.egalite, ...(g.cible ? [de(P.gagePour, g.cible), P.gage(g.gage)] : [g.replique])]; },
    }[g.phase]?.();
    const fini = () => { if (cleDite === cle) jeu.finLecture(); };
    if (g.phase === 'lecture' && !jeu.voix) return;
    if (!t?.length || muet || !V.dire(t, fini)) { if (g.phase === 'lecture') setTimeout(fini, 6000 + q.q.length * 60); }
  }
  const majVoix = () => { jeu.voix = V.active && !muet && V.prete(); };
  V.surVoix(() => { majVoix(); dessiner(); }); V.surParole(oui => { baisser(oui); scene?.parler(oui); }); majVoix();
  // Compte à rebours affiché, avec un « tic » sur les dernières secondes.
  let derniere = 0;
  const minutes = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const ecrire = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  // Ce qui change à chaque image : le flou, l'enjeu, le chrono de la manche.
  function vivre() {
    const g = jeu.g; ecrire(entete.querySelector('[data-manche]'), jeu.resteManche ? minutes(jeu.resteManche) : 'dernière question');
    const img = panneau.querySelector('.mystere img'); if (img) { const f = g.phase === 'solution' ? 0 : Math.pow(1 - jeu.progres, 1.4); img.style.filter = f ? `blur(${(f * img.clientWidth * .075).toFixed(1)}px)` : 'none'; }
    ecrire(panneau.querySelector('[data-enjeu]'), `${pts(jeu.enjeu(g.phase === 'devine' ? 1 - jeu.restant() / g.duree : jeu.progres))} en jeu`);
  }
  function seconde() {
    const g = jeu.g, el = panneau.querySelector('[data-reste]'); if (!el || !g.duree) { derniere = 0; return; }
    const s = Math.ceil(jeu.restant() / 1000 * jeu.vitesse); ecrire(el, String(s)); if (s === derniere) return; derniere = s; el.closest('.compteur').classList.toggle('urgent', s <= 5);
    if (!g.pause && s > 0 && s <= 5) jouer('tic');
  }
  let quitte = false;
  function placerNoms() { if (!scene) return; const r = scene.reperes(); for (const p of r) { const el = [...noms.children].find(e => e.dataset?.joueur === p.id); if (el) { el.style.left = p.x + '%'; el.style.top = p.y + '%'; el.style.maxWidth = Math.min(20, 78 / r.length) + '%'; } } }
  function unite() { const w = boite.clientWidth, h = boite.clientHeight; boite.style.setProperty('--u', Math.min(w / (seul ? 62 : 100), h / 56) + 'px'); requestAnimationFrame(placerNoms); }
  const obs = new ResizeObserver(unite); obs.observe(boite); unite();
  (function anime() { if (fini) return; requestAnimationFrame(anime); const i = entete.querySelector('i'); if (i && jeu.g.duree) i.style.transform = `scaleX(${jeu.restant() / jeu.g.duree})`; seconde(); vivre(); })();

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
  racine.onchange = e => { if (e.target.matches('[data-voix]')) { V.choisir(e.target.value); V.activer(true); majVoix(); V.dire([P.essai]); dessiner(); } };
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
