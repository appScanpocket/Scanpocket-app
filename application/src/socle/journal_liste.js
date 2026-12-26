/* Journal complet des mouvements (calculs purs, aucun acces a l'ecran) : filtres, exports Excel et « lot » CODE-BARRES.QUANTITE.
   lignes = lignes du journal ; trouver(code) = fiche (meme supprimee) ou undefined */
var PAGE_JOURNAL = 50;
var TYPES_JOURNAL = [['', 'Tous'], ['entree', 'Entrées'], ['sortie', 'Sorties'], ['inventaire', 'Inventaires'], ['import', 'Imports'], ['demande', 'Demandes'], ['modification', 'Modifications'], ['approbation', 'Approbations'], ['refus', 'Refus'], ['reception', 'Réceptions'], ['cloture', 'Clôtures']];
var LIBELLE_TYPE = { entree: 'Entrée', sortie: 'Sortie', inventaire: 'Inventaire', import: 'Import', demande: 'Demande', modification: 'Modification', approbation: 'Approbation', refus: 'Refus', reception: 'Réception', cloture: 'Clôture' };
var LOT_TYPES = { entree: 'entrees', sortie: 'sorties', inventaire: 'inventaires', reception: 'receptions' };
/* f = { d1, d2 (AAAA-MM-JJ ou ''), piece (code ou nom), personne, type } ; les plus recentes d'abord */
function filtrerJournal(lignes, trouver, f) {
  var d1 = f.d1 ? new Date(f.d1 + 'T00:00:00').getTime() : 0, d2 = f.d2 ? new Date(f.d2 + 'T23:59:59').getTime() : Infinity;
  var p = fold(String(f.piece || '').trim()), u = String(f.personne || '').trim().toLowerCase();
  return lignes.filter(function (r) {
    if (r.t < d1 || r.t > d2) return false;
    if (f.type && r.type !== f.type) return false;
    if (u && String(r.by || '').toLowerCase().indexOf(u) < 0 && fold(aliasDe(r.by)).indexOf(fold(u)) < 0) return false; /* le code (adresse) OU l'alias affiche */
    if (p) { var it = trouver(r.code); if (fold(r.code + ' ' + (it ? curOf(it) + ' ' + (it.alts || []).join(' ') + ' ' + (it.ref || '') + ' ' + it.name : '')).indexOf(p) < 0) return false; }
    return true;
  }).sort(function (a, b) { return b.t - a.t; });
}
var ENTETE_JOURNAL = ['Date', 'Heure', 'Code', 'Article', 'Type', 'Valeur saisie', 'Écart', 'Personne', 'Commentaire', 'Ligne'];
function lignesTableurJournal(rows, trouver) {
  return [ENTETE_JOURNAL].concat(rows.map(function (r) {
    var it = trouver(r.code), d = new Date(r.t), sg = r.saisie !== undefined ? r.saisie : r.compte;
    return [d.toLocaleDateString('fr-BE'), d.toLocaleTimeString('fr-BE'), r.code, it ? it.name : '', LIBELLE_TYPE[r.type] || (r.delta > 0 ? 'Entrée' : 'Sortie'), sg === undefined ? '' : String(sg).replace('.', ','), String(r.delta).replace('.', ','), aliasDe(r.by), r.note || '', lgTag(it, r).replace(/^ · /, '')];
  }));
}
/* export « lot » : une ligne CODE-BARRES.QUANTITE par code, pour un seul type (inventaire : derniere valeur comptee ; sinon somme). Renvoie [] si le type n'est pas permis ou s'il n'y a rien */
function lotCodeBarres(rows, type, trouver) {
  if (!LOT_TYPES[type]) return [];
  var m = {}, ordre = [];
  rows.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (r) {
    if (r.type !== type) return;
    var q = Number(type === 'inventaire' ? (r.saisie !== undefined ? r.saisie : r.compte) : (type === 'sortie' ? -r.delta : r.delta));
    if (!isFinite(q)) return;
    if (!(r.code in m)) { m[r.code] = 0; ordre.push(r.code); }
    m[r.code] = type === 'inventaire' ? q : r3(m[r.code] + q);
  });
  return ordre.map(function (c) { var it = trouver(c); return (it ? curOf(it) : c) + '.' + String(m[c]).replace('.', ','); });
}
