/* Import d'un fichier (Excel .xlsx ou CSV) : lecture, colonnes reconnues par leur NOM, lignes regroupees par reference, analyse avant d'importer, plan d'ecriture.
   Calculs purs (aucun acces a l'ecran ni au reseau) ; la lecture d'un fichier .xlsx utilise la decompression du navigateur. */
function normColonne(h) { return String(h == null ? '' : h).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); }
function normRef(r) { return String(r == null ? '' : r).trim().toLowerCase(); }
function nlNorm(t) { return String(t == null ? '' : t).replace(/\r\n?/g, '\n').trim(); }
function cleLigne(l) { return [l.mg || DEFMAG, l.em, l.cd, l.un, l.pe, l.lt].map(function (x) { return String(x == null ? '' : x).trim().toLowerCase(); }).join(''); }
/* noms de colonnes reconnus (sans tenir compte des accents, majuscules, espaces, tirets) ; le premier de la liste a la priorite */
var IMP_SYN = {
  ref: ['reference', 'ref', 'referenceproduit', 'refproduit', 'refinterne'],
  code: ['codebarres', 'codebarre', 'codesbarres', 'codeean', 'ean', 'gtin', 'barcode', 'code'],
  name: ['nomduproduit', 'nom', 'designation', 'libelleduproduit', 'libelle', 'produit', 'intitule'],
  qty: ['quantite', 'qte', 'qty', 'quantiteenstock', 'stockactuel', 'stock'],
  loc: ['emplacement', 'emplacementpardefaut', 'location', 'empl'],
  note: ['note', 'notes', 'commentaire', 'commentaires', 'remarque', 'remarques'],
  desc: ['description', 'descriptif'],
  cat: ['categorie', 'categorieproduit', 'categorydeproduit', 'category'],
  sc: ['souscategorie', 'souscategorieproduit', 'subcategory'],
  fam: ['famille', 'familleproduit', 'familledeproduit', 'family'],
  fo: ['fournisseur', 'fournisseurprincipal', 'supplier', 'vendor'],
  mg: ['magasin', 'nomdumagasin', 'entrepot', 'depot', 'warehouse'],
  cd: ['conditionnement', 'conditionnementdustock', 'packaging'],
  un: ['unite', 'unites', 'unitedestock', 'unitenstock', 'uom'],
  pe: ['datedeperemption', 'peremption', 'dlc', 'dluo', 'dateexpiration', 'expiration'],
  lt: ['numerodelot', 'numerolotstock', 'numerodulotdustock', 'nolot', 'lot'],
  mn: ['limitedecommande', 'seuildecommande', 'seuil', 'stockminimum', 'stockmin', 'minimum', 'niveaubas', 'limitebasse'],
  tg: ['niveaucible', 'cible', 'commanderjusqua', 'stockcible', 'niveaudecommande'],
  pa: ['prixdachat', 'prixachat', 'pa', 'coutunitaire', 'coutdachat'],
  pv: ['prixdevente', 'prixvente', 'pv'],
  tva: ['tva', 'tauxtva', 'tauxdetva']
};
var IMP_LAB = { ref: 'Référence', code: 'Code-barres', name: 'Nom', qty: 'Quantité', loc: 'Emplacement', note: 'Note', desc: 'Description', cat: 'Catégorie', sc: 'Sous-catégorie', fam: 'Famille', fo: 'Fournisseur', mg: 'Magasin', cd: 'Conditionnement', un: 'Unité', pe: 'Péremption', lt: 'Lot', mn: 'Seuil de commande', tg: 'Niveau cible', pa: "Prix d'achat", pv: 'Prix de vente', tva: 'TVA' };
var IMP_RAISONS = [['stock', 'stock'], ['ligne', 'nouvelle ligne de stock'], ['loc', 'emplacement'], ['mg', 'magasin'], ['cd', 'conditionnement'], ['un', 'unité'], ['pe', 'péremption'], ['lt', 'lot'], ['mn', 'seuil de commande'], ['tg', 'niveau cible'], ['name', 'nom'], ['ref', 'référence'], ['code', 'code-barres'], ['note', 'note'], ['desc', 'description']];
var SCI = /^[0-9]+([.,][0-9]+)?e[+-]?[0-9]+$/i;

