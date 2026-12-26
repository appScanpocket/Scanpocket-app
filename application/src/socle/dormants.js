/* Articles dormants (calculs purs, aucun acces a l'ecran ni au reseau), a partir du journal complet gardé sur l'appareil.
   - « sans mouvement » : aucun mouvement de stock (entree, sortie, import, reception, inventaire) depuis N mois ; un article tout neuf (cree depuis moins de N mois) n'est pas dormant ;
   - « a recompter » : jamais compte (aucun mouvement « inventaire »), ou dernier comptage de plus de N mois, pour un article qui a du stock (un stock nul n'est pas a compter) ; « jamais compte » est repere a part.
   Un article peut etre dans les deux listes. */
var DORMANT_MOIS = 6;
var DORMANT_MOIS_CHOIX = [[3, '3 mois'], [6, '6 mois'], [12, '12 mois'], [18, '18 mois'], [24, '24 mois']];
var DORMANT_TYPES = ['entree', 'sortie', 'import', 'reception', 'inventaire'];
/* instant (ms) il y a `mois` mois calendaires */
function ilYaMois(maintenant, mois) { var d = new Date(maintenant); d.setMonth(d.getMonth() - mois); return d.getTime(); }
/* nombre de mois entiers ecoules entre t et maintenant */
function moisEcoules(t, maintenant) {
  var a = new Date(t), b = new Date(maintenant), m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) m--;
  return Math.max(0, m);
}
/* pieces = fiches vivantes ; lignes = journal (Journal.contexte().lignes) ; stocks = Journal.contexte().stocks ; mois = N ; maintenant = ms.
   Renvoie { sansMouvement, aRecompter, mois, seuil } ; chaque element = { it, stock, dernier (ms ou 0), jamais (vrai : jamais compte), mois (entiers, 0 si jamais) } ; les plus anciens d'abord (jamais compte en tete) */
function articlesDormants(pieces, lignes, stocks, mois, maintenant) {
  var n = Number(mois) > 0 ? Number(mois) : DORMANT_MOIS, seuil = ilYaMois(maintenant, n), dernierMv = {}, dernierInv = {};
  (lignes || []).forEach(function (m) {
    if (!m || !m.code || !m.t || DORMANT_TYPES.indexOf(m.type) < 0) return;
    if (!(dernierMv[m.code] >= m.t)) dernierMv[m.code] = m.t;
    if (m.type === 'inventaire' && !(dernierInv[m.code] >= m.t)) dernierInv[m.code] = m.t;
  });
  var sansMouvement = [], aRecompter = [];
  (pieces || []).forEach(function (it) {
    if (!it || it.del) return;
    var st = stockFrom(stocks || {}, it), cree = it.c || it.t || 0;
    var mv = dernierMv[it.code] || 0, ref = Math.max(mv, cree);
    if (ref < seuil) sansMouvement.push({ it: it, stock: st, dernier: mv, jamais: false, mois: moisEcoules(ref, maintenant), reference: ref });
    var inv = dernierInv[it.code] || 0;
    if (st !== 0 && (!inv || inv < seuil) && (inv || cree < seuil)) aRecompter.push({ it: it, stock: st, dernier: inv, jamais: !inv, mois: inv ? moisEcoules(inv, maintenant) : moisEcoules(cree, maintenant), reference: inv || cree });
  });
  var tri = function (a, b) { return a.reference - b.reference || String(a.it.name).localeCompare(String(b.it.name), 'fr'); };
  return { sansMouvement: sansMouvement.sort(tri), aRecompter: aRecompter.sort(function (a, b) { return (b.jamais - a.jamais) || tri(a, b); }), mois: n, seuil: seuil };
}
/* articles distincts des deux listes (pour la session d'inventaire), dans l'ordre : ceux a recompter d'abord */
function codesDormants(r) {
  var vus = {}, out = [];
  r.aRecompter.concat(r.sansMouvement).forEach(function (x) { if (!vus[x.it.code]) { vus[x.it.code] = 1; out.push(x.it.code); } });
  return out;
}
/* lignes du fichier Excel */
function lignesTableurDormants(r) {
  var rows = [['Liste', 'Article', 'Code', 'Stock', 'Dernier mouvement', 'Dernier comptage', 'Mois']];
  var jour = function (t) { return t ? dateHeure(t).slice(0, 10) : ''; };
  r.aRecompter.forEach(function (x) { rows.push([x.jamais ? 'Jamais compté' : 'À recompter', x.it.name, x.it.code, x.stock, '', jour(x.dernier), x.jamais ? '' : x.mois]); });
  r.sansMouvement.forEach(function (x) { rows.push(['Sans mouvement', x.it.name, x.it.code, x.stock, jour(x.dernier), '', x.mois]); });
  return rows;
}
