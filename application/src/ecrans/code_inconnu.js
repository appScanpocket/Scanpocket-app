/* Ecran « Code inconnu » : creer une piece avec ce code, ou l'ajouter comme « autre code » d'une piece existante.
   Le rattachement ecrit l'autre code dans Firebase (voir pieces_actions.js). */
var codeInconnu = '';
function ouvrirCodeInconnu(code) {
  codeInconnu = code;
  var d = $('ukdlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'ukdlg'; d.className = 'dact'; d.innerHTML = htmlCodeInconnu(); document.body.appendChild(d);
    d.addEventListener('click', clicCodeInconnu); d.addEventListener('input', function (ev) { if (ev.target.id === 'uksq') listeRattachement(); });
  }
  $('ukc').textContent = code; $('ukm').style.display = ''; $('uks').style.display = 'none'; $('uksq').value = '';
  arreterScanner(); /* la camera de l'accueil est coupee derriere cet ecran */
  if (!d.open) d.showModal();
}
function listeRattachement() {
  var q = fold($('uksq').value.trim());
  var l = Donnees.vivantes().filter(function (i) { return !q || texteRecherche(i).indexOf(q) > -1; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fr'); });
  $('uksl').innerHTML = htmlListeRattachement(l.slice(0, 8), l.length);
}
function clicCodeInconnu(ev) {
  var t = ev.target;
  if (t.closest('#ukx')) { $('ukdlg').close(); return; }
  if (t.closest('#ukn')) { var c = codeInconnu; $('ukdlg').close(); ouvrirCreation(c); return; }
  if (t.closest('#uke')) { $('ukm').style.display = 'none'; $('uks').style.display = ''; listeRattachement(); setTimeout(function () { $('uksq').focus(); }, 50); return; }
  var li = t.closest('#uksl li[data-c]'); if (!li) return;
  var it = Donnees.trouver(li.getAttribute('data-c')); if (!it) return;
  confirmer('Le code ' + codeInconnu + ' devient le code actuel de « ' + it.name + ' ». L\'ancien code (' + curOf(it) + ') reste reconnu au scan.', 'Rattacher', function () {
    var code = codeInconnu;
    Pieces.rattacher(it.code, code).then(function (r) {
      toast(r.message); if (!r.ok) return;
      $('ukdlg').close(); ouvrirPiece(it.code);
    });
  });
}