/* ----- lecture d'un fichier ----- */
function parseCSV(t) {
  t = t.replace(/^﻿/, '');
  var premiere = t.split(/\r?\n/)[0] || '', sep = premiere.split(';').length >= premiere.split(',').length ? ';' : ',';
  var rows = [], r = [], f = '', q = false, i, c;
  for (i = 0; i < t.length; i++) {
    c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === sep) { r.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; r.push(f); rows.push(r); r = []; f = ''; }
    else f += c;
  }
  if (f !== '' || r.length) { r.push(f); rows.push(r); }
  return rows.filter(function (x) { return x.some(function (v) { return v.trim(); }); });
}
function texteXml(s) {
  return s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, function (m, g) {
    if (g.charAt(0) === '#') { var c = /^#x/i.test(g) ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10); return String.fromCodePoint(c); }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[g.toLowerCase()];
  });
}
function indexColonne(lettres) { var n = 0; for (var i = 0; i < lettres.length; i++) n = n * 26 + lettres.charCodeAt(i) - 64; return n - 1; }
/* lignes de la premiere feuille d'un fichier .xlsx (tampon) : promesse de [[texte]] */
function lignesXlsx(tampon) {
  var z = zipEntrees(tampon);
  var feuille = Object.keys(z.e).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort(function (a, b) { return parseInt(a.match(/(\d+)\.xml$/)[1], 10) - parseInt(b.match(/(\d+)\.xml$/)[1], 10); })[0];
  if (!feuille) return Promise.reject(new Error('Aucune feuille trouvée dans ce fichier Excel'));
  return Promise.all([zipLireTexte(z, 'xl/sharedStrings.xml'), zipLireTexte(z, feuille)]).then(function (a) {
    var ss = [], m, re = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    if (a[0]) while ((m = re.exec(a[0]))) { var t = '', mm, rt = /<t\b[^>]*>([\s\S]*?)<\/t>/g; while ((mm = rt.exec(m[1]))) t += mm[1]; ss.push(texteXml(t)); }
    var rows = [], mr, rr = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g;
    while ((mr = rr.exec(a[1] || ''))) {
      if (mr[1] === undefined) continue;
      var row = [], mc, rc = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      while ((mc = rc.exec(mr[1]))) {
        var rf = /\br="([A-Z]+)[0-9]*"/.exec(mc[1]), ty = /\bt="([^"]*)"/.exec(mc[1]);
        if (!rf) continue;
        var corps = mc[2] || '', v = '', vm = /<v>([\s\S]*?)<\/v>/.exec(corps);
        if (ty && ty[1] === 's' && vm) v = ss[parseInt(vm[1], 10)] || '';
        else if (ty && ty[1] === 'inlineStr') { var x, tt = '', is = /<t\b[^>]*>([\s\S]*?)<\/t>/g; while ((x = is.exec(corps))) tt += x[1]; v = texteXml(tt); }
        else if (vm && !(ty && ty[1] === 'e')) v = texteXml(vm[1]);
        row[indexColonne(rf[1])] = v;
      }
      for (var j = 0; j < row.length; j++) if (row[j] === undefined) row[j] = '';
      rows.push(row);
    }
    return rows;
  });
}
/* lit un fichier choisi (.xlsx ou texte CSV) : promesse de lignes de cellules ; un CSV mal decode en UTF-8 est relu en Windows-1252 */
function lireFichierImport(fichier) {
  if (/\.xlsx$/i.test((fichier && fichier.name) || '')) return fichier.arrayBuffer().then(lignesXlsx);
  return new Promise(function (res, rej) {
    var relu = false, rd = new FileReader();
    rd.onload = function () {
      var t = String(rd.result);
      if (t.indexOf('�') > -1 && !relu) { relu = true; rd.readAsText(fichier, 'windows-1252'); return; }
      res(parseCSV(t));
    };
    rd.onerror = function () { rej(new Error('Lecture du fichier impossible')); };
    rd.readAsText(fichier, 'utf-8');
  });
}
/* ----- colonnes ----- */
function carteColonnes(entete) {
  var nh = entete.map(normColonne), map = {}, used = {};
  Object.keys(IMP_SYN).forEach(function (f) {
    for (var s = 0; s < IMP_SYN[f].length; s++) { var k = nh.indexOf(IMP_SYN[f][s]); if (k > -1 && !used[k]) { map[f] = k; used[k] = 1; break; } }
  });
  return { map: map, used: used };
}
/* la premiere ligne ressemble-t-elle a un en-tete de colonnes (fonction pure) ? au moins 2 cellules remplies, toutes avec une lettre, aucune purement numerique, aucun caractere de controle */
function enteteLisible(head) {
  var c = head.filter(function (v) { return v; });
  return c.length >= 2 && c.every(function (v) { return /[A-Za-zÀ-ɏ]/.test(v) && !/^[\d\s.,+-]+$/.test(v) && !/[\u0000-\u001f\u007f]/.test(v); });
}
/* un code, une reference ou un nom contenant un caractere de controle (octets illisibles) : la ligne est refusee */
function aCaractereControle(t) { return /[\u0000-\u001f\u007f]/.test(String(t == null ? '' : t)); }
/* rows = lignes de cellules ; la premiere ligne non vide est l'en-tete. Sans en-tete reconnu : ancien format par position (Code, Nom, Quantite, Emplacement, Note) */
function tableauImport(rows) {
  var hi = 0;
  while (hi < rows.length && !rows[hi].some(function (v) { return String(v == null ? '' : v).trim(); })) hi++;
  var head = (rows[hi] || []).map(function (v) { return String(v == null ? '' : v).trim(); }), m = carteColonnes(head);
  if (m.map.code === undefined && m.map.ref === undefined && enteteLisible(head)) {
    /* en-tete lisible mais ni « Code-barres » ni « Reference » : on ne devine pas, le fichier est refuse (rien n'est lu comme des articles) */
    return { head: head, map: m.map, used: m.used, body: [], positional: false, sansCode: true };
  }
  if (m.map.code === undefined && m.map.ref === undefined) {
    var premier = String((rows[hi] || [])[0] || '').trim();
    return { head: ['Code', 'Nom', 'Quantité', 'Emplacement', 'Note'], map: { code: 0, name: 1, qty: 2, loc: 3, note: 4 }, used: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1 }, body: /^code/i.test(premier) ? rows.slice(hi + 1) : rows.slice(hi), positional: true };
  }
  return { head: head, map: m.map, used: m.used, body: rows.slice(hi + 1), positional: false };
}
/* le fichier vient-il du systeme externe ? (colonnes typiques) */
function ressembleExterne(tb) {
  var h = ((tb && tb.head) || []).map(normColonne), cles = ['statutqualite', 'numerolotinterne', 'projet', 'fournisseurpardefaut', 'limitedecommande', 'souscategorie'];
  return cles.filter(function (k) { return h.indexOf(k) > -1; }).length >= 2;
}
/* date de peremption lue dans un fichier : AAAA-MM-JJ (avec ou sans heure), JJ/MM/AAAA ou numero de serie Excel */
function dateImport(v) {
  v = String(v == null ? '' : v).trim(); if (!v) return '';
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/.exec(v); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  if (/^\d{5}(\.\d+)?$/.test(v)) { var d = new Date(Math.round((Number(v) - 25569) * 864e5)); if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10); }
  return v;
}
/* ----- analyse ----- */
/* tb = tableauImport ; ctx = { brutes (toutes les fiches), vivantes, trouver(code), stocksLignes(it) -> { idLigne: stock }, magasins (noms), garderStock, appliquerCodes }
   Regroupe les lignes du fichier par piece (reference ou code-barres) ; chaque ligne du fichier est une ligne de stock (magasin, emplacement, conditionnement, unite, peremption, lot) ; deux lignes identiques s'additionnent. */
