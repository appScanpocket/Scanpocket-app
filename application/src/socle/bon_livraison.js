/* Bon de livraison (Labo, essai) : calculs purs (aucun acces a l'ecran, au stockage ni au reseau).
   Le moteur de lecture lui-meme est dans EnvDev\bl\ (charge a la demande) ; ici : le stock vu par le moteur, la taille de la photo, les decisions ligne par ligne et les controles de quantite. */
var BL_COPIE = 'copie du pilote 0.16';
/* texte d'un nombre pour les montants : 2 decimales, virgule ; « - » si absent */
function blFmt(x) { return x == null || !isFinite(x) ? '-' : Number(x).toFixed(2).replace('.', ','); }
/* le stock de l'application (articles en memoire, LECTURE SEULE) dans la forme attendue par le moteur : { ref, ean, eans, nom, emp, fo, code }.
   ref = reference de l'article (sinon son code) ; ean/eans = tous les codes-barres numeriques de 8 a 14 chiffres (code actuel, code, anciens codes) */
function blStockDepuisArticles(pieces) {
  var sortie = [];
  (pieces || []).forEach(function (p) {
    if (!p || p.del || !p.name) return;
    var eans = [curOf(p), p.code].concat(p.alts || []).map(function (c) { return String(c == null ? '' : c).replace(/[\s.-]/g, ''); })
      .filter(function (c, i, a) { return /^\d{8,14}$/.test(c) && a.indexOf(c) === i; });
    sortie.push({ ref: String(p.ref || p.code), ean: eans[0] || '', eans: eans, nom: String(p.name), emp: p.loc || '', fo: p.fo || '', code: p.code });
  });
  return sortie;
}
/* taille de l'image envoyee a la lecture : largeur ramenee a `cible` (reduite si plus grande ; agrandie jusqu'a x4 si plus petite, comme le pilote) ; hauteur plafonnee a 8000 px */
function blPlanRedimension(w, h, cible) {
  if (!(w > 0) || !(h > 0)) return { e: 1, w2: 0, h2: 0, reduit: false, agrandi: false };
  var e = Math.min(4, cible / w);
  if (h * e > 8000) e = 8000 / h;
  return { e: e, w2: Math.max(1, Math.round(w * e)), h2: Math.max(1, Math.round(h * e)), reduit: e < 1, agrandi: e > 1 };
}
/* lignes de decision d'une page lue (t.rows du moteur) : une entree par ligne, etat « en attente » */
function blDecisions(rows) {
  return rows.map(function (r) {
    var pr = r.proposition, it = pr && pr.item || null, artTxt = pr ? (pr.item ? pr.item.ref + ' ' + pr.item.nom : '(aucune proposition)' + (pr.piste ? ' piste : ' + pr.piste.ref + ' ' + pr.piste.nom : '')) : '';
    return { ign: r.statut === 'ignoree', item: it, item0: it, qte: r.qty, qte0: r.qty, ref: r.ref, ref0: r.ref, st: 'attente', modif: false, pick: false, retenu: false, artTxt: artTxt, artTitre: pr ? artTxt + ' - ' + pr.raison : '' };
  });
}
/* etat d'une ligne : ecartee > modifiee > confirmee > en attente */
function blEtatLigne(d) { return d.st === 'ecartee' ? 'ecartee' : d.modif ? 'modifiee' : d.st === 'confirmee' ? 'confirmee' : 'en attente'; }
function blResume(ds) {
  var n = { confirmee: 0, ecartee: 0, modifiee: 0, 'en attente': 0 };
  ds.forEach(function (x) { if (!x.ign) n[blEtatLigne(x)]++; });
  return { n: n, texte: n.confirmee + ' confirmées, ' + n.ecartee + ' écartées, ' + n.modifiee + ' modifiées, ' + n['en attente'] + ' en attente' };
}
/* nombre de lignes et quantites RETENUES : le nombre de lignes de detail ne depend pas des decisions (seules les lignes ignorees sont exclues) ;
   les quantites excluent les lignes ecartees et utilisent la quantite de la ligne de modification. lu = valeur indiquee sur le document (null si absente) */
