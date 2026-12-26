/* Ecran Piece : les actions qui ECRIVENT (Valider un mouvement, Inventaire, Enregistrer la fiche, Creer la piece, Supprimer la piece).
   Elles appellent les operations du socle (Journal, Pieces) et ne gardent ici que ce qui touche l'ecran : messages et rechargement de la piece. */

/* consultation, onglet Stock : le mouvement affiche (entree ou sortie) est enregistre sur la ligne choisie, avec le motif */
function validerMouvement() {
  var e = pieceEtat; if (!e) return Promise.resolve(false);
  var d = r3(e.qty - e.base);
  if (!d) return Promise.resolve(false);
  if (!peut('stock', Roles.liste())) { toast('Droits insuffisants'); return Promise.resolve(false); }
  var multi = e.lignes.length > 1, note = e.motif.trim() ? ('Motif : ' + e.motif.trim()).slice(0, 480) : undefined, affiche = e.qty;
  e.base = e.qty; /* le mouvement est consomme : le recalcul qui suit ne doit pas le compter deux fois */
  var it = Donnees.trouver(e.code), avant = it ? stockFrom(Journal.contexte().stocks, it) : 0;
  return Journal.ajouter(e.code, d, { saisie: affiche, lg: multi ? e.sel : undefined, note: note }).then(function (ok) {
    e.motif = '';
    /* une sortie qui fait passer la piece sous son seuil de commande est signalee */
    if (ok && d < 0 && it && lowQ(it, r3(avant + d)) && !lowQ(it, avant)) Notifications.signaler('seuil', '', { code: e.code, stock: r3(avant + d) });
    toast((d > 0 ? 'Entrée ' : 'Sortie ') + fmt(Math.abs(d)) + ' · stock : ' + fmt(affiche));
    if (pieceEtat === e) dessinerPiece();
    return ok;
  });
}
/* consultation, onglet Stock : la quantite affichee est enregistree comme quantite comptee (ligne « inventaire » avec l'ecart) */
function compterInventaire() {
  var e = pieceEtat; if (!e) return Promise.resolve(false);
  if (!peut('inv', Roles.liste())) { toast('Droits insuffisants'); return Promise.resolve(false); }
  var multi = e.lignes.length > 1;
  if (multi && !e.sel) { toast("Choisis d'abord la ligne à compter"); return Promise.resolve(false); }
  var compte = e.qty, attendu = e.ls[e.sel] === undefined ? 0 : e.ls[e.sel], d = r3(compte - attendu);
  /* ligne a l'aveugle : un ecart au-dessus de la tolerance est revele, la personne recompte ou confirme (rien n'est ecrit avant) */
  if (ligneAveugle(e, e.sel) && reveleEcart(e.av[e.sel], compte, attendu)) {
    confirmer('Tu as compté ' + fmt(compte) + '. Le stock attendu est ' + fmt(attendu) + ' (écart ' + (d > 0 ? '+' : '−') + fmt(Math.abs(d)) + ').', 'Confirmer mon comptage : ' + fmt(compte),
      function () { if (pieceEtat === e) enregistrerComptage(e, compte, attendu, true, true); }, { annuler: 'Recompter', bouton: 'pri' });
    return Promise.resolve(false);
  }
  return enregistrerComptage(e, compte, attendu, ligneAveugle(e, e.sel));
}
/* ecrit le comptage (mouvement « inventaire » avec l'ecart) ; aveugle : le message n'indique pas la quantite attendue */
function enregistrerComptage(e, compte, attendu, aveugle, ecartConfirme) {
  var multi = e.lignes.length > 1, d = r3(compte - attendu), lg = multi ? e.sel : undefined;
  var parts = [e.motif.trim() ? 'Motif : ' + e.motif.trim() : '', ecartConfirme ? NOTE_ECART_CONFIRME : '', noteStockAffiche(e)].filter(Boolean), note = parts.length ? parts.join(' · ').slice(0, 480) : undefined;
  e.base = compte; e.qty = compte; e.motif = '';
  return Journal.ajouter(e.code, d, { type: 'inventaire', saisie: compte, lg: lg, note: note }).then(function (ok) {
    toast(aveugle ? 'Inventaire : compté ' + fmt(compte) : 'Inventaire : compté ' + fmt(compte) + ' (attendu ' + fmt(attendu) + ', écart ' + (d > 0 ? '+' : (d < 0 ? '−' : '')) + fmt(Math.abs(d)) + ')');
    if (pieceEtat === e) { calculerAveugle(e); dessinerPiece(); }
    return ok;
  });
}
/* modification ou creation : enregistre la fiche (champs, lignes, quantites changees, prix, photo). inventaireId = ligne comptee (bouton Inventaire) ou ''. Renvoie true si c'est enregistre. */
function enregistrerFiche(inventaireId) {
  var e = pieceEtat; if (!e) return Promise.resolve(false);
  if (e.mode === 'modification') memoriserQuantite(e);
  var prev = e.mode === 'creation' ? null : Donnees.trouver(e.code);
  var pb = controlerProduit(e.form, !prev, Donnees.trouver, prev);
  if (pb.length) { popup('À corriger', pb.join('\n')); return Promise.resolve(false); }
  var lignes = e.lignes.map(function (l) { return { id: l.id, mg: l.mg, em: l.em, cd: l.cd, un: l.un, pe: l.pe, lt: l.lt, q: l.q, st0: l.st0, qFinal: e.qtes[l.id] !== undefined ? e.qtes[l.id] : (l.saved ? l.st0 : 0) }; });
  var ecrire = function () {
    return Pieces.enregistrer({ prev: prev, vals: e.form, lignes: lignes, inventaire: inventaireId || '', photo: e.photoNouvelle }).then(function (r) {
      if (!r.ok) { popup('À corriger', r.message); return false; }
      toast((r.creation ? 'Article créé' : (inventaireId ? 'Inventaire enregistré' : 'Enregistré')) + (r.message ? ' · ' + r.message : ''));
      /* la fenetre reste ouverte, rechargee sur la piece enregistree : en creation sur l'onglet Stock en modification, sinon sur le meme onglet et la meme ligne */
      var onglet = r.creation ? 'stock' : e.onglet, sel = e.sel;
      ouvrirPiece(r.code); pieceEtat.mode = 'modification'; pieceEtat.onglet = onglet;
      if (!r.creation && pieceEtat.lignes.some(function (l) { return l.id === sel; })) { pieceEtat.sel = sel; pieceEtat.base = pieceEtat.qty = pieceEtat.ls[sel] === undefined ? 0 : pieceEtat.ls[sel]; }
      dessinerPiece();
      return true;
    });
  };
  var avertissements = avertissementsProduit(e.form, prev, Donnees.vivantes());
  if (!avertissements.length) return ecrire();
  return new Promise(function (ok) { confirmer(avertissements.join('\n\n') + '\n\nEnregistrer quand même ?', 'Enregistrer quand même', function () { ecrire().then(ok); }); });
}
/* modification : envoie la piece a la corbeille (elle garde ses donnees) */
function supprimerFiche() {
  var e = pieceEtat; if (!e || e.mode !== 'modification') return;
  var it = Donnees.trouver(e.code); if (!it) return;
  var ctx = Journal.contexte(), bilan = bilanSuppression(it, (ctx.parLigne || {})[it.code], ctx.demandes);
  var fin = function (r) { toast(r.message); if (r.ok) fermerPiece(); };
  if (bilan.ok) { confirmer('Supprimer « ' + it.name + ' » ? Elle ira dans la corbeille.', 'Supprimer', function () { Pieces.supprimer(e.code).then(fin); }); return; }
  /* du stock ou une demande ouverte : le detail, puis « Tout remettre a zero et supprimer » (ou Annuler : rien ne change) */
  confirmer(texteBilanSuppression(bilan), 'Tout remettre à zéro et supprimer', function () { Pieces.supprimer(e.code, { toutRemettreAZero: true }).then(fin); });
}
