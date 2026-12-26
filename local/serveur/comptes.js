'use strict';
/* Comptes de connexion locaux : remplace Firebase Authentication (identitytoolkit et securetoken), dans le meme fichier SQLite que les donnees.
   - connexion e-mail + mot de passe, jeton d'identite (JWT HS256, 1 h) et jeton de renouvellement, au format que l'application lit deja ;
   - AUCUN e-mail : le lien « choisir mon mot de passe » est remplace par un CODE D'ACTIVATION a usage unique, remis par un administrateur (liste des codes en attente) ;
   - mots de passe gardes sous forme d'empreinte scrypt ; essais de connexion limites. */
const crypto = require('crypto');

const DUREE_JETON = 3600;                 /* secondes */
const DUREE_CODE = 72 * 3600 * 1000;      /* un code d'activation vaut 72 h */
const DUREE_RENOUV = 180 * 24 * 3600 * 1000; /* un jeton de renouvellement inutilise 180 jours expire */
const ESSAIS_MAX = 8, BLOCAGE = 5 * 60 * 1000;
const ALPHABET_CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; /* sans 0/O, 1/I/L */

const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deb64u = s => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const normaliser = e => String(e == null ? '' : e).trim().toLowerCase();
function erreur(message, http) { return Object.assign(new Error(message), { http: http || 400 }); }

