/* Peremptions a traiter (calculs purs, aucun acces a l'ecran ni au reseau) : les lignes de stock PERIMEES ou dont la date tombe dans les N prochains jours.
   Une ligne de stock porte pe (texte, normalement AAAA-MM-JJ) et son stock par ligne vient du journal (stocksParLigne). Seules les lignes AYANT DU STOCK comptent (une ligne vide n'est pas a traiter) ;
   une date qui n'est pas au format AAAA-MM-JJ valide est comptee a part (illisibles), jamais devinee. */
var PEREMPTION_HORIZON = 30;
var PEREMPTION_HORIZONS = [[7, '7 jours'], [15, '15 jours'], [30, '30 jours'], [60, '60 jours'], [90, '90 jours'], [180, '180 jours']];
/* 'AAAA-MM-JJ' s'il s'agit d'une vraie date du calendrier, sinon '' */
function jourPeremption(pe) {
  var s = String(pe == null ? '' : pe).trim(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return '';
  var d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return (d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3])) ? s : '';
}
/* nombre de jours entiers entre deux dates 'AAAA-MM-JJ' (b - a) */
function ecartJours(a, b) {
  var p = function (s) { var m = s.split('-'); return Date.UTC(Number(m[0]), Number(m[1]) - 1, Number(m[2])); };
  return Math.round((p(b) - p(a)) / 86400000);
}
/* pieces = fiches vivantes ; parLigne = Journal.contexte().parLigne ({code: {idLigne: variation}}) ; horizon = N jours ; aujourdhui = 'AAAA-MM-JJ'.
   Renvoie { perimees, proches, illisibles, horizon } ; perimees / proches = [{ it, l, pe, q, jours }] triees par date (jours < 0 : perimee depuis |jours| jours) */
function lignesAPeremption(pieces, parLigne, horizon, aujourdhui) {
  var n = Number(horizon) > 0 ? Number(horizon) : PEREMPTION_HORIZON, perimees = [], proches = [], illisibles = 0;
  (pieces || []).forEach(function (it) {
    if (!it || it.del) return;
    var st = stocksParLigne(it, (parLigne || {})[it.code]);
    linesOf(it).forEach(function (l) {
      var pe = String(l.pe == null ? '' : l.pe).trim(), q = st[l.id];
      if (!pe || !(q > 0)) return;
      var iso = jourPeremption(pe);
      if (!iso) { illisibles++; return; }
      var j = ecartJours(aujourdhui, iso), x = { it: it, l: l, pe: iso, q: q, jours: j };
      if (j < 0) perimees.push(x); else if (j <= n) proches.push(x);
    });
  });
  var tri = function (a, b) { return a.pe < b.pe ? -1 : a.pe > b.pe ? 1 : String(a.it.name).localeCompare(String(b.it.name), 'fr'); };
  return { perimees: perimees.sort(tri), proches: proches.sort(tri), illisibles: illisibles, horizon: n };
}
/* texte d'une ligne : « Lot L-2210 · Allée A · 8 unités » (le magasin n'est cite que s'il n'est pas le principal) */
function detailLignePeremption(x) {
  var l = x.l, p = [];
  if (l.lt) p.push('Lot ' + l.lt);
  if (l.mg && l.mg !== DEFMAG) p.push(l.mg);
  if (l.em) p.push(l.em);
  p.push(fmt(x.q) + ' ' + (l.un ? l.un : (x.q > 1 ? 'unités' : 'unité')));
  return p.join(' · ');
}
/* lignes du fichier Excel de la liste */
function lignesTableurPeremptions(r) {
  var rows = [['Statut', 'Article', 'Code', 'Lot', 'Magasin', 'Emplacement', 'Stock', 'Unité', 'Date de péremption', 'Jours']];
  var ajouter = function (statut, x) { rows.push([statut, x.it.name, x.it.code, x.l.lt || '', x.l.mg || DEFMAG, x.l.em || '', x.q, x.l.un || '', frDate(x.pe), x.jours]); };
  r.perimees.forEach(function (x) { ajouter('Périmée', x); });
  r.proches.forEach(function (x) { ajouter('Dans les ' + r.horizon + ' jours', x); });
  return rows;
}
/* options de l'horizon : les choix habituels, plus la valeur du reglage de l'espace si elle n'y est pas (ex. 45), du plus court au plus long */
function horizonsPeremption(valeurs) {
  var l = PEREMPTION_HORIZONS.slice();
  (valeurs || []).forEach(function (jours) { if (!l.some(function (x) { return x[0] === jours; })) l.push([jours, jours + ' jours']); });
  return l.sort(function (a, b) { return a[0] - b[0]; });
}
/* message ou '' : l'horizon est un nombre entier de jours, de 1 a 365 (meme regle que les regles Firebase v270) */
function controlerHorizonPeremption(texte) {
  var s = String(texte == null ? '' : texte).trim(), n = Number(s);
  return (s !== '' && isFinite(n) && n >= 1 && n <= 365 && n % 1 === 0) ? '' : 'L\'horizon est un nombre entier de jours, de 1 à 365';
}
/* REGLAGE DE L'ESPACE reglages/peremption = { jours, t, by } (30 par defaut, modifiable par un Admin) : meme valeur pour la carte de l'accueil, l'ecran Peremptions (choix de depart) et l'e-mail planifie (Code.gs).
   Garde sur l'appareil pour le hors ligne ; relu au plus toutes les 5 minutes. */
var KPER = 'scanpocket_peremption_v1' + SFX;
var Peremption = (function () {
  var jours = Number(ld(KPER, PEREMPTION_HORIZON)), derniere = 0;
  if (controlerHorizonPeremption(jours)) jours = PEREMPTION_HORIZON;
  return {
    jours: function () { return jours; },
    /* lit le reglage sur le serveur ; true si la valeur a change ; jamais d'erreur */
    charger: function (force) {
      if (!Session.courante() || !navigator.onLine || (!force && Date.now() - derniere < 300000)) return Promise.resolve(false);
      return Donnees.lireChemin('reglages/peremption').then(function (v) {
        derniere = Date.now();
        var n = v && typeof v === 'object' ? Number(v.jours) : NaN;
        if (controlerHorizonPeremption(n)) n = PEREMPTION_HORIZON; /* absent ou invalide : 30 */
        if (n === jours) return false;
        jours = n; sv(KPER, n); return true;
      }).catch(function () { return false; });
    },
    /* Admin : ecrit le reglage ; renvoie { ok, message } */
    ecrire: function (texte) {
      var msg = controlerHorizonPeremption(texte); if (msg) return Promise.resolve({ ok: false, message: msg });
      var n = Number(String(texte).trim());
      return Donnees.ecrire('PUT', { jours: n, t: Date.now(), by: auteurCourant() }, 'reglages/peremption').then(function () {
        jours = n; sv(KPER, n); return { ok: true, message: 'Horizon enregistré : ' + n + ' jours' };
      }, function (e) { return { ok: false, message: e && e.message === 'nocode' ? 'Réglage non enregistré' : 'Réglage non enregistré (réservé aux Admin)' }; });
    },
    /* deconnexion volontaire : on oublie le reglage de l'espace */
    oublier: function () { jours = PEREMPTION_HORIZON; derniere = 0; del(KPER); }
  };
})();
