/* Sortie d'un resultat vers l'exterieur : telechargement d'un fichier et impression (commun aux rapports et aux exports) */
function telechargerFichier(octets, type, nom) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([octets], { type: type })); a.download = nom;
  document.body.appendChild(a); a.click(); setTimeout(function () { document.body.removeChild(a); }, 0);
}
function telechargerTableur(lignes, nom) { telechargerFichier(xlsxBytes(lignes), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', nom); }
/* imprime un contenu HTML a la place de l'application (le CSS @media print n'affiche que #zimp) ; avant = fenetre a fermer pendant l'impression, rouverte ensuite */
function imprimerContenu(html, avant, colonnes) {
  var z = $('zimp'); if (!z) { z = document.createElement('div'); z.id = 'zimp'; document.body.appendChild(z); }
  /* colonnes : le contenu est une grille de ce nombre de colonnes (etiquettes) */
  z.innerHTML = html; z.className = colonnes ? 'grille' : ''; if (colonnes) z.style.setProperty('--cols', String(colonnes));
  document.body.classList.add('imprime'); if (avant && avant.open) avant.close();
  var retour = function () { window.removeEventListener('afterprint', retour); document.body.classList.remove('imprime'); z.innerHTML = ''; z.className = ''; if (avant && !avant.open) avant.showModal(); };
  window.addEventListener('afterprint', retour);
  setTimeout(function () { window.print(); }, 150);
}
