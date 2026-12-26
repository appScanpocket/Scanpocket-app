'use strict';
/* Service d'envoi et d'administration (remplace Google Apps Script) : service\Code.gs est execute TEL QUEL dans Node (module vm).
   Seuls les services Google qu'il appelle sont remplaces par de petits equivalents locaux (ci-dessous) : la logique (notify, envois planifies, restauration, nettoyage, comptes)
   reste celle de Code.gs, qui est la seule source. Contrat : doc\CONTRAT_APPLI_CODEGS.md.
   Differences voulues : les e-mails deviennent des ALERTES gardees pour chaque personne (table alertes) ; le declencheur horaire est un minuteur du serveur ;
   le jeton est verifie localement (comptes.js) ; la suppression d'un compte de connexion agit sur les comptes locaux. */
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), crypto = require('crypto');
const { appliquerRequete } = require('./rest');

/* ---------- petits utilitaires ---------- */
function formatDate(date, tz, fmt) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
  const p = {}; f.formatToParts(date).forEach(x => { p[x.type] = x.value; });
  const iso = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  const val = { yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second, M: String(Number(p.month)), d: String(Number(p.day)), u: String(iso) };
  return String(fmt).replace(/yyyy|MM|dd|HH|mm|ss|M|d|u/g, t => val[t]);
}
/* lecture d'une archive ZIP (methodes 0 et 8) : [{ nom, donnees: Buffer }] */
function lireZip(buf) {
  let fin = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('archive zip invalide');
  const n = buf.readUInt16LE(fin + 10); let p = buf.readUInt32LE(fin + 16); const sortie = [];
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('archive zip invalide');
    const meth = buf.readUInt16LE(p + 10), taille = buf.readUInt32LE(p + 20), lg = buf.readUInt16LE(p + 28), ex = buf.readUInt16LE(p + 30), co = buf.readUInt16LE(p + 32), loc = buf.readUInt32LE(p + 42);
    const nom = buf.toString('utf8', p + 46, p + 46 + lg); p += 46 + lg + ex + co;
    const debut = loc + 30 + buf.readUInt16LE(loc + 26) + buf.readUInt16LE(loc + 28), brut = buf.subarray(debut, debut + taille);
    if (meth !== 0 && meth !== 8) throw new Error('methode de compression zip non geree');
    if (!/\/$/.test(nom)) sortie.push({ nom, donnees: meth === 8 ? zlib.inflateRawSync(brut) : brut });
  }
  return sortie;
}
const octets = b => Array.from(b, x => (x > 127 ? x - 256 : x)); /* comme Google : octets signes */
const enBuffer = a => (Buffer.isBuffer(a) ? a : Buffer.from(Array.from(a, x => x & 255)));