class Comptes {
  constructor(db, opts) {
    this.db = db; this.opts = opts || {}; this.maintenant = this.opts.maintenant || Date.now; this.echecs = new Map();
    db.exec(`CREATE TABLE IF NOT EXISTS comptes (email TEXT PRIMARY KEY, uid TEXT NOT NULL UNIQUE, sel TEXT NOT NULL, hash TEXT NOT NULL, verifie INTEGER NOT NULL DEFAULT 0, desactive INTEGER NOT NULL DEFAULT 0, cree INTEGER NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS renouvellements (empreinte TEXT PRIMARY KEY, email TEXT NOT NULL, dernier INTEGER NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS codes_activation (email TEXT PRIMARY KEY, code TEXT NOT NULL, expire INTEGER NOT NULL, essais INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS reglages_serveur (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL) WITHOUT ROWID;`);
    let s = db.prepare("SELECT valeur FROM reglages_serveur WHERE cle = 'secret_jeton'").get();
    if (!s) { const v = crypto.randomBytes(48).toString('base64'); db.prepare("INSERT INTO reglages_serveur (cle, valeur) VALUES ('secret_jeton', ?)").run(v); s = { valeur: v }; }
    this.secret = Buffer.from(s.valeur, 'base64');
    this.q = {
      compte: db.prepare('SELECT * FROM comptes WHERE email = ?'),
      parUid: db.prepare('SELECT * FROM comptes WHERE uid = ?'),
      creer: db.prepare('INSERT INTO comptes (email, uid, sel, hash, verifie, desactive, cree) VALUES (?, ?, ?, ?, ?, 0, ?)'),
      majMdp: db.prepare('UPDATE comptes SET sel = ?, hash = ?, verifie = 1 WHERE email = ?'),
      suppr: db.prepare('DELETE FROM comptes WHERE email = ?'),
      supprRenouv: db.prepare('DELETE FROM renouvellements WHERE email = ?'),
      supprCode: db.prepare('DELETE FROM codes_activation WHERE email = ?'),
      insRenouv: db.prepare('INSERT OR REPLACE INTO renouvellements (empreinte, email, dernier) VALUES (?, ?, ?)'),
      renouv: db.prepare('SELECT * FROM renouvellements WHERE empreinte = ?'),
      code: db.prepare('SELECT * FROM codes_activation WHERE email = ?'),
      insCode: db.prepare('INSERT OR REPLACE INTO codes_activation (email, code, expire, essais) VALUES (?, ?, ?, 0)'),
      essaiCode: db.prepare('UPDATE codes_activation SET essais = essais + 1 WHERE email = ?'),
      codes: db.prepare('SELECT email, code, expire FROM codes_activation ORDER BY expire DESC'),
      desactiver: db.prepare('UPDATE comptes SET desactive = ? WHERE email = ?')
    };
  }
  /* ----- mots de passe ----- */
  empreinte(mdp, sel) { return crypto.scryptSync(String(mdp), sel, 32).toString('hex'); }
  verifierMdp(compte, mdp) {
    const a = Buffer.from(this.empreinte(mdp, compte.sel), 'hex'), b = Buffer.from(compte.hash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  controlerMdp(mdp) { if (typeof mdp !== 'string' || mdp.length < 8) throw erreur('WEAK_PASSWORD : 8 caracteres au moins'); }
  /* ----- jetons ----- */
  signer(payload) {
    const e = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), c = b64u(JSON.stringify(payload));
    return e + '.' + c + '.' + b64u(crypto.createHmac('sha256', this.secret).update(e + '.' + c).digest());
  }
  /* renvoie { uid, token: { email, email_verified } } ou null (signature, expiration, compte absent ou desactive) */
  verifierJeton(jeton) {
    try {
      const p = String(jeton).split('.'); if (p.length !== 3) return null;
      const att = crypto.createHmac('sha256', this.secret).update(p[0] + '.' + p[1]).digest(), recu = deb64u(p[2]);
      if (att.length !== recu.length || !crypto.timingSafeEqual(att, recu)) return null;
      const c = JSON.parse(deb64u(p[1]).toString('utf8'));
      if (!c.exp || c.exp * 1000 < this.maintenant()) return null;
      const compte = this.q.compte.get(c.email); if (!compte || compte.desactive || compte.uid !== c.sub) return null;
      return { uid: c.sub, token: { email: c.email, email_verified: !!compte.verifie } };
    } catch (e) { return null; }
  }
  jetonIdentite(compte) {
    const t = Math.floor(this.maintenant() / 1000);
    return this.signer({ iss: 'scanpocket-local', aud: 'scanpocket', sub: compte.uid, email: compte.email, email_verified: !!compte.verifie, iat: t, auth_time: t, exp: t + DUREE_JETON });
  }
  nouveauRenouvellement(email) {
    const r = crypto.randomBytes(32).toString('base64url');
    this.q.insRenouv.run(sha(r), email, this.maintenant()); return r;
  }
  /* ----- operations (utilisees par l'API et par le service) ----- */
  creer(email, mdp, verifie) {
    email = normaliser(email); if (!email || email.indexOf('@') < 1) throw erreur('INVALID_EMAIL');
    if (this.q.compte.get(email)) throw erreur('EMAIL_EXISTS');
    this.controlerMdp(mdp);
    const sel = crypto.randomBytes(16).toString('hex'), uid = crypto.randomBytes(14).toString('base64url');
    this.q.creer.run(email, uid, sel, this.empreinte(mdp, sel), verifie ? 1 : 0, this.maintenant());
    return this.q.compte.get(email);
  }
  existe(email) { return !!this.q.compte.get(normaliser(email)); }
  definirMotDePasse(email, mdp) {
    email = normaliser(email); if (!this.q.compte.get(email)) throw erreur('EMAIL_NOT_FOUND');
    this.controlerMdp(mdp);
    const sel = crypto.randomBytes(16).toString('hex'); this.q.majMdp.run(sel, this.empreinte(mdp, sel), email);
    this.q.supprRenouv.run(email); /* un nouveau mot de passe deconnecte les anciens appareils */
  }
  supprimer(email) { email = normaliser(email); this.q.supprRenouv.run(email); this.q.supprCode.run(email); this.q.suppr.run(email); }
  desactiver(email, oui) { this.q.desactiver.run(oui ? 1 : 0, normaliser(email)); }
  seConnecter(email, mdp) {
    email = normaliser(email); const maintenant = this.maintenant(), e = this.echecs.get(email);
    if (e && e.jusqua > maintenant) throw erreur('TOO_MANY_ATTEMPTS_TRY_LATER');
    const c = this.q.compte.get(email);
    if (!c || !this.verifierMdp(c, mdp)) {
      const n = (e && e.dernier > maintenant - BLOCAGE ? e.n : 0) + 1; this.echecs.set(email, { n, dernier: maintenant, jusqua: n >= ESSAIS_MAX ? maintenant + BLOCAGE : 0 });
      throw erreur('INVALID_LOGIN_CREDENTIALS');
    }
    this.echecs.delete(email);
    if (c.desactive) throw erreur('USER_DISABLED');
    return { idToken: this.jetonIdentite(c), email: c.email, refreshToken: this.nouveauRenouvellement(c.email), expiresIn: String(DUREE_JETON), localId: c.uid };
  }
  renouveler(refresh) {
    const r = this.q.renouv.get(sha(String(refresh)));
    if (!r) throw erreur('INVALID_REFRESH_TOKEN');
    if (r.dernier + DUREE_RENOUV < this.maintenant()) throw erreur('TOKEN_EXPIRED');
    const c = this.q.compte.get(r.email); if (!c) throw erreur('USER_NOT_FOUND');
    if (c.desactive) throw erreur('USER_DISABLED');
    this.q.insRenouv.run(r.empreinte, r.email, this.maintenant());
    return { id_token: this.jetonIdentite(c), refresh_token: String(refresh), expires_in: String(DUREE_JETON), user_id: c.uid };
  }
  /* ----- codes d'activation (a la place du lien envoye par e-mail) ----- */
  demanderCode(email) {
    email = normaliser(email); if (!this.q.compte.get(email)) throw erreur('EMAIL_NOT_FOUND');
    let code = ''; const o = crypto.randomBytes(10);
    for (let i = 0; i < 10; i++) code += ALPHABET_CODE[o[i] % ALPHABET_CODE.length];
    this.q.insCode.run(email, code, this.maintenant() + DUREE_CODE);
    return code;
  }
  /* codes en attente (pour l'administrateur) : [{ email, code, expire }] sans les codes echus */
  codesEnAttente() { const t = this.maintenant(); return this.q.codes.all().filter(c => c.expire > t).map(c => ({ email: c.email, code: c.code.slice(0, 5) + '-' + c.code.slice(5), expire: c.expire })); }
  activer(email, code, mdp) {
    email = normaliser(email); const c = this.q.code.get(email);
    if (!c || c.expire < this.maintenant()) throw erreur('Code inconnu ou expire : demandez un nouveau code a un administrateur');
    if (c.essais >= 5) { this.q.supprCode.run(email); throw erreur('Trop d\'essais : demandez un nouveau code a un administrateur'); }
    const saisi = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (saisi.length !== c.code.length || !crypto.timingSafeEqual(Buffer.from(saisi), Buffer.from(c.code))) { this.q.essaiCode.run(email); throw erreur('Code incorrect'); }
    this.definirMotDePasse(email, mdp); this.q.supprCode.run(email); /* l'activation verifie l'adresse (comme le lien de Firebase) */
  }
}

/* ---------- API HTTP : memes adresses et memes reponses que Firebase Authentication ---------- */
function lireCorps(req) {
  return new Promise((ok, ko) => { const m = []; let n = 0; req.on('data', c => { n += c.length; if (n > 65536) { ko(erreur('corps trop grand', 413)); req.destroy(); } else m.push(c); }); req.on('end', () => ok(Buffer.concat(m).toString('utf8'))); req.on('error', ko); });
}
function json(res, code, o) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); }
const echec = (res, e) => json(res, e.http || 400, { error: { code: e.http || 400, message: String(e.message).split(' :')[0] === e.message && !/^[A-Z_]+$/.test(e.message) ? e.message : String(e.message).split(' :')[0], detail: e.message } });

