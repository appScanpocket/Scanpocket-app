/* Saisie des dates au format francais jj/mm/aaaa [hh:mm] (calcul pur) : les champs de date du navigateur suivent sa langue, pas celle de l'application.
   Les etats gardent le format ISO (AAAA-MM-JJ ou AAAA-MM-JJTHH:MM) ; seul l'affichage et la saisie sont en francais. */
/* masque la frappe : garde les chiffres et place les separateurs (sans separateur final, pour pouvoir effacer) */
function masquerDate(txt, avecHeure) {
  var c = String(txt || '').replace(/\D/g, '').slice(0, avecHeure ? 12 : 8), r = '';
  for (var i = 0; i < c.length; i++) r += ({ 2: '/', 4: '/', 8: ' ', 10: ':' }[i] || '') + c.charAt(i);
  return r;
}
/* « jj/mm/aaaa » -> « AAAA-MM-JJ » ; '' si incomplet ou impossible (30/02/2026) */
function lireDateFr(txt) {
  var m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(String(txt || '').trim()); if (!m) return '';
  var d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return (d.getFullYear() === Number(m[3]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[1])) ? m[3] + '-' + m[2] + '-' + m[1] : '';
}
/* « jj/mm/aaaa hh:mm » -> « AAAA-MM-JJTHH:MM » */
function lireDateHeureFr(txt) {
  var m = /^(.{10}) (\d\d):(\d\d)$/.exec(String(txt || '').trim()), j = m ? lireDateFr(m[1]) : '';
  return j && Number(m[2]) < 24 && Number(m[3]) < 60 ? j + 'T' + m[2] + ':' + m[3] : '';
}
/* « AAAA-MM-JJTHH:MM » -> « jj/mm/aaaa hh:mm » */
function afficherDateHeureFr(iso) { var p = String(iso || '').split('T'); return p[0] ? frDate(p[0]) + (p[1] ? ' ' + p[1] : '') : ''; }
function afficherDateFr(iso) { return /^\d{4}-\d\d-\d\d$/.test(String(iso || '')) ? frDate(iso) : ''; }
/* peremption (texte libre, normalement AAAA-MM-JJ) : montree en jj/mm/aaaa, un texte autre est montre tel quel */
function afficherPeremption(pe) { return afficherDateFr(pe) || String(pe || ''); }
