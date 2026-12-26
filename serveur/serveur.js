'use strict';
/* Scanpocket - serveur local.
   node serveur.js                      demarre le serveur
   node serveur.js installer            assistant : premier SuperAdmin, import facultatif d'une sauvegarde, adresses de connexion
   node serveur.js importer <fichier>   importe une sauvegarde complete (zip ou json, nouvelle application) dans l'espace du serveur
   node serveur.js sauvegarder          copie datee de la base maintenant
   node serveur.js certificat           affiche l'emplacement du certificat a installer sur les telephones */
const readline = require('readline'), path = require('path'), fs = require('fs');
const cfgMod = require('./serveur/config'), { demarrer } = require('./serveur/principal'), inst = require('./serveur/installation');

function questionner(texte, secret) {
  return new Promise(ok => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (secret) { rl._writeToOutput = s => { if (s.indexOf(texte) === 0) rl.output.write(s); else if (/[\r\n]/.test(s)) rl.output.write(s); }; }
    rl.question(texte, r => { rl.close(); if (secret) process.stdout.write('\n'); ok(r.trim()); });
  });
}
function afficherAdresses(cfg) {
  const ips = cfgMod.adressesIp(), h = require('os').hostname().toLowerCase();
  console.log('\nAdresses a utiliser sur les telephones (meme wifi) :');
  ips.forEach(a => console.log('   https://' + a + ':' + cfg.port));
  console.log('   https://' + h + ':' + cfg.port + '   (si le reseau reconnait le nom du PC)');
  console.log('Premiere fois sur un telephone : ouvrir http://' + (ips[0] || h) + ':' + cfg.portHttp + '  pour installer le certificat.\n');
}

async function main() {
  const cmd = process.argv[2] || 'demarrer', cfg = cfgMod.charger();
  if (cmd === 'demarrer') {
    if (!fs.existsSync(path.join(__dirname, 'app', 'index.html'))) throw new Error('application absente : lancez d\'abord  node construire.js');
    const http = process.argv.includes('--http'); /* essais en local seulement : HTTP sur 127.0.0.1 (localhost est un contexte securise pour le navigateur) */
    const s = await demarrer(http ? Object.assign({}, cfg, { ecoute: '127.0.0.1' }) : cfg, http ? { sansHttps: true } : undefined);
    console.log('Scanpocket ' + cfg.version + ' demarre (environnement ' + cfg.profil + ', espace "' + cfg.env + '"). Donnees : ' + cfg.dossierDonneesAbs);
    afficherAdresses(cfg);
    const stop = () => { console.log('Arret...'); s.arreter().then(() => process.exit(0)); };
    process.on('SIGINT', stop); process.on('SIGTERM', stop);
    return;
  }
  if (cmd === 'installer') {
    console.log('=== Installation de Scanpocket ===\n');
    const sansServeur = await demarrer(Object.assign({}, cfg, { port: 0, portHttp: 0 }), { sansHttps: true, sansSauvegarde: true });
    try {
      if (!sansServeur.base.lire([cfg.env, 'personnes'])) {
        console.log('Creation du premier SuperAdmin (il creera ensuite les autres personnes dans l\'application).');
        const arg = n => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : ''; };
        const email = arg('email') || await questionner('Adresse e-mail : '), nom = arg('nom') || await questionner('Nom affiche : ');
        let mdp = arg('mdp'); while (!mdp) { mdp = await questionner('Mot de passe (8 caracteres au moins) : ', true); const m2 = await questionner('Confirmer le mot de passe : ', true); if (mdp !== m2) { console.log('Les mots de passe different.'); continue; } if (mdp.length < 8) { console.log('Trop court.'); continue; } break; }
        const r = inst.creerSuperAdmin(sansServeur.base, sansServeur.comptes, cfg.env, email, nom, mdp);
        console.log('SuperAdmin cree (code ' + r.code + ').');
      } else console.log('Des personnes existent deja : creation du SuperAdmin ignoree.');
      const f = await questionner('\nSauvegarde a importer (chemin du .zip ou .json, vide = aucune) : ');
      if (f) { const r = inst.importerSauvegarde(sansServeur.service, cfg.env, f.replace(/^"|"$/g, '')); console.log('Importe : ' + JSON.stringify(r.fichier && r.fichier.comptes)); }
      cfgMod.enregistrer(cfg);
    } finally { await sansServeur.arreter(); }
    afficherAdresses(cfg);
    console.log('Installation terminee. Lancez le serveur avec  demarrer.bat  (ou : node serveur.js).');
    return;
  }
  if (cmd === 'ports') { console.log(cfg.port + ',' + cfg.portHttp); return; }
  if (cmd === 'version') { console.log(cfg.version); return; }
  if (cmd === 'nom') { console.log(cfgMod.nomService(cfg)); return; }
  if (cmd === 'adresses') { afficherAdresses(cfg); return; }
  if (cmd === 'importer') {
    const f = process.argv[3]; if (!f) throw new Error('usage : node serveur.js importer <fichier>');
    const s = await demarrer(Object.assign({}, cfg, { port: 0, portHttp: 0 }), { sansHttps: true, sansSauvegarde: true });
    try { const r = inst.importerSauvegarde(s.service, cfg.env, f); console.log(JSON.stringify(r.ok ? { ok: true, ecrit: r.ecrit, fichier: r.fichier } : r, null, 2)); } finally { await s.arreter(); }
    return;
  }
  if (cmd === 'sauvegarder') {
    const s = await demarrer(Object.assign({}, cfg, { port: 0, portHttp: 0 }), { sansHttps: true, sansSauvegarde: true });
    try { console.log('Copie : ' + s.sauvegarder(true)); } finally { await s.arreter(); }
    return;
  }
  if (cmd === 'certificat') {
    const c = require('./serveur/certs').preparer(path.join(cfg.dossierDonneesAbs, 'certificats'), cfgMod.hotesCertificat(cfg));
    console.log('Certificat a installer sur les telephones : ' + path.join(cfg.dossierDonneesAbs, 'certificats', 'ca.pem') + '\n(ou telechargeable sur http://<adresse du PC>:' + cfg.portHttp + '/ca.crt)'); return;
  }
  throw new Error('commande inconnue : ' + cmd);
}
main().catch(e => { console.error('ERREUR : ' + e.message); process.exit(1); });