function creerAuthHttp(comptes) {
  return async function (req, res, url) {
    const p = url.pathname;
    const idt = /^\/identitytoolkit\/v1\/accounts:(signInWithPassword|signUp|sendOobCode)$/.exec(p);
    if (!idt && p !== '/securetoken/v1/token' && p !== '/activation') return false;
    if (req.method !== 'POST') return json(res, 405, { error: { code: 405, message: 'METHOD_NOT_ALLOWED' } }), true;
    try {
      const brut = await lireCorps(req);
      if (p === '/securetoken/v1/token') {
        const f = new URLSearchParams(brut);
        if (f.get('grant_type') !== 'refresh_token') throw erreur('INVALID_GRANT_TYPE');
        return json(res, 200, comptes.renouveler(f.get('refresh_token'))), true;
      }
      let c; try { c = JSON.parse(brut || '{}'); } catch (e) { throw erreur('INVALID_JSON'); }
      if (p === '/activation') { comptes.activer(c.email, c.code, c.motDePasse); return json(res, 200, { ok: true }), true; }
      switch (idt[1]) {
        case 'signInWithPassword': return json(res, 200, comptes.seConnecter(c.email, c.password)), true;
        case 'signUp': { const compte = comptes.creer(c.email, c.password, false); return json(res, 200, { email: compte.email, localId: compte.uid }), true; }
        case 'sendOobCode':
          if (c.requestType !== 'PASSWORD_RESET') throw erreur('INVALID_REQ_TYPE');
          comptes.demanderCode(c.email); /* le code n'est PAS renvoye : il est donne par un administrateur */
          return json(res, 200, { email: normaliser(c.email) }), true;
      }
    } catch (e) { if (!e.http) console.error('AUTH', e); echec(res, e.http ? e : erreur('INTERNAL', 500)); return true; }
  };
}
module.exports = { Comptes, creerAuthHttp, normaliserAdresse: normaliser };
