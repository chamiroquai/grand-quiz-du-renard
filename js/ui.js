export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const LETTRE = ['A', 'B', 'C', 'D'];
export const nb = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
export const pts = n => `${nb(n)} point${n >= 2 ? 's' : ''}`;

// Cherche images/<dossier>/<id>.png. S'il existe, il remplace l'emoji provisoire partout.
const dispo = new Map(), abonnes = new Set();
export const surDessin = f => abonnes.add(f);
export function cheminDessin(dossier, id) {
  const src = `images/${dossier}/${id}.png`;
  if (!dispo.has(src)) { dispo.set(src, false); const i = new Image(); i.onload = () => { dispo.set(src, true); document.querySelectorAll(`span[data-attend="${src}"]`).forEach(e => { e.outerHTML = `<img class="dessin" src="${src}" alt="${esc(e.getAttribute('aria-label'))}">`; }); abonnes.forEach(f => f()); }; i.src = src; }
  return dispo.get(src) ? src : null;
}
export function dessin(dossier, id, emoji, alt = '') {
  const src = cheminDessin(dossier, id);
  return src ? `<img class="dessin" src="${src}" alt="${esc(alt)}">` : `<span class="dessin" data-attend="images/${dossier}/${id}.png" role="img" aria-label="${esc(alt)}">${emoji}</span>`;
}
// Ne touche à la page que si le contenu a changé.
export function poser(el, html) { if (el._h !== html) { el._h = html; el.innerHTML = html; return true; } return false; }
export function stock(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('gqr-' + k)); if (v === null) localStorage.removeItem('gqr-' + k); else localStorage.setItem('gqr-' + k, JSON.stringify(v)); } catch { return null; } }
