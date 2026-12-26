import { TITRE } from './config.js';
import { lancerPlateau } from './plateau.js';
import { Telephone } from './net.js';
import { formulaire, creerManette } from './manette.js';
import { reveiller } from './audio.js';
import { dessin, stock, esc } from './ui.js';

const app = document.getElementById('app');
const code = (new URLSearchParams(location.search).get('j') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
document.addEventListener('pointerdown', reveiller, { passive: true });
document.addEventListener('dblclick', e => e.preventDefault());
const accueilUrl = () => { location.href = location.pathname; };

async function plateau(o) {
  reveiller(); app.innerHTML = '<p class="charge">Le renard se brosse la queue…</p>';
  try { await lancerPlateau(app, o); } catch (e) { console.error(e); app.innerHTML = '<div class="accueil"><h1 class="titre">Aïe, rideau coincé</h1><p>Le plateau n\'a pas pu se charger. Vérifie la connexion Internet puis recharge la page.</p></div>'; }
}

function accueil() {
  const s = stock('partie'), recente = s && Date.now() - s.t < 3 * 3600e3;
  app.innerHTML = `<div class="accueil"><div class="renard">${dessin('animateur', 'content', '🦊')}</div><h1 class="titre geant">${TITRE}</h1>
    <div class="portes"><button class="bouton gros" data-p="plateau">Ouvrir le plateau<small>Sur le PC branché à la télé, ou l'iPad</small></button>
    <button class="bouton gros turquoise" data-p="rejoindre">Rejoindre une partie<small>Sur ton téléphone</small></button>
    <button class="bouton gros discret" data-p="seul">M'entraîner seul<small>Tout sur cet écran</small></button></div>
    ${recente ? `<button class="lien" data-p="reprise">Reprendre la partie ${esc(s.code)} interrompue</button>` : ''}</div>`;
  app.onclick = e => {
    const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return; app.onclick = null;
    if (p === 'plateau') plateau({}); if (p === 'seul') plateau({ seul: true }); if (p === 'reprise') plateau({ reprise: s }); if (p === 'rejoindre') inscription();
  };
}

function inscription(c = code, erreur = '') { formulaire(app, { code: c, demandeCode: !code, erreur, surRetour: accueilUrl, surOk: f => manette(code || f.code, f) }); }

function manette(c, f) {
  let id = stock('id'); if (!id) stock('id', id = crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now());
  let maj = true, tel; stock('salle', { code: c, t: Date.now() });
  const mt = creerManette(app, {
    envoyer: m => tel.envoyer(m),
    surQuitter: () => { stock('salle', null); tel.fermer(); setTimeout(accueilUrl, 250); },
    surModifier: () => { mt.arreter(); tel.fermer(); inscription(c); },
  });
  tel = new Telephone(c, {
    onMsg: m => { if (m.t === 'vue') maj = false; mt.recevoir(m); },
    onEtat: (e, x) => { mt.etat(e, x); if (e === 'ok') { const { nom, avatar, buzz, age, expert } = f; tel.envoyer({ t: 'moi', id, nom, avatar, buzz, age, expert, maj }); } },
  });
  // L'écran du téléphone reste allumé pendant la partie.
  const eveil = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); }; eveil(); document.addEventListener('visibilitychange', eveil);
  window.__tel = tel;
}

const salle = stock('salle'), profil = stock('profil');
// Page rechargée en pleine partie : on se rebranche sans rien redemander.
if (code && profil?.age && salle?.code === code && Date.now() - salle.t < 3 * 3600e3) manette(code, profil);
else if (code) inscription(); else accueil();
