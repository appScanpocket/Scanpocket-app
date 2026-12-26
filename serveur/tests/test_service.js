'use strict';
/* Test du service (Code.gs execute dans Node) : test, notify, alertes, nettoyage, declencheur, restauration, codes d'activation, suppression de compte.
   Usage : node serveur\tests\test_service.js */
const http = require('http'), zlib = require('zlib');
const { Base } = require('../serveur/base'), { Comptes } = require('../serveur/comptes'), { creerService } = require('../serveur/service');
let ok = 0, ko = 0;
const verif = (nom, cond, plus) => { if (cond) ok++; else { ko++; console.log('ECHEC :', nom, plus === undefined ? '' : JSON.stringify(plus).slice(0, 400)); } };

/* archive zip minimale (un fichier, methode deflate) */
function zip(nom, contenu) {
  const n = Buffer.from(nom), d = zlib.deflateRawSync(Buffer.from(contenu)), crc = require('zlib').crc32 ? require('zlib').crc32(Buffer.from(contenu)) : 0;
  const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(8, 8); loc.writeUInt32LE(crc, 14); loc.writeUInt32LE(d.length, 18); loc.writeUInt32LE(Buffer.byteLength(contenu), 22); loc.writeUInt16LE(n.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(d.length, 20); cen.writeUInt32LE(Buffer.byteLength(contenu), 24); cen.writeUInt16LE(n.length, 28); cen.writeUInt32LE(0, 42);
  const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 8); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(46 + n.length, 12); fin.writeUInt32LE(30 + n.length + d.length, 16);
  return Buffer.concat([loc, n, d, cen, n, fin]);
}

