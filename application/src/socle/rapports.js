/* Rapports : la liste des rapports et qui peut les voir (calculs purs, aucun acces a l'ecran).
   besoin = droit demande (voir PERMS) : hist = historique des mouvements, prix = prix d'achat. */
var RAPPORTS = [
  { id: 'commander', g: 'Stock', t: 'Articles à commander', d: 'État actuel : ce qui est sous le seuil, avec la quantité proposée.', besoin: 'hist' },
  { id: 'valeur', g: 'Stock', t: 'Valeur du stock', d: 'Valeur à la date choisie : par magasin, par article ou par ligne.', besoin: 'prix' },
  { id: 'dormants', g: 'Stock', t: 'Articles dormants', d: 'Sans mouvement ou à recompter depuis plusieurs mois, avec une session d\'inventaire en un clic.', besoin: 'hist' },
  { id: 'ecarts', g: 'Système externe', t: 'Écarts depuis un repère', c: 'Écarts', d: 'Ce qui a bougé depuis la dernière mise à jour du système externe.', besoin: 'hist' },
  { id: 'motifs', g: 'Mouvements', t: 'Mouvements par motif', c: 'Par motif', d: 'Casse, péremption, retour… sur une période.', besoin: 'hist' },
  { id: 'inventaires', g: 'Mouvements', t: 'Inventaires', d: 'Quantités comptées, avec export CODE-BARRES.QTÉ.', besoin: 'hist' },
  { id: 'transferts', g: 'Mouvements', t: 'Transferts entre magasins', c: 'Transferts', d: 'Les sorties et entrées liées à un transfert.', besoin: 'hist' },
  { id: 'demandes', g: 'Demandes', t: 'Demandes et réceptions', c: 'Demandes', d: 'Demandées, approuvées, reçues, refusées.', besoin: 'hist' },
  { id: 'activite', g: 'Demandes', t: 'Activité par personne', c: 'Activité', d: 'Qui a fait quoi, sur une période.', besoin: 'hist' }
];
/* les rapports que ces roles peuvent ouvrir */
function rapportsDisponibles(roles) { return RAPPORTS.filter(function (r) { return peut(r.besoin, roles); }); }
function rapportParId(id) { return RAPPORTS.filter(function (r) { return r.id === id; })[0]; }
/* raccourcis de date du rapport « Valeur du stock » : aujourd'hui, fin des deux derniers trimestres, fin de l'annee derniere ; now = Date */
function datesRapides(now) {
  var M = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], p2 = function (v) { return (v < 10 ? '0' : '') + v; };
  var y = now.getFullYear(), q = Math.floor(now.getMonth() / 3), o = [['Aujourd\'hui', y + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate())]], vus = {};
  var ajouter = function (lib, iso) { if (!vus[iso]) { vus[iso] = 1; o.push([lib, iso]); } };
  for (var k = 1; k <= 2; k++) {
    var m = q * 3 - 3 * (k - 1), yy = y;
    if (m <= 0) { m += 12; yy--; }
    var fin = new Date(yy, m, 0);
    ajouter('Fin ' + M[m - 1], fin.getFullYear() + '-' + p2(m) + '-' + p2(fin.getDate()));
  }
  ajouter('Fin ' + (y - 1), (y - 1) + '-12-31');
  return o;
}