function blControleQuantites(ds, meta) {
  var ret = ds.filter(function (x) { return !x.ign && x.st !== 'ecartee'; });
  var sq = Math.round(ret.reduce(function (s, x) { return s + (x.qte || 0); }, 0) * 1000) / 1000, qok = ret.every(function (x) { return x.qte != null; });
  var nb = ds.filter(function (x) { return !x.ign; }).length;
  var ligne = function (k, label, som, lu, ok) {
    var g = lu == null;
    return { k: k, label: label, som: som, lu: g ? '-' : lu, ecart: g ? '-' : Math.round((som - lu) * 1000) / 1000, voyant: g ? 'gris' : ok ? 'vert' : 'rouge', texte: g ? 'non indiqué sur le document' : ok ? 'vert' : 'rouge' };
  };
  return [ligne('nb', 'Nombre de lignes', nb, meta.nbLu, nb === meta.nbLu), ligne('qte', 'Quantités', sq, meta.pieces, sq === meta.pieces && qok)];
}
/* ce qui est a recevoir : lignes confirmees ou modifiees (libelle = reference et article, qte) et nombre de lignes encore sans decision */
function blLignesReception(ds) {
  var fin = ds.filter(function (x) { return !x.ign && (blEtatLigne(x) === 'confirmee' || blEtatLigne(x) === 'modifiee'); });
  return {
    attente: ds.filter(function (x) { return !x.ign && blEtatLigne(x) === 'en attente'; }).length,
    lignes: fin.map(function (x) { var rf = x.ref || (x.item && x.item.ref) || '', nm = x.item ? x.item.nom : ''; return { libelle: (rf || nm) ? (rf + ' ' + nm).trim() : '', qte: x.qte }; })
  };
}
/* voyant unique « chiffres coherents / a revoir » pour qui n'a pas le droit de voir les montants (global = voyant du controle arithmetique du moteur) */
function blVoyantChiffres(global) {
  return global === 'vert' ? { voyant: 'vert', texte: 'cohérents' } : global === 'gris' ? { voyant: 'gris', texte: 'non contrôlable' } : { voyant: global === 'orange' ? 'orange' : 'rouge', texte: 'à revoir' };
}
/* infobulle de l'alerte d'une ligne (controle de ligne orange ou rouge) ; sans le droit « prix » : jamais de montant */
function blAlerteLigne(c, prixVisible) {
  if (!c || (c.etat !== 'rouge' && c.etat !== 'orange')) return null;
  if (!prixVisible) return { etat: c.etat, titre: c.etat === 'rouge' ? 'Chiffres de la ligne à revoir' : 'Chiffres de la ligne à vérifier (arrondi)' };
  return { etat: c.etat, titre: c.etat === 'rouge' ? (c.attendu != null ? 'attendu ' + blFmt(c.attendu) + ', écart ' + blFmt(c.ecart) : (c.note || 'contrôle de ligne en erreur')) : 'arrondi (écart ' + blFmt(c.ecart) + ')' };
}
/* message du garde-fou de la lecture (verdict du moteur) */
function blMessageVerdict(v) {
  return v === 'tableau-introuvable' ? 'Je n\'ai pas retrouvé le tableau du bon. Essayez de photographier à plat, tout le tableau dans le cadre, sans reflet, à 20-30 cm, ou ouvrez le diagnostic.'
    : v === 'trop-incertaine' ? 'Lecture trop incertaine : les quantités sont illisibles sur la moitié des lignes. Reprenez la photo (à plat, tout le tableau dans le cadre, sans reflet, à 20-30 cm) ou ouvrez le diagnostic.' : '';
}
/* sans le droit « prix » : tout nombre a decimales (montant, prix, total) est remplace avant d'etre affiche ou copie */
function blMasquerMontants(s) { return String(s == null ? '' : s).replace(/\d{1,3}(?:[ .]\d{3})*[,.]\d{1,2}(?!\d)|\d+[,.]\d{1,2}(?!\d)/g, '[montant]'); }
/* texte brut du diagnostic de lecture d'une page (affiche dans l'ecran et copie par « Copier le diagnostic ») ; pg = { p (page lue), t (analyse du moteur), dim } */
function blTexteDiagnostic(pg, prix, moteur) {
  var t = pg.t, p = pg.p, d = t.diag || { candidats: [] }, m = function (s) { return prix ? String(s == null ? '' : s) : blMasquerMontants(s); };
  var l = ['Diagnostic de lecture - moteur BL ' + moteur, 'Page ' + p.n + ' : ' + p.mode];
  l.push(p.dim ? 'Image : ' + p.dim.src + ' px, envoyee a la lecture en ' + p.dim.lu + ' px (echelle x' + p.dim.e.toFixed(2) + ')' : 'Document PDF : texte numerique ou rendu, pas de photo');
  l.push('Boites de texte lues : ' + (t.nbBoites != null ? t.nbBoites : p.items.length) + ' ; lignes de texte : ' + t.nbLignes + ' ; inclinaison estimee : ' + (t.angle || 0).toFixed(2) + ' deg');
  l.push('Temps : lecture ' + p.secondes.toFixed(2) + ' s' + (p.prepa != null ? ' + preparation de l\'image ' + p.prepa.toFixed(2) + ' s' : ''));
  l.push('Verdict : ' + (t.verdict || 'lecture exploitable') + ' ; en-tete : ' + (t.entete ? '"' + m(t.entete) + '" (' + (d.mode || '?') + ')' : 'NON TROUVE'));
  l.push('Meilleures lignes candidates pour l\'en-tete (score ; types reconnus ; lignes de corps qui suivent) :');
  if (!d.candidats.length) l.push('  aucune ligne ne contient un mot d\'en-tete (reference, designation, quantite, prix...)');
  d.candidats.forEach(function (c, i) { l.push('  ' + (i + 1) + '. score ' + c.score.toFixed(1) + ' ; ' + c.types.join(', ') + ' ; corps ' + c.corps + ' : ' + m(c.texte)); });
  l.push('Lignes de texte lues (' + t.texteLignes.length + ') :');
  t.texteLignes.forEach(function (x, i) { l.push('  ' + (i + 1) + ': ' + m(x)); });
  return l.join('\n');
}
