/* Centre d'administration (HTML pur) : le menu des cartes (voir entreesAdministration), puis les ecrans « Mise en veille » et « Etat du systeme » */
var ICONES_ADMIN = {
  adm_utilisateurs: ICONES_RAPPORT.activite, adm_magasins: 'M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6', adm_inventaire: 'M9 4h6v3H9zM6 5h3M15 5h3v16H6V5M9 14l2 2 4-4', adm_journal: ICONES_RAPPORT.motifs, adm_mails: 'M3 6h18v12H3zM3 7l9 7 9-7',
  adm_import: 'M12 4v12M7 11l5 5 5-5M5 20h14', adm_export: 'M12 16V4M7 9l5-5 5 5M5 20h14', adm_etiquettes: 'M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12',
  adm_externe: ICONES_RAPPORT.transferts, adm_sauvegardes: 'M5 4h12l2 2v14H5zM8 4v5h7V4M8 20v-6h8v6', adm_photos: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  adm_veille: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z', adm_partage: 'M4 12v7h16v-7M12 3v12M8 7l4-4 4 4', adm_labo: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 14h9', adm_bon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',adm_etat: 'M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', adm_effacer: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', adm_purge: 'M12 4l9 16H3zM12 10v4M12 17h.01'
};
function htmlAdministrationEntete(titre, sous) { return '<h2>' + esc(titre) + '</h2><p class="sub">' + esc(sous) + '</p>'; }
function htmlAdministrationMenu(cartes) { return htmlMenuCartes(cartes, 'data-adm', ICONES_ADMIN, '<p class="hint">Ton profil n\'a accès à aucun outil.</p>', true); }
/* ecran « Mise en veille » : camera et synchro (en secondes) de cet appareil ; intervalle = secondes entre deux synchros automatiques */
function htmlVeilleReglage(veille, intervalle) {
  return '<div class="row" style="flex-wrap:nowrap"><label class="fl"><span class="flab">Caméra coupée après (secondes)</span><input id="veic" inputmode="decimal" value="' + esc(veille.cam) + '"></label><label class="fl"><span class="flab">Synchro arrêtée après (secondes)</span><input id="veis" inputmode="decimal" value="' + esc(secondesSynchro(veille)) + '"></label></div>' +
    '<p class="hint" style="margin:6px 0 10px">0 = jamais. L\'application ne se ferme pas et ne perd rien : les mouvements restent enregistrés sur l\'appareil.</p>' +
    '<p class="hint" style="margin:6px 0 10px">Tant que l\'appareil n\'est pas en veille, l\'application se synchronise automatiquement <b>toutes les ' + intervalle + ' secondes</b> (et à chaque retour sur l\'écran).</p>';
}
/* page « Labo » : les cartes d'essai (LABO_CARTES), meme grille que le menu */
function htmlLabo() { return htmlMenuCartes(LABO_CARTES, 'data-adm', ICONES_ADMIN, '', true); }
function htmlEtatSysteme(texte) { return '<pre class="etat">' + esc(texte) + '</pre>'; }
function htmlAdministrationPied() { return '<div class="row"><button type="button" class="btn cancel" id="admx">Fermer</button></div>'; }
/* ecran « Partager un texte (essai) » : un texte libre, envoye au menu de partage du telephone ou copie */
function htmlPartageTexte() {
  return '<label class="fl"><span class="flab">Texte à envoyer</span><textarea id="shT" rows="5" placeholder="Un code-barres, une liste CODE.QUANTITÉ, un commentaire…"></textarea></label>' +
    '<div class="row" style="margin-top:12px"><button type="button" class="btn pri" id="shB" style="flex:1">Partager</button><button type="button" class="btn" id="shC" style="flex:1">Copier</button></div>' +
    '<p class="hint" id="shS" style="margin:8px 0 0"></p>';
}
