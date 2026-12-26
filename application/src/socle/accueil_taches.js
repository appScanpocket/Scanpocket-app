/* Accueil : cartes de « À traiter » et liste de « Mes dernières tâches » (calculs purs, aucun acces a l'ecran) */
var RQL = { attente: 'En attente', refusee: 'Refusée', approuvee: 'Approuvée', partielle: 'Partiellement reçue', recue: 'Reçue', cloturee: 'Clôturée' };
var COUL_CMD = '#D64545', COUL_ATT = '#FFC300', COUL_REC = '#F97316', COUL_PER = '#8B5CF6';

/* pieces sous leur seuil : { aCommander: sans demande en cours, deja: avec une demande qui couvre le besoin } */
function separerSousSeuil(pieces, stocks, demandes) {
  var l = lignesACommander(pieces, stocks, demandes); /* meme calcul que l'ecran « Pieces a commander » */
  return { aCommander: l.a.length, deja: l.d.length };
}
/* demandes qui attendent la decision de cette personne : celles « en attente », seulement pour les roles qui decident (la carte « Demandes en attente ») */
function demandesADecider(roles, demandes) {
  return peut('decide', roles) ? (demandes || []).filter(function (x) { return x.st === 'attente'; }).length : 0;
}
/* cartes de « À traiter » selon le role. Renvoie [{ id, titre, sous, n, couleur, sombre }] ; vide = « Rien a traiter » */
function cartesATraiter(roles, moi, demandes, pieces, stocks, parLigne, aujourdhui, horizon) {
  var c = [], compte = function (liste, etats) { return liste.filter(function (x) { return etats.indexOf(x.st) > -1; }).length; };
  var miennes = demandes.filter(function (x) { return String(x.r.by) === moi; });
  var sp = separerSousSeuil(pieces, stocks, demandes);
  if (sp.aCommander > 0) c.push({ id: 'cmd', titre: 'Articles à commander', sous: 'sous leur seuil de commande' + (sp.deja ? ' · ' + sp.deja + ' déjà demandé(s)' : ''), n: sp.aCommander, couleur: COUL_CMD });
  /* peremptions : lignes perimees ou dans l'horizon de l'espace (reglage Admin, 30 jours par defaut), pour ceux qui gerent le stock (droit « inv » : Admin, SuperUser, Inventaire) ; la carte n'existe que s'il y en a */
  if (parLigne && peut('inv', roles)) {
    var hz = Number(horizon) > 0 ? Number(horizon) : PEREMPTION_HORIZON;
    var pr = lignesAPeremption(pieces, parLigne, hz, aujourdhui || todayIso()), np = pr.perimees.length + pr.proches.length;
    if (np) c.push({ id: 'per', titre: 'Péremptions', sous: pr.perimees.length + ' périmée(s), ' + pr.proches.length + ' dans les ' + hz + ' jours', n: np, couleur: COUL_PER });
  }
  var k;
  if (peut('decide', roles)) {
    k = demandesADecider(roles, demandes);
    if (k) c.push({ id: 'att', titre: 'Demandes en attente', sous: 'à approuver ou refuser', n: k, couleur: COUL_ATT, sombre: true });
  } else {
    k = compte(miennes, ['attente', 'approuvee', 'partielle']);
    if (k) {
      var parts = []; ['attente', 'approuvee', 'partielle', 'refusee', 'recue'].forEach(function (st) { var q = compte(miennes, [st]); if (q) parts.push(q + ' ' + RQL[st].toLowerCase()); });
      c.push({ id: 'att', titre: 'Mes demandes', sous: parts.join(' · '), n: k, couleur: COUL_ATT, sombre: true });
    }
  }
  if (peut('receive', roles) || peut('receivemine', roles)) {
    k = compte(peut('receive', roles) ? demandes : miennes, ['approuvee', 'partielle']);
    if (k) c.push({ id: 'rec', titre: 'À réceptionner', sous: peut('receive', roles) ? 'demandes approuvées' : 'mes demandes approuvées', n: k, couleur: COUL_REC });
  }
  return c;
}

/* « Mes dernieres taches » : mes 5 derniers mouvements (entree, sortie, inventaire, reception, demande), le plus recent d'abord */
var LIB_TACHE = { entree: 'Entrée', sortie: 'Sortie', inventaire: 'Inventaire', reception: 'Réception', demande: 'Demande' };
var ICONE_TACHE = { entree: 'fiche', sortie: 'fiche', import: 'imp', inventaire: 'inv', demande: 'camd', reception: 'camg' };
function dernieresTaches(lignes, moi) {
  return lignes.filter(function (x) { return LIB_TACHE[x.type] && String(x.by) === moi && x.t; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 5);
}
/* resume d'une tache (ligne de l'en-tete du bloc) : « Sortie (4) · nom de l'article » */
function texteTache(x, nomPiece) { return typeMouvement(x).titre + ' · ' + nomPiece; }
