'use strict';
/* Serveur local Scanpocket : HTTPS (application, API de donnees, comptes, service), HTTP (aide et certificat), sauvegardes datees. */
const fs = require('fs'), path = require('path'), http = require('http'), https = require('https'), os = require('os');
const R = require('./regles'), { Base } = require('./base'), { Comptes, creerAuthHttp } = require('./comptes');
const { creerRest } = require('./rest'), { creerService } = require('./service'), { creerStatique } = require('./statique');
const cfgMod = require('./config'), certs = require('./certs'), pages = require('./pages');

const chercher = (...c) => c.find(x => fs.existsSync(x)) || c[0];
const jour = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');

/* opts : { sansHttps: true (essais : un seul serveur HTTP sur cfg.port) } ; renvoie { arreter(), base, comptes, service, url } */
async function demarrer(cfg, opts) {
  opts = opts || {};
  const racine = cfg.dossierRacine;
  fs.mkdirSync(cfg.dossierDonneesAbs, { recursive: true });
  const base = new Base(path.join(cfg.dossierDonneesAbs, 'scanpocket.db'));
  const comptes = new Comptes(base.db);
  const regles = R.lireRegles(fs.readFileSync(chercher(path.join(racine, 'regles', 'rules.json'), path.join(racine, '..', 'regles', 'regles.json')), 'utf8'));
  const hotePublic = cfg.hotePublic || cfgMod.adressesIp()[0] || os.hostname().toLowerCase();
  const origine = () => 'https://' + hotePublic + ':' + cfg.port;
  const service = creerService({ base, comptes, origine, dossierCode: chercher(path.join(racine, 'service', 'Code.gs'), path.join(racine, '..', 'service', 'Code.gs')) });
  const rest = creerRest({ base, regles, verifierJeton: t => comptes.verifierJeton(t), espaces: ['dev', 'test', 'prod'] });
  const authHttp = creerAuthHttp(comptes);
  const statique = creerStatique(path.join(racine, 'app'));

  let ca = null, tls = null;
  if (!opts.sansHttps) { tls = certs.preparer(path.join(cfg.dossierDonneesAbs, 'certificats'), cfgMod.hotesCertificat(cfg)); ca = tls; }
  const configJs = 'window.APP_ENV = { name: ' + JSON.stringify(cfg.env.toUpperCase()) + ', title: ' + JSON.stringify(cfg.titre) + ', version: ' + JSON.stringify(cfg.version) + ', url: location.origin, apiKey: "local" };\n'; /* meme site que l'application */

  async function route(req, res) {
    let url; try { url = new URL(req.url, 'http://x'); } catch (e) { res.writeHead(400); return res.end(); }
    /* journal d'exploitation : les refus et erreurs (sans jeton ni donnee) */
    res.on('finish', () => { if (res.statusCode >= 400 && res.statusCode !== 404) console.log(new Date().toISOString().slice(11, 19), res.statusCode, req.method, url.pathname, res.getHeader('X-Refus') ? 'refus=' + decodeURIComponent(res.getHeader('X-Refus')) : ''); });
    try {
      if (await rest(req, res, url)) return;
      if (await authHttp(req, res, url)) return;
      if (await service.traiter(req, res, url)) return;
      if (url.pathname === '/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(configJs); }
      if (url.pathname === '/activer') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(pages.activation(cfg.titre)); }
      if (url.pathname === '/aide') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(pages.aide(cfg.titre, origine(), cfg.version)); }
      if (url.pathname === '/ca.crt' && ca) { res.writeHead(200, { 'Content-Type': 'application/x-x509-ca-cert', 'Content-Disposition': 'attachment; filename="scanpocket-ca.crt"' }); return res.end(ca.autoritePem); }
      if (statique(req, res, url)) return;
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Introuvable');
    } catch (e) { console.error('requete', req.method, req.url, e); if (!res.headersSent) res.writeHead(500); res.end(); }
  }

  const serveurs = [];
  const principal = opts.sansHttps ? http.createServer(route) : https.createServer({ cert: tls.cert, key: tls.cle }, route);
  principal.requestTimeout = 5 * 60 * 1000; principal.headersTimeout = 30 * 1000;
  await new Promise((ok, ko) => { principal.once('error', ko); principal.listen(cfg.port, cfg.ecoute || '0.0.0.0', ok); });
  serveurs.push(principal);
  /* HTTP : aide, certificat, puis renvoi vers HTTPS */
  if (!opts.sansHttps) {
    const clair = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/' || u.pathname === '/aide') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(pages.aide(cfg.titre, origine(), cfg.version)); }
      if (u.pathname === '/ca.crt') { res.writeHead(200, { 'Content-Type': 'application/x-x509-ca-cert', 'Content-Disposition': 'attachment; filename="scanpocket-ca.crt"' }); return res.end(ca.autoritePem); }
      const h = String(req.headers.host || hotePublic).replace(/:\d+$/, '');
      res.writeHead(301, { Location: 'https://' + h + ':' + cfg.port + req.url }); res.end();
    });
    await new Promise((ok, ko) => { clair.once('error', ko); clair.listen(cfg.portHttp, cfg.ecoute || '0.0.0.0', ok); });
    serveurs.push(clair);
  }

  /* sauvegardes datees du fichier de base : une par jour, apres l'heure choisie ; les plus anciennes sont supprimees au-dela du nombre conserve */
  const dossierSauv = path.join(cfg.dossierDonneesAbs, 'sauvegardes');
  function sauvegarder(force) {
    const d = new Date(), f = path.join(dossierSauv, 'scanpocket_' + jour(d) + '.db');
    if (!force && (fs.existsSync(f) || d.getHours() < cfg.sauvegardes.heure)) return null;
    base.copier(f);
    const anciens = fs.readdirSync(dossierSauv).filter(n => /^scanpocket_\d{8}\.db$/.test(n)).sort();
    anciens.slice(0, Math.max(0, anciens.length - cfg.sauvegardes.conserver)).forEach(n => fs.unlinkSync(path.join(dossierSauv, n)));
    return f;
  }
  let minuteurSauv = null;
  if (!opts.sansSauvegarde) { try { sauvegarder(false); } catch (e) { console.error('sauvegarde', e.message); } minuteurSauv = setInterval(() => { try { sauvegarder(false); } catch (e) { console.error('sauvegarde', e.message); } }, 30 * 60 * 1000); }

  return {
    base, comptes, service, url: origine(), port: principal.address().port, sauvegarder,
    arreter() { return new Promise(ok => { if (minuteurSauv) clearInterval(minuteurSauv); service.arreter(); let n = serveurs.length; serveurs.forEach(s => { s.closeAllConnections && s.closeAllConnections(); s.close(() => { if (--n === 0) { try { base.fermer(); } catch (e) { /* deja ferme */ } ok(); } }); }); }); }
  };
}
module.exports = { demarrer };
