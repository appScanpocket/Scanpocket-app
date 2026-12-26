/* Donnees : pieces gardees sur l'appareil et synchronisees avec Firebase Realtime Database (API REST).
   Lecture : telechargement complet une fois par jour, sinon seulement les changements recents. Ecriture : lignes du journal (envoyerJournal).
   Aucun acces a l'ecran : l'ecran s'abonne avec Donnees.surChangement. */
var KC = 'scanpocket_sync_v1' + SFX;
var ENVIRONNEMENTS = ['dev', 'test', 'prod'];
/* nom de l'environnement (dev, test ou prod) : celui de config.js, en minuscules ; tout autre nom est refuse */
function nomEnv() {
  var n = String((typeof ENV !== 'undefined' && ENV && ENV.name) || '').toLowerCase();
  if (ENVIRONNEMENTS.indexOf(n) < 0) throw new Error('environnement inconnu : ' + n);
  return n;
}
/* UNIQUE endroit qui construit un chemin de la base : <environnement>/<chemin>. Un chemin vide ou reduit a la racine est refuse (jamais d'ecriture ni d'effacement a la racine ou sur l'environnement entier). */
function cheminEnv(chemin) {
  var c = String(chemin === undefined || chemin === null ? '' : chemin).replace(/^\/+|\/+$/g, '');
  if (!c || c.split('/').indexOf('..') > -1) throw new Error('chemin refuse : ' + String(chemin));
  return nomEnv() + '/' + c;
}
var Donnees = (function () {
  var pieces = [], index = {}, cfg = ld(KC, null) || {}, ecoutes = [];
  var etat = { enCours: false, echec: false, dernierOk: 0, enAttente: 0, refusees: 0 };

  function prevenir() { ecoutes.forEach(function (f) { f(); }); }
  function adresse(requete, jeton, chemin) {
    var u = ENV.url.replace(/\/+$/, '') + '/' + cheminEnv(chemin === undefined ? 'items' : chemin) + '.json' + (requete || '');
    return u + (requete ? '&' : '?') + 'auth=' + encodeURIComponent(jeton);
  }
  function lire(requete, chemin) {
    return Session.jeton().then(function (jeton) {
      var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, requete ? 30000 : 120000);
      return fetch(adresse(requete, jeton, chemin), { signal: ac.signal }).then(function (r) { clearTimeout(to); if (!r.ok) throw new Error(r.status); return r.json(); });
    });
  }
  /* ecriture sur le serveur (PATCH, PUT...) ; leve une erreur dont le message est le code HTTP */
  function ecrireDistant(methode, corps, chemin) {
    return Session.jeton().then(function (jeton) {
      var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 30000);
      return fetch(adresse('', jeton, chemin), { method: methode, body: corps === undefined ? undefined : JSON.stringify(corps), signal: ac.signal }).then(function (r) { clearTimeout(to); if (!r.ok) throw new Error(r.status); return r.json(); });
    });
  }
  var refuse = function (e) { return /^(400|401|403)$/.test(e && e.message); };
  /* ecriture directe qui SIGNE un auteur (le corps porte « by », ou un lot dont chaque element le porte) : sans code de session, rien n'est envoye ; renvoie une promesse rejetee (message deja montre) ou null */
  function refusSigne(methode, corps) {
    if (methode === 'DELETE' || !corps || typeof corps !== 'object') return null;
    var signe = corps.by !== undefined || Object.keys(corps).some(function (k) { return corps[k] && typeof corps[k] === 'object' && corps[k].by !== undefined; });
    if (!signe) return null;
    var refus = refusSansCode(); if (!refus) return null;
    toast(refus); return Promise.reject(new Error('nocode'));
  }
  /* envoie les lignes du journal creees sur cet appareil, par etapes (1 puis 2 puis 3) et par paquets de 2000 ;
     une ligne refusee par le serveur ne bloque pas les autres : elle est reessayee seule, puis laissee en attente */
  function envoyerJournal(t0) {
    return Stockage.lignesEnAttente().then(function (dl) {
      if (!dl.length) return;
      var refusees = 0, marquees = 0;
      var termine = function (liste) { liste.forEach(function (r) { delete r.d; }); return Stockage.ecrireLignes(liste); };
      /* refus pour les DROITS (401/403) : la ligne est marquee « refusee » localement (d = 2) et n'est plus renvoyee ; jamais supprimee toute seule */
      var marquerRefusee = function (r) { r.d = 2; marquees++; return Stockage.ecrireLignes([r]).then(function () { return compterAttente(); }).then(prevenir); };
      var envoyer = function (liste) {
        var up = {}; liste.forEach(function (r) { up[r.id] = lignePourServeur(r, t0); });
        return ecrireDistant('PATCH', up, 'mouvements').then(function () { return termine(liste); }).catch(function (e) {
          if (!refuse(e)) throw e;
          return liste.reduce(function (pr, r) {
            return pr.then(function () { var o = {}; o[r.id] = lignePourServeur(r, t0); return ecrireDistant('PATCH', o, 'mouvements').then(function () { return termine([r]); }).catch(function (e2) { if (!refuse(e2)) throw e2; if (/^(401|403)$/.test(e2.message)) return marquerRefusee(r); refusees++; }); });
          }, Promise.resolve());
        });
      };
      var etape = function (n) {
        var tout = dl.filter(function (r) { return etapeEnvoi(r) === n; }), paquets = [];
        for (var i = 0; i < tout.length; i += 2000) paquets.push(tout.slice(i, i + 2000));
        return paquets.reduce(function (pr, p) { return pr.then(function () { return envoyer(p); }); }, Promise.resolve());
      };
      return etape(1).then(function () { return etape(2); }).then(function () { return etape(3); }).then(function () {
        if (marquees) toast(marquees + ' modification(s) refusée(s) par le serveur (droits) : elles ne sont plus renvoyées (voir « Mon compte »)');
        if (refusees) toast(refusees + ' ligne(s) refusée(s) par le serveur : elles restent en attente');
      });
    });
  }
  /* fiches modifiees sur cet appareil et pas encore envoyees : liste de codes gardee dans le stockage local (survit a un redemarrage) */
  var KD = 'scanpocket_dirty_v1' + SFX, sales = ld(KD, []);
  if (!Array.isArray(sales)) sales = [];
  /* marque ces codes « a envoyer » : la liste n'est reecrite qu'UNE fois, meme pour 50000 fiches */
  function marquerSales(codes) {
    var vus = Object.create(null), neuf = false;
    sales.forEach(function (c) { vus[c] = 1; });
    codes.forEach(function (c) { if (!vus[c]) { vus[c] = 1; sales.push(c); neuf = true; } });
    if (neuf) sv(KD, sales);
  }
  /* envoie les fiches modifiees (PATCH sur items) ; une fiche modifiee entre-temps reste a envoyer */
  function envoyerPieces(t0) {
    /* une fiche remplacee entre-temps par la version plus recente d'une AUTRE personne n'est plus a nous : on ne la renvoie pas (les regles exigent by = le code de l'auteur) */
    var moi = auteurCourant();
    if (moi) { var gardees = sales.filter(function (c) { var i = index[c]; return i !== undefined && pieces[i].by === moi; }); if (gardees.length !== sales.length) { sales = gardees; sv(KD, sales); } }
    if (!sales.length) return Promise.resolve();
    var up = {}, envoyes = {}, n = 0, paquets = [];
    sales.forEach(function (c) {
      var i = index[c]; if (i === undefined) return;
      var o = {}; for (var f in pieces[i]) o[f] = pieces[i][f]; o.s = t0;
      up[cleCode(c)] = o; envoyes[c] = pieces[i].t; n++;
      if (n % 2000 === 0) { paquets.push(up); up = {}; }
    });
    if (Object.keys(up).length) paquets.push(up);
    return paquets.reduce(function (pr, pt) { return pr.then(function () { return ecrireDistant('PATCH', pt, 'items'); }); }, Promise.resolve()).then(function () {
      sales = sales.filter(function (c) { var i = index[c]; return i !== undefined && envoyes[c] !== undefined && pieces[i].t !== envoyes[c]; });
      sv(KD, sales);
    }).catch(function (e) { if (refuse(e)) { toast('Fiche non envoyée : droits insuffisants'); return; } throw e; });
  }
  /* « en attente d'envoi » = lignes du journal (d = 1) + fiches ; « refusees » = lignes refusees par le serveur pour les droits (d = 2), plus jamais renvoyees */
  function compterAttente() {
    return Promise.all([Stockage.lignesEnAttente(), Stockage.lignesRefusees()]).then(function (a) { etat.enAttente = a[0].length + sales.length; etat.refusees = a[1].length; });
  }
  var tmSync = 0;
  function reindexer() { index = {}; pieces.forEach(function (p, i) { index[p.code] = i; }); }
  /* reinitialisation decidee par un SuperAdmin : on efface les pieces locales */
  /* vide la copie locale : pieces, journal (sauf les lignes pas encore envoyees), magasins, fiches a envoyer et reperes de synchro */
  function viderCopieLocale() {
    return Stockage.viderPieces().then(function () { return Stockage.viderJournal(); }).then(function () {
      pieces = []; index = {}; sales = []; sv(KD, sales); cfg.since = 0; cfg.full = 0; cfg.mfull = 0; cfg.msince = 0; sv(KC, cfg);
      Magasins.vider(); Photos.oublier(); Prix.oublier(); Reperes.vider(); Inventaires.vider();
      return Journal.charger();
    }).then(prevenir);
  }
  function verifierPurge() {
    return lire('', 'meta/purgeAt').then(function (pa) {
      if (typeof pa !== 'number') return;
      if (pa > (cfg.purge || cfg.since || 0)) return viderCopieLocale().then(function () { cfg.purge = pa; sv(KC, cfg); toast('Les données ont été réinitialisées par un SuperAdmin'); });
    });
  }
  var enCours = null;
  return {
    charger: function () { return Stockage.pieces().then(function (a) { pieces = a; reindexer(); prevenir(); compterAttente().then(prevenir); /* les compteurs sont a jour des l'ouverture, sans attendre la fin d'une synchro */ }); },
    /* vide la copie locale (articles, journal sauf lignes en attente, magasins, prix...) ; voir Deconnexion pour la deconnexion volontaire */
    viderCopieLocale: viderCopieLocale,
    /* nombre de modifications pas encore envoyees : lignes du journal (d = 1) + fiches a envoyer */
    enAttente: function () { return Stockage.lignesEnAttente().then(function (a) { return a.length + sales.length; }); },
    /* nombre de lignes du journal refusees par le serveur pour les droits (d = 2) : elles ne sont plus renvoyees */
    refusees: function () { return Stockage.lignesRefusees().then(function (a) { return a.length; }); },
    surChangement: function (f) { ecoutes.push(f); },
    /* tous les codes deja utilises (code, code actuel, anciens codes), pieces supprimees comprises */
    codesConnus: function () {
      var o = []; pieces.forEach(function (p) { o.push(p.code); if (p.cur) o.push(p.cur); (p.alts || []).forEach(function (a) { o.push(a); }); }); return o;
    },
    /* piece vivante dont le code, le code actuel ou un ancien code correspond */
    trouver: function (code) {
      var c = String(code).trim(), i = index[c];
      if (i !== undefined && pieces[i] && !pieces[i].del && pieces[i].code === c) return pieces[i];
      for (var k = 0; k < pieces.length; k++) { var p = pieces[k]; if (!p.del && (p.cur === c || (p.alts || []).indexOf(c) > -1)) return p; }
      return null;
    },
    /* SuperAdmin (carte « Suppression complete », apres sauvegarde et code de confirmation) : supprime sur le serveur, dans l'espace de donnees de cet environnement SEULEMENT,
       les pieces, le journal, les magasins, les photos, les prix, les reperes de synchro et les sessions d'inventaire, puis vide la copie locale.
       Restent : les personnes, l'annuaire et les acces de cet environnement, les regles d'e-mail, le journal des e-mails, les reglages. Le repere meta/purgeAt dit aux autres appareils de vider leur copie. */
    purgerTout: function () {
      var t = Date.now(), tenter = function (chemin) { return ecrireDistant('DELETE', undefined, chemin).catch(function () { /* facultatif */ }); };
      return ecrireDistant('DELETE', undefined, 'mouvements').then(function () { return tenter('magasins'); }).then(function () { return tenter('images'); })
        .then(function () { return tenter('inventaires'); }).then(function () { return tenter('ext'); }).then(function () { return tenter('prix'); })
        .then(function () { return ecrireDistant('DELETE', undefined, 'items'); }).then(function () { return ecrireDistant('PUT', t, 'meta/purgeAt'); })
        .then(function () { cfg.purge = t; sv(KC, cfg); return viderCopieLocale(); });
    },
    /* vide la copie locale du journal puis la recharge depuis le serveur (la synchro ne supprime jamais une ligne locale) */
    rechargerJournal: function () {
      return Stockage.viderJournal().then(function () {
        cfg.mfull = 0; cfg.msince = 0; sv(KC, cfg);
        return Journal.charger();
      }).then(function () { return Donnees.synchroniser(); });
    },
    /* lecture d'un chemin de l'environnement (ex. reglages/photos, prix) */
    lireChemin: function (chemin) { return lire('', chemin); },
    /* lecture d'un chemin avec une requete (ex. ?orderBy=...&limitToLast=200) */
    lireRequete: function (chemin, requete) { return lire(requete, chemin); },
    /* cles seulement des enfants d'un chemin (tres leger) : liste de noms */
    cles: function (chemin) { return lire('?shallow=true', chemin).then(function (o) { return o ? Object.keys(o) : []; }); },
    /* toutes les fiches, supprimees comprises */
    brutes: function () { return pieces.slice(); },
    vivantes: function () { return pieces.filter(function (p) { return !p.del; }); },
    etat: function () { return { enCours: etat.enCours, echec: etat.echec, dernierOk: etat.dernierOk, enAttente: etat.enAttente, refusees: etat.refusees }; },
    /* fiche y compris supprimee (pour la corbeille et la restauration) */
    brute: function (code) { var i = index[code]; return i === undefined ? null : pieces[i]; },
    /* pieces dans la corbeille, la plus recemment supprimee d'abord : { liste (100 au plus), total (toutes celles qui correspondent) } ; recherche = memes zones que l'accueil */
    supprimees: function (recherche) {
      var q = fold(String(recherche || '').trim());
      var tout = pieces.filter(function (p) { return p.del && (!q || texteRecherche(p).indexOf(q) > -1); }).sort(function (a, b) { return b.t - a.t; });
      return { liste: tout.slice(0, 100), total: tout.length };
    },
    /* ecrit une fiche (creation, modification, suppression, restauration) : gardee sur l'appareil, puis envoyee par la synchro */
    ecrirePiece: function (rec) { return Donnees.ecrirePieces([rec]); },
    /* ecrit plusieurs fiches EN UNE FOIS (import, restauration, vidage) : une seule ecriture locale, une seule liste « a envoyer », un seul declenchement de la synchro ; meme resultat que des ecrirePiece successifs */
    ecrirePieces: function (liste) {
      var refus = refusSansCode(); if (refus) { toast(refus); return Promise.reject(new Error('nocode')); } /* les fiches portent by = mon code : sans code, rien n'est ecrit */
      if (!liste.length) return Promise.resolve();
      liste.forEach(function (rec) {
        var i = index[rec.code];
        if (i === undefined) { pieces.push(rec); index[rec.code] = pieces.length - 1; } else pieces[i] = rec;
      });
      marquerSales(liste.map(function (rec) { return rec.code; }));
      return Stockage.ecrirePieces(liste).then(function () { prevenir(); Donnees.apresEcriture(); });
    },
    /* ecriture directe d'un chemin de l'environnement (photos, prix...) */
    ecrire: function (methode, corps, chemin) { var r = refusSigne(methode, corps); return r ? r : ecrireDistant(methode, corps, chemin); },
    /* une ligne vient d'etre ecrite sur l'appareil : on la compte, puis la synchro l'envoie (apres un court delai) */
    apresEcriture: function () { compterAttente().then(prevenir); clearTimeout(tmSync); tmSync = setTimeout(function () { (enCours || Promise.resolve()).then(function () { return Donnees.synchroniser(); }); }, 1200); },
    /* telecharge les pieces (pas d'envoi pour l'instant) ; true si tout s'est bien passe */
    synchroniser: function () {
      if (enCours) return enCours;
      if (!Session.courante() || !navigator.onLine || etatAcces(Session.courante(), Roles.liste()) !== 'ok' || Proprietaire.bloque()) { prevenir(); return Promise.resolve(false); } /* adresse non verifiee, sans acces, ou copie locale d'une autre personne pas encore tranchee : aucun appel a la base */
      etat.enCours = true; prevenir();
      var t0 = Date.now(), complet, requete;
      enCours = verifierPurge().then(function () {
        complet = !cfg.full || t0 - cfg.full > 864e5;
        requete = complet ? '' : '?orderBy=%22s%22&startAt=' + Math.max(0, (cfg.since || 0) - 3e5);
        return lire(requete);
      }).then(function (distant) {
        var changes = [];
        Object.keys(distant || {}).forEach(function (k) {
          var r = distant[k]; if (!r || !r.code) return;
          var i = index[r.code];
          if (i === undefined) { pieces.push(r); index[r.code] = pieces.length - 1; changes.push(r); }
          else if (r.t > pieces[i].t) { pieces[i] = r; changes.push(r); }
        });
        cfg.since = t0; if (complet) cfg.full = t0; sv(KC, cfg);
        return Stockage.ecrirePieces(changes);
      }).then(function () {
        return envoyerPieces(t0).then(function () { return envoyerJournal(t0); }); /* d'abord nos fiches et nos nouvelles lignes, puis on relit le journal */
      }).then(function () {
        /* journal : complet la premiere fois, ensuite seulement les lignes recentes */
        var mcomplet = !cfg.mfull;
        return lire(mcomplet ? '' : '?orderBy=%22s%22&startAt=' + Math.max(0, (cfg.msince || 0) - 3e5), 'mouvements').then(function (rm) {
          return Journal.fusionner(rm).then(function () { cfg.msince = t0; if (mcomplet) cfg.mfull = t0; sv(KC, cfg); });
        });
      }).then(function () {
        return Annuaire.charger().then(function () { return Peremption.charger(); }); /* annuaire des alias, puis horizon des peremptions de l'espace (lecture seule, jamais d'erreur) ; le prevenir() final redessine les ecrans */
      }).then(function () {
        etat.dernierOk = Date.now(); etat.echec = false; return compterAttente();
      }).catch(function (e) {
        var m = e && e.message;
        etat.echec = m !== 'noauth';
        if (m === '401' || m === '403') toast('Accès refusé : compte non autorisé');
        else if (m === '400') toast('Règles Firebase à mettre à jour (index sur s)');
        return compterAttente(); /* meme apres un echec, les compteurs « en attente » et « refusees » restent exacts */
      }).then(function () { etat.enCours = false; enCours = null; prevenir(); if (!etat.echec) Notifications.envoyer(true); return !etat.echec; });
      return enCours;
    }
  };
})();

/* Texte du bouton de synchro (fonction pure) */
function texteSynchro(auth, etat, horsLigne) {
  if (!auth) return { texte: 'Connexion requise', hors: true };
  var n = etat.enAttente || 0;
  if (horsLigne || etat.echec) return { texte: 'Hors ligne' + (n ? ', ' + n + ' en attente' : ''), hors: true };
  if (etat.enCours && (n || !etat.dernierOk)) return { texte: 'Synchronisation…', hors: false };
  if (!etat.dernierOk) return { texte: 'En attente de synchro', hors: false };
  return { texte: 'Synchronisé ' + new Date(etat.dernierOk).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }), hors: false };
}
