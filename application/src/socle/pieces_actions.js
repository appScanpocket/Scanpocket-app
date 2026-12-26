/* Fiches de pieces : les OPERATIONS (enregistrer, creer, supprimer, restaurer, rattacher un code). Elles ecrivent la fiche (Donnees), les mouvements de quantite (Journal),
   le prix (Prix) et la photo (Photos), et renvoient { ok, message } ; l'ecran decide de ce qu'il affiche. Aucun acces a l'ecran. */
var Pieces = (function () {
  var non = function (message) { return Promise.resolve({ ok: false, message: message }); };
  return {
    /* c = { prev (fiche actuelle ou null), vals (champs), lignes ([{id, mg, em, cd, un, pe, lt, q (depart), st0 (stock actuel), qFinal (quantite voulue)}]),
             inventaire (id de la ligne comptee ou ''), photo (undefined | {d, m} | 'del') } ; la creation n'a pas de prev */
    enregistrer: function (c) {
      if (!peut('fiche', Roles.liste())) return non('Droits insuffisants');
      var pb = controlerProduit(c.vals, !c.prev, Donnees.trouver, c.prev);
      if (pb.length) return non(pb.join('\n'));
      var rec = fabriquerPiece(c.prev, c.vals, c.lignes, auteurCourant(), Date.now()), ident = rec.code;
      var simple = c.lignes.length === 1 && ligneSimple(c.lignes[0]);
      var mvs = mouvementsDesLignes(ident, c.lignes.map(function (l) { return { id: l.id, st0: l.st0, q: l.qFinal }; }), simple, c.inventaire);
      if (c.prev) mvs = mvs.concat(mouvementsLignesRetirees(c.prev, c.lignes, (Journal.contexte().parLigne || {})[c.prev.code])); /* ligne retiree qui a un historique */
      var messages = [];
      /* creation : tout historique deja present dans le journal sous ce code (piece supprimee, meme purgee du serveur) est neutralise */
      if (!c.prev) mvs = mouvementsRemiseAZero(ident, (Journal.contexte().parLigne || {})[ident]).concat(mouvementsClotureDemandes(ident, Journal.contexte().demandes), mvs);
      return Donnees.ecrirePiece(rec).then(function () { return mvs.length ? Journal.ajouterPlusieurs(mvs) : 0; }).then(function () {
        return Prix.enregistrer(ident, { pa: c.vals.pa, pd: c.vals.pd, pv: c.vals.pv, tva: c.vals.tva });
      }).then(function (r) {
        if (r.message) messages.push(r.message);
        return c.photo === undefined ? { ok: true, message: '' } : Photos.enregistrer(ident, c.photo);
      }).then(function (r) { if (r.message) messages.push(r.message); return { ok: true, code: ident, creation: !c.prev, message: messages.join(' · ') }; });
    },
    /* envoi a la corbeille : la fiche garde ses donnees */
    /* regle : chaque ligne de stock a zero et aucune demande ouverte. Sinon { ok:false, bilan } sans rien ecrire, sauf si options.toutRemettreAZero :
       alors les mouvements de remise a zero et la cloture des demandes sont ecrits d'abord, puis la fiche part a la corbeille */
    supprimer: function (code, options) {
      if (!peut('fiche', Roles.liste())) return non('Droits insuffisants');
      var it = Donnees.trouver(code); if (!it) return non('Article introuvable');
      var ctx = Journal.contexte(), bilan = bilanSuppression(it, (ctx.parLigne || {})[it.code], ctx.demandes);
      if (!bilan.ok && !(options && options.toutRemettreAZero)) return Promise.resolve({ ok: false, message: 'Cet article ne peut pas être supprimé tel quel', bilan: bilan });
      var mvs = bilan.ok ? [] : mouvementsSuppression(it, bilan, ctx.demandes);
      return (mvs.length ? Journal.ajouterPlusieurs(mvs) : Promise.resolve(0)).then(function () {
        return Donnees.ecrirePiece(fabriquerSuppression(Donnees.brute(code), auteurCourant(), Date.now()));
      }).then(function () { return { ok: true, message: 'Article supprimé' }; });
    },
    restaurer: function (code) {
      if (!peut('fiche', Roles.liste())) return non('Droits insuffisants');
      var it = Donnees.brute(code); if (!it || !it.del) return non('Article introuvable dans la corbeille');
      return Donnees.ecrirePiece(fabriquerRestauration(it, auteurCourant(), Date.now())).then(function () { return { ok: true, message: 'Article restauré' }; });
    },
    /* restaure ou importe une liste de stocks absolus : sauvegarde d'abord, puis fiches et mouvements d'ecart ; renvoie { ok, message } */
    appliquerStocks: function (liste, motif, avant) {
      if (!peut('danger', Roles.liste())) return non('Droits insuffisants');
      return Sauvegardes.creer(avant).then(function () {
        var plan = planRestauration(liste, Donnees.vivantes(), Journal.contexte().stocks, motif, auteurCourant(), Date.now());
        return Donnees.ecrirePieces(plan.fiches)
          .then(function () { return plan.mouvements.length ? Journal.ajouterPlusieurs(plan.mouvements) : 0; })
          .then(function () { return { ok: true, message: 'Données restaurées : ' + plan.fiches.length + ' fiche(s), ' + plan.mouvements.length + ' mouvement(s)', plan: plan }; });
      });
    },
    /* importe un fichier analyse (analyserImport) : sauvegarde d'abord, puis magasins (Admin), fiches, mouvements « import », prix et repere du systeme externe.
       o = { source, avecPrix, repere (enregistrer le repere), fichier } ; renvoie { ok, message } */
    importer: function (pl, o) {
      if (!peut('fiche', Roles.liste())) return non('Droits insuffisants');
      var plan = null, enchainer = function (liste, fn) { return liste.reduce(function (pr, x) { return pr.then(function () { return fn(x); }); }, Promise.resolve()); };
      return Sauvegardes.creer('avant import').then(function () {
        plan = planEcritureImport(pl, o.source, o.avecPrix, auteurCourant(), Date.now());
        return enchainer(peut('admin', Roles.liste()) ? pl.newMags : [], function (n) { return Magasins.ajouter(n); });
      }).then(function () { return Donnees.ecrirePieces(plan.fiches); })
        .then(function () { return plan.mouvements.length ? Journal.ajouterPlusieurs(plan.mouvements) : 0; })
        .then(function () { return plan.prix.length ? Prix.importer(plan.prix.map(function (x) { return { code: x.code, px: x.px }; })) : null; })
        .then(function () { return o.repere ? Reperes.ajouter('import', '', o.fichier, pl.plan.length) : null; })
        .then(function () { Notifications.resumeApresImport("l'import" + (o.fichier ? ' « ' + o.fichier + ' »' : '')); })
        .then(function () { return { ok: true, message: 'Import : ' + pl.nNew + ' ajoutée(s), ' + pl.nUpd + ' mise(s) à jour, ' + pl.nSame + ' inchangée(s)' + (pl.nConf ? ', ' + pl.nConf + ' conflit(s) non importé(s)' : '') }; });
    },
    /* « Tout effacer » : sauvegarde d'abord, puis toutes les pieces vont a la corbeille */
    toutEffacer: function () {
      if (!peut('danger', Roles.liste())) return non('Droits insuffisants');
      return Sauvegardes.creer('avant effacement').then(function () {
        return Donnees.ecrirePieces(planVidage(Donnees.vivantes(), auteurCourant(), Date.now()));
      }).then(function () { return { ok: true, message: 'Inventaire vidé' }; });
    },
    /* « L'ajouter a une piece existante » : le code scanne devient le code actuel de la piece */
    rattacher: function (code, nouveauCode) {
      if (!peut('fiche', Roles.liste())) return non('Droits insuffisants');
      var it = Donnees.trouver(code); if (!it) return non('Article introuvable');
      if (Donnees.trouver(nouveauCode)) return non('Ce code est déjà utilisé');
      var r = rattacherCode(it, nouveauCode); r.t = Date.now(); r.by = auteurCourant();
      return Donnees.ecrirePiece(r).then(function () { return { ok: true, message: 'Code rattaché à « ' + it.name + ' »' }; });
    }
  };
})();
