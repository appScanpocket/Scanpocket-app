/* Inventaire en cours sur l'accueil : bandeaux (un par session ouverte) et liste « Voir ce qui reste ». Calcul : inventaire_session.js. */
var LIMITE_RESTE = 100, resteEtat = null;
function donneesBandeaux() {
  return bandeauxInventaire(Inventaires.liste(), Donnees.vivantes(), Journal.contexte().lignes || [], Donnees.trouver);
}
function htmlBandeauxAccueil() { return htmlBandeauxInventaire(donneesBandeaux(), peut('invsession', Roles.liste())); }
/* redessine les bandeaux et la liste ouverte (journal ou sessions changes) */
function majBandeauxInventaire() {
  if ($('ivbands')) $('ivbands').innerHTML = htmlBandeauxAccueil();
  majListe(); /* les pastilles « À compter » de la liste */
  if (resteEtat && $('ivrdlg') && $('ivrdlg').open) dessinerReste();
}
function brancherBandeauxInventaire() {
  var b = $('ivbands'); if (!b) return;
  b.onclick = function (ev) {
    var r = ev.target.closest('[data-iv-reste]'), f = ev.target.closest('[data-iv-fin]');
    if (r) ouvrirReste(r.getAttribute('data-iv-reste')); else if (f) terminerSession(f.getAttribute('data-iv-fin'));
  };
}
function ouvrirReste(id) {
  if (!Inventaires.parId(id)) return;
  var d = fenetreAction('ivrdlg', 'ivrh', 'ivrc', 'ivrf');
  if (!d.dataset.pret) {
    d.dataset.pret = '1';
    d.addEventListener('click', function (ev) {
      if (ev.target.closest('#ivrx')) { d.close(); return; }
      /* la fiche s'ouvre PAR-DESSUS cette liste (fermerPiece ne ferme que la fiche : on retombe sur la liste, meme filtre) et sur la LIGNE concernee de la session */
      var li = ev.target.closest('li[data-c]'); if (li) ouvrirPiece(li.getAttribute('data-c'), li.getAttribute('data-l'));
    });
    d.addEventListener('input', function (ev) { if (ev.target.id === 'ivrq') dessinerResteListe(); });
  }
  resteEtat = { id: id };
  $('ivrf').innerHTML = '<button type="button" class="btn cancel" id="ivrx" style="width:100%">Fermer</button>';
  $('ivrc').innerHTML = htmlResteCorps();
  dessinerReste();
  if (!d.open) d.showModal();
}
/* la liste restante de la session ouverte dans l'ecran (null si elle n'existe plus) */
function resteDeSession() {
  var s = resteEtat && Inventaires.parId(resteEtat.id); if (!s) return null;
  var av = avancementSession(s, Donnees.vivantes(), Journal.contexte().lignes || [], Donnees.trouver);
  return { s: s, av: av, reste: resteTrie(av.reste) };
}
function dessinerReste() {
  var x = resteDeSession(); if (!x) { if ($('ivrdlg')) $('ivrdlg').close(); return; }
  $('ivrh').innerHTML = htmlResteEntete(x.s.nom, libellePerimetre(x.s), x.av.comptees, x.av.total);
  dessinerResteListe();
}
/* seule la liste change pendant la frappe du filtre (le champ garde le focus) */
function dessinerResteListe() {
  var x = resteDeSession(); if (!x) return;
  var corps = $('ivrc'), haut = corps ? corps.scrollTop : 0;   /* position de defilement gardee quand la liste est redessinee (enregistrement d'un comptage) */
  $('ivrz').innerHTML = htmlResteListe(filtrerReste(x.reste, $('ivrq').value), x.reste.length, LIMITE_RESTE);
  if (corps) corps.scrollTop = haut;
}
