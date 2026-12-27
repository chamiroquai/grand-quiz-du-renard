// La manette : ce que chaque joueur voit sur son téléphone. Elle affiche la vue envoyée par l'écran et renvoie des actions.
import { AVATARS, AGES, THEMES, EQUIPES, FACONS, CRAYONS } from './config.js';
import { BUZZ, jouer, reveiller } from './audio.js';
import { esc, LETTRE, nb, pts, dessin, poser, stock, surDessin } from './ui.js';

const vibre = d => navigator.vibrate?.(d);

export function formulaire(racine, { code = '', demandeCode = true, bouton = 'Rejoindre', surOk, surRetour, erreur = '' }) {
  const s = stock('profil') || {}; const f = { nom: s.nom || '', avatar: s.avatar || Object.keys(AVATARS)[Math.floor(Math.random() * Object.keys(AVATARS).length)], buzz: s.buzz || 'klaxon', age: s.age || '', code, erreur };
  const dessiner = () => {
    racine.innerHTML = `<form class="inscription"><h1 class="titre">Ton candidat</h1>
      <div class="ins-ligne">${demandeCode ? `<label>Code de la partie<input name="code" class="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(f.code)}" placeholder="ABCD"></label>` : ''}
      <label>Ton nom<input name="nom" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(f.nom)}" placeholder="12 lettres maximum"></label></div>
      <fieldset><legend>Ton animal</legend><div class="grille avatars">${Object.entries(AVATARS).map(([k, a]) => `<button type="button" data-k="avatar" data-v="${k}" aria-pressed="${f.avatar === k}">${dessin('avatars', k, a.icone)}<small>${a.nom}</small></button>`).join('')}</div></fieldset>
      <fieldset><legend>Ton bruit de buzz (touche pour écouter)</legend><div class="grille buzz">${Object.entries(BUZZ).map(([k, b]) => `<button type="button" data-k="buzz" data-v="${k}" aria-pressed="${f.buzz === k}">${b.nom}</button>`).join('')}</div></fieldset>
      <fieldset><legend>Ton âge (pour choisir tes questions)</legend><div class="grille ages">${Object.entries(AGES).map(([k, a]) => `<button type="button" data-k="age" data-v="${k}" aria-pressed="${f.age === k}">${a.nom}</button>`).join('')}</div></fieldset>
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
    if (!f.age) return err('Choisis ta tranche d\'âge.');
    stock('profil', { nom: f.nom, avatar: f.avatar, buzz: f.buzz, age: f.age }); racine.onclick = racine.oninput = racine.onsubmit = null; surOk({ ...f, nom: f.nom.trim() });
  };
}

export function creerManette(racine, { envoyer, surQuitter, surModifier }) {
  let v = null, etat = 'connexion', essais = 0, cle = '', horloge = null, trace = null, numero = 0, envoye = null, alerte = '', fini = false;
  racine.innerHTML = '<div class="manette"><aside></aside><main></main></div><div class="voile" hidden></div>';
  const cote = racine.querySelector('aside'), zone = racine.querySelector('main'), voile = racine.querySelector('.voile');
  const act = m => envoyer({ t: 'act', m });
  const nomDe = id => esc(v.joueurs.find(j => j.id === id)?.nom || 'Quelqu\'un');
  // Chrono local : mesure le temps depuis que la question est apparue ICI.
  const ecoule = () => !horloge ? 0 : horloge.pause ? horloge.a : performance.now() - horloge.t0;

  function recevoir(m) {
    if (m.t === 'refus') { alerte = m.m; return dessinerVoile(); }
    if (m.t !== 'vue') return; const av = v; v = m.v; v.fin = performance.now() + v.reste; etat = 'ok'; alerte = '';
    const k = `${v.phase}:${v.ouverture}:${v.cle}`;
    if (k !== cle) {
      cle = k; envoye = null; trace = null; horloge = { t0: performance.now() - (av ? 0 : v.duree - v.reste), pause: false, a: 0 };
      if ((v.phase === 'reponse' && v.repond === v.moi.id) || (['niveau', 'choixq', 'mot', 'pret'].includes(v.phase) && v.vedette === v.moi.id)) vibre([60, 40, 60]); if (v.phase === 'solution') vibre(v.moi.gain > 0 ? [40, 40, 40, 40, 120] : 200);
    }
    if (v.pause && !horloge.pause) { horloge.a = ecoule(); horloge.pause = true; } else if (!v.pause && horloge.pause) { horloge.t0 = performance.now() - horloge.a; horloge.pause = false; }
    dessiner();
  }
  const moi = () => v.vedette === v.moi.id;
  const ecrans = {
    lobby() {
      return `<h2>${v.chef ? 'C\'est toi le chef de plateau !' : 'Tu es dans la partie !'}</h2>
        ${v.mode === 'equipes' ? `<p>Choisis ton équipe :</p><div class="duo">${EQUIPES.map((e, i) => `<button class="bouton equipe${i}" data-act='{"a":"equipe","v":${i}}' aria-pressed="${v.moi.equipe === i}">${v.moi.equipe === i ? '✓ ' : ''}${e.nom}</button>`).join('')}</div>` : `<p>${v.chef ? 'Lance la partie quand tout le monde est là.' : 'Regarde l\'écran, ça va commencer.'}</p>`}
        ${v.chef ? `<button class="bouton gros" data-act='{"a":"demarrer"}' ${v.bloque ? 'disabled' : ''}>Lancer la partie</button><p class="note">${v.bloque || `${v.joueurs.length} joueur${v.joueurs.length > 1 ? 's' : ''} sur le plateau`}</p>` : ''}
        <p><button class="lien" data-modif>Changer mon nom, mon animal ou mon buzz</button></p>`;
    },
    intro: () => v.moi.camp ? regarde(v.moi.camp === 'jeunes' ? 'Tu joues avec les Jeunes' : 'Tu joues avec les Anciens') : regarde(v.manche.nom),
    niveau: () => !moi() ? regarde(`${nomDe(v.vedette)} choisit son niveau`) : `<h2>${THEMES[v.theme].icone} ${THEMES[v.theme].nom} : combien de points ?</h2><div class="niveaux">${[1, 2, 3].map(n => `<button class="couleur c${n - 1}" data-act='{"a":"niveau","v":${n}}'><b>${n}</b><small>${['Facile', 'Moyen', 'Difficile'][n - 1]}</small></button>`).join('')}</div>`,
    choixq: () => !moi() ? regarde(v.passif ? `${nomDe(v.vedette)} choisit la question` : `${nomDe(v.vedette)} vous prépare une question…`) : `<h2>Quelle question leur poses-tu ?</h2><div class="vannes">${v.choix.map((t, i) => `<button data-act='{"a":"choixq","v":${i + 1}}'>${esc(t)}</button>`).join('')}</div>`,
    mot: () => !moi() ? regarde(`${nomDe(v.vedette)} découvre son mot`) : `<p>Ton mot, rien que pour toi :</p><h2 class="titre">${esc(v.mot)}</h2><div class="duo">${Object.entries(FACONS).map(([k, f]) => `<button class="bouton gros ${k === 'dessin' ? 'turquoise' : ''}" data-act='{"a":"facon","v":"${k}"}'>${f.icone} ${f.nom}</button>`).join('')}</div>${v.change ? '' : '<button class="lien" data-act=\'{"a":"autre"}\'>Changer de mot (une seule fois)</button>'}`,
    devine() {
      if (!moi()) return regarde(v.facon === 'dessin' ? 'Crie ce que tu vois !' : `Regarde ${nomDe(v.vedette)}, et crie !`);
      const l = `<div class="trouve"><p><b>${esc(v.mot)}</b> <b class="secondes" data-reste></b></p><p>Qui a trouvé ?</p>${v.devins.map(id => `<button class="bouton" data-act='${JSON.stringify({ a: 'trouve', v: id })}'>${nomDe(id)}</button>`).join('')}</div>`;
      return v.facon !== 'dessin' ? l : `<div class="atelier"><div class="feuille"><canvas data-ardoise width="1000" height="625"></canvas><div class="crayons">${CRAYONS.map((c, i) => `<button data-crayon="${c}" style="--k:${c}" aria-label="Couleur ${i + 1}" aria-pressed="${i === 0}"></button>`).join('')}<button class="bouton discret" data-gomme>Effacer</button></div></div>${l}</div>`;
    },
    pret: () => !moi() ? regarde(`${nomDe(v.vedette)} se prépare`) : `<h2>60 secondes, un maximum de réponses !</h2><button class="buzzer" data-act='{"a":"go"}'><span>GO !</span></button>`,
    sprint: () => !moi() ? regarde(`${nomDe(v.vedette)} joue. Chut !`) : v.flash ? boutons(v.flash === 'juste' ? 'Oui !' : 'Non…', false) : boutons(`<b class="secondes" data-reste></b> ${v.serie.bon} bonne${v.serie.bon > 1 ? 's' : ''}`, envoye === null),
    lecture: () => regarde(v.passif ? 'Ton camp pose la question' : ['echauffement', 'mime'].includes(v.manche.id) ? 'Prépare ton buzzer…' : 'Écoute la question…'),
    question: () => v.passif ? regarde('À eux de répondre') : boutons(v.moi.rep !== null || envoye !== null ? 'C\'est noté !' : `${v.manche.id === 'niveau' && moi() && v.joueurs.length > 1 ? 'C\'est ta question ! ' : ''}<b class="secondes" data-reste></b>`, v.moi.rep === null && envoye === null),
    indice: () => v.moi.exclu ? regarde('Raté ! Tu ne peux plus buzzer') : rond('BUZZ'),
    reponse: () => v.repond !== v.moi.id ? regarde(`${nomDe(v.repond)} répond`) : boutons(envoye !== null ? 'C\'est noté !' : 'À toi ! <b class="secondes" data-reste></b>', envoye === null),
    revelation: () => v.passif ? regarde('Voyons leurs réponses…') : boutons('Voyons les réponses…', false),
    solution() {
      const g = v.moi.gain; return `<h2 class="points ${g > 0 ? 'gagne' : ''}">${g > 0 ? `+${pts(g)}` : v.manche.id === 'niveau' && v.moi.rep !== null && !moi() && v.moi.rep === v.q?.bon ? 'Bien vu !' : v.passif || v.manche.id === 'mime' || v.moi.rep === null ? 'Rien pour toi' : 'Raté !'}</h2>`;
    },
    scores: () => v.vanne ? vannes() : `<h2>Tu es ${v.moi.rang === 1 ? 'en tête' : `${v.moi.rang}e`}</h2><p class="enorme">${nb(v.moi.score)}</p>`,
    fin: () => `<h2 class="titre">${v.moi.rang === 1 ? 'Victoire !' : `${v.moi.rang}e place`}</h2>${v.vanne ? vannes() : `<p class="enorme">${nb(v.moi.score)}</p>`}${v.chef ? `<button class="bouton gros" data-act='{"a":"demarrer"}'>Revenir au salon</button>` : '<p>Le chef de plateau peut relancer une partie.</p>'}`,
  };
  function rond(texte) {
    const r = v.retard - ecoule(); if (r > 0) return `<button class="buzzer gele" disabled><span>Avance aux enfants<b>${Math.ceil(r / 1000)}</b></span></button>`;
    return `<button class="buzzer ${envoye ? 'presse' : ''}" data-buzz><span>${envoye ? 'Buzzé !' : texte}</span></button>`;
  }
  function vannes() {
    const x = v.vanne; const gage = x.gage ? `<p><b>${x.moi ? 'Ton gage' : `Le gage de ${nomDe(x.cible)}`} :</b> ${esc(x.gage)}.</p>` : '';
    if (x.reste <= 0 && (x.moi || x.tomates <= 0)) return `<h2>${x.moi ? 'Bien répondu !' : 'Tu as vidé ton sac !'}</h2>${gage}`;
    return `<h2>${x.moi ? 'Tu es dernier. Défends-toi !' : `Vanne ${nomDe(x.cible)} !`}</h2>${gage}
      ${x.reste > 0 ? `<div class="vannes">${x.choix.map((t, i) => `<button data-act='{"a":"vanne","i":${i}}'>${esc(t)}</button>`).join('')}</div><form class="libre"><input name="vanne" maxlength="80" placeholder="Ou écris la tienne" autocomplete="off" aria-label="Ta vanne"><button class="bouton">Envoyer</button></form>` : ''}
      ${x.moi ? '' : `<button class="bouton tomate" data-act='{"a":"tomate"}' ${x.tomates > 0 ? '' : 'disabled'}>🍅 Tomate (${x.tomates})</button>`}`;
  }
  const regarde = t => `<h2>${t}</h2><p class="tele">📺 Regarde la télé</p>`;
  // Quatre couleurs aux mêmes places que sur l'écran. Les textes se lisent sur la télé.
  function boutons(titre, actif) {
    const pris = v.moi.rep ?? (envoye === true ? null : envoye), bon = v.phase === 'sprint' ? v.q.bon : null;
    return `<p class="titre-boutons">${titre}</p><div class="couleurs ${actif ? '' : 'inactif'}">${[0, 1, 2, 3].map(i => v.q.opts.includes(i) ? `<button class="couleur c${i} ${pris === i || bon === i ? 'pris' : ''}" data-rep="${i}" ${actif ? '' : 'disabled'} aria-label="Réponse ${LETTRE[i]}"><b>${LETTRE[i]}</b></button>` : '<span class="couleur vide-c" aria-hidden="true">✕</span>').join('')}</div>`;
  }
  function dessiner() {
    if (!v) return dessinerVoile(); const j = v.moi, a = AVATARS[j.avatar];
    racine.firstElementChild.dataset.phase = v.phase; racine.firstElementChild.dataset.issue = v.phase === 'solution' ? (j.gain > 0 ? 'gagne' : 'perd') : ''; racine.firstElementChild.classList.toggle('eq0', v.mode === 'equipes' && j.equipe === 0); racine.firstElementChild.classList.toggle('eq1', v.mode === 'equipes' && j.equipe === 1);
    poser(cote, `<div class="qui">${dessin('avatars', j.avatar, a.icone, a.nom)}<div><b>${esc(j.nom)}</b><strong>${nb(j.score)}</strong></div></div>
      <div class="cote-bas">${v.chef && !['lobby', 'fin'].includes(v.phase) ? `<button class="lien" data-act='{"a":"pause"}'>${v.pause ? 'Reprendre' : 'Pause'}</button>` : ''}${surQuitter ? '<button class="lien" data-quitte>Quitter</button>' : ''}</div>`);
    // On garde la vanne en cours d'écriture quand l'écran se met à jour.
    const aMoi = v.attendus.includes(v.moi.id);
    const suite = v.suivant && !(aMoi && v.phase !== 'solution') ? `<div class="suivant"><button class="bouton" data-act='${JSON.stringify({ a: 'suivant', p: v.phase, k: v.cle })}'>${v.attendus.length ? 'Ne plus attendre' : 'Suivant'} ▸</button></div>` : '';
    const champ = zone.querySelector('[name=vanne]'), texte = champ?.value, actif = document.activeElement === champ && champ;
    if (poser(zone, (ecrans[v.phase]?.() || '') + suite) && texte) { const c = zone.querySelector('[name=vanne]'); if (c) { c.value = texte; if (actif) c.focus(); } }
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
  racine.onpointerdown = e => { if (tracer(e, true)) return e.preventDefault(); buzzer(e); };
  racine.onsubmit = e => { e.preventDefault(); const i = e.target.elements.vanne; if (i?.value.trim()) { act({ a: 'vanne', texte: i.value }); i.value = ''; i.blur(); } };
  racine.onclick = e => {
    const q = s => e.target.closest(s); let b;
    if (q('[data-buzz]')) return buzzer(e);
    if (q('[data-quitte]')) return surQuitter?.();
    if (q('[data-modif]')) return surModifier?.();
    if ((b = q('[data-crayon]'))) { zone.querySelectorAll('[data-crayon]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (q('[data-gomme]')) { const c = zone.querySelector('[data-ardoise]'); c.getContext('2d').clearRect(0, 0, 1000, 625); return act({ a: 'gomme' }); }
    if ((b = q('[data-rep]'))) { if (envoye !== null) return; envoye = +b.dataset.rep; act({ a: 'rep', o: v.ouverture, i: envoye, ms: Math.round(ecoule()) }); vibre(40); return dessiner(); }
    if ((b = q('[data-act]'))) act(JSON.parse(b.dataset.act));
  };
  // Le dessin au doigt : tracé tout de suite ici, envoyé à la télé par petits paquets.
  const point = (e, c) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * 1000].map(x => Math.round(Math.min(1000, Math.max(0, x)))); };
  const vider = () => { if (trace?.file.length) { act({ a: 'trait', n: trace.n, c: trace.c, p: trace.file }); trace.file = []; } };
  function tracer(e, debut) {
    const c = e.target.closest?.('[data-ardoise]'); if (debut) { if (!c || v?.pause) return false; trace = { n: `${Date.now()}-${++numero}`, id: e.pointerId, el: c, c: zone.querySelector('[data-crayon][aria-pressed=true]')?.dataset.crayon || CRAYONS[0], file: [], der: null }; try { c.setPointerCapture(e.pointerId); } catch { /* pas grave */ } }
    if (!trace || trace.id !== e.pointerId) return false; const p = point(e, trace.el), d = trace.der || [p[0] + .1, p[1]], x = trace.el.getContext('2d');
    x.lineCap = 'round'; x.lineWidth = 11; x.strokeStyle = trace.c; x.beginPath(); x.moveTo(d[0], d[1] * .625); x.lineTo(p[0], p[1] * .625); x.stroke(); trace.der = p; trace.file.push(...p); if (trace.file.length > 200) vider(); return true;
  }
  zone.onpointermove = e => { if (trace) { for (const x of e.getCoalescedEvents?.() || [e]) tracer({ target: e.target, pointerId: e.pointerId, clientX: x.clientX, clientY: x.clientY }); } };
  zone.onpointerup = zone.onpointercancel = e => { if (trace?.id === e.pointerId) { vider(); trace = null; } };
  const envois = setInterval(vider, 80);
  const lent = setInterval(() => { if (v && !v.pause && v.phase === 'indice') dessiner(); }, 200);
  (function anime() {
    if (fini) return; requestAnimationFrame(anime);
    if (v) for (const i of zone.querySelectorAll('[data-reste]')) i.textContent = Math.max(0, Math.ceil((v.pause ? v.reste : v.fin - performance.now()) / 1000));
  })();
  surDessin(() => !fini && dessiner()); dessinerVoile();
  return { recevoir, etat(e, x) { etat = e === 'ok' ? (v ? 'ok' : 'connexion') : e; if (e !== 'ok') essais = x; dessinerVoile(); }, arreter() { fini = true; clearInterval(lent); clearInterval(envois); zone.onpointermove = zone.onpointerup = zone.onpointercancel = null; racine.onclick = racine.onpointerdown = racine.onsubmit = null; } };
}
