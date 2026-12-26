/* Journal des mouvements : le stock d'une piece = son stock de depart + la somme des mouvements.
   Lecture (calculs purs) et ECRITURE : une nouvelle ligne est d'abord gardee sur l'appareil (d = 1, « en attente »), puis envoyee a
   Firebase par la synchro (voir Donnees). L'ecran s'abonne avec Journal.surChangement. */
var UPD_T = { entree: 1, sortie: 1, inventaire: 1, import: 1, reception: 1 };
/* les lignes qui changent le stock (les demandes, decisions... ne comptent pas comme mise a jour) */
function estMiseAJour(r) { return !r.type || UPD_T[r.type] === 1; }
/* somme des mouvements par piece et date du dernier mouvement qui change le stock (fonction pure) */
function calculerStocks(lignes) {
  var stocks = {}, derniers = {}, parLigne = {};
  lignes.forEach(function (r) {
    stocks[r.code] = (stocks[r.code] || 0) + (Number(r.delta) || 0);
    var d = parLigne[r.code] || (parLigne[r.code] = {}), k = r.lg || ''; d[k] = (d[k] || 0) + (Number(r.delta) || 0);
    if (estMiseAJour(r) && r.t > (derniers[r.code] || 0)) derniers[r.code] = r.t;
  });
  return { stocks: stocks, derniers: derniers, parLigne: parLigne };
}

/* ----- creation d'une ligne du journal (calcul pur) ----- */
/* types sans effet sur le stock : delta = 0 (la trace est gardee) */
var NOSTK = { inventaire: 1, demande: 1, modification: 1, approbation: 1, refus: 1, cloture: 1 };
function nouvelId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
/* date lisible (heure locale) copiee dans le journal pour la console Firebase */
function dtxt(t) {
  var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
/* extra = { type, saisie (valeur tapee), note, demande (id de la demande liee), id (identifiant impose), lg (ligne) } ; moi = adresse de la personne */
function creerLigne(code, delta, extra, moi, maintenant) {
  extra = extra || {}; delta = r3(delta);
  var type = extra.type || (delta > 0 ? 'entree' : 'sortie');
  if (!delta && !NOSTK[type] && type !== 'import') return null;
  var t = maintenant || Date.now();
  var rec = { id: extra.id || nouvelId(), code: code, delta: NOSTK[type] && type !== 'inventaire' ? 0 : delta, type: type, by: String(moi || ''), t: t, dateAction_t: dtxt(t), d: 1 };
  if (extra.saisie !== undefined) rec.saisie = extra.saisie;
  if (extra.note) rec.note = extra.note;
  if (extra.demande) rec.demande = extra.demande;
  if (extra.lg) rec.lg = extra.lg;
  return rec;
}
/* champs envoyes au serveur (les autres, comme d, restent sur l'appareil) */
var CHAMPS_ENVOI = ['code', 'delta', 'type', 'by', 't', 'saisie', 'note', 'demande', 'dateAction_t', 'compte', 'attendu', 'lg'];
/* etapes d'envoi : les regles du serveur lisent l'etat deja enregistre (une decision exige que la demande existe, une reception exige l'approbation) */
var ETAPE_ENVOI = { modification: 2, approbation: 2, refus: 2, reception: 3, cloture: 3 };
function etapeEnvoi(r) { return ETAPE_ENVOI[r.type] || 1; }
function lignePourServeur(r, t0) {
  var o = {}; CHAMPS_ENVOI.forEach(function (f) { if (r[f] !== undefined) o[f] = r[f]; });
  o.s = t0; o.envoiFirebase_s = dtxt(t0); return o;
}

/* empreinte des lignes du journal (nombre + contenu utile) : sert a ne prevenir les ecrans que si le journal a vraiment change */
function empreinteJournal(lignes) {
  var h = 0, n = 0;
  lignes.forEach(function (r) {
    var s = [r.id, r.d ? 1 : 0, r.delta, r.type, r.t, r.lg, r.note, r.demande, r.compte, r.attendu, r.saisie].join('|');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    n++;
  });
  return n + ':' + h;
}

var Journal = (function () {
  var etat = { stocks: {}, derniers: {}, demandes: [], lignes: [] }, ecoutes = [], empreinte = null;
  /* la synchro recalcule a chaque passage : les ecrans ne sont prevenus (et redessines) que si le journal a change */
  function recalculer() {
    return Stockage.journal().then(function (a) {
      var e = empreinteJournal(a), change = e !== empreinte;
      etat = calculerStocks(a); etat.demandes = calculerDemandes(a); etat.lignes = a; empreinte = e;
      if (change) ecoutes.forEach(function (f) { f(); });
    });
  }
  return {
    charger: recalculer,
    surChangement: function (f) { ecoutes.push(f); },
    contexte: function () { return etat; },
    /* range les lignes recues du serveur (celles qu'on a deja ne sont pas touchees) puis recalcule */
    fusionner: function (obj) {
      var recs = Object.keys(obj || {}).map(function (id) { var r = obj[id]; if (!r || !r.code) return null; var o = { id: id }; for (var f in r) o[f] = r[f]; o.delta = Number(r.delta) || 0; return o; }).filter(Boolean);
      return Stockage.ecrireJournal(recs).then(recalculer);
    },
    /* plusieurs lignes d'un coup, en une seule ecriture locale (transfert : sortie et entree ensemble) ; liste = [[code, delta, extra], ...] ; renvoie le nombre ajoute */
    ajouterPlusieurs: function (liste) {
      var refus = refusSansCode(); if (refus) { toast(refus); return Promise.resolve(0); }
      var moi = auteurCourant(), recs = liste.map(function (a) { return creerLigne(a[0], a[1], a[2], moi); }).filter(Boolean);
      if (!recs.length) return Promise.resolve(0);
      return Stockage.ecrireLignes(recs).then(recalculer).then(function () { Donnees.apresEcriture(); return recs.length; });
    },
    /* ajoute une ligne sur cet appareil (envoyee ensuite par la synchro) ; true si elle est enregistree, false si l'identifiant impose existe deja ou si elle est vide */
    ajouter: function (code, delta, extra) {
      var refus = refusSansCode(); if (refus) { toast(refus); return Promise.resolve(false); }
      var moi = auteurCourant(), rec = creerLigne(code, delta, extra, moi);
      if (!rec) return Promise.resolve(false);
      var ecrire = function () { return Stockage.ecrireLignes([rec]).then(recalculer).then(function () { Donnees.apresEcriture(); return true; }); };
      if (extra && extra.id) return Stockage.ligne(extra.id).then(function (ancien) { return ancien ? false : ecrire(); });
      return ecrire();
    }
  };
})();
