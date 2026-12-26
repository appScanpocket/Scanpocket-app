'use strict';
/* Operations d'installation (assistant) : premier SuperAdmin et import d'une sauvegarde. Elles ecrivent directement dans la base, sans passer par les regles
   (le serveur n'est pas encore utilise : il n'existe encore aucun administrateur capable d'ecrire). */
const fs = require('fs');
const { lireZip } = require('./service');
const { normaliserAdresse } = require('./comptes');

function codeDepuisAdresse(adresse) { return (normaliserAdresse(adresse).split('@')[0].replace(/[^a-z0-9_+-]/g, '') || 'admin').slice(0, 40); }

/* cree le compte de connexion (adresse verifiee) et la fiche SuperAdmin ; refuse s'il existe deja une personne dans l'espace */
function creerSuperAdmin(base, comptes, env, adresse, nom, mdp) {
  const email = normaliserAdresse(adresse);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('adresse e-mail invalide');
  const cle = email.replace(/\./g, ',');
  if (!/^[a-z0-9@,_+-]{1,768}$/.test(cle)) throw new Error("l'adresse contient un caractere que l'application n'accepte pas (lettres a-z sans accent, chiffres, @ . _ + -)");
  if (base.lire([env, 'personnes']) && Object.keys(base.lire([env, 'personnes'])).length) throw new Error('cet espace contient deja des personnes : creez les comptes depuis l\'application');
  const code = codeDepuisAdresse(email), t = Date.now(), n = String(nom || code).trim().slice(0, 80);
  if (!n) throw new Error('le nom est obligatoire');
  if (!comptes.existe(email)) comptes.creer(email, mdp, true); else { comptes.definirMotDePasse(email, mdp); }
  base.ecrire([
    { chemin: [env, 'personnes', code], valeur: { nom: n, roles: { superadmin: true, admin: true }, cle, etat: 'actif', t, by: code } },
    { chemin: [env, 'acces', cle], valeur: code },
    { chemin: [env, 'annuaire', code], valeur: { alias: n, etat: 'actif' } }
  ]);
  return { code, cle };
}

/* importe une sauvegarde complete (zip ou json, version 4 de la nouvelle application) dans l'espace `env` : memes controles et memes noeuds que la restauration exacte du service.
   L'environnement ecrit dans le fichier est remplace par celui du serveur (une sauvegarde DEV peut servir de point de depart) ; seul « app » et la version restent verifies. */
function importerSauvegarde(service, env, fichier) {
  let texte;
  const brut = fs.readFileSync(fichier);
  if (/\.zip$/i.test(fichier)) { const e = lireZip(brut).find(x => /\.json$/i.test(x.nom)); if (!e) throw new Error('aucun fichier .json dans l\'archive'); texte = e.donnees.toString('utf8'); } else texte = brut.toString('utf8');
  let s; try { s = JSON.parse(texte); } catch (e) { throw new Error('fichier illisible (ce n\'est pas du JSON)'); }
  if (!s || s.app !== 'scanpocket') throw new Error('ce fichier n\'est pas une sauvegarde de la nouvelle application Scanpocket (app = ' + (s && s.app) + ')');
  const origine = s.environnement; s.environnement = env.toUpperCase();
  const ctx = { env, email: '', code: 'installation', nom: 'Installation', roles: { superadmin: true }, cache: {} };
  const r = service.contexte.restauration_(ctx, { json: JSON.stringify(s), nom: require('path').basename(fichier) });
  r.environnementOrigine = origine; return r;
}
module.exports = { creerSuperAdmin, importerSauvegarde, codeDepuisAdresse };
