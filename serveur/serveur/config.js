'use strict';
/* Reglages du serveur local : serveur\config.json (cree par l'assistant, modifiable a la main). Toute cle absente prend la valeur par defaut. */
const fs = require('fs'), os = require('os'), path = require('path');

const DEFAUTS = {
  port: 8443,            /* HTTPS : l'adresse des telephones, https://<nom ou IP du PC>:8443 */
  portHttp: 8080,        /* HTTP : seulement la page d'aide et le telechargement du certificat, puis renvoi vers HTTPS */
  env: 'prod',           /* nom de l'espace de donnees (premier noeud de la base) : prod, test ou dev */
  titre: 'Scanpocket',
  hotes: [],             /* noms ou adresses supplementaires ajoutes au certificat (ex. un nom donne par le routeur) */
  dossierDonnees: 'donnees',
  sauvegardes: { conserver: 14, heure: 2 }, /* copies datees du fichier de base : nombre gardees, heure du jour (0-23) */
  smtp: null             /* option : { hote, port, securise, utilisateur, mot_de_passe, expediteur } pour doubler les alertes par e-mail (non utilise pour l'instant) */
};

/* trois environnements : chacun a son espace de donnees, ses ports et son nom (installables cote a cote sur un meme PC, dans des dossiers distincts) */
const PROFILS = {
  local: { env: 'dev',  titre: 'Scanpocket LOCAL', port: 8643, portHttp: 8280, dossierDonnees: 'donnees_local' },
  test:  { env: 'test', titre: 'Scanpocket TEST',  port: 8543, portHttp: 8180 },
  prod:  { env: 'prod', titre: 'Scanpocket',       port: 8443, portHttp: 8080 }
};
function nomService(cfg) { return cfg.profil === 'prod' ? 'Scanpocket' : 'Scanpocket-' + cfg.profil; } /* tache planifiee et regle de pare-feu */
function racine() { return path.resolve(__dirname, '..'); }
function charger(dossier) {
  const f = path.join(dossier || racine(), 'config.json'); let c = {};
  if (fs.existsSync(f)) { try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('config.json illisible : ' + e.message); } }
  if (process.env.SCANPOCKET_PROFIL) c = {}; /* profil impose (poste de developpement, essais) : config.json n'est ni lu ni ecrit */
  const profil = process.env.SCANPOCKET_PROFIL || c.profil || 'prod';
  if (!PROFILS[profil]) throw new Error('profil inconnu : ' + profil + ' (local, test ou prod)');
  const cfg = Object.assign({}, DEFAUTS, PROFILS[profil], c, { profil }, { sauvegardes: Object.assign({}, DEFAUTS.sauvegardes, c.sauvegardes || {}) });
  if (['dev', 'test', 'prod'].indexOf(cfg.env) < 0) throw new Error('config.json : env doit etre dev, test ou prod');
  for (const p of ['port', 'portHttp']) if (!Number.isInteger(cfg[p]) || cfg[p] < 1 || cfg[p] > 65535) throw new Error('config.json : ' + p + ' invalide');
  if (process.env.SCANPOCKET_DONNEES) cfg.dossierDonnees = process.env.SCANPOCKET_DONNEES; /* essais : autre dossier de donnees */
  if (process.env.SCANPOCKET_PORT) cfg.port = Number(process.env.SCANPOCKET_PORT);
  cfg.dossierRacine = dossier || racine();
  cfg.version = lireVersion(cfg.dossierRacine);
  cfg.dossierDonneesAbs = path.resolve(cfg.dossierRacine, cfg.dossierDonnees);
  return cfg;
}
/* numero de version : fichier VERSION (a la racine du projet, ou du dossier livre) */
function lireVersion(dossier) {
  for (const f of [path.join(dossier, 'VERSION'), path.join(dossier, '..', 'VERSION')]) { try { const v = fs.readFileSync(f, 'utf8').trim(); if (/^[0-9][0-9A-Za-z.+-]*$/.test(v)) return v; } catch (e) { /* suivant */ } }
  return '0.0.0';
}
function enregistrer(cfg, dossier) {
  if (process.env.SCANPOCKET_DONNEES || process.env.SCANPOCKET_PORT || process.env.SCANPOCKET_PROFIL) return; /* essais : les reglages temporaires ne sont jamais ecrits */
  const { dossierRacine, dossierDonneesAbs, version, ...pur } = cfg;
  fs.writeFileSync(path.join(dossier || racine(), 'config.json'), JSON.stringify(pur, null, 2) + '\n');
}
/* adresses IPv4 du PC sur ses reseaux (hors boucle locale) */
function adressesIp() {
  const r = []; const n = os.networkInterfaces();
  Object.keys(n).forEach(k => (n[k] || []).forEach(a => { if (a.family === 'IPv4' && !a.internal && !/^169\.254\./.test(a.address)) r.push(a.address); }));
  return r;
}
/* tout ce que le certificat doit couvrir */
function hotesCertificat(cfg) {
  const h = new Set(['localhost', '127.0.0.1']);
  h.add(os.hostname().toLowerCase()); adressesIp().forEach(a => h.add(a)); (cfg.hotes || []).forEach(x => h.add(String(x).toLowerCase()));
  return Array.from(h).filter(x => /^[a-z0-9.-]+$/.test(x));
}
module.exports = { PROFILS, nomService, charger, enregistrer, adressesIp, hotesCertificat, DEFAUTS };
