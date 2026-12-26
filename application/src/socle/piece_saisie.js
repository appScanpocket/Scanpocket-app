/* Ecran Piece, onglet Produit : valeurs des champs, changement non enregistre et controle de saisie (calculs purs) */
function texteNombre(v) { return v === undefined || v === null || v === '' ? '' : String(v).replace('.', ','); }
/* valeurs de depart des champs (modification : celles de la piece ; creation : vides, avec le code scanne ou saisi) */
function valeursInitiales(it, code, prix) {
  if (!it) return { code: code || '', alts: '', ref: '', name: '', mn: '', tg: '', desc: '', note: '', cat: '', sc: '', fam: '', fo: '', pa: '', pd: '', pv: '', tva: '' };
  var pa = prix && prix.pa ? prix.pa : null, f = prix && prix.fiche ? prix.fiche : null;
  return { code: curOf(it), alts: (it.alts || []).join(', '), ref: it.ref || '', name: it.name || '', mn: texteNombre(it.mn), tg: texteNombre(it.tg), desc: it.desc || '', note: it.note || '', cat: it.cat || '', sc: it.sc || '', fam: it.fam || '', fo: it.fo || '',
    pa: pa ? texteNombre(pa.p) : '', pd: pa ? pa.d : '', pv: f && f.pv !== undefined ? texteNombre(f.pv) : '', tva: f && f.tva !== undefined ? texteNombre(f.tva) : '' };
}
function valeursModifiees(vals, init) { return Object.keys(init).some(function (k) { return String(vals[k] == null ? '' : vals[k]) !== String(init[k]); }); }
/* controle avant d'enregistrer ou de creer : renvoie la liste des problemes (vide = valide).
   trouver(code) = piece deja connue avec ce code ; prev = fiche actuelle (null en creation) : chaque code de la fiche doit lui appartenir a elle seule */
function controlerProduit(vals, creation, trouver, prev) {
  var e = [], code = String(vals.code).trim();
  if (!code) e.push('Saisis le code-barres.');
  if (!String(vals.name).trim()) e.push('Le nom est obligatoire.');
  if (code) {
    var ident = prev ? prev.code : code;
    codesDeLaFiche(prev || null, ident, vals).tous.forEach(function (c) {
      var o = trouver(c);
      if (o && o.code !== ident) e.push('Le code-barres ' + c + ' est déjà utilisé par « ' + o.name + ' ».');
    });
  }
  [['mn', 'Seuil de commande'], ['tg', 'Niveau cible'], ['pa', 'Prix d\'achat'], ['pv', 'Prix de vente'], ['tva', 'TVA']].forEach(function (c) {
    var v = String(vals[c[0]]).trim(); if (v !== '' && !isFinite(parseFloat(v.replace(',', '.')))) e.push(c[1] + ' : un nombre est attendu.');
    else if (v !== '' && parseFloat(v.replace(',', '.')) < 0) e.push(c[1] + ' : un nombre positif est attendu.');
  });
  var mn = nombreOuVide(vals.mn), tg = nombreOuVide(vals.tg);
  if (tg !== undefined && isFinite(tg) && mn === undefined) e.push("Niveau cible : renseigne d'abord un seuil de commande.");
  if (isFinite(mn) && isFinite(tg) && tg < mn) e.push('Le niveau cible doit être au moins égal au seuil de commande (' + fmt(mn) + ').');
  return e;
}
/* avertissements (on peut enregistrer quand meme apres confirmation) : cle de controle d'un code EAN / UPC fausse, reference deja portee par une autre piece */
function avertissementsProduit(vals, prev, vivantes) {
  var w = [], ident = prev ? prev.code : String(vals.code).trim(), c = codesDeLaFiche(prev || null, ident, vals);
  var mauvais = c.tous.filter(function (x) { return /^\d+$/.test(x) && (x.length === 8 || x.length === 12 || x.length === 13) && !eanOk(x); });
  if (mauvais.length) w.push('Le code ' + mauvais.join(', ') + ' ressemble à un code EAN / UPC mais sa clé de contrôle est incorrecte (faute de frappe probable).');
  var ref = String(vals.ref).trim().toLowerCase();
  var dup = ref ? vivantes.filter(function (x) { return x.code !== ident && String(x.ref == null ? '' : x.ref).trim().toLowerCase() === ref; })[0] : null;
  if (dup) w.push('La référence « ' + String(vals.ref).trim() + ' » existe déjà sur « ' + dup.name + ' ».');
  return w;
}
/* classement de la piece : categorie (cat), sous-categorie (sc), famille (fam) et fournisseur (fo), tous facultatifs */
var CLASSEMENT = ['cat', 'sc', 'fam', 'fo'];
var CLASSEMENT_LIB = { cat: 'Catégorie', sc: 'Sous-catégorie', fam: 'Famille', fo: 'Fournisseur' };
function memeTexte(a, b) { return String(a == null ? '' : a).trim().toLowerCase() === String(b == null ? '' : b).trim().toLowerCase(); }
/* valeurs deja utilisees pour le champ f, triees ; la sous-categorie est limitee a la categorie choisie, la famille a la categorie et a la sous-categorie choisies */
function suggestionsClassement(pieces, f, form) {
  var vus = {}, out = [];
  pieces.forEach(function (it) {
    var v = String(it[f] == null ? '' : it[f]).trim(); if (!v || vus[v.toLowerCase()]) return;
    if ((f === 'sc' || f === 'fam') && String(form.cat || '').trim() && !memeTexte(it.cat, form.cat)) return;
    if (f === 'fam' && String(form.sc || '').trim() && !memeTexte(it.sc, form.sc)) return;
    vus[v.toLowerCase()] = 1; out.push(v);
  });
  return out.sort(function (a, b) { return a.localeCompare(b, 'fr'); });
}
/* une ligne de resume : « Categorie › Sous-categorie › Famille · Fournisseur » ('' si rien n'est renseigne) */
function resumeClassement(v) {
  var chemin = [v.cat, v.sc, v.fam].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' › '), fo = String(v.fo || '').trim();
  return chemin + (chemin && fo ? ' · ' : '') + fo;
}
