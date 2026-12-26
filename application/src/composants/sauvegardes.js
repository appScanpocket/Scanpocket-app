/* Ecran « Sauvegardes » (HTML pur) : les copies gardees sur l'appareil, et les actions. Restaurer est reserve a ceux qui ont le droit « danger ». */
function htmlSauvegardesEntete() { return '<h2>Sauvegardes</h2><p class="sub">Les 3 dernières copies des articles et de leurs stocks sont gardées sur cet appareil (une par jour, plus celles faites avant une restauration, un import ou un effacement).</p>'; }
/* nbCorbeille = nombre de pieces dans la corbeille, ou -1 si cette personne n'a pas acces a la corbeille */
/* carte « Sauvegarde complete » : tout l'environnement dans un fichier (version 4, zip) ; pour le remettre : « Remettre depuis un fichier » (dans ce cadre, sous le bouton, si peutRestaurer) ; d = { derniere (ms ou 0), maintenant } */
function htmlCarteSauvegardeJson(d, peutRestaurer) {
  var der = texteDerniereSauvegarde(d.derniere, d.maintenant);
  return '<div class="cadre-sv" id="svj"><h4>Sauvegarde complète<small>Uniquement sur PC</small></h4>' +
    '<details><summary>Qu\'est-ce que c\'est ?</summary><p class="hint">Un seul fichier compressé (.zip) avec tout ce que contient cet environnement : articles (supprimés compris), lignes de stock, journal, magasins, prix, sessions d\'inventaire et réglages. Les personnes n\'y sont pas ; les photos seulement si tu coches la case. Pour le remettre : « Remettre depuis un fichier », dans ce cadre (il relit aussi l\'ancien fichier simple : liste d\'articles et de stocks).</p></details>' +
    '<p class="hint" id="svj_der" style="margin:0 0 8px;' + (der.ancien ? 'color:#b45309;font-weight:700' : '') + '">' + esc(der.texte) + '</p>' +
    '<p class="hint" style="margin:0 0 8px;color:var(--ink)"><b>Recommandation :</b> fais une sauvegarde complète au moins une fois par semaine, et avant toute opération importante (import, suppression en masse, restauration).</p>' +
    '<label class="hint" style="display:flex;gap:8px;align-items:center;margin:0 0 8px"><input type="checkbox" id="svj_photos" style="width:auto;min-height:0;margin:0"> Inclure les photos (fichier beaucoup plus gros)</label>' +
    '<div class="row" style="flex-wrap:wrap"><button type="button" class="btn pri" id="svj_b" style="flex:1 1 100%">Sauvegarde complète</button></div>' +
    (peutRestaurer ? '<div class="row" style="flex-wrap:wrap"><label class="btn" style="margin:0;flex:1 1 100%;text-align:center">Remettre depuis un fichier<input id="bi" type="file" accept=".json,.zip,application/json,application/zip" style="display:none"></label></div>' : '') + '</div>';
}
/* carte « Restauration exacte » (SuperAdmin) : remplace TOUT par le contenu d'une sauvegarde complete, par le service du serveur (script Google) */
function htmlCarteRestaurationExacte() {
  return '<div class="cadre-sv rouge" id="rex"><h4>Restauration exacte<small>Uniquement sur PC</small></h4>' +
    '<details><summary>Qu\'est-ce que c\'est ?</summary><p class="hint">Réservée au SuperAdmin. Remplace <b>tout</b> (articles, journal, magasins, prix, sessions d\'inventaire) par le contenu d\'une sauvegarde complète, exactement comme ce jour-là : ce qui a été fait depuis <b>disparaît</b>. Les personnes ne sont pas touchées. Une copie complète de l\'état actuel est téléchargée avant. <span class="vert">Pour corriger seulement des stocks, utilise plutôt « Remettre depuis un fichier ».</span></p></details>' +
    '<button type="button" class="btn danger" id="rex_b" style="width:100%">Restauration exacte…</button><input id="rex_f" type="file" accept=".json,.zip,application/json,application/zip" style="display:none"></div>';
}
function htmlSauvegardesCorps(liste, peutRestaurer, nbCorbeille, carteJson, carteExacte) {
  var corbeille = nbCorbeille < 0 ? '' : '<button type="button" class="rc" id="sv_corbeille"><span class="ri"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></span><span class="rt"><b>Restaurer la corbeille</b><small>' + (nbCorbeille ? nbCorbeille + ' article(s) supprimé(s). Restaurez-les un par un, avec leurs données d\'origine.' : 'Aucun article supprimé') + '</small></span><span class="ch">›</span></button>';
  /* cadre « Sauvegardes sur cet appareil » : « Sauvegarder maintenant » sous le titre, puis les copies et leur bouton Restaurer */
  var copies = '<div class="cadre-sv"><h4>Sauvegardes sur cet appareil<small>Copie rapide, uniquement sur cet appareil</small></h4>' +
    '<details><summary>Qu\'est-ce que c\'est ?</summary><p class="hint">Une copie rapide des articles et de leur stock (code, nom, quantité, emplacement, note), gardée dans la mémoire de <b>cet appareil seulement</b>. Elle sert à <b>revenir en arrière en un clic</b> (« Remettre ») si une restauration, un import ou un effacement tourne mal. Elle ne contient ni le journal, ni les photos, ni les prix, ni les personnes.</p>' +
    '<p class="hint">Elle se fait toute seule <b>une fois par jour</b> et juste avant une restauration, un import ou un effacement. Les <b>3 dernières</b> sont gardées : la plus ancienne est remplacée.</p>' +
    '<p class="hint"><b>À savoir :</b> elle disparaît si on vide le navigateur ou si on se déconnecte, et les autres appareils ne la voient pas. Pour une copie durable à ranger, utilise « Sauvegarde complète ».</p></details>' +
    '<div class="row"><button class="btn pri" id="bn" type="button" style="flex:1 1 100%">Sauvegarder maintenant</button></div>' +
    (liste.length ? '<details id="svc_liste"><summary>Copies sur cet appareil (' + liste.length + ')</summary>' + liste.map(function (s, n) {
      return '<div class="snap"><div><b>' + esc(dstr(s.t)) + '</b><small>' + esc(s.why) + ', ' + s.items.length + ' réf.</small></div>' + (peutRestaurer ? '<button class="btn" data-r="' + n + '" type="button" title="Remettre les articles et stocks de cette copie">Remettre</button>' : '') + '</div>';
    }).join('') + '</details>' : '<p class="hint">Aucune copie.</p>') + '</div>';
  return corbeille + copies + (carteJson ? htmlCarteSauvegardeJson(carteJson, peutRestaurer) : '') + (carteExacte ? htmlCarteRestaurationExacte() : '');
}
function htmlSauvegardesPied() {
  return '<div class="row" style="flex-wrap:wrap"><button class="btn cancel" id="bx" type="button" style="flex:1 1 100%">Fermer</button></div>';
}
/* confirmation « forte » : il faut taper le code (heure, minute, jour : HHMMJJ) pour activer l'action */
function htmlConfirmationCode(titre, message) {
  return '<h2>' + esc(titre) + '</h2><p style="margin:0 0 12px;white-space:pre-line">' + esc(message) + '</p>' +
    '<label class="fl"><span class="flab">Code de confirmation</span><input id="tci" type="password" autocomplete="new-password" inputmode="numeric"></label>' +
    '<div class="row" style="margin-top:12px"><button type="button" class="btn cancel" id="tcn">Annuler</button><button type="button" class="btn danger" id="tco">Confirmer</button></div>';
}
