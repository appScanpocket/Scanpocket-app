/* Valeur du stock a une date (calculs purs, aucun acces a l'ecran ni au reseau) :
   stock reconstitue avec le journal (jusqu'a la fin de la journee choisie) x prix d'achat en vigueur a cette date.
   pieces = fiches vivantes ; journal = lignes du journal ; prixEn(code, iso) = { d, p } ou null ; magasin = '' pour tous. */
function calculerValeur(pieces, journal, prixEn, iso, magasin) {
  var fin = new Date(iso + 'T23:59:59').getTime(), parPiece = {};
  journal.forEach(function (r) {
    var dl = Number(r.delta) || 0; if (!dl || r.t > fin) return;
    var p = parPiece[r.code] || (parPiece[r.code] = {}), k = r.lg || ''; p[k] = (p[k] || 0) + dl;
  });
  var mag = {}, emp = {}, tot = 0, lignes = [], listePieces = [], csv = [], sans = 0, f = function (x) { return String(x).replace('.', ','); };
  pieces.forEach(function (it) {
    var ls = stocksParLigne(it, parPiece[it.code]), pr = prixEn(it.code, iso), q = 0, v = 0, present = false;
    linesOf(it).forEach(function (l) {
      var m = l.mg || DEFMAG; if (magasin && m !== magasin) return;
      var qte = ls[l.id], val = pr ? Math.round(qte * pr.p * 100) / 100 : 0, e = l.em || '(sans emplacement)';
      present = true; q = r3(q + qte); v += val; mag[m] = (mag[m] || 0) + val; emp[e] = (emp[e] || 0) + val;
      lignes.push({ it: it, l: l, q: qte, pr: pr, v: val });
      csv.push([it.ref || '', curOf(it), it.name, m, l.em || '', f(qte), pr ? f(pr.p) : '', pr ? f(val) : '']);
    });
    if (!present) return;
    v = Math.round(v * 100) / 100; tot += v;
    if (!pr && q > 0) sans++;
    listePieces.push({ it: it, q: q, pr: pr, v: v });
  });
  return { tot: Math.round(tot * 100) / 100, mag: mag, emp: emp, pieces: listePieces, lignes: lignes, csv: csv, sans: sans };
}
var ENTETE_VALEUR = ['Référence', 'Code-barres', 'Nom', 'Magasin', 'Emplacement', 'Quantité à cette date', 'Prix d\'achat HT', 'Valeur HT'];
/* nom du fichier d'export */
function fichierValeur(iso, magasin) { return 'rapport-valeur-' + jourFichier(iso) + (magasin ? '-' + magasin.replace(/[^A-Za-z0-9]+/g, '_') : '') + '.xlsx'; }
