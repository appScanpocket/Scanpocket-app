/* Demandes de pieces : les OPERATIONS (envoyer, modifier, approuver, refuser, cloturer, receptionner). Elles ecrivent des lignes dans le journal
   (Journal.ajouter) et renvoient un resultat { ok, raison } ; l'ecran decide du message. Aucun acces a l'ecran. Chaque evenement est signale aux e-mails par Notifications. */
var Demandes = (function () {
  function contexte() { return Journal.contexte(); }
  function trouver(id) { return contexte().demandes.filter(function (y) { return y.r.id === id; })[0]; }
  var non = function (raison) { return Promise.resolve({ ok: false, raison: raison }); };
  return {
    trouver: trouver,
    /* nouvelle demande ; une seule demande en cours par piece */
    envoyer: function (code, qty, note, lg) {
      if (!peut('stock', Roles.liste())) return non('droits');
      if (!(qty > 0)) return non('quantite');
      if (demandeOuverte(contexte().demandes, code)) return non('deja');
      var id = nouvelId();
      return Journal.ajouter(code, 0, { type: 'demande', id: id, saisie: qty, note: note, lg: lg }).then(function (ok) { if (ok) Notifications.signaler('demande', id); return { ok: ok, id: id, raison: ok ? '' : 'erreur' }; });
    },
    /* plusieurs demandes d'un coup (Tout demander) : travaux = [{ code, qty, lg }] ; renvoie le nombre envoye */
    envoyerPlusieurs: function (travaux, note) {
      var n = 0;
      return travaux.reduce(function (pr, t) { return pr.then(function () { return Demandes.envoyer(t.code, t.qty, note, t.lg).then(function (r) { if (r.ok) n++; }); }); }, Promise.resolve()).then(function () { return n; });
    },
    /* quantite, commentaire ou destination d'une demande encore « En attente » */
    modifier: function (id, qty, note, lg) {
      var x = trouver(id);
      if (!x || !peutModifierDemande(x, Roles.liste(), auteurCourant())) return non('traitee');
      if (!(qty > 0)) return non('quantite');
      var change = lg !== undefined && lg !== (x.r.lg || undefined);
      if (qty === x.r.qty && note === (x.r.note || '') && !change) return non('aucun');
      var ex = { type: 'modification', demande: x.r.id, saisie: qty, note: note }; if (lg !== undefined) ex.lg = lg;
      return Journal.ajouter(x.r.code, 0, ex).then(function (ok) { return { ok: ok, avant: x.r.qty, apres: qty, raison: ok ? '' : 'erreur' }; });
    },
    /* decision : type = approbation | refus | cloture ; une seule decision possible (identifiant id~d ou id~c) ; l'approbation peut changer la quantite */
    decider: function (id, type, motif, nouvelleQte) {
      var x = trouver(id);
      if (!x) return non('introuvable');
      if (!peut('decide', Roles.liste())) return non('droits');
      var qte = (type === 'approbation' && nouvelleQte > 0) ? nouvelleQte : x.r.qty;
      var suffixe = type === 'cloture' ? '~c' : '~d';
      var decision = function () { return Journal.ajouter(x.r.code, 0, { type: type, id: x.r.id + suffixe, demande: x.r.id, saisie: qte, note: motif }).then(function (ok) { if (ok) Notifications.signaler(type === 'cloture' ? 'cloture' : 'decision', x.r.id + suffixe); return { ok: ok, raison: ok ? '' : 'deja' }; }); };;
      if (qte !== x.r.qty) return Journal.ajouter(x.r.code, 0, { type: 'modification', demande: x.r.id, saisie: qte, note: x.r.note || '' }).then(function (ok) { return ok ? decision() : { ok: false, raison: 'quantite' }; });
      return decision();
    },
    /* reception (totale ou partielle) : ajoute q au stock de la ligne de destination */
    receptionner: function (id, q, lg, commentaire) {
      var x = trouver(id);
      if (!x || !peutReceptionner(x, Roles.liste(), auteurCourant())) return non('droits');
      if (!(q > 0)) return non('quantite');
      var rid = nouvelId();
      return Journal.ajouter(x.r.code, q, { type: 'reception', id: rid, saisie: q, demande: x.r.id, lg: lg, note: commentaire }).then(function (ok) { if (ok) Notifications.signaler('reception', rid); return { ok: ok, raison: ok ? '' : 'erreur' }; });
    }
  };
})();
