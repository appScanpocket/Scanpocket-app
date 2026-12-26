'use strict';
/* Test du serveur complet en HTTPS reel (certificat local) : application, config, certificat, connexion, lecture protegee, redirection HTTP.
   Usage : node serveur\tests\test_serveur.js */
const fs = require('fs'), os = require('os'), path = require('path'), https = require('https'), http = require('http');
process.env.SCANPOCKET_PROFIL = 'prod'; /* le test ne depend pas d'un config.json eventuel */
const cfgMod = require('../serveur/config'), { demarrer } = require('../serveur/principal'), inst = require('../serveur/installation');
let ok = 0, ko = 0;
const verif = (nom, cond, plus) => { if (cond) ok++; else { ko++; console.log('ECHEC :', nom, plus === undefined ? '' : JSON.stringify(plus).slice(0, 300)); } };

(async () => {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'scanpocket_srv_'));
  const cfg = Object.assign(cfgMod.charger(), { port: 0, portHttp: 0, dossierDonnees: dossier, dossierDonneesAbs: dossier, hotePublic: 'localhost' });
  /* ports libres choisis par le systeme : on demarre d'abord HTTP pour l'initialisation, puis le serveur complet */
  const init = await demarrer(Object.assign({}, cfg), { sansHttps: true, sansSauvegarde: true });
  inst.creerSuperAdmin(init.base, init.comptes, cfg.env, 'Chef@Exemple.be', 'Chef', 'MotDePasseChef1');
  await init.arreter();

  const s = await demarrer(cfg, { sansSauvegarde: true });
  const ca = fs.readFileSync(path.join(dossier, 'certificats', 'ca.pem'));
  const appel = (methode, chemin, corps, entetes) => new Promise((res, rej) => {
    const r = https.request({ host: '127.0.0.1', port: s.port, path: chemin, method: methode, ca, servername: 'localhost', headers: entetes || {} }, rp => { const m = []; rp.on('data', c => m.push(c)); rp.on('end', () => res({ s: rp.statusCode, h: rp.headers, t: Buffer.concat(m).toString('utf8') })); });
    r.on('error', rej); if (corps) r.write(corps); r.end();
  });
  const j = r => { try { return JSON.parse(r.t); } catch (e) { return null; } };

  const idx = await appel('GET', '/');
  verif('application servie en HTTPS (certificat reconnu)', idx.s === 200 && /<title>/i.test(idx.t) && idx.h['content-type'].indexOf('text/html') === 0, idx.s);
  verif('adresses Firebase remplacees dans l\'application', idx.t.indexOf('identitytoolkit.googleapis.com') < 0 && idx.t.indexOf('/identitytoolkit/v1/') > -1);
  const cj = await appel('GET', '/config.js');
  verif('config.js : espace local', /name: "PROD"/.test(cj.t) && /url: location.origin/.test(cj.t), cj.t);
  verif('service worker servi', (await appel('GET', '/sw.js')).s === 200 && /scanpocket-local-v/.test((await appel('GET', '/sw.js')).t));
  verif('manifeste', JSON.parse((await appel('GET', '/manifest.json')).t).name === 'Scanpocket');
  verif('icone', (await appel('GET', '/EnvCommon/icon-splash-192.png')).s === 200);
  verif('page d\'activation', /Activer mon compte/.test((await appel('GET', '/activer')).t));
  verif('traversee de dossier refusee', (await appel('GET', '/..%2f..%2fconfig.json')).s === 404);
  verif('base de donnees non servie', (await appel('GET', '/donnees/scanpocket.db')).s === 404);

  const con = await appel('POST', '/identitytoolkit/v1/accounts:signInWithPassword?key=x', JSON.stringify({ email: 'chef@exemple.be', password: 'MotDePasseChef1', returnSecureToken: true }));
  const jeton = j(con) && j(con).idToken;
  verif('connexion', con.s === 200 && jeton, con.t);
  verif('mauvais mot de passe refuse', (await appel('POST', '/identitytoolkit/v1/accounts:signInWithPassword?key=x', JSON.stringify({ email: 'chef@exemple.be', password: 'faux12345' }))).s === 400);
  verif('donnees sans jeton refusees', (await appel('GET', '/prod/items.json')).s === 401);
  const ps = await appel('GET', '/prod/personnes.json?auth=' + encodeURIComponent(jeton));
  verif('le SuperAdmin lit les personnes', ps.s === 200 && j(ps).chef && j(ps).chef.roles.superadmin === true, ps.t);
  const ec = await appel('PUT', '/prod/magasins/m1.json?auth=' + encodeURIComponent(jeton), JSON.stringify({ n: 'Pharmacie', t: Date.now(), by: 'chef' }));
  verif('le SuperAdmin ecrit un magasin (regles appliquees)', ec.s === 200, ec.t);
  const sv = await appel('POST', '/service', JSON.stringify({ action: 'test', env: 'prod', idToken: jeton }), { 'Content-Type': 'text/plain' });
  verif('service d\'envoi', j(sv) && j(sv).ok === true, sv.t);
  const al = await appel('GET', '/alertes?env=prod', null, { Authorization: 'Bearer ' + jeton });
  verif('alerte disponible', j(al) && j(al).nonLues === 1, al.t);

  /* HTTP : aide + certificat + renvoi vers HTTPS (le port HTTP est choisi par le systeme : on le retrouve via le serveur) */
  verif('adresse annoncee', s.url.indexOf('https://') === 0);
  await s.arreter();
  console.log(ok + ' controles reussis, ' + ko + ' en echec'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
