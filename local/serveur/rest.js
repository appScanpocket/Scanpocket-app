'use strict';
/* API REST compatible Firebase Realtime Database : GET / PUT / POST / PATCH / DELETE sur <chemin>.json, avec les regles de securite.
   Requetes prises en charge (ce que l'application utilise) : auth, orderBy, startAt, endAt, equalTo, limitToFirst, limitToLast, shallow, print=silent. */
const R = require('./regles');
const { normaliser } = require('./base');

function repondre(res, code, corps, entetes) {
  const txt = corps === undefined ? '' : JSON.stringify(corps);
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, entetes || {}));
  res.end(code === 204 ? undefined : txt);
}
function lireCorps(req, limite) {
  return new Promise((ok, ko) => {
    const morceaux = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limite) { ko(Object.assign(new Error('corps trop grand'), { http: 413 })); req.destroy(); } else morceaux.push(c); });
    req.on('end', () => ok(Buffer.concat(morceaux).toString('utf8')));
    req.on('error', ko);
  });
}
/* { ".sv": "timestamp" } -> heure du serveur ; renvoie une copie */
function valeursServeur(v, now) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => valeursServeur(x, now));
  if (Object.keys(v).length === 1 && v['.sv'] === 'timestamp') return now;
  const o = {}; Object.keys(v).forEach(k => { o[k] = valeursServeur(v[k], now); }); return o;
}
/* ordre des valeurs comme Firebase : absente < false < true < nombres < textes < objets */
function rang(v) { if (v === undefined || v === null) return 0; if (v === false) return 1; if (v === true) return 2; if (typeof v === 'number') return 3; if (typeof v === 'string') return 4; return 5; }
function comparer(a, b) { const ra = rang(a), rb = rang(b); if (ra !== rb) return ra - rb; if (ra === 3) return a - b; if (ra === 4) return a < b ? -1 : a > b ? 1 : 0; return 0; }
function unJson(txt) { if (txt === null || txt === undefined) return undefined; try { return JSON.parse(txt); } catch (e) { throw Object.assign(new Error('parametre invalide'), { http: 400 }); } }

/* orderBy / startAt / endAt / equalTo / limitToFirst / limitToLast appliques a un objet (sans controle d'index) */
function appliquerRequete(v, q) {
  const ob = unJson(q.get('orderBy'));
  if (ob === undefined || v === null || typeof v !== 'object') return v;
  const val = k => (ob === '$key' ? k : ob === '$value' ? v[k] : (v[k] !== null && typeof v[k] === 'object' ? R.marcher(v[k], ob.split('/')) : undefined));
  let cles = Object.keys(v).sort((a, b) => comparer(val(a), val(b)) || (a < b ? -1 : a > b ? 1 : 0));
  const dep = unJson(q.get('startAt')), fin = unJson(q.get('endAt')), egal = unJson(q.get('equalTo'));
  if (egal !== undefined) cles = cles.filter(k => comparer(val(k), egal) === 0);
  if (dep !== undefined) cles = cles.filter(k => comparer(val(k), dep) >= 0);
  if (fin !== undefined) cles = cles.filter(k => comparer(val(k), fin) <= 0);
  const lf = Number(q.get('limitToFirst')), ll = Number(q.get('limitToLast'));
  if (lf > 0) cles = cles.slice(0, lf);
  if (ll > 0) cles = cles.slice(-ll);
  const o = {}; cles.forEach(k => { o[k] = v[k]; }); return o;
}

