/* Ecran « Demandes » (HTML pur) : recherche, tri, puces de statut, une ligne par demande. Utilise la barre de tri et les puces communes.
   Le squelette (zone de recherche comprise) est dessine une fois ; seules les parties de partiesDemandes sont redessinees, pour ne pas perdre le curseur. */
function htmlDemandesEntete() { return '<h2>Demandes</h2>'; }
function htmlDemandesCorps() {
  return '<input id="rs" type="search" placeholder="Rechercher un article, une personne, un statut" aria-label="Rechercher une demande" style="margin-bottom:8px">' +
    '<div class="sbar" id="rsbar" role="group" aria-label="Trier les demandes"></div><div id="rfl" class="rfl"></div><p class="hint" id="rc" style="margin:0 0 6px"></p><ul id="rl"></ul>';
}
/* r = resultat de listerDemandes ; renvoie { barre, puces, compte, lignes } (HTML) */
function partiesDemandes(r, tri, multi, recherche, nomPiece, roles, moi) {
  var puces = [{ attrs: 'data-st=""', cle: '', texte: 'Toutes (' + r.trouvees.length + ')' }].concat(RQ_STATUTS.filter(function (k) { return r.comptes[k]; }).map(function (k) { return { attrs: 'data-st="' + k + '"', cle: k, texte: RQL[k] + ' (' + r.comptes[k] + ')' }; }));
  var filtre = recherche || r.statut;
  var compte = (filtre && r.liste.length !== r.visibles.length ? r.liste.length + ' sur ' + r.visibles.length : r.liste.length) + ' demande' + (r.visibles.length > 1 ? 's' : '');
  var lignes = r.liste.length ? r.liste.slice(0, 20).map(function (x) {
    var a = actionDemande(x, roles, moi);
    return '<li data-r="' + esc(x.r.id) + '"><div class="info"><b>' + esc(nomPiece(x.r.code)) + '</b><small>' + esc(fmt(x.r.qty)) + ' article(s) · <span class="rqst ' + x.st + '">' + esc(RQL[x.st]) + '</span></small>' +
      '<small>' + esc(aliasDe(x.r.by)) + ' · ' + esc(dstr(x.r.t)) + '</small>' + (x.r.note ? '<small>Commentaire : ' + esc(x.r.note) + '</small>' : '') + '</div>' +
      (a ? '<button type="button" class="btn pri" data-act="' + a.action + '" style="min-height:40px;padding:4px 12px">' + esc(a.libelle) + '</button>' : '') + '</li>';
  }).join('') + (r.liste.length > 20 ? '<li class="empty">' + (r.liste.length - 20) + ' autres demandes : affine la recherche.</li>' : '') : '<li class="empty">' + (recherche ? 'Aucune demande ne correspond.' : 'Aucune demande.') + '</li>';
  return { barre: htmlBarreTri(tri, multi, ['st', 'name', 'by', 'qty', 't'], RQLAB, 'data-rs', 'rsbm'), puces: htmlPuces(puces, r.statut), compte: compte, lignes: lignes };
}
function htmlDemandesPied() { return '<div class="row"><button type="button" class="btn cancel" id="rx">Fermer</button></div>'; }