/* ---------- le service ---------- */
/* opts : { base, comptes, origine() -> 'https://hote:port', dossierCode (chemin de Code.gs), maintenant? } */
function creerService(opts) {
  const { base, comptes } = opts, db = base.db;
  const codeGs = require('./ton.js').appliquer(fs.readFileSync(opts.dossierCode || path.join(__dirname, '..', '..', 'service', 'Code.gs'), 'utf8')).texte;
  db.exec(`CREATE TABLE IF NOT EXISTS alertes (id INTEGER PRIMARY KEY AUTOINCREMENT, env TEXT NOT NULL, code TEXT NOT NULL, t INTEGER NOT NULL, sujet TEXT NOT NULL, texte TEXT NOT NULL, html TEXT NOT NULL, lu INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS alertes_code ON alertes (env, code, t);`);
  const qProp = { lire: db.prepare('SELECT valeur FROM reglages_serveur WHERE cle = ?'), ecrire: db.prepare('INSERT OR REPLACE INTO reglages_serveur (cle, valeur) VALUES (?, ?)'), suppr: db.prepare('DELETE FROM reglages_serveur WHERE cle = ?') };
  const qAl = {
    ins: db.prepare('INSERT INTO alertes (env, code, t, sujet, texte, html) VALUES (?, ?, ?, ?, ?, ?)'),
    liste: db.prepare('SELECT id, t, sujet, texte, html, lu FROM alertes WHERE env = ? AND code = ? ORDER BY t DESC LIMIT ?'),
    nonLues: db.prepare('SELECT COUNT(*) AS n FROM alertes WHERE env = ? AND code = ? AND lu = 0'),
    lue: db.prepare('UPDATE alertes SET lu = 1 WHERE env = ? AND code = ? AND id = ?'),
    toutesLues: db.prepare('UPDATE alertes SET lu = 1 WHERE env = ? AND code = ?'),
    purge: db.prepare('DELETE FROM alertes WHERE t < ?')
  };
  let envCourant = null, minuteur = null;

  /* --- acces a la base avec les droits du serveur (les regles ne s'appliquent pas, comme pour le script Google) --- */
  function db_(methode, chemin, corps) {
    const [p, requete] = String(chemin).split('?'); const q = new URLSearchParams(requete || '');
    const seg = p.replace(/\.json$/, '').split('/').filter(s => s !== '').map(decodeURIComponent);
    if (!seg.length) throw new Error('base 400 : chemin vide');
    const m = String(methode).toLowerCase();
    if (m === 'get') {
      let v = base.lire(seg); if (v === undefined) return null;
      if (q.get('shallow') === 'true') { if (v !== null && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k] = true; }); v = o; } return v; }
      return appliquerRequete(v, q);
    }
    if (m === 'put') { base.ecrire([{ chemin: seg, valeur: corps }]); return corps; }
    if (m === 'patch') { base.ecrire(Object.keys(corps).map(k => ({ chemin: seg.concat(k.split('/').filter(s => s !== '')), valeur: corps[k] }))); return corps; }
    if (m === 'delete') { base.ecrire([{ chemin: seg, valeur: undefined }]); return null; }
    throw new Error('base 405 : methode ' + methode);
  }

  /* --- alertes a la place des e-mails : l'adresse du destinataire est retrouvee dans personnes/<code>/cle --- */
  function codeDeAdresse(adresse) {
    const cle = String(adresse).trim().toLowerCase().replace(/\./g, ','), envs = envCourant ? [envCourant] : ['prod', 'test', 'dev'];
    for (const env of envs) {
      const code = base.lire([env, 'acces', cle]);
      if (typeof code === 'string') { const f = base.lire([env, 'personnes', code]); if (f && f.etat === 'actif') return { env, code }; }
    }
    return null;
  }
  const MailApp = {
    getRemainingDailyQuota: () => 100000,
    sendEmail(o) {
      const d = codeDeAdresse(o.to); if (!d) throw new Error('destinataire inconnu');
      qAl.ins.run(d.env, d.code, Date.now(), String(o.subject || ''), String(o.body || ''), String(o.htmlBody || ''));
      qAl.purge.run(Date.now() - 90 * 86400000);
    }
  };

  /* --- declencheur horaire : un minuteur du serveur --- */
  let declencheurs = (() => { const r = qProp.lire.get('declencheurs'); try { return r ? JSON.parse(r.valeur) : []; } catch (e) { return []; } })();
  function replanifier() {
    if (minuteur) clearInterval(minuteur); minuteur = null;
    qProp.ecrire.run('declencheurs', JSON.stringify(declencheurs));
    if (declencheurs.length && contexte) {
      minuteur = setInterval(() => { try { envCourant = null; contexte.runSchedules(); } catch (e) { console.error('planification', e.message); } }, declencheurs[0].minutes * 60000);
      if (minuteur.unref) minuteur.unref();
    }
  }
  const ScriptApp = {
    getOAuthToken: () => 'local',
    getProjectTriggers: () => declencheurs.map(d => ({ id: d.id, getHandlerFunction: () => d.fn })),
    deleteTrigger(t) { declencheurs = declencheurs.filter(d => d.id !== t.id); replanifier(); },
    newTrigger(fn) {
      const b = { timeBased: () => b, everyHours: n => { b.min = n * 60; return b; }, everyMinutes: n => { b.min = n; return b; }, create() { declencheurs.push({ id: crypto.randomBytes(6).toString('hex'), fn, minutes: b.min }); replanifier(); } };
      return b;
    }
  };
  const PropertiesService = { getScriptProperties: () => ({
    getProperty: k => { const r = qProp.lire.get('prop:' + k); return r ? r.valeur : null; },
    setProperty: (k, v) => { qProp.ecrire.run('prop:' + k, String(v)); },
    deleteProperty: k => { qProp.suppr.run('prop:' + k); }
  }) };
  const memoire = new Map();
  const CacheService = { getScriptCache: () => ({
    get: k => { const e = memoire.get(k); if (!e) return null; if (e.exp < Date.now()) { memoire.delete(k); return null; } return e.v; },
    put: (k, v, s) => { memoire.set(k, { v, exp: Date.now() + (s || 600) * 1000 }); }
  }) };
  const Utilities = {
    formatDate, DigestAlgorithm: { SHA_256: 'sha256' },
    computeDigest: (alg, s) => octets(crypto.createHash(alg).update(typeof s === 'string' ? s : enBuffer(s)).digest()),
    base64EncodeWebSafe: b => enBuffer(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64Decode: s => octets(Buffer.from(String(s), 'base64')),
    newBlob: (donnees, type, nom) => ({ donnees: enBuffer(donnees), nom, type }),
    unzip: blob => lireZip(blob.donnees).map(f => ({ getName: () => f.nom, getDataAsString: () => f.donnees.toString('utf8') }))
  };
  const ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType() { return this; }, getContent: () => t }) };
  /* appels vers Google : seuls ceux de la suppression de compte et du diagnostic ont un sens en local */
  const reponse = (code, o) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(o) });
  const UrlFetchApp = { fetch(url, o) {
    const corps = () => { try { return JSON.parse((o && o.payload) || '{}'); } catch (e) { return {}; } };
    if (/\/accounts:lookup$/.test(url)) { const e = (corps().email || [])[0]; return reponse(200, comptes.existe(e) ? { users: [{ localId: comptes.q.compte.get(String(e).trim().toLowerCase()).uid }] } : {}); }
    if (/\/accounts:delete$/.test(url)) { const c = comptes.q.parUid.get(corps().localId); if (c) comptes.supprimer(c.email); return reponse(200, {}); }
    if (/tokeninfo$/.test(url)) return reponse(200, { scope: 'https://www.googleapis.com/auth/local', expires_in: 3600 });
    if (/_controle_droits\.json$/.test(url)) return reponse(200, null);
    return reponse(404, { error: { message: 'appel externe non disponible en local' } });
  } };

  /* --- execution de Code.gs --- */
  const contexte = vm.createContext({ console, Date, Math, JSON, db_Externe: null, MailApp, ScriptApp, PropertiesService, CacheService, Utilities, ContentService, UrlFetchApp });
  vm.runInContext(codeGs, contexte, { filename: 'Code.gs' });
  /* remplacements : acces a la base et verification du jeton (les autres fonctions de Code.gs restent intactes) */
  contexte.db_ = db_;
  contexte.verifierJeton_ = idToken => {
    const v = comptes.verifierJeton(idToken);
    if (!v) return { erreur: 'jeton invalide' };
    if (!v.token.email_verified) return { erreur: 'adresse e-mail non verifiee' };
    return { email: String(v.token.email).trim().toLowerCase() };
  };
  PropertiesService.getScriptProperties().setProperty('SITE', opts.origine() + '/');
  replanifier();

  /* --- actions propres au serveur local (codes d'activation) ; l'adresse n'est jamais renvoyee, seulement le code et le nom de la personne --- */
  function actionLocale(req, ctx) {
    if (req.action === 'codes_activation') {
      if (!contexte.estAdmin_(ctx) && !contexte.aRole_(ctx, 'securityofficer')) return { ok: false, error: 'droits insuffisants (admin requis)' };
      const tous = base.lire([ctx.env, 'personnes']) || {}, parCle = {}; Object.keys(tous).forEach(c => { if (tous[c] && tous[c].cle) parCle[tous[c].cle] = { code: c, nom: tous[c].nom }; });
      return { ok: true, codes: comptes.codesEnAttente().map(c => { const f = parCle[c.email.replace(/\./g, ',')]; return f ? { personne: f.code, nom: f.nom, code: c.code, expire: c.expire } : null; }).filter(Boolean) };
    }
    if (req.action === 'nouveau_code') { /* { cle } : l'administrateur genere un code pour une personne (compte cree si besoin) */
      if (!contexte.estAdmin_(ctx) && !contexte.aRole_(ctx, 'securityofficer')) return { ok: false, error: 'droits insuffisants (admin requis)' };
      const cle = String(req.cle || ''); if (!/^[a-z0-9@,_+-]{1,768}$/.test(cle)) return { ok: false, error: 'cle invalide' };
      const f = Object.values(base.lire([ctx.env, 'personnes']) || {}).find(x => x && x.cle === cle); if (!f) return { ok: false, error: 'personne introuvable' };
      const adr = cle.replace(/,/g, '.');
      if (!comptes.existe(adr)) comptes.creer(adr, crypto.randomBytes(24).toString('base64') + 'aA1!', false);
      const code = comptes.demanderCode(adr);
      return { ok: true, code: code.slice(0, 5) + '-' + code.slice(5), expire: Date.now() + 72 * 3600 * 1000 };
    }
    return null;
  }

  /* --- HTTP --- */
  function lireCorps(req, limite) {
    return new Promise((ok, ko) => { const m = []; let n = 0; req.on('data', c => { n += c.length; if (n > limite) { ko(Object.assign(new Error('requete trop grande'), { http: 413 })); req.destroy(); } else m.push(c); }); req.on('end', () => ok(Buffer.concat(m).toString('utf8'))); req.on('error', ko); });
  }
  const repondre = (res, code, txt) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(typeof txt === 'string' ? txt : JSON.stringify(txt)); };
  function identite(req, url, env) {
    const jeton = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || url.searchParams.get('auth') || '';
    envCourant = env; return contexte.identifier_(env, jeton);
  }

  const traiter = async function (req, res, url) {
    const p = url.pathname;
    if (p === '/service' || /^\/macros\/s\/[^/]+\/exec$/.test(p)) {
      if (req.method === 'GET') return repondre(res, 200, contexte.doGet().getContent()), true;
      if (req.method !== 'POST') return repondre(res, 405, { ok: false, error: 'methode non permise' }), true;
      try {
        const brut = await lireCorps(req, 50 * 1024 * 1024);
        let r; try { r = JSON.parse(brut); } catch (e) { r = null; }
        if (r && typeof r === 'object' && ['codes_activation', 'nouveau_code'].indexOf(r.action) > -1) {
          if (!contexte.envOk_(r.env)) return repondre(res, 200, { ok: false, error: 'environnement inconnu' }), true;
          const ctx = identite(req, { searchParams: new URLSearchParams({ auth: String(r.idToken || '') }) }, r.env);
          return repondre(res, 200, ctx.erreur ? { ok: false, error: ctx.erreur } : actionLocale(r, ctx)), true;
        }
        envCourant = r && contexte.envOk_(r.env) ? r.env : null;
        return repondre(res, 200, contexte.doPost({ postData: { contents: brut } }).getContent()), true;
      } catch (e) { return repondre(res, e.http || 500, { ok: false, error: e.http ? e.message : 'erreur interne' }), true; }
    }
    /* alertes de la personne connectee : GET /alertes?env=prod  ;  POST /alertes/lues { env, ids?: [..] } (sans ids : toutes) */
    if (p === '/alertes' || p === '/alertes/lues') {
      try {
        const env = url.searchParams.get('env') || ''; let corps = {};
        if (req.method === 'POST') { try { corps = JSON.parse(await lireCorps(req, 65536) || '{}'); } catch (e) { corps = {}; } }
        const e2 = req.method === 'POST' ? String(corps.env || '') : env;
        if (!contexte.envOk_(e2)) return repondre(res, 400, { ok: false, error: 'environnement inconnu' }), true;
        const ctx = identite(req, url, e2);
        if (ctx.erreur) return repondre(res, 401, { ok: false, error: ctx.erreur }), true;
        if (p === '/alertes' && req.method === 'GET') return repondre(res, 200, { ok: true, nonLues: qAl.nonLues.get(e2, ctx.code).n, alertes: qAl.liste.all(e2, ctx.code, 100).map(a => ({ id: a.id, t: a.t, sujet: a.sujet, texte: a.texte, html: a.html, lu: !!a.lu })) }), true;
        if (p === '/alertes/lues' && req.method === 'POST') { if (Array.isArray(corps.ids)) corps.ids.forEach(i => qAl.lue.run(e2, ctx.code, Number(i))); else qAl.toutesLues.run(e2, ctx.code); return repondre(res, 200, { ok: true, nonLues: qAl.nonLues.get(e2, ctx.code).n }), true; }
        return repondre(res, 405, { ok: false, error: 'methode non permise' }), true;
      } catch (e) { return repondre(res, 500, { ok: false, error: 'erreur interne' }), true; }
    }
    return false;
  };
  return { traiter, contexte, db_, arreter() { if (minuteur) clearInterval(minuteur); } };
}
module.exports = { creerService, lireZip, formatDate };
