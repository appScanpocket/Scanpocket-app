/* Inventaires : sessions d'inventaire communes (noeud inventaires du serveur), lancees et terminees par un Admin ou un SuperUser (regle du serveur).
   Le calcul (perimetre, comptage, regles) est pur : voir inventaire_session.js. Inventaires garde la liste sur l'appareil et l'ecrit sur le serveur. */
var KINV = 'scanpocket_sess_v1' + SFX;
var Inventaires = (function () {
  var sess = ld(KINV, []), ecoutes = [], charge = false; if (!Array.isArray(sess)) sess = [];
  var prevenir = function () { ecoutes.forEach(function (f) { f(); }); };
  var sauver = function () { sv(KINV, sess); prevenir(); };
  var sansId = function (rec) { var o = {}; for (var f in rec) if (f !== 'id') o[f] = rec[f]; return o; };
  /* remplace (ou ajoute) la session, ou la retire si rec est vide */
  function placer(id, rec) {
    sess = sess.filter(function (x) { return x.id !== id; });
    if (rec) { var o = sansId(rec); o.id = id; sess.push(o); }
    sauver();
  }
  /* ecrit sur le serveur ; en cas d'echec la liste revient a son etat d'avant. Renvoie { ok, message } */
  function ecrire(id, rec, avant) {
    placer(id, rec);
    return Donnees.ecrire('PUT', sansId(rec), 'inventaires/' + id).then(function () { return { ok: true }; }).catch(function (e) {
      placer(id, avant);
      return { ok: false, message: 'Inventaire NON enregistré' + (/^(401|403)$/.test(e && e.message) ? ' (réservé aux Admin et SuperUser)' : ' (réseau ?)') };
    });
  }
  return {
    /* toutes les sessions, la plus recente d'abord */
    liste: function () { return sess.slice().sort(function (a, b) { return b.t0 - a.t0; }); },
    ouvertes: function () { return Inventaires.liste().filter(sessionOuverte); },
    parId: function (id) { return sess.filter(function (x) { return x.id === id; })[0]; },
    surChangement: function (f) { ecoutes.push(f); },
    /* vrai quand la liste a ete lue sur le serveur au moins une fois depuis l'ouverture de l'application */
    estCharge: function () { return charge; },
    /* oublie la copie locale (reinitialisation des donnees) */
    vider: function () { sess = []; del(KINV); },
    /* copie locale, puis serveur ; previent les ecrans seulement si quelque chose a change */
    charger: function () {
      if (!Session.courante() || !navigator.onLine || etatAcces(Session.courante(), Roles.liste()) !== 'ok' || Proprietaire.bloque()) return Promise.resolve(); /* adresse non verifiee, sans acces ou copie d'une autre personne pas encore tranchee : aucun appel a la base */
      return Donnees.lireChemin('inventaires').then(function (o) {
        var neuf = Object.keys(o || {}).map(function (k) { var r = o[k]; if (!r || !r.nom) return null; r.id = k; return r; }).filter(Boolean);
        var cle = function (l) { return JSON.stringify(l.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; })); };
        charge = true;
        if (cle(neuf) !== cle(sess)) { sess = neuf; sauver(); }
      }).catch(function () { /* copie locale conservee */ });
    },
    /* saisie = { nom, mg, aveugle, tv, tu } */
    demarrer: function (saisie) {
      var pb = problemesNouvelleSession(sess, saisie, Magasins.liste());
      if (pb.length) return Promise.resolve({ ok: false, message: pb.join('\n') });
      var id = nouvelId(), rec = fabriquerSession(saisie, auteurCourant(), Date.now());
      return ecrire(id, rec, undefined).then(function (r) { if (r.ok) { r.id = id; r.message = 'Inventaire lancé'; } return r; });
    },
    terminer: function (id) {
      var s = Inventaires.parId(id);
      if (!s) return Promise.resolve({ ok: false, message: 'Inventaire introuvable' });
      if (s.fin) return Promise.resolve({ ok: false, message: 'Cet inventaire est déjà terminé' });
      return ecrire(id, fabriquerFinSession(s, auteurCourant(), Date.now()), s).then(function (r) { if (r.ok) r.message = 'Inventaire terminé'; return r; });
    }
  };
})();
