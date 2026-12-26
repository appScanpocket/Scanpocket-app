/* Ecran « Magasins » : ajouter et retirer des magasins. Reserve aux Admin (le serveur refuse les autres). */
function ouvrirMagasins() {
  if (!peut('magasins', Roles.liste())) { toast('Réservé aux Admin'); return; }
  var d = fenetreAction('mgdlg', 'mgh', 'mgc', 'mgf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicMagasins); d.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.id === 'mgn') ajouterMagasin(); }); }
  $('mgh').innerHTML = htmlMagasinsEntete(); $('mgf').innerHTML = htmlMagasinsPied();
  dessinerMagasins();
  if (!d.open) d.showModal();
}
function dessinerMagasins() { $('mgc').innerHTML = htmlMagasinsCorps(Magasins.liste()); }
function ajouterMagasin() {
  Magasins.ajouter($('mgn').value).then(function (r) { toast(r.message); if (r.ok) dessinerMagasins(); });
}
function clicMagasins(ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'mgx') { $('mgdlg').close(); return; }
  if (b.id === 'mga') { ajouterMagasin(); return; }
  var nom = b.getAttribute('data-rm'); if (!nom) return;
  confirmer('Retirer le magasin « ' + nom + ' » de la liste ? Les lignes de stock qui l\'utilisent gardent leur magasin.', 'Retirer', function () {
    Magasins.retirer(nom).then(function (r) { toast(r.message); dessinerMagasins(); });
  });
}
