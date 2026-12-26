'use strict';
/* Interpreteur des regles Realtime Database (sous-ensemble utilise par regles\regles.json).
   Les regles sont lues DIRECTEMENT du fichier de regles : une seule source, identique a Firebase.
   Semantique reprise de Firebase : une expression qui echoue (erreur de type, valeur absente) REFUSE ; .read et .write se cascadent vers le bas ;
   .validate est evalue sur le chemin ecrit, ses ancetres et tous ses descendants ; root, data = etat AVANT l'ecriture ; newData = etat APRES. */

/* ---------- 1. analyse des expressions ---------- */
function tokeniser(src) {
  const t = []; let i = 0; const n = src.length;
  const ident = /[A-Za-z0-9_$]/;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1, s = '';
      while (j < n && src[j] !== c) { if (src[j] === '\\') { j++; const e = src[j]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e; } else s += src[j]; j++; }
      if (j >= n) throw new Error('chaine non terminee');
      t.push({ k: 'str', v: s }); i = j + 1; continue;
    }
    if (c === '/') { /* la division n'existe pas dans ces regles : « / » ouvre toujours une expression reguliere */
      let j = i + 1, classe = false;
      while (j < n && (src[j] !== '/' || classe)) { if (src[j] === '\\') j++; else if (src[j] === '[') classe = true; else if (src[j] === ']') classe = false; j++; }
      if (j >= n) throw new Error('expression reguliere non terminee');
      const corps = src.slice(i + 1, j); j++;
      let fl = ''; while (j < n && /[a-z]/.test(src[j])) fl += src[j++];
      t.push({ k: 're', v: new RegExp(corps, fl) }); i = j; continue;
    }
    if (/[0-9]/.test(c)) { let j = i; while (j < n && /[0-9.]/.test(src[j])) j++; t.push({ k: 'num', v: Number(src.slice(i, j)) }); i = j; continue; }
    if (/[A-Za-z_$]/.test(c)) { let j = i; while (j < n && ident.test(src[j])) j++; t.push({ k: 'id', v: src.slice(i, j) }); i = j; continue; }
    const deux = src.substr(i, 3) === '===' || src.substr(i, 3) === '!==' ? src.substr(i, 3) : src.substr(i, 2);
    if (['===', '!==', '==', '!=', '<=', '>=', '&&', '||'].indexOf(deux) > -1) { t.push({ k: 'op', v: deux }); i += deux.length; continue; }
    if ('<>+-*%!?:()[],.'.indexOf(c) > -1) { t.push({ k: 'op', v: c }); i++; continue; }
    throw new Error('caractere inattendu : ' + c);
  }
  return t;
}

