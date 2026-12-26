/* Ecran « Inventaire » (Administration) : lancer et terminer les sessions d'inventaire. Reserve aux Admin et SuperUser (le serveur refuse les autres). */
function ouvrirInventaire() {
  if (!peut('invsession', Roles.liste())) { toast('Réservé aux Admin et SuperUser'); return; }
  var d = fenetreAction('ivdlg', 'ivh', 'ivc2', 'ivf');
  if (!d.dataset.pret) {
    d.dataset.pret = '1'; d.addEventListener('click', clicInventaire);
    Inventaires.surChangement(function () { if ($('ivdlg') && $('ivdlg').open) dessinerSessions(); });
  }
  $('ivh').innerHTML = htmlInventaireEntete(); $('ivf').innerHTML = htmlInventairePied();
  $('ivc2').innerHTML = '<div id="ivl"></div>';
  dessinerSessions();
  if (!d.open) d.showModal();
}
/* formulaire d'une nouvelle session, dans sa propre fenetre (la liste des sessions n'est pas poussee vers le bas) */
var ivListe = null; /* liste d'articles de la session en preparation (depuis « Articles dormants »), sinon null */
function ouvrirNouvelleSession(opts) {
  var d = fenetreAction('ivndlg', 'ivnh', 'ivnc', 'ivnf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicNouvelleSession); d.addEventListener('change', changeInventaire); }
  ivListe = opts && opts.cod && opts.cod.length ? opts.cod.slice() : null;
  $('ivnh').innerHTML = htmlNouvelleSessionEntete(ivListe ? ivListe.length : 0); $('ivnc').innerHTML = htmlInventaireNouvelle(Magasins.liste(), !!ivListe); $('ivnf').innerHTML = htmlNouvelleSessionPied();
  if (ivListe && opts.nom) $('ivn').value = opts.nom;
  majZonesProposees();
  if (!d.open) d.showModal();
}
/* une session pour l'affichage : avancement calculé sur les pièces et le journal d'ici */
function sessionPourAffichage(s) {
  var av = avancementSession(s, Donnees.vivantes(), Journal.contexte().lignes || [], Donnees.trouver);
  return { id: s.id, nom: s.nom, perimetre: libellePerimetre(s), mode: libelleModeSession(s), depuis: dstr(s.t0), fin: s.fin ? dstr(s.fin) : '', total: av.total, comptees: av.comptees, reste: av.reste.length };
}
function dessinerSessions() {
  if (!$('ivl')) return;
  var toutes = Inventaires.liste().map(sessionPourAffichage), depliees = !!($('ivterm') && $('ivterm').open);
  $('ivl').innerHTML = htmlSessionsListe(toutes.filter(function (x) { return !x.fin; }), toutes.filter(function (x) { return x.fin; }).slice(0, 5), depliees);
}
function demarrerSession() {
  var saisie = { nom: $('ivn').value, mg: $('ivm').value, em: ivListe ? '' : $('ivz').value, aveugle: $('ivc').value === '1', tv: $('ivv').value, tu: $('ivu').value };
  if (ivListe) saisie.cod = ivListe;
  Inventaires.demarrer(saisie).then(function (r) {
    toast(r.message);
    if (r.ok) { $('ivndlg').close(); ivListe = null; if ($('dodlg') && $('dodlg').open) $('dodlg').close(); if ($('ivl')) dessinerSessions(); }
  });
}
/* prix d'achat d'une piece pour la valeur des ecarts, ou null (role sans droit sur les prix) */
function prixInventaire() {
  if (!peut('prix', Roles.liste())) return null;
  return function (code) { var px = Prix.en(code, todayIso()); return px ? px.p : null; };
}
function terminerSession(id) {
  var s = Inventaires.parId(id), x = sessionPourAffichage(s);
  var det = detailSession(s, Donnees.vivantes(), Journal.contexte().lignes || [], Donnees.trouver), gros = phraseGrosEcart(det, prixInventaire());
  var question = x.reste ? ' Terminer quand même ?' : ' Terminer l\'inventaire « ' + x.nom + ' » ?';
  confirmer((x.reste ? x.reste + ' ligne(s) de « ' + x.nom + ' » n\'ont pas été comptées.' : '') + (gros ? (x.reste ? ' ' : '') + gros : '') + (x.reste || gros ? question : question.trim()), 'Terminer', function () {
    Inventaires.terminer(id).then(function (r) { toast(r.message); dessinerSessions(); if (r.ok) signalerFinSession(id); });
  });
}
/* e-mail « Inventaire termine » (regle Administration > E-mails) : les chiffres sont calcules ici, le service d'envoi les relit et verifie la session sur le serveur */
function signalerFinSession(id) {
  var s = Inventaires.parId(id); if (!s) return;
  var det = detailSession(s, Donnees.vivantes(), Journal.contexte().lignes || [], Donnees.trouver), c = chiffresSession(det);
  Notifications.signaler('inventaire', id, { nom: s.nom, perimetre: libellePerimetre(s), total: c.total, comptees: c.comptees, non: c.non, ecarts: c.ecarts, toleres: c.toleres, top: ecartsPourMail(det, 5) });
}
/* zones proposees pour le magasin choisi */
function majZonesProposees() { $('ivzl').innerHTML = htmlOptionsZones(zonesProposees(Donnees.vivantes(), $('ivm').value)); }
function changeInventaire(ev) {
  if (ev.target.id === 'ivc') $('ivt').style.display = ev.target.value === '1' ? '' : 'none';
  if (ev.target.id === 'ivm') { $('ivz').value = ''; majZonesProposees(); }
}
function clicNouvelleSession(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'ivnx') { $('ivndlg').close(); return; }
  if (b.id === 'ivgo') demarrerSession();
}
function clicInventaire(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'ivx') { $('ivdlg').close(); return; }
  if (b.id === 'ivnew') { ouvrirNouvelleSession(); return; }
  var id = b.getAttribute('data-terminer'); if (id) { terminerSession(id); return; }
  var rp = b.getAttribute('data-rapport'); if (rp && Inventaires.parId(rp)) ouvrirRapportSession(Inventaires.parId(rp));
}
