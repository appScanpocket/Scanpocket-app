/* Ecran « Journal des mouvements » (Administration) : filtres, pages de 50, export Excel et export « lot ». Calculs : journal_liste.js. */
var jrnEtat = null;
function ouvrirJournal() {
  if (!peut('admin', Roles.liste())) { toast('Droits insuffisants'); return; }
  var d = fenetreAction('jdlg', 'jh', 'jc_', 'jf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicJournal); d.addEventListener('input', filtreJournal); d.addEventListener('change', filtreJournal); }
  jrnEtat = { rows: [], montrees: PAGE_JOURNAL, libs: {} };
  $('jh').innerHTML = htmlJournalEntete(); $('jc_').innerHTML = htmlJournalFiltres();
  arreterScanner();
  dessinerJournal();
  if (!d.open) d.showModal();
  Donnees.synchroniser();
}
function filtresJournal() { return { d1: valeurChamp($('jd1')), d2: valeurChamp($('jd2')), piece: $('jp').value, personne: $('ju').value, type: $('jt').value }; }
function dessinerJournal() {
  var e = jrnEtat; if (!e || !$('jl')) return;
  var lignes = Journal.contexte().lignes || [];
  e.rows = filtrerJournal(lignes, Donnees.brute, filtresJournal()); e.libs = libellesDemandes(lignes);
  e.montrees = Math.min(e.montrees, Math.max(PAGE_JOURNAL, 0));
  $('jc').textContent = e.rows.length + ' mouvement' + (e.rows.length > 1 ? 's' : '');
  $('jl').innerHTML = htmlJournalListe(e.rows, e.montrees, Donnees.brute, e.libs);
  $('jf').innerHTML = htmlJournalPied(e.montrees < e.rows.length);
}
/* le journal a change (synchro) : la liste se met a jour sans toucher aux filtres */
function redessinerJournal() { if ($('jdlg') && $('jdlg').open) dessinerJournal(); }
function filtreJournal(ev) { if (!jrnEtat || !/^j(d1|d2|p|u|t)$/.test(ev.target.id)) return; jrnEtat.montrees = PAGE_JOURNAL; dessinerJournal(); }
function clicJournal(ev) {
  var e = jrnEtat, b = ev.target.closest('button'); if (!e || !b) return;
  if (b.id === 'jx') { $('jdlg').close(); return; }
  if (b.id === 'jmore') { e.montrees = Math.min(e.montrees + PAGE_JOURNAL, e.rows.length); dessinerJournal(); return; }
  if (b.id === 'jcsv') {
    if (!e.rows.length) { toast('Rien à exporter'); return; }
    telechargerTableur(lignesTableurJournal(e.rows, Donnees.brute), 'journal-mouvements-' + jourFichier() + '.xlsx'); toast('Journal exporté (Excel)'); return;
  }
  if (b.id === 'jlot') {
    var t = $('jt').value;
    if (!LOT_TYPES[t]) { toast('Choisis un type : Entrées, Sorties, Inventaires ou Réceptions'); return; }
    var lot = lotCodeBarres(e.rows, t, Donnees.brute);
    if (!lot.length) { toast('Rien à exporter'); return; }
    telechargerFichier(lot.join('\r\n') + '\r\n', 'text/plain;charset=utf-8', 'lot-' + LOT_TYPES[t] + '-' + todayIso() + '.txt');
    toast(lot.length + ' ligne(s) exportée(s) au format CODE-BARRES.QUANTITÉ');
  }
}
