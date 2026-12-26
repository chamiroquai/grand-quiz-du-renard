// Liaison entre l'écran et les téléphones.
// Voie 1 : directe par le wifi (WebRTC), PeerJS ne sert qu'à présenter les appareils.
// Voie 2 : secours par un relais public, messages chiffrés avec une clé tirée du code de partie.
const R = () => window.__RESEAU || {};
const PREFIXE = 'grand-quiz-renard-';
const RELAIS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const LETTRES = 'ABCDEFGHJKLMNPRSTUVWXYZ';
export const nouveauCode = () => [...crypto.getRandomValues(new Uint32Array(4))].map(n => LETTRES[n % LETTRES.length]).join('');
const hasard = () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => b.toString(36)).join('').slice(0, 14);

const scripts = {};
const charger = src => scripts[src] ||= new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; ko(new Error(src)); }; document.head.append(s); });

async function coffre(code) {
  const te = new TextEncoder();
  const mat = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(PREFIXE), iterations: 150000 }, mat, 384));
  const cle = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const sujet = 'gqr/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('');
  return {
    sujet,
    async fermer(o) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, te.encode(JSON.stringify(o)))); const r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r; },
    async ouvrir(b) { b = new Uint8Array(b); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, cle, b.slice(12)))); },
  };
}
// Le chiffrement est asynchrone : une file garde les messages dans l'ordre.
const file = () => { let p = Promise.resolve(); return f => (p = p.then(f).catch(() => {})); };
const optsPeer = () => ({ debug: 0, ...(R().peer || {}) });
const optsMqtt = { connectTimeout: 6000, reconnectPeriod: 2500, keepalive: 20, clean: true };

