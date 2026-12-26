/* Ecrans « Pieces a commander » et « Tout demander » (HTML pur). l = resultat de lignesACommander ; demandes = toutes les demandes (pour afficher l'etat des pieces deja demandees) */
function infoSeuil(r) { return 'Stock ' + fmt(r.st) + ' · seuil ' + fmt(r.it.mn) + (cibleOf(r.it) > Number(r.it.mn) ? ' · cible ' + fmt(cibleOf(r.it)) : ''); }
function htmlCommanderEntete(l) {
  var sous = l.a.length ? l.total + ' article(s) sous leur seuil · ' + l.a.length + ' à commander' + (l.d.length ? ' · ' + l.d.length + ' déjà demandé(s)' : '') + '. La quantité proposée remonte jusqu’au niveau cible (ou au seuil s’il n’y a pas de cible).'
    : (l.total ? 'Tout est demandé (' + l.total + ' article(s)).' : 'Aucun article sous son seuil.');
  return '<h2>Articles à commander</h2><p class="sub">' + esc(sous) + '</p>';
}
function htmlCommanderCorps(l, demandes, peutDemander) {
  var tout = (l.a.length > 1 && peutDemander) ? '<button type="button" class="btn" id="cdall" style="width:100%;margin-bottom:10px">Tout demander (' + l.a.length + ') …</button>' : '';
  var ligne = function (r) {
    return '<li><div class="info"><b>' + esc(r.it.name) + '</b><small>' + esc(infoSeuil(r)) + '</small></div>' +
      (peutDemander ? '<button type="button" class="btn pri" data-d="' + esc(r.it.code) + '" style="flex:0 0 auto;min-height:44px;padding:6px 14px">Demander ' + esc(fmt(r.k.order)) + '</button>' : '') + '</li>';
  };
  /* des qu'un fournisseur est connu, les pieces sont regroupees par fournisseur, avec un « Tout demander » par groupe */
  var groupes = grouperParFournisseur(l.a), parFournisseur = groupes.some(function (g) { return g.fo; });
  var lignes = (parFournisseur ? groupes.map(function (g) {
    return '<li class="grp" style="display:block;background:none;border:0;padding:12px 2px 2px"><div class="row" style="align-items:center;flex-wrap:nowrap"><b style="flex:1">' + esc(g.fo || 'Sans fournisseur') + ' <small>(' + g.lignes.length + ')</small></b>' +
      (peutDemander && g.lignes.length > 1 && groupes.length > 1 ?'<button type="button" class="btn" data-allfo="' + esc(g.cle) + '" style="flex:0 0 auto;min-height:38px;padding:6px 12px">Tout demander (' + g.lignes.length + ') …</button>' : '') + '</div></li>' + g.lignes.map(ligne).join('');
  }).join('') : l.a.map(ligne).join('')) + l.d.map(function (r) {
    var o = demandeOuverte(demandes, r.it.code);
    return '<li style="opacity:.6"><div class="info"><b>' + esc(r.it.name) + '</b><small>Stock ' + esc(fmt(r.st)) + ' · seuil ' + esc(fmt(r.it.mn)) + '</small><small><b>' + (o ? 'Demande ' + esc(RQL[o.st].toLowerCase()) + ' · ' + esc(fmt(o.r.qty)) + ' demandé(s)' : 'Déjà demandé') + '</b></small></div></li>';
  }).join('');
  return tout + '<ul id="cdl">' + (lignes || '<li class="empty">Rien à commander pour le moment.</li>') + '</ul>';
}
function htmlCommanderPied() { return '<div class="row"><button type="button" class="btn cancel" id="cdx">Fermer</button></div>'; }

/* « Tout demander » : une ligne par piece a commander, avec case a cocher et quantite ; sel = {code: bool}, qte = {code: quantite} */
function htmlToutDemanderCorps(lignes, sel, qte) {
  var n = 0, total = 0;
  var liste = lignes.map(function (r) {
    var c = r.it.code, on = !!sel[c]; if (on) { n++; total = r3(total + qte[c]); }
    return '<li><input type="checkbox" data-ck="' + esc(c) + '"' + (on ? ' checked' : '') + ' style="width:auto;min-height:0;margin:0 10px 0 0"><div class="info" style="flex:1"><b>' + esc(r.it.name) + '</b><small>Stock ' + esc(fmt(r.st)) + ' → cible ' + esc(fmt(cibleOf(r.it))) + (lgMulti(r.it) ? ' · vers ' + esc(lgLabel(lgFull(linesOf(r.it)[0]))) : '') + '</small></div>' +
      '<div class="pasq" style="opacity:' + (on ? 1 : .4) + '"><button type="button" class="btn" data-aq="' + esc(c) + '" data-s="-1">−</button><span>' + esc(fmt(qte[c])) + '</span><button type="button" class="btn" data-aq="' + esc(c) + '" data-s="1">+</button></div></li>';
  }).join('');
  return { n: n, html: '<ul id="adl">' + liste + '</ul><p id="ads" style="margin:12px 0 4px"><b>' + n + ' demande(s)</b> · ' + esc(fmt(total)) + ' article(s) au total · chacun vers sa destination habituelle</p>' };
}
function htmlToutDemanderEntete(fournisseur) { return '<h2>Tout demander' + (fournisseur ? ' · ' + esc(fournisseur) : '') + '</h2><p class="sub">Vérifie les quantités, décoche ce que tu ne veux pas demander maintenant.</p>'; }
function htmlToutDemanderPied(n) {
  return '<label class="fl" style="margin:6px 0 12px"><span class="flab">Commentaire commun (facultatif)</span><input id="adc" autocomplete="off" placeholder="S’applique à toutes les demandes"></label>' +
    '<div class="row"><button type="button" class="btn cancel" id="adx">Fermer</button><button type="button" class="btn pri" id="adv"' + (n ? '' : ' disabled') + '>Envoyer ' + n + ' demande(s)</button></div>';
}
