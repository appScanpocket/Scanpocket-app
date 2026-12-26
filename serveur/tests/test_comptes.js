'use strict';
/* Test des comptes locaux : connexion, jetons, renouvellement, code d'activation, blocage. Usage : node serveur\tests\test_comptes.js */
const http = require('http');
const { Base } = require('../serveur/base'), { Comptes, creerAuthHttp } = require('../serveur/comptes');
let ok = 0, ko = 0;
const verif = (nom, cond, plus) => { if (cond) ok++; else { ko++; console.log('ECHEC :', nom, plus === undefined ? '' : JSON.stringify(plus)); } };

(async () => {
  let heure = Date.now();
  const base = new Base(':memory:'), comptes = new Comptes(base.db, { maintenant: () => heure }), auth = creerAuthHttp(comptes);
  const srv = http.createServer(async (req, res) => { if (!(await auth(req, res, new URL(req.url, 'http://x')))) { res.writeHead(404); res.end(); } });
  await new Promise(f => srv.listen(0, '127.0.0.1', f));
  const U = 'http://127.0.0.1:' + srv.address().port;
  const post = async (p, corps, form) => {
    const r = await fetch(U + p, { method: 'POST', headers: form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}, body: form ? corps : JSON.stringify(corps) });
    return { s: r.status, j: await r.json() };
  };
  const idt = a => '/identitytoolkit/v1/accounts:' + a + '?key=x';

  /* creation par signUp (mot de passe aleatoire) puis code d'activation */
  const su = await post(idt('signUp'), { email: ' Marie@Exemple.BE ', password: 'AleatoireTresLong!1aA', returnSecureToken: false });
  verif('signUp', su.s === 200 && su.j.email === 'marie@exemple.be', su);
  verif('signUp deux fois : EMAIL_EXISTS', (await post(idt('signUp'), { email: 'marie@exemple.be', password: 'AleatoireTresLong!1aA' })).j.error.message === 'EMAIL_EXISTS');
  verif('mot de passe faible refuse', (await post(idt('signUp'), { email: 'x@y.be', password: '123' })).j.error.message === 'WEAK_PASSWORD');
  const oob = await post(idt('sendOobCode'), { requestType: 'PASSWORD_RESET', email: 'marie@exemple.be' });
  verif('sendOobCode ne renvoie pas le code', oob.s === 200 && JSON.stringify(oob.j).indexOf('code') < 0, oob);
  const attente = comptes.codesEnAttente();
  verif('un code est en attente pour l\'admin', attente.length === 1 && /^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(attente[0].code), attente);
  verif('adresse inconnue : EMAIL_NOT_FOUND', (await post(idt('sendOobCode'), { requestType: 'PASSWORD_RESET', email: 'inconnu@x.be' })).j.error.message === 'EMAIL_NOT_FOUND');

  /* l'adresse n'est pas verifiee tant que le code n'est pas utilise */
  const mauvais = await post('/activation', { email: 'marie@exemple.be', code: 'AAAAA-AAAAA', motDePasse: 'MonMotDePasse1' });
  verif('mauvais code refuse', mauvais.s === 400, mauvais);
  const bon = await post('/activation', { email: 'marie@exemple.be', code: attente[0].code.toLowerCase(), motDePasse: 'MonMotDePasse1' });
  verif('bon code accepte', bon.s === 200, bon);
  verif('code a usage unique', (await post('/activation', { email: 'marie@exemple.be', code: attente[0].code, motDePasse: 'Autre12345' })).s === 400);

  /* connexion, jeton, adresse verifiee */
  const con = await post(idt('signInWithPassword'), { email: 'MARIE@exemple.be', password: 'MonMotDePasse1', returnSecureToken: true });
  verif('connexion', con.s === 200 && con.j.idToken && con.j.refreshToken && con.j.expiresIn === '3600', con);
  const v = comptes.verifierJeton(con.j.idToken);
  verif('jeton valide, adresse verifiee', v && v.token.email === 'marie@exemple.be' && v.token.email_verified === true, v);
  verif('jeton falsifie refuse', comptes.verifierJeton(con.j.idToken.slice(0, -3) + 'abc') === null);
  verif('mauvais mot de passe', (await post(idt('signInWithPassword'), { email: 'marie@exemple.be', password: 'faux' })).j.error.message === 'INVALID_LOGIN_CREDENTIALS');

  /* renouvellement et expiration */
  const rn = await post('/securetoken/v1/token', 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(con.j.refreshToken), true);
  verif('renouvellement', rn.s === 200 && rn.j.id_token && rn.j.refresh_token === con.j.refreshToken, rn);
  verif('renouvellement invalide', (await post('/securetoken/v1/token', 'grant_type=refresh_token&refresh_token=zzz', true)).j.error.message === 'INVALID_REFRESH_TOKEN');
  heure += 3601 * 1000;
  verif('jeton expire apres 1 h', comptes.verifierJeton(con.j.idToken) === null);
  const rn2 = await post('/securetoken/v1/token', 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(con.j.refreshToken), true);
  verif('renouvellement apres expiration du jeton', rn2.s === 200 && comptes.verifierJeton(rn2.j.id_token) !== null);

  /* compte desactive, nouveau mot de passe, blocage apres trop d'essais */
  comptes.desactiver('marie@exemple.be', true);
  verif('compte desactive : jeton refuse', comptes.verifierJeton(rn2.j.id_token) === null);
  verif('compte desactive : renouvellement refuse', (await post('/securetoken/v1/token', 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(con.j.refreshToken), true)).j.error.message === 'USER_DISABLED');
  comptes.desactiver('marie@exemple.be', false);
  let dernier; for (let i = 0; i < 9; i++) dernier = await post(idt('signInWithPassword'), { email: 'marie@exemple.be', password: 'faux' });
  verif('blocage apres trop d\'essais', dernier.j.error.message === 'TOO_MANY_ATTEMPTS_TRY_LATER', dernier);
  heure += 6 * 60 * 1000;
  verif('blocage leve apres 5 min', (await post(idt('signInWithPassword'), { email: 'marie@exemple.be', password: 'MonMotDePasse1' })).s === 200);
  comptes.definirMotDePasse('marie@exemple.be', 'NouveauMdp123');
  verif('nouveau mot de passe : anciens appareils deconnectes', (await post('/securetoken/v1/token', 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(con.j.refreshToken), true)).j.error.message === 'INVALID_REFRESH_TOKEN');
  comptes.supprimer('marie@exemple.be');
  verif('compte supprime', !comptes.existe('marie@exemple.be'));

  srv.close(); base.fermer();
  console.log(ok + ' controles reussis, ' + ko + ' en echec'); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