export class Salle {
  constructor(code, { onMsg, onPerdu, onEtat, onCodePris }) {
    Object.assign(this, { code, onMsg, onPerdu, onEtat, onCodePris }); this.clients = new Map(); this.etat = { direct: false, secours: false }; this.mqtts = [];
    this.direct(); this.secours();
    this.ronde = setInterval(() => { const t = Date.now(); for (const [cid, c] of this.clients) if (t - c.vu > 10000) this.perdre(cid); }, 2000);
  }
  dire(k, v) { if (this.fini) return; this.etat[k] = v; this.onEtat?.(this.etat); }
  perdre(cid) { const c = this.clients.get(cid); if (!c) return; this.clients.delete(cid); c.fermer?.(); this.onPerdu(cid); }
  recu(cid, m, envoyer, fermer) {
    if (this.fini || !m) return; let c = this.clients.get(cid);
    if (!c) { if (m.t === 'adieu') return; this.clients.set(cid, c = { envoyer, fermer }); }
    c.vu = Date.now();
    if (m.t === 'ping') return envoyer({ t: 'pong' });
    if (m.t === 'adieu') return this.perdre(cid);
    this.onMsg(cid, m);
  }
  envoyer(cid, m) { try { this.clients.get(cid)?.envoyer(m); } catch { /* le téléphone se reconnectera */ } }
  async direct() {
    try { await charger('vendor/peerjs.min.js'); } catch { return; }
    if (this.fini) return;
    const p = this.peer = new window.Peer(PREFIXE + this.code, optsPeer());
    p.on('open', () => this.dire('direct', true));
    p.on('connection', c => {
      const cid = 'd' + hasard();
      c.on('data', m => this.recu(cid, m, x => c.open && c.send(x), () => c.close()));
      c.on('close', () => this.perdre(cid)); c.on('error', () => this.perdre(cid));
    });
    p.on('disconnected', () => { this.dire('direct', false); if (!this.fini && !p.destroyed) setTimeout(() => { if (!this.fini && !p.destroyed && p.disconnected) p.reconnect(); }, 2500); });
    p.on('error', e => {
      if (this.fini) return;
      if (e.type === 'unavailable-id' && this.onCodePris?.()) return;
      if (p.destroyed || ['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        this.dire('direct', false); clearTimeout(this.relance);
        this.relance = setTimeout(() => { if (!this.fini && !this.etat.direct) { p.destroy(); this.direct(); } }, 5000);
      }
    });
  }
  async secours() {
    try { await charger('vendor/mqtt.min.js'); this.coffre = await coffre(this.code); } catch { return; }
    if (this.fini) return;
    for (const url of R().mqtt || RELAIS) {
      const m = window.mqtt.connect(url, { ...optsMqtt, clientId: 'gqr' + hasard() }), entree = file(), sortie = file(); this.mqtts.push(m);
      const etat = () => this.dire('secours', this.mqtts.some(x => x.connected));
      m.on('connect', () => { m.subscribe(this.coffre.sujet + '/h'); etat(); }); m.on('close', etat); m.on('error', () => {});
      m.on('message', (_, b) => entree(async () => {
        const { c, m: msg } = await this.coffre.ouvrir(b); if (typeof c !== 'string' || !/^r[a-z0-9]{1,20}$/.test(c)) return;
        this.recu(c, msg, x => sortie(async () => m.publish(`${this.coffre.sujet}/${c}`, await this.coffre.fermer(x))));
      }));
    }
  }
  fermer() { this.fini = true; clearInterval(this.ronde); clearTimeout(this.relance); this.peer?.destroy(); for (const m of this.mqtts) m.end(true); }
}

export class Telephone {
  constructor(code, { onMsg, onEtat }) {
    Object.assign(this, { code, onMsg, onEtat, tour: 0 });
    this.pouls = setInterval(() => this.battre(), 2500);
    this.reveil = () => { if (!document.hidden && this.canal) { this.vu = Math.min(this.vu, Date.now() - 6500); this.envoyer({ t: 'ping' }); } };
    document.addEventListener('visibilitychange', this.reveil);
    this.relier();
  }
  battre() {
    if (document.hidden) return;
    if (this.canal) { if (Date.now() - this.vu > 8000) return this.relier(); this.envoyer({ t: 'ping' }); }
    else if (Date.now() - this.debut > 16000) this.relier();
  }
  relier() {
    this.nettoyer(); const tour = ++this.tour; this.debut = Date.now(); this.onEtat('connexion', this.essais = (this.essais || 0) + 1);
    this.essaiDirect(tour); this.minuterie = setTimeout(() => this.essaiSecours(tour), 4500);
  }
  nettoyer() { clearTimeout(this.minuterie); this.canal = null; this.peer?.destroy(); this.peer = null; for (const m of this.mqtts || []) m.end(true); this.mqtts = []; }
  adopter(tour, voie, envoyer, m) {
    if (tour !== this.tour || this.fini) return;
    if (!this.canal) {
      this.canal = { voie, envoyer }; this.essais = 0; clearTimeout(this.minuterie);
      if (voie === 'direct') { for (const x of this.mqtts) x.end(true); this.mqtts = []; } else { this.peer?.destroy(); this.peer = null; }
      this.onEtat('ok', voie);
    }
    if (this.canal.envoyer !== envoyer) return;
    this.vu = Date.now(); if (m.t !== 'pong') this.onMsg(m);
  }
  async essaiDirect(tour) {
    try { await charger('vendor/peerjs.min.js'); } catch { return this.essaiSecours(tour); }
    if (tour !== this.tour || this.fini) return;
    const p = this.peer = new window.Peer(optsPeer());
    p.on('open', () => {
      const c = p.connect(PREFIXE + this.code, { reliable: true, serialization: 'json' }), envoyer = m => c.open && c.send(m);
      c.on('open', () => envoyer({ t: 'ping' })); c.on('data', m => this.adopter(tour, 'direct', envoyer, m));
      c.on('close', () => { if (tour === this.tour && this.canal?.envoyer === envoyer && !this.fini) this.relier(); });
    });
    p.on('error', () => { if (tour === this.tour && !this.canal) this.essaiSecours(tour); });
  }
  async essaiSecours(tour) {
    if (tour !== this.tour || this.canal || this.fini || this.mqtts.length || this.enSecours === tour) return; this.enSecours = tour;
    try { await charger('vendor/mqtt.min.js'); this.coffre ||= await coffre(this.code); } catch { return; }
    if (tour !== this.tour || this.canal || this.fini) return;
    for (const url of R().mqtt || RELAIS) {
      const cid = 'r' + hasard(), m = window.mqtt.connect(url, { ...optsMqtt, clientId: 'gqr' + hasard() }), entree = file(), sortie = file(); this.mqtts.push(m);
      const envoyer = x => sortie(async () => m.publish(this.coffre.sujet + '/h', await this.coffre.fermer({ c: cid, m: x })));
      m.on('connect', () => m.subscribe(`${this.coffre.sujet}/${cid}`, () => envoyer({ t: 'ping' }))); m.on('error', () => {});
      m.on('message', (_, b) => entree(async () => {
        const x = await this.coffre.ouvrir(b); const avant = this.canal; this.adopter(tour, 'secours', envoyer, x);
        if (!avant && this.canal?.envoyer === envoyer) { for (const y of this.mqtts) if (y !== m) y.end(true); this.mqtts = [m]; }
      }));
    }
  }
  envoyer(m) { try { this.canal?.envoyer(m); } catch { /* repris par battre() */ } }
  fermer() { this.envoyer({ t: 'adieu' }); this.fini = true; clearInterval(this.pouls); document.removeEventListener('visibilitychange', this.reveil); setTimeout(() => this.nettoyer(), 200); }
}