/* analyse recursive descendante ; produit une fonction (ctx) => valeur */
function compiler(src) {
  const tk = tokeniser(src); let p = 0;
  const vu = () => tk[p], prendre = () => tk[p++];
  const estOp = v => tk[p] && tk[p].k === 'op' && tk[p].v === v;
  const attendre = v => { if (!estOp(v)) throw new Error('« ' + v + ' » attendu dans : ' + src.slice(0, 80)); p++; };

  function ternaire() {
    const c = ou();
    if (estOp('?')) { p++; const a = ternaire(); attendre(':'); const b = ternaire(); return ctx => (vrai(c(ctx)) ? a(ctx) : b(ctx)); }
    return c;
  }
  function ou() { let g = et(); while (estOp('||')) { p++; const d = et(), a = g; g = ctx => (vrai(a(ctx)) ? true : vrai(d(ctx))); } return g; }
  function et() { let g = egal(); while (estOp('&&')) { p++; const d = egal(), a = g; g = ctx => (vrai(a(ctx)) ? vrai(d(ctx)) : false); } return g; }
  function egal() {
    let g = rel();
    while (estOp('==') || estOp('!=') || estOp('===') || estOp('!==')) {
      const o = prendre().v, d = rel(), a = g, neg = o[0] === '!';
      g = ctx => { const r = valEgal(a(ctx), d(ctx)); return neg ? !r : r; };
    }
    return g;
  }
  function rel() {
    let g = add();
    while (estOp('<') || estOp('>') || estOp('<=') || estOp('>=')) {
      const o = prendre().v, d = add(), a = g;
      g = ctx => {
        const x = a(ctx), y = d(ctx);
        if (!((typeof x === 'number' && typeof y === 'number') || (typeof x === 'string' && typeof y === 'string'))) throw new Error('comparaison de types differents');
        return o === '<' ? x < y : o === '>' ? x > y : o === '<=' ? x <= y : x >= y;
      };
    }
    return g;
  }
  function add() {
    let g = mul();
    while (estOp('+') || estOp('-')) {
      const o = prendre().v, d = mul(), a = g;
      g = ctx => {
        const x = a(ctx), y = d(ctx);
        if (o === '+' && typeof x === 'string' && typeof y === 'string') return x + y;
        if (typeof x === 'number' && typeof y === 'number') return o === '+' ? x + y : x - y;
        throw new Error('operandes incompatibles');
      };
    }
    return g;
  }
  function mul() {
    let g = unaire();
    while (estOp('*') || estOp('%')) {
      const o = prendre().v, d = unaire(), a = g;
      g = ctx => { const x = a(ctx), y = d(ctx); if (typeof x !== 'number' || typeof y !== 'number') throw new Error('operandes incompatibles'); return o === '*' ? x * y : x % y; };
    }
    return g;
  }
  function unaire() {
    if (estOp('!')) { p++; const e = unaire(); return ctx => !vrai(e(ctx)); }
    if (estOp('-')) { p++; const e = unaire(); return ctx => { const x = e(ctx); if (typeof x !== 'number') throw new Error('nombre attendu'); return -x; }; }
    return postfixe();
  }
  function postfixe() {
    let g = primaire();
    for (;;) {
      if (estOp('.')) {
        p++; const nom = prendre(); if (!nom || nom.k !== 'id') throw new Error('nom attendu apres « . »');
        if (estOp('(')) {
          p++; const args = [];
          if (!estOp(')')) { args.push(ternaire()); while (estOp(',')) { p++; args.push(ternaire()); } }
          attendre(')'); const o = g, m = nom.v;
          g = ctx => appeler(o(ctx), m, args.map(a => a(ctx)));
        } else { const o = g, m = nom.v; g = ctx => propriete(o(ctx), m); }
      } else if (estOp('[')) {
        p++; const idx = ternaire(); attendre(']'); const o = g;
        g = ctx => propriete(o(ctx), idx(ctx));
      } else return g;
    }
  }
  function primaire() {
    const x = prendre(); if (!x) throw new Error('expression incomplete : ' + src.slice(0, 80));
    if (x.k === 'num' || x.k === 'str' || x.k === 're') return () => x.v;
    if (x.k === 'op' && x.v === '(') { const e = ternaire(); attendre(')'); return e; }
    if (x.k === 'op' && x.v === '[') {
      const el = []; if (!estOp(']')) { el.push(ternaire()); while (estOp(',')) { p++; el.push(ternaire()); } } attendre(']');
      return ctx => el.map(e => e(ctx));
    }
    if (x.k === 'id') {
      const v = x.v;
      if (v === 'true') return () => true;
      if (v === 'false') return () => false;
      if (v === 'null') return () => null;
      if (v[0] === '$') return ctx => { if (!(v in ctx.vars)) throw new Error('variable inconnue ' + v); return ctx.vars[v]; };
      return ctx => { if (!(v in ctx.glob)) throw new Error('identifiant inconnu ' + v); return ctx.glob[v]; };
    }
    throw new Error('jeton inattendu dans : ' + src.slice(0, 80));
  }
  const racine = ternaire();
  if (p < tk.length) throw new Error('fin d\'expression attendue dans : ' + src.slice(0, 80));
  return racine;
}

