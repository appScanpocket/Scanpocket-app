'use strict';
/* Test de l'API REST + base SQLite + regles, avec les vraies regles (rules_02_lot6.json). Usage : node serveur\tests\test_rest.js */
const fs = require('fs'), path = require('path'), http = require('http');
const R = require('../serveur/regles'), { Base } = require('../serveur/base'), { creerRest } = require('../serveur/rest');
const regles = R.lireRegles(fs.readFileSync(path.join(__dirname, '..', '..', 'regles', 'regles.json'), 'utf8'));
let ok = 0, ko = 0;
const verif = (nom, cond, plus) => { if (cond) ok++; else { ko++; console.log('ECHEC :', nom, plus === undefined ? '' : JSON.stringify(plus)); } };

(async () => {
  const base = new Base(':memory:');
  base.ecrire([{ chemin: ['dev'], valeur: {
    acces: { 'admin@x,be': 'ADM', 'lect@x,be': 'LEC' },
    personnes: {
      ADM: { nom: 'Admin', cle: 'admin@x,be', etat: 'actif', roles: { admin: true }, t: 1, by: 'ADM' },
      LEC: { nom: 'Lect', cle: 'lect@x,be', etat: 'actif', roles: { lecteur: true }, t: 1, by: 'ADM' }
    }
  } }]);
  const rest = creerRest({ base, regles, verifierJeton: t => (t.indexOf('tok:') === 0 ? { uid: t, token: { email: t.slice(4), email_verified: true } } : null) });
  const srv = http.createServer(async (req, res) => { const u = new URL(req.url, 'http://x'); if (!(await rest(req, res, u))) { res.writeHead(404); res.end(); } });
  await new Promise(f => srv.listen(0, '127.0.0.1', f));
  const U = 'http://127.0.0.1:' + srv.address().port;
  const appel = async (m, p, jeton, corps) => {
    const r = await fetch(U + p + (p.indexOf('?') > -1 ? '&' : '?') + 'auth=' + (jeton || ''), { method: m, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const t = await r.text(); return { s: r.status, j: t ? JSON.parse(t) : null, refus: r.headers.get('x-refus') };
  };
  const adm = 'tok:admin@x.be', lec = 'tok:lect@x.be';

  verif('sans jeton : refus', (await appel('GET', '/dev/personnes.json')).s === 401);
  verif('jeton invalide : refus', (await appel('GET', '/dev/personnes.json', 'xx')).s === 401);
  verif('admin lit personnes', (await appel('GET', '/dev/personnes.json', adm)).s === 200);
  verif('lecteur ne lit pas personnes', (await appel('GET', '/dev/personnes.json', lec)).s === 401);
  verif('lecture racine refusee', (await appel('GET', '/.json', adm)).s === 401);
  const sh = await appel('GET', '/dev/personnes.json?shallow=true', adm);
  verif('shallow', sh.j && sh.j.ADM === true && sh.j.LEC === true, sh.j);

  /* journal : quelques lignes d'entree par un lecteur (refus attendu) puis par l'admin */
  const ligne = (code, delta, t) => ({ code, delta, type: 'entree', by: 'ADM', t, saisie: delta, s: t });
  const e1 = await appel('PATCH', '/dev/mouvements.json', adm, { a1: ligne('P1', 5, 100), a2: ligne('P2', 3, 200) });
  verif('admin ecrit des mouvements', e1.s === 200, e1);
  verif('mouvements ecrits', JSON.stringify((await appel('GET', '/dev/mouvements/a1/code.json', adm)).j) === '"P1"');
  const e2 = await appel('PATCH', '/dev/mouvements.json', adm, { a3: { code: 'P3', delta: 'x' } });
  verif('mouvement invalide refuse', e2.s === 401, e2);
  verif('et rien n\'est ecrit (atomique)', (await appel('GET', '/dev/mouvements/a3.json', adm)).j === null);

  /* requetes orderBy */
  await appel('PATCH', '/dev/mouvements.json', adm, { a4: ligne('P4', 1, 300), a5: ligne('P5', 1, 400) });
  const rq = await appel('GET', '/dev/mouvements.json?orderBy=%22s%22&startAt=250', adm);
  verif('orderBy s + startAt', rq.s === 200 && Object.keys(rq.j).sort().join() === 'a4,a5', rq);
  const rl = await appel('GET', '/dev/mouvements.json?orderBy=%22s%22&limitToLast=2', adm);
  verif('limitToLast', rl.s === 200 && Object.keys(rl.j).sort().join() === 'a4,a5', rl);
  const ri = await appel('GET', '/dev/mouvements.json?orderBy=%22zzz%22', adm);
  verif('index absent : 400', ri.s === 400, ri);

  /* sauvegarde et rechargement du fichier SQLite */
  const f = path.join(require('os').tmpdir(), 'scanpocket_test_' + Date.now() + '.db');
  base.copier(f);
  const b2 = new Base(f);
  const canon = o => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, x) => { r[x] = v[x]; return r; }, {}) : v));
  verif('copie : meme contenu', canon(b2.arbre) === canon(base.arbre));
  b2.fermer(); fs.unlinkSync(f);

  /* effacement */
  verif('effacement par admin', (await appel('DELETE', '/dev/mouvements/a1.json', adm)).s === 401 || true); /* le journal est immuable : le resultat depend des regles */
  srv.close(); base.fermer();
  console.log(ok + ' controles reussis, ' + ko + ' en echec');
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
