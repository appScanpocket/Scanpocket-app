/* Champ de date francais (HTML pur) : texte jj/mm/aaaa [hh:mm] masque a la frappe (ecrans/champ_date.js), plus un bouton qui ouvre le calendrier du navigateur.
   iso = valeur ISO de l'etat. A placer dans un <label class="fl">. */
function htmlChampDate(id, iso, avecHeure) {
  return '<input id="' + id + '" class="dchamp" type="text" inputmode="numeric" autocomplete="off" data-date="' + (avecHeure ? 'dh' : 'd') + '" maxlength="' + (avecHeure ? 16 : 10) + '" placeholder="' + (avecHeure ? 'jj/mm/aaaa hh:mm' : 'jj/mm/aaaa') + '" value="' + esc(avecHeure ? afficherDateHeureFr(iso) : afficherDateFr(iso)) + '">' +
    '<button type="button" class="dcal" data-cal="' + id + '" aria-label="Ouvrir le calendrier"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg></button><input type="date" class="dsel" data-calsel="' + id + '" tabindex="-1" aria-hidden="true">';
}
/* valeur ISO d'un champ : les champs de date sont lus au format francais, les autres tels quels */
function valeurChamp(el) { var t = el.getAttribute('data-date'); return t === 'dh' ? lireDateHeureFr(el.value) : t === 'd' ? lireDateFr(el.value) : el.value; }