/* deps : { base, regles, verifierJeton(token) -> { uid, token } | null, maintenant() } ; renvoie une fonction (req, res, url) -> true si la requete est traitee */
function creerRest(deps) {
  const maintenant = deps.maintenant || Date.now;
  return async function (req, res, url) {
    if (!/\.json$/.test(url.pathname)) return false;
    const chemin = decodeURIComponent(url.pathname.slice(1, -5)).split('/').filter(s => s !== '');
    if (deps.espaces && chemin.length && deps.espaces.indexOf(chemin[0]) < 0) return false; /* un autre fichier .json du site (manifeste...) : pas la base */
    const q = url.searchParams;
    const silencieux = q.get('print') === 'silent';
    try {
      const jeton = q.get('auth') || ((req.headers.authorization || '').replace(/^Bearer\s+/i, '') || null);
      let auth = null;
      if (jeton) { auth = deps.verifierJeton(jeton); if (!auth) return repondre(res, 401, { error: 'Auth token is invalid or expired' }), true; }
      const now = maintenant(), base = deps.base;

      if (req.method === 'OPTIONS') return res.writeHead(204, { Allow: 'GET, PUT, POST, PATCH, DELETE' }), res.end(), true;

      if (req.method === 'GET') {
        if (!R.peutLire(deps.regles, base.arbre, chemin, auth, now)) return repondre(res, 401, { error: 'Permission denied' }), true;
        let v = base.lire(chemin);
        if (q.get('shallow') === 'true') {
          if (v !== null && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k] = true; }); v = o; }
          return repondre(res, 200, v === undefined ? null : v), true;
        }
        const ob = unJson(q.get('orderBy'));
        if (ob !== undefined && v !== null && typeof v === 'object') {
          if (typeof ob !== 'string') return repondre(res, 400, { error: 'orderBy invalide' }), true;
          if (ob[0] !== '$' && !R.indexDeclare(deps.regles, chemin, ob)) {
            return repondre(res, 400, { error: 'Index not defined, add ".indexOn": "' + ob + '", for path "/' + chemin.join('/') + '", to the rules' }), true;
          }
          v = appliquerRequete(v, q);
        }
        return repondre(res, 200, v === undefined ? null : v), true;
      }

      if (['PUT', 'POST', 'PATCH', 'DELETE'].indexOf(req.method) < 0) return repondre(res, 405, { error: 'Method not allowed' }), true;
      /* ecritures : liste de { chemin, valeur } ; PATCH = une ecriture par cle (la cle peut etre un chemin relatif) */
      let corps, ecritures, reponse;
      if (req.method === 'DELETE') { ecritures = [{ chemin, valeur: undefined }]; reponse = null; }
      else {
        const brut = await lireCorps(req, 8 * 1024 * 1024);
        try { corps = valeursServeur(JSON.parse(brut), now); } catch (e) { return repondre(res, 400, { error: 'JSON invalide' }), true; }
        if (req.method === 'PUT') { ecritures = [{ chemin, valeur: corps }]; reponse = corps; }
        else if (req.method === 'POST') {
          const cle = idPousse(now); ecritures = [{ chemin: chemin.concat(cle), valeur: corps }]; reponse = { name: cle };
        } else {
          if (corps === null || typeof corps !== 'object' || Array.isArray(corps)) return repondre(res, 400, { error: 'PATCH attend un objet' }), true;
          ecritures = Object.keys(corps).map(k => ({ chemin: chemin.concat(k.split('/').filter(s => s !== '')), valeur: corps[k] }));
          reponse = corps;
        }
      }
      ecritures.forEach(e => { e.valeur = normaliser(e.valeur); });
      for (const e of ecritures) {
        if (!e.chemin.length) return repondre(res, 401, { error: 'Permission denied' }, { 'X-Refus': 'racine' }), true;
        const refus = R.verifierEcriture(deps.regles, base.arbre, e.chemin, e.valeur, auth, now);
        if (refus) return repondre(res, 401, { error: 'Permission denied' }, { 'X-Refus': encodeURIComponent(refus) }), true;
      }
      base.ecrire(ecritures);
      if (deps.apresEcriture) deps.apresEcriture(ecritures);
      return silencieux ? repondre(res, 204) : repondre(res, 200, reponse), true;
    } catch (e) {
      if (e && e.http) return repondre(res, e.http, { error: e.message }), true;
      console.error('REST', e);
      return repondre(res, 500, { error: 'Erreur interne' }), true;
    }
  };
}
let dernierPousse = 0, compteur = 0;
const ALPHA = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
function idPousse(now) {
  if (now === dernierPousse) compteur++; else { dernierPousse = now; compteur = 0; }
  let t = '', n = now; for (let i = 0; i < 8; i++) { t = ALPHA[n % 64] + t; n = Math.floor(n / 64); }
  let c = ''; let k = compteur; for (let i = 0; i < 4; i++) { c = ALPHA[k % 64] + c; k = Math.floor(k / 64); }
  return t + c + require('crypto').randomBytes(3).toString('hex');
}
module.exports = { creerRest, appliquerRequete };
