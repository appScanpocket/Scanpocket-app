/* Bandeau « demande en cours » (HTML pur) : le MEME dans la consultation et la modification, et dans les deux onglets.
   o = la demande ouverte de la piece, it = la piece, roles et moi (adresse de la personne connectee) pour le bouton d'action. */
function htmlBandeauDemande(o, it, roles, moi, sansAction) {
  if (!o) return '';
  var clic = peut('stock', roles) && !sansAction, dt = lgTag(it, o.r); /* sansAction : affiche seulement l'information (formulaire de modification de la demande) */
  var tit = o.st === 'attente' ? 'Demande en attente' : (o.st === 'approuvee' ? 'Demande approuvée : à réceptionner' : 'Demande partiellement reçue');
  var q = o.st === 'partielle' ? fmt(o.got) + ' reçues sur ' + fmt(o.r.qty) + ' · reste ' + fmt(r3(o.r.qty - o.got)) : fmt(o.r.qty) + ' article(s) ' + (o.st === 'attente' ? 'demandés' : 'attendus');
  var act = modeDemande(o, roles, moi) === 'receive' ? 'Réceptionner' : (peutModifierDemande(o, roles, moi) ? 'Changer la demande' : 'Voir la demande');
  return '<div id="pbd" class="bd-dem' + (o.st !== 'attente' ? ' rec' : '') + (clic ? ' clic' : '') + '">' +
    '<span class="bd-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l9-4 9 4-9 4-9-4zM3 8v8l9 4 9-4V8M12 12v8"/></svg></span>' +
    '<span class="bd-tx"><b>' + esc(tit) + '</b><span class="bd-q">' + esc(q) + '</span>' +
    (dt ? '<small>Destination : ' + esc(dtClean(dt)) + '</small>' : '') + (o.r.note ? '<small>Commentaire : ' + esc(o.r.note) + '</small>' : '') +
    ((o.dec && o.dec.motif) ? '<small>Motif : ' + esc(o.dec.motif) + '</small>' : '') + '</span>' +
    (clic ? '<span class="bd-ch">' + esc(act) + ' ›</span>' : '') + '</div>';
}