/* un booleen est exige : une valeur d'un autre type fait echouer la regle (comme Firebase) */
function vrai(x) { if (typeof x !== 'boolean') throw new Error('booleen attendu'); return x; }
function valEgal(a, b) {
  if (a === undefined) a = null; if (b === undefined) b = null;
  if (a instanceof Instantane) a = a.val(); if (b instanceof Instantane) b = b.val();
  if (a !== null && typeof a === 'object' && b !== null && typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return a === b;
}

/* ---------- 2. instantane (RuleDataSnapshot) ---------- */
/* regarder(chemin) renvoie la valeur brute a ce chemin (undefined = absente) */
class Instantane {
  constructor(regarder, chemin) { this.r = regarder; this.c = chemin; }
  brut() { return this.r(this.c); }
  val() { const b = this.brut(); return b === undefined ? null : b; }
  exists() { return this.brut() !== undefined; }
  child(s) { return new Instantane(this.r, this.c.concat(decouper(s))); }
  hasChild(s) { return this.r(this.c.concat(decouper(s))) !== undefined; }
  hasChildren(liste) {
    const b = this.brut(); if (b === null || typeof b !== 'object') return false;
    if (liste === undefined) return Object.keys(b).length > 0;
    return liste.every(k => b[k] !== undefined);
  }
  isNumber() { return typeof this.brut() === 'number'; }
  isString() { return typeof this.brut() === 'string'; }
  isBoolean() { return typeof this.brut() === 'boolean'; }
  getPriority() { return null; }
  parent() { return new Instantane(this.r, this.c.slice(0, -1)); }
}
function decouper(s) { if (typeof s !== 'string') throw new Error('chemin texte attendu'); return s.split('/').filter(x => x !== ''); }

function appeler(o, m, a) {
  if (o instanceof Instantane) {
    if (typeof o[m] !== 'function' || m === 'brut') throw new Error('methode inconnue ' + m);
    return o[m].apply(o, a);
  }
  if (typeof o === 'string') {
    switch (m) {
      case 'matches': if (!(a[0] instanceof RegExp)) throw new Error('expression reguliere attendue'); return new RegExp(a[0].source, a[0].flags.replace('g', '')).test(o);
      case 'replace': return o.split(String(a[0])).join(String(a[1])); /* Firebase remplace TOUTES les occurrences */
      case 'contains': return o.indexOf(a[0]) > -1;
      case 'beginsWith': return o.indexOf(a[0]) === 0;
      case 'endsWith': return o.length >= a[0].length && o.slice(o.length - a[0].length) === a[0];
      case 'toLowerCase': return o.toLowerCase();
      case 'toUpperCase': return o.toUpperCase();
      case 'trim': return o.trim();
      case 'split': return o.split(a[0]);
      default: throw new Error('methode texte inconnue ' + m);
    }
  }
  if (Array.isArray(o)) {
    switch (m) {
      case 'hasAny': return a[0].some(x => o.indexOf(x) > -1);
      case 'hasAll': return a[0].every(x => o.indexOf(x) > -1);
      case 'join': return o.join(a[0]);
      default: throw new Error('methode liste inconnue ' + m);
    }
  }
  throw new Error('appel sur une valeur sans methodes : ' + m);
}
function propriete(o, k) {
  if (typeof o === 'string' && k === 'length') return o.length;
  if (Array.isArray(o) && k === 'length') return o.length;
  if (o !== null && typeof o === 'object' && !(o instanceof Instantane) && Object.prototype.hasOwnProperty.call(o, k)) return o[k];
  throw new Error('propriete absente : ' + k);
}

/* ---------- 3. les regles ---------- */
const CACHE = new Map();
function expression(txt) {
  if (typeof txt === 'boolean') return () => txt;
  let f = CACHE.get(txt);
  if (!f) { f = compiler(String(txt)); CACHE.set(txt, f); }
  return f;
}
function evaluer(txt, ctx) { try { return expression(txt)(ctx) === true; } catch (e) { return false; } }

/* lit le fichier de regles (lignes de commentaire « // » ignorees) */
function lireRegles(texte) {
  const json = texte.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  const r = JSON.parse(json);
  if (!r || !r.rules) throw new Error('fichier de regles invalide : noeud « rules » absent');
  return r.rules;
}

/* regles applicables le long d'un chemin : [{ noeud, vars, chemin }] de la racine jusqu'au plus profond noeud de regles trouve ;
   un nom litteral l'emporte sur une variable $ */
function chaine(rules, chemin) {
  const sortie = [{ noeud: rules, vars: {}, chemin: [] }];
  let cur = rules, vars = {};
  for (let i = 0; i < chemin.length; i++) {
    const seg = chemin[i]; let suiv;
    if (Object.prototype.hasOwnProperty.call(cur, seg) && seg[0] !== '.' && seg[0] !== '$' && cur[seg] && typeof cur[seg] === 'object') suiv = cur[seg];
    else {
      const cle = Object.keys(cur).find(k => k[0] === '$' && cur[k] && typeof cur[k] === 'object');
      if (cle) { suiv = cur[cle]; vars = Object.assign({}, vars, { [cle]: seg }); }
    }
    if (!suiv) break;
    cur = suiv; sortie.push({ noeud: cur, vars, chemin: chemin.slice(0, i + 1) });
  }
  return sortie;
}
function enfantRegle(noeud, vars, cle) {
  if (Object.prototype.hasOwnProperty.call(noeud, cle) && cle[0] !== '.' && cle[0] !== '$' && noeud[cle] && typeof noeud[cle] === 'object') return { noeud: noeud[cle], vars };
  const v = Object.keys(noeud).find(k => k[0] === '$' && noeud[k] && typeof noeud[k] === 'object');
  return v ? { noeud: noeud[v], vars: Object.assign({}, vars, { [v]: cle }) } : null;
}

/* ---------- 4. lecture de l'arbre ---------- */
function marcher(arbre, chemin, depuis) {
  let n = arbre;
  for (let i = depuis || 0; i < chemin.length; i++) {
    if (n === null || typeof n !== 'object') return undefined;
    n = n[chemin[i]];
    if (n === undefined) return undefined;
  }
  return n;
}
/* etat APRES l'ecriture de `valeur` au chemin `w` (undefined = effacement), sans copier la base */
function regarderApres(avant, w, valeur) {
  return function (p) {
    const m = Math.min(p.length, w.length); let commun = true;
    for (let i = 0; i < m; i++) if (p[i] !== w[i]) { commun = false; break; }
    if (!commun) return marcher(avant, p);
    if (p.length >= w.length) return marcher(valeur, p, w.length); /* sous le chemin ecrit */
    /* ancetre du chemin ecrit : copie legere des seuls noeuds du chemin */
    return fusion(marcher(avant, p), w.slice(p.length), valeur);
  };
}
function fusion(noeud, reste, valeur) {
  if (!reste.length) return valeur;
  const copie = (noeud !== null && typeof noeud === 'object') ? Object.assign({}, noeud) : {};
  const e = fusion(copie[reste[0]], reste.slice(1), valeur);
  if (e === undefined) delete copie[reste[0]]; else copie[reste[0]] = e;
  return Object.keys(copie).length ? copie : undefined;
}

function contexte(avant, apres, chemin, vars, auth, now) {
  return {
    vars, glob: {
      auth, now, root: new Instantane(p => marcher(avant, p), []),
      data: new Instantane(p => marcher(avant, p), chemin),
      newData: new Instantane(apres, chemin)
    }
  };
}

/* ---------- 5. droits ---------- */
/* auth : null ou { uid, token: { email, email_verified, ... } } ; renvoie true / false */
function peutLire(rules, avant, chemin, auth, now) {
  for (const n of chaine(rules, chemin)) {
    if (n.noeud['.read'] === undefined) continue;
    if (evaluer(n.noeud['.read'], contexte(avant, p => marcher(avant, p), n.chemin, n.vars, auth, now))) return true;
  }
  return false;
}

/* ecriture d'UN chemin ; renvoie null si permise, sinon un texte (« permission » ou « validation : ... ») */
function verifierEcriture(rules, avant, chemin, valeur, auth, now) {
  const apres = regarderApres(avant, chemin, valeur);
  const ch = chaine(rules, chemin);
  let permis = false;
  for (const n of ch) {
    if (n.noeud['.write'] === undefined) continue;
    if (evaluer(n.noeud['.write'], contexte(avant, apres, n.chemin, n.vars, auth, now))) { permis = true; break; }
  }
  if (!permis) return 'permission';
  /* .validate : chaque noeud de la chaine (ancetres et chemin ecrit) dont la nouvelle valeur existe */
  for (const n of ch) {
    if (n.noeud['.validate'] === undefined) continue;
    if (apres(n.chemin) === undefined) continue;
    if (!evaluer(n.noeud['.validate'], contexte(avant, apres, n.chemin, n.vars, auth, now))) return 'validation : ' + n.chemin.join('/');
  }
  /* descendants de la nouvelle valeur, si les regles atteignent le chemin ecrit */
  const dernier = ch[ch.length - 1];
  if (dernier.chemin.length === chemin.length && valeur !== null && typeof valeur === 'object') {
    const r = descendre(dernier.noeud, dernier.vars, chemin, valeur, avant, apres, auth, now);
    if (r) return r;
  }
  return null;
}
function descendre(noeudRegle, vars, chemin, valeur, avant, apres, auth, now) {
  for (const k of Object.keys(valeur)) {
    const e = enfantRegle(noeudRegle, vars, k); if (!e) continue;
    const cp = chemin.concat(k), v = valeur[k];
    if (e.noeud['.validate'] !== undefined && !evaluer(e.noeud['.validate'], contexte(avant, apres, cp, e.vars, auth, now))) return 'validation : ' + cp.join('/');
    if (v !== null && typeof v === 'object') { const r = descendre(e.noeud, e.vars, cp, v, avant, apres, auth, now); if (r) return r; }
  }
  return null;
}

/* index declare (« .indexOn ») pour une requete orderBy sur `champ` au chemin donne */
function indexDeclare(rules, chemin, champ) {
  const ch = chaine(rules, chemin); const d = ch[ch.length - 1];
  if (d.chemin.length !== chemin.length) return false;
  const ix = d.noeud['.indexOn']; if (ix === undefined) return false;
  return (Array.isArray(ix) ? ix : [ix]).indexOf(champ) > -1;
}

module.exports = { lireRegles, peutLire, verifierEcriture, indexDeclare, compiler, evaluer, marcher, regarderApres };