function analyserImport(tb, ctx) {
  var seq220 = 0;
  ctx.brutes.forEach(function (it) { [it.code, it.cur].concat(it.alts || []).forEach(function (c) { if (c && /^220\d{10}$/.test(c)) { var n = parseInt(c.slice(3, 12), 10); if (n > seq220) seq220 = n; } }); });
  var genere = function (ref) {
    var pfx, corps, code;
    if (/^\d{1,9}$/.test(ref)) { pfx = '210'; corps = pfx + ('000000000' + ref).slice(-9); code = corps + eanCle(corps); return { pfx: pfx, code: code, conflict: !!ctx.trouver(code) }; }
    pfx = '220';
    do { seq220++; corps = pfx + ('000000000' + seq220).slice(-9); code = corps + eanCle(corps); } while (ctx.trouver(code));
    return { pfx: pfx, code: code, conflict: false };
  };
  var pl = { badChar: 0, charEx: [], lines: 0, skip: 0, sci: 0, badQty: 0, noQty: 0, plan: [], nLines: 0, nNew: 0, nUpd: 0, nSame: 0, lNew: 0, lUpd: 0, lSame: 0, nCode: 0, nRef: 0, nConf: 0, up: 0, down: 0, codeEx: [], confEx: [], badKey: 0, keyEx: [], gen: {}, genEx: [], why: {}, whyEx: {}, newMags: [], hasQty: tb.map.qty !== undefined, positional: tb.positional, nPx: 0 };
  var g = Object.create(null), ordre = [], canon = {};
  var nombre = function (t) { t = String(t == null ? '' : t).replace(/\s/g, '').replace(',', '.'); if (t === '') return undefined; var n = Number(t); return isFinite(n) && n >= 0 ? n : undefined; };
  ctx.magasins.forEach(function (n) { canon[slugMagasin(n)] = n; });
  var cell = function (r, f) { var k = tb.map[f]; return k === undefined ? '' : String(r[k] == null ? '' : r[k]).trim(); };
  tb.body.forEach(function (r) {
    var ref = cell(r, 'ref'), code = cell(r, 'code');
    if (!ref && !code) { if (r.some(function (v) { return String(v == null ? '' : v).trim(); })) pl.skip++; return; }
    if (aCaractereControle(code) || aCaractereControle(ref) || aCaractereControle(cell(r, 'name'))) { pl.badChar++; if (pl.charEx.length < 3) pl.charEx.push('ligne ' + (tb.body.indexOf(r) + 2)); return; } /* octets illisibles : ligne refusee, jamais importee */
    pl.lines++;
    if (SCI.test(code) || SCI.test(ref)) pl.sci++;
    if (/^\d+$/.test(code) && (code.length === 8 || code.length === 12 || code.length === 13) && !eanOk(code)) { pl.badKey++; if (pl.keyEx.length < 3) pl.keyEx.push(code); }
    var cle = (tb.map.ref !== undefined && ref) ? 'r:' + normRef(ref) : 'c:' + code, gr = g[cle];
    if (!gr) { gr = g[cle] = { ref: '', code: '', name: '', desc: '', note: '', mn: undefined, lines: [], lmap: Object.create(null), n: 0 }; ordre.push(cle); }
    gr.n++;
    if (!gr.ref && ref) gr.ref = ref;
    if (!gr.code && code) gr.code = code;
    var v = cell(r, 'name'); if (!gr.name && v) gr.name = v;
    v = cell(r, 'desc'); if (!gr.desc && v) gr.desc = nlNorm(v);
    v = cell(r, 'note'); if (!gr.note && v) gr.note = v;
    CLASSEMENT.forEach(function (f) { v = cell(r, f); if (!gr[f] && v) gr[f] = v; });
    v = cell(r, 'mn'); if (gr.mn === undefined && v !== '') { var mnn = Number(v.replace(/\s/g, '').replace(',', '.')); if (isFinite(mnn) && mnn >= 0) gr.mn = mnn; }
    v = cell(r, 'tg'); if (gr.tg === undefined && v !== '') { var cbn = Number(v.replace(/\s/g, '').replace(',', '.')); if (isFinite(cbn) && cbn >= 0) gr.tg = cbn; }
    var mg = cell(r, 'mg') || DEFMAG, sl = slugMagasin(mg);
    if (canon[sl]) mg = canon[sl]; else if (mg !== DEFMAG) { canon[sl] = mg; pl.newMags.push(mg); }
    var ln = { mg: mg, em: cell(r, 'loc'), cd: cell(r, 'cd'), un: cell(r, 'un'), pe: dateImport(cell(r, 'pe')), lt: cell(r, 'lt'), q: 0, hasQ: false }, lk = cleLigne(ln), L = gr.lmap[lk];
    if (!L) { L = gr.lmap[lk] = ln; gr.lines.push(L); }
    var rq = 0;
    if (pl.hasQty) {
      v = cell(r, 'qty');
      if (v === '') pl.noQty++;
      else { var qn = Number(v.replace(/\s/g, '').replace(',', '.')); if (!isFinite(qn)) pl.badQty++; else { L.q = r3(L.q + qn); L.hasQ = true; rq = qn; } }
    }
    var pan = nombre(cell(r, 'pa')), pvn = nombre(cell(r, 'pv')), tvn = nombre(cell(r, 'tva'));
    if (pan !== undefined) { gr.ps = (gr.ps || 0) + pan; gr.pc = (gr.pc || 0) + 1; if (rq > 0) { gr.pwa = (gr.pwa || 0) + pan * rq; gr.pw = (gr.pw || 0) + rq; } }
    if (pvn !== undefined) { gr.vs = (gr.vs || 0) + pvn; gr.vc = (gr.vc || 0) + 1; if (rq > 0) { gr.vwa = (gr.vwa || 0) + pvn * rq; gr.vw = (gr.vw || 0) + rq; } }
    if (tvn !== undefined && gr.tva === undefined && tvn <= 100) gr.tva = tvn;
  });
  ordre.forEach(function (cle) {
    var gr = g[cle], r2 = function (x) { return Math.round(x * 100) / 100; };
    var pa = gr.pw > 0 ? gr.pwa / gr.pw : (gr.pc ? gr.ps / gr.pc : undefined), pv = gr.vw > 0 ? gr.vwa / gr.vw : (gr.vc ? gr.vs / gr.vc : undefined);
    gr.px = (pa !== undefined || pv !== undefined || gr.tva !== undefined) ? { pa: pa === undefined ? undefined : r2(pa), pv: pv === undefined ? undefined : r2(pv), tva: gr.tva } : null;
    if (gr.px && gr.px.pa !== undefined) pl.nPx++;
  });
  var refMap = Object.create(null); ctx.vivantes.forEach(function (it) { if (it.ref) { var k = normRef(it.ref); if (!refMap[k]) refMap[k] = it; } });
  var matched = Object.create(null), ct = function (t) { t = String(t == null ? '' : t).replace(/\s+/g, ' '); return t.length > 34 ? t.slice(0, 32) + '…' : t; };
  var ATTR = { em: 'loc', mg: 'mg', cd: 'cd', un: 'un', pe: 'pe', lt: 'lt' };
  ordre.forEach(function (cle) {
    var gr = g[cle]; pl.nLines += gr.lines.length;
    var A = gr.ref ? refMap[normRef(gr.ref)] : null, B = gr.code ? ctx.trouver(gr.code) : (gr.ref ? ctx.trouver(gr.ref) : null), item = A || B;
    var o = { gr: gr, item: item, isNew: !item, conflict: false, codeChange: false, refSet: false, fiche: false, lgChange: false, lines: [], fl: {}, note: gr.note };
    if ((A && B && A !== B) || (item && matched[item.code])) {
      o.conflict = true; pl.nConf++;
      if (pl.confEx.length < 3) pl.confEx.push((gr.ref || '') + (gr.ref && gr.code ? ' / ' : '') + (gr.code || ''));
      pl.plan.push(o); return;
    }
    o.ident = item ? item.code : (gr.code || gr.ref);
    if (!item && !gr.code && gr.ref) {
      var gn = genere(gr.ref);
      if (gn.conflict) { o.conflict = true; pl.nConf++; if (pl.confEx.length < 3) pl.confEx.push(gr.ref + ' (code ' + gn.code + ' déjà utilisé)'); pl.plan.push(o); return; }
      o.ident = gn.code; o.gen = gn.pfx; pl.gen[gn.pfx] = (pl.gen[gn.pfx] || 0) + 1;
      if (pl.genEx.length < 3) pl.genEx.push(gr.ref + ' → ' + gn.code);
    }
    var EL = item ? linesOf(item) : [], LS = item ? ctx.stocksLignes(item) : {}, used = {}, une = EL.length === 1 && gr.lines.length === 1;
    if (item) {
      matched[item.code] = 1;
      if (gr.code && gr.code !== curOf(item) && ctx.appliquerCodes) { o.codeChange = true; pl.nCode++; if (pl.codeEx.length < 3) pl.codeEx.push((gr.ref || item.ref || item.name) + ' : ' + curOf(item) + ' → ' + gr.code); }
      if (gr.ref && normRef(item.ref) !== normRef(gr.ref)) { o.refSet = true; if (item.ref) pl.nRef++; }
      if (o.codeChange) o.fl.code = ct(curOf(item)) + ' → ' + ct(gr.code);
      if (o.refSet) o.fl.ref = ct(item.ref || '(vide)') + ' → ' + ct(gr.ref);
      if (gr.name && gr.name !== item.name) o.fl.name = ct(item.name) + ' → ' + ct(gr.name);
      if (o.note && o.note !== (item.note || '')) o.fl.note = ct(item.note || '(vide)') + ' → ' + ct(o.note);
      if (gr.desc && gr.desc !== nlNorm(item.desc)) o.fl.desc = 'texte différent';
      CLASSEMENT.forEach(function (f) { if (gr[f] && gr[f] !== (item[f] || '')) o.fl[f] = ct(item[f] || '(vide)') + ' → ' + ct(gr[f]); });
      if (gr.mn !== undefined && gr.mn !== item.mn) o.fl.mn = (item.mn === undefined ? '(vide)' : fmt(item.mn)) + ' → ' + fmt(gr.mn);
      if (gr.tg !== undefined && gr.tg !== item.tg) o.fl.tg = (item.tg === undefined ? '(vide)' : fmt(item.tg)) + ' → ' + fmt(gr.tg);
      o.fiche = Object.keys(o.fl).length > 0;
    }
    gr.lines.forEach(function (fl) {
      var lo = { fl: fl, ex: null, attr: {}, q: null, d: 0, cur: 0, isNew: true, id: null };
      if (item) {
        var ex = null, e;
        if (une) ex = EL[0]; else for (e = 0; e < EL.length; e++) { if (!used[EL[e].id] && cleLigne(EL[e]) === cleLigne(fl)) { ex = EL[e]; break; } }
        if (ex) {
          used[ex.id] = 1; lo.ex = ex; lo.isNew = false; lo.id = ex.id;
          /* une seule ligne de chaque cote : c'est la meme ligne, le fichier met a jour ses champs (sans jamais les vider) */
          if (une) Object.keys(ATTR).forEach(function (f) {
            var fv = fl[f]; if (f === 'mg' && tb.map.mg === undefined) fv = '';
            if (fv && fv !== ex[f]) { lo.attr[f] = fv; if (!o.fl[ATTR[f]]) o.fl[ATTR[f]] = ct(ex[f] || '(vide)') + ' → ' + ct(fv); }
          });
        }
      }
      if (pl.hasQty) {
        lo.q = fl.hasQ ? fl.q : 0;
        lo.cur = lo.ex ? (LS[lo.ex.id] || 0) : 0;
        lo.d = (item && ctx.garderStock) ? 0 : r3(lo.q - lo.cur);
        if (lo.d > 0) pl.up++; else if (lo.d < 0) pl.down++;
        if (item && lo.ex && lo.d && !o.fl.stock) o.fl.stock = (gr.lines.length > 1 ? lgLabel(fl) + ' : ' : '') + 'app ' + fmt(lo.cur) + ' → fichier ' + fmt(lo.q) + ' (' + (lo.d > 0 ? '+' : '−') + fmt(Math.abs(lo.d)) + ')';
      }
      if (item) {
        if (lo.isNew) { o.lgChange = true; pl.lNew++; if (!o.fl.ligne) o.fl.ligne = ct(lgLabel(fl)); }
        else if (lo.d || Object.keys(lo.attr).length) pl.lUpd++; else pl.lSame++;
        if (Object.keys(lo.attr).length) o.lgChange = true;
      } else pl.lNew++;
      o.lines.push(lo);
    });
    if (item) Object.keys(o.fl).forEach(function (k) {
      pl.why[k] = (pl.why[k] || 0) + 1; (pl.whyEx[k] = pl.whyEx[k] || []);
      if (pl.whyEx[k].length < 2) pl.whyEx[k].push((gr.ref || item.name) + ' : ' + o.fl[k]);
    });
    if (!item) pl.nNew++; else if (Object.keys(o.fl).length) pl.nUpd++; else pl.nSame++;
    pl.plan.push(o);
  });
  return pl;
}
/* messages de l'apercu : { resume, colonnes, avertissements, stock } (textes) ; peutImporter = vrai si l'import est permis */
function messagesImport(pl, tb, opt) {
  var L = [], groupes = pl.plan.length;
  L.push(pl.lines + ' ligne(s) lue(s) → ' + groupes + ' article(s), ' + pl.nLines + ' ligne(s) de stock');
  L.push(pl.nNew + ' nouvelle(s), ' + pl.nUpd + ' mise(s) à jour, ' + pl.nSame + ' inchangée(s)');
  L.push('Lignes de stock : ' + pl.lNew + ' nouvelle(s), ' + pl.lUpd + ' mise(s) à jour, ' + pl.lSame + ' inchangée(s)');
  if (pl.nUpd) {
    L.push('Détail des mises à jour :');
    IMP_RAISONS.forEach(function (k) { if (pl.why[k[0]]) L.push('  • ' + k[1] + ' : ' + pl.why[k[0]] + ' article(s)  (ex. ' + pl.whyEx[k[0]].join(' ; ') + ')'); });
  }
  if (pl.nCode) L.push(pl.nCode + ' code(s)-barres modifié(s) (l\'ancien reste reconnu) : ' + pl.codeEx.join(' ; ') + (pl.nCode > pl.codeEx.length ? ' …' : ''));
  if (pl.nRef) L.push(pl.nRef + ' référence(s) modifiée(s)');
  if (pl.nPx && !opt.voitPrix) L.push("Les colonnes de prix du fichier sont ignorées (réservées à l'Admin, au SuperUser et à la Finance).");
  if (pl.nConf) L.push('✗ ' + pl.nConf + ' conflit(s) non importé(s) (la référence et le code-barres désignent deux articles différents) : ' + pl.confEx.join(' ; '));
  if (pl.gen['210'] || pl.gen['220']) L.push('Codes-barres générés (champ vide) : ' + (pl.gen['210'] ? pl.gen['210'] + ' en 210 (référence numérique)' : '') + (pl.gen['210'] && pl.gen['220'] ? ', ' : '') + (pl.gen['220'] ? pl.gen['220'] + ' en 220 (numéro suivant)' : '') + ' · ex. ' + pl.genEx.join(' ; '));
  if (pl.skip) L.push(pl.skip + ' ligne(s) sans référence ni code-barres ignorée(s) (totaux, lignes vides…)');
  if (pl.newMags.length && opt.estAdmin) L.push(pl.newMags.length + ' magasin(s) seront créé(s) : ' + pl.newMags.slice(0, 6).join(', ') + (pl.newMags.length > 6 ? ' …' : ''));
  var rec = Object.keys(tb.map).map(function (f) { return IMP_LAB[f] + ' ← ' + tb.head[tb.map[f]]; }), ign = tb.head.filter(function (h, i) { return !tb.used[i] && h; });
  var W = [];
  if (tb.sansCode) W.push('✗ Aucune colonne « Code-barres » ni « Référence » reconnue dans l\'en-tête (' + tb.head.filter(Boolean).slice(0, 8).join(', ') + ') : rien ne sera importé. Renomme une colonne ou ajoute-la.');
  if (pl.badChar) W.push('✗ ' + pl.badChar + ' ligne(s) refusée(s) : caractère de contrôle (octets illisibles) dans le code, la référence ou le nom (' + pl.charEx.join(', ') + ')');
  if (!opt.synchro) W.push("⚠ Données non synchronisées : l'aperçu compare avec la copie de cet appareil, pas avec le serveur.");
  if (pl.sci) W.push('⚠ ' + pl.sci + ' code(s) en notation scientifique (ex. 3,18E+18) : le fichier a été abîmé par Excel. Importe le fichier .xlsx d\'origine.');
  if (pl.badKey) W.push('⚠ ' + pl.badKey + ' code(s)-barres à clé de contrôle invalide (ex. ' + pl.keyEx.join(', ') + ') : à vérifier, l\'import reste possible');
  if (pl.badQty) W.push('⚠ ' + pl.badQty + ' quantité(s) illisible(s) ignorée(s)');
  if (pl.hasQty && pl.noQty) W.push(pl.noQty + ' ligne(s) sans quantité (comptées pour 0)');
  if (!pl.hasQty) W.push("Aucune colonne de quantité : le stock n'est pas modifié.");
  if (pl.newMags.length && !opt.estAdmin) W.push('✗ Magasin(s) inconnu(s) : ' + pl.newMags.slice(0, 6).join(', ') + (pl.newMags.length > 6 ? ' …' : '') + '. Un Admin doit les créer (Administration > Magasins) ou faire cet import.');
  return {
    resume: L.join('\n'),
    colonnes: (tb.positional ? "En-tête non reconnu : colonnes lues dans l'ordre Code, Nom, Quantité, Emplacement, Note.\n" : 'Colonnes reconnues : ' + rec.join(' · ') + '\n') + (ign.length ? 'Colonnes ignorées : ' + ign.slice(0, 30).join(', ') + (ign.length > 30 ? ' …' : '') : ''),
    avertissements: W.join('\n'),
    stock: (pl.up || pl.down) ? 'Stock : ' + pl.up + ' ligne(s) en hausse, ' + pl.down + ' en baisse (lignes « Import » dans le journal).' : 'Aucun changement de stock.',
    peutImporter: !!pl.plan.length && pl.sci === 0 && !(pl.newMags.length > 0 && !opt.estAdmin)
  };
}
/* plan d'ecriture d'un import analyse : { fiches (a ecrire), mouvements ([[code, ecart, extra]]), prix ([{ code, px }]) } ; source = « Import Excel » ou « Import CSV » */
function planEcritureImport(pl, source, avecPrix, moi, maintenant) {
  var fiches = [], mouvements = [], prix = [];
  pl.plan.forEach(function (o) {
    if (o.conflict) return;
    var gr = o.gr, it = o.item, res = it ? linesOf(it) : [];
    if (avecPrix && gr.px && gr.px.pa !== undefined) prix.push({ code: o.ident, px: gr.px });
    /* lignes de la piece apres import : champs mis a jour, lignes nouvelles ajoutees (stock de depart 0, le stock arrive par un mouvement « Import ») */
    o.lines.forEach(function (lo) {
      if (lo.ex) { var t = res.filter(function (l) { return l.id === lo.ex.id; })[0]; if (t) for (var f in lo.attr) t[f] = lo.attr[f]; }
      else { var fl = lo.fl; lo.id = res.length ? nouvelIdLigne() : LG0; res.push({ id: lo.id, mg: fl.mg, em: fl.em, cd: fl.cd, un: fl.un, pe: fl.pe, lt: fl.lt, q: 0 }); }
    });
    var useLg = !(res.length === 1 && ligneSimple(res[0])) || !!(it && it.lg);
    if (o.isNew || o.fiche || o.lgChange) {
      var c = {};
      if (it) { for (var k in it) c[k] = it[k]; } else { c.code = o.ident; c.qty = 0; c.c = maintenant; c.cb = moi; }
      c.name = gr.name || (it ? it.name : o.ident);
      if (gr.ref) c.ref = gr.ref; if (gr.desc) c.desc = gr.desc; if (gr.mn !== undefined) c.mn = gr.mn; if (gr.tg !== undefined) c.tg = gr.tg;
      CLASSEMENT.forEach(function (f) { if (gr[f]) c[f] = gr[f]; });
      if (o.note || o.isNew) c.note = o.note;
      if (o.codeChange) {
        /* nouveau code-barres actuel ; l'ancien reste reconnu au scan */
        var alts = (it.alts || []).filter(function (x) { return x !== gr.code && x !== it.code; }), vieux = curOf(it);
        if (vieux !== it.code && vieux !== gr.code && alts.indexOf(vieux) < 0) alts.push(vieux);
        if (gr.code !== it.code && alts.indexOf(it.code) < 0) alts.push(it.code);
        c.cur = gr.code === it.code ? undefined : gr.code; c.alts = alts.length ? alts : undefined;
      }
      if (useLg) { c.lg = res; c.loc = res[0].em; } else { delete c.lg; c.loc = res[0].em; }
      c.t = maintenant; c.by = moi;
      normaliserLignes(c);
      fiches.push(c);
    }
    if (pl.hasQty) o.lines.forEach(function (lo) {
      if (o.isNew || lo.d) mouvements.push([o.ident, lo.d, { type: 'import', saisie: lo.q, note: source, lg: useLg ? lo.id : undefined }]);
    });
  });
  return { fiches: fiches, mouvements: mouvements, prix: prix };
}
/* prix a ecrire pour un import : prix d'achat moyen pondere, date d'effet = aujourd'hui, seulement si le prix change ; fiche(code) = enregistrement actuel ou null */
function planPrixImport(jobs, fiche, aujourdhui, moi, maintenant) {
  var out = [];
  jobs.forEach(function (j) {
    var px = j.px, r = fiche(j.code) || { h: {} }, cur = null, hist = Object.keys(r.h || {}).sort().reverse();
    for (var i = 0; i < hist.length; i++) if (hist[i] <= aujourdhui) { cur = { d: hist[i], p: Number(r.h[hist[i]]) }; break; }
    var nr = { h: {} }, ch = false; Object.keys(r.h || {}).forEach(function (d) { nr.h[d] = r.h[d]; });
    if (px.pa !== undefined && (!cur || Math.abs(cur.p - px.pa) >= 0.005)) { nr.h[aujourdhui] = px.pa; ch = true; }
    if (px.pv !== undefined && px.pv !== r.pv) { nr.pv = px.pv; ch = true; } else if (r.pv !== undefined) nr.pv = r.pv;
    if (px.tva !== undefined && px.tva !== r.tva) { nr.tva = px.tva; ch = true; } else if (r.tva !== undefined) nr.tva = r.tva;
    if (!ch || !Object.keys(nr.h).length) return;
    nr.t = maintenant; nr.by = moi; out.push({ code: j.code, rec: nr });
  });
  return out;
}
