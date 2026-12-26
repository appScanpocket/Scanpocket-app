'use strict';
/* Test de l'interpreteur de regles : 1) toutes les expressions de rules_02_lot6.json se compilent ; 2) quelques cas de droits sur une base d'essai. Usage : node serveur\tests\test_regles.js */
const fs = require('fs'), path = require('path');
const R = require('../serveur/regles');
const rules = R.lireRegles(fs.readFileSync(path.join(__dirname, '..', '..', 'regles', 'regles.json'), 'utf8'));
let ok = 0, ko = 0;
const verif = (nom, cond) => { if (cond) ok++; else { ko++; console.log('ECHEC :', nom); } };

/* 1. compilation de toutes les expressions */
let nb = 0;
(function parcourir(n, ch) {
  for (const k of Object.keys(n)) {
    const v = n[k];
    if (k[0] === '.' && typeof v === 'string') { nb++; try { R.compiler(v); } catch (e) { ko++; console.log('NON COMPILEE', ch.join('/') + '/' + k, e.message); } }
    else if (v && typeof v === 'object' && !Array.isArray(v)) parcourir(v, ch.concat(k));
  }
})(rules, []);
console.log(nb + ' expressions compilees');

/* 2. droits : un admin actif, un lecteur actif */
const base = { dev: {
  acces: { 'admin@x,be': 'ADM', 'lect@x,be': 'LEC' },
  personnes: {
    ADM: { nom: 'Admin', cle: 'admin@x,be', etat: 'actif', roles: { admin: true }, t: 1, by: 'ADM' },
    LEC: { nom: 'Lect', cle: 'lect@x,be', etat: 'actif', roles: { lecteur: true }, t: 1, by: 'ADM' }
  },
  items: {}
} };
const jeton = e => ({ uid: e, token: { email: e, email_verified: true } });
const now = Date.now();
verif('admin lit personnes', R.peutLire(rules, base, ['dev', 'personnes'], jeton('admin@x.be'), now));
verif('lecteur ne lit pas personnes', !R.peutLire(rules, base, ['dev', 'personnes'], jeton('lect@x.be'), now));
verif('lecteur lit sa fiche', R.peutLire(rules, base, ['dev', 'personnes', 'LEC'], jeton('lect@x.be'), now));
verif('anonyme refuse', !R.peutLire(rules, base, ['dev', 'personnes', 'LEC'], null, now));
verif('environnement inconnu refuse', !R.peutLire(rules, base, ['autre', 'personnes', 'LEC'], jeton('lect@x.be'), now));
verif('lecteur ne cree pas de personne', R.verifierEcriture(rules, base, ['dev', 'personnes', 'NEW'], { nom: 'N', cle: 'n@x,be', etat: 'actif', roles: { lecteur: true }, t: 2, by: 'LEC' }, jeton('lect@x.be'), now) !== null);
console.log(ok + ' controles reussis, ' + ko + ' en echec');
process.exit(ko ? 1 : 0);
