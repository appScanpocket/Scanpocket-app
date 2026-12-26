/* Lien d'un e-mail : ouvre la piece, la demande ou la liste « a commander » indiquee dans l'adresse, quand l'application est prete (connecte, roles connus ;
   la demande attend une premiere synchro pour etre connue). Appelee a chaque changement de donnees jusqu'a ce que le lien soit consomme. */
var lienProfond = lireLienProfond(location.search);
function lienFini() { lienProfond = null; try { history.replaceState(null, '', location.pathname); } catch (e) { /* adresse non modifiable */ } }
function essayerLien() {
  var d = lienProfond; if (!d || !Session.courante() || !Roles.liste() || !$('home') && !$('plist')) return;
  var synchro = Donnees.etat().dernierOk > 0;
  if (d.k === 'filtre') { lienFini(); listeEtat.statut = 'cmd'; listeEtat.limite = LIMITE; $('plist').open = true; majListe(); return; }
  if (d.k === 'piece') {
    if (Donnees.trouver(d.v)) { lienFini(); ouvrirPiece(d.v); } else if (synchro) { lienFini(); toast('Article introuvable : ' + d.v); }
    return;
  }
  if (!synchro) return;
  if (d.k === 'peremptions') { lienFini(); if (peut('inv', Roles.liste())) ouvrirPeremptions(); else toast('Les péremptions sont réservées à Admin, SuperUser et Inventaire'); return; }
  if (d.k === 'inventaire') { /* rapport de la session : attend que la session et les pieces soient connues */
    var s = Inventaires.parId(d.v);
    if (!s) { if (Inventaires.estCharge()) { lienFini(); toast('Inventaire introuvable'); } return; }
    lienFini();
    if (peut('invsession', Roles.liste())) ouvrirRapportSession(s); else toast('Le rapport de l\'inventaire est réservé aux Admin et SuperUser');
    return;
  }
  lienFini();
  if (Demandes.trouver(d.v)) ouvrirDetailDemande(d.v); else toast('Demande introuvable');
}