(async () => {
  const base = new Base(':memory:'), comptes = new Comptes(base.db);
  const personne = (nom, cle, roles) => ({ nom, cle, etat: 'actif', roles, t: 1, by: 'adm' });
  base.ecrire([{ chemin: ['prod'], valeur: {
    acces: { 'admin@x,be': 'adm', 'op@x,be': 'op', 'sup@x,be': 'sup' },
    personnes: { adm: personne('Admin', 'admin@x,be', { admin: true, superadmin: true }), op: personne('Op', 'op@x,be', { operateur: true }), sup: personne('Sup', 'sup@x,be', { superuser: true }) },
    mailrules: { demande: { on: true, req: false, roles: ['admin'], people: [] }, cfg: { days: 0 } },
    items: { P1: { code: 'P1', name: 'Biseptine', qty: 5, t: 1, by: 'adm' } }
  } }]);
  comptes.creer('admin@x.be', 'MotDePasseAdmin1', true); comptes.creer('op@x.be', 'MotDePasseOp12', true);
  const jAdm = comptes.seConnecter('admin@x.be', 'MotDePasseAdmin1').idToken, jOp = comptes.seConnecter('op@x.be', 'MotDePasseOp12').idToken;
  const service = creerService({ base, comptes, origine: () => 'https://pc.local:8443' });
  const srv = http.createServer(async (req, res) => { if (!(await service.traiter(req, res, new URL(req.url, 'http://x')))) { res.writeHead(404); res.end(); } });
  await new Promise(f => srv.listen(0, '127.0.0.1', f));
  const U = 'http://127.0.0.1:' + srv.address().port;
  const svc = async (corps) => (await fetch(U + '/service', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ env: 'prod' }, corps)) })).json();
  const alertes = async (jeton) => (await fetch(U + '/alertes?env=prod', { headers: { Authorization: 'Bearer ' + jeton } })).json();

  const g = await (await fetch(U + '/service')).json();
  verif('doGet : version', g.ok && g.service === 'scanpocket-mail', g);
  verif('sans jeton : refus', (await svc({ action: 'test', idToken: 'x' })).ok === false);
  verif('operateur : action admin refusee', (await svc({ action: 'test', idToken: jOp })).error === 'droits insuffisants (admin requis)');

  const t = await svc({ action: 'test', idToken: jAdm });
  verif('test : un message envoye', t.ok === true && t.sent === 1, t);
  const al = await alertes(jAdm);
  verif('alerte recue par l\'admin', al.ok && al.nonLues === 1 && /Test e-mail/.test(al.alertes[0].sujet) && /pc\.local:8443/.test(al.alertes[0].texte), al);
  verif('l\'operateur ne voit pas l\'alerte de l\'admin', (await alertes(jOp)).alertes.length === 0);
  await fetch(U + '/alertes/lues', { method: 'POST', headers: { Authorization: 'Bearer ' + jAdm }, body: JSON.stringify({ env: 'prod' }) });
  verif('alertes marquees lues', (await alertes(jAdm)).nonLues === 0);

  /* evenement : demande de l'operateur -> alerte aux admins */
  base.ecrire([{ chemin: ['prod', 'mouvements', 'm1'], valeur: { code: 'P1', delta: 0, type: 'demande', by: 'op', t: Date.now(), saisie: 3, s: Date.now() } }]);
  const n = await svc({ action: 'notify', idToken: jOp, event: 'demande', id: 'm1', extra: {} });
  verif('notify demande', n.ok === true && n.sent === 1, n);
  verif('alerte de demande pour l\'admin', (await alertes(jAdm)).nonLues === 1);
  const n2 = await svc({ action: 'notify', idToken: jOp, event: 'demande', id: 'inconnu', extra: {} });
  verif('ligne pas encore visible : « introuvable » (l\'appli reessaie)', n2.ok === false && /introuvable/.test(n2.error), n2);

  /* journal des e-mails, nettoyage */
  verif('le journal des envois est ecrit', Object.keys(base.lire(['prod', 'emails']) || {}).length >= 2);
  verif('nettoyage : 7 jours refuse', (await svc({ action: 'clean', idToken: jAdm, days: 7 })).ok === false);
  verif('nettoyage : 30 jours', (await svc({ action: 'clean', idToken: jAdm, days: 30 })).ok === true);

  /* declencheur */
  verif('declencheur inactif', (await svc({ action: 'trigger_status', idToken: jAdm })).active === false);
  verif('declencheur installe', (await svc({ action: 'trigger_install', idToken: jAdm, minutes: 60 })).active === true);
  verif('declencheur retire', (await svc({ action: 'trigger_remove', idToken: jAdm })).active === false);

  /* restauration exacte */
  const sauv = { app: 'scanpocket', version: 4, exporte: '2026-10-15T13:33:00Z', environnement: 'PROD', versionApplication: '1.0.14', par: 'adm',
    comptes: { items: 1, mouvements: 0, magasins: 0, prix: 0, inventaires: 0, reglages: 0, ext: 0 }, items: { Q9: { code: 'Q9', name: 'Colludol', qty: 7, t: 5, by: 'adm' } }, mouvements: {}, magasins: {}, prix: {}, inventaires: {}, reglages: {}, ext: {} };
  const z = zip('sauvegarde.json', JSON.stringify(sauv)).toString('base64');
  const sim = await svc({ action: 'restore', idToken: jOp, zip: z, simuler: true });
  verif('restauration : operateur refuse', sim.ok === false);
  const sim2 = await svc({ action: 'restore', idToken: jAdm, zip: z, simuler: true });
  verif('restauration simulee', sim2.ok === true && sim2.simule === true && sim2.fichier.comptes.items === 1 && sim2.actuel.items === 1, sim2);
  verif('la simulation ne change rien', base.lire(['prod', 'items', 'P1']) !== undefined && base.lire(['prod', 'items', 'Q9']) === undefined);
  const faux = await svc({ action: 'restore', idToken: jAdm, zip: zip('x.json', JSON.stringify(Object.assign({}, sauv, { environnement: 'DEV' }))).toString('base64') });
  verif('mauvais environnement refuse', faux.ok === false && /environnement/.test(faux.error), faux);
  const rr = await svc({ action: 'restore', idToken: jAdm, zip: z, nom: 'sauvegarde.zip' });
  verif('restauration exacte', rr.ok === true && rr.ecrit.indexOf('items') > -1 && typeof rr.purgeAt === 'number', rr);
  verif('items remplaces', base.lire(['prod', 'items', 'P1']) === undefined && base.lire(['prod', 'items', 'Q9']).name === 'Colludol');
  verif('personnes et acces intacts', base.lire(['prod', 'personnes', 'adm']).nom === 'Admin' && base.lire(['prod', 'acces', 'op@x,be']) === 'op');
  verif('purgeAt pose', base.lire(['prod', 'meta', 'purgeAt']) === rr.purgeAt);

  /* codes d'activation : jamais d'adresse dans les reponses */
  const nc = await svc({ action: 'nouveau_code', idToken: jAdm, cle: 'sup@x,be' });
  verif('nouveau code pour une personne', nc.ok === true && /^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(nc.code), nc);
  const cl = await svc({ action: 'codes_activation', idToken: jAdm });
  verif('liste des codes en attente (sans adresse)', cl.ok && cl.codes.length === 1 && cl.codes[0].personne === 'sup' && JSON.stringify(cl).indexOf('@') < 0, cl);
  verif('operateur : codes refuses', (await svc({ action: 'codes_activation', idToken: jOp })).ok === false);
  comptes.activer('sup@x.be', nc.code, 'MotDePasseSup12');
  verif('la personne se connecte avec le code', comptes.seConnecter('sup@x.be', 'MotDePasseSup12').idToken.length > 20);

  /* suppression d'un compte de connexion */
  comptes.creer('libre@x.be', 'MotDePasseLibre1', true);
  const dl = await svc({ action: 'delete_login', idToken: jAdm, cle: 'libre@x,be', siPlusDeFiche: true });
  verif('delete_login : compte supprime', dl.ok === true && dl.supprime === true && !comptes.existe('libre@x.be'), dl);
  const dl2 = await svc({ action: 'delete_login', idToken: jAdm, cle: 'op@x,be', siPlusDeFiche: true });
  verif('delete_login : fiche restante, rien supprime', dl2.ok === true && dl2.supprime === false && dl2.reste.indexOf('prod') > -1 && comptes.existe('op@x.be'), dl2);
  const di = await svc({ action: 'diagnostic_auth', idToken: jAdm });
  verif('diagnostic', di.ok === true && di.base === 'ok', di);

  service.arreter(); srv.close(); base.fermer();
  console.log(ok + ' controles reussis, ' + ko + ' en echec'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
