/* Ecran « Inventaire » (HTML pur) : les sessions ouvertes et terminees, et le formulaire d'une nouvelle session (dans sa propre fenetre).
   ouvertes / terminees = [{ id, nom, perimetre, mode, depuis, total, comptees, fin }] ; magasins = noms (le principal d'abord) */
function htmlInventaireEntete() { return '<h2>Inventaire</h2><p class="sub">Les sessions d\'inventaire en cours. Chacun compte comme d\'habitude (bouton « Inventaire » d\'un article) ; l\'avancement est commun.</p>'; }
function htmlSessionCarte(x, avecTerminer) {
  return '<div class="snap" data-session="' + esc(x.id) + '"><div><b>' + esc(x.nom) + '</b><small>' + esc(x.perimetre) + ' · ' + esc(x.mode) + '</small>' +
    '<small>' + (x.fin ? 'du ' + esc(x.depuis) + ' au ' + esc(x.fin) : 'depuis le ' + esc(x.depuis)) + ' · ' + x.comptees + ' / ' + x.total + ' lignes comptées</small></div>' +
    '<div class="row" style="flex-wrap:nowrap"><button type="button" class="btn" data-rapport="' + esc(x.id) + '">Rapport</button>' + (avecTerminer ? '<button type="button" class="btn danger" data-terminer="' + esc(x.id) + '">Terminer</button>' : '') + '</div></div>';
}
/* les sessions ouvertes toujours en haut ; les terminees (les plus recentes) repliees pour ne pas pousser le reste vers le bas ; termineesOuvertes = la zone est depliee */
function htmlSessionsListe(ouvertes, terminees, termineesOuvertes) {
  return '<div class="gt">Sessions ouvertes</div>' + (ouvertes.length ? ouvertes.map(function (x) { return htmlSessionCarte(x, true); }).join('') : '<p class="hint">Aucune session ouverte.</p>') +
    (terminees.length ? '<details id="ivterm" class="ivterm"' + (termineesOuvertes ? ' open' : '') + '><summary>Terminées (' + terminees.length + ' les plus récentes)</summary>' + terminees.map(function (x) { return htmlSessionCarte(x, false); }).join('') + '</details>' : '');
}
function htmlNouvelleSessionEntete(nbListe) { return '<h2>Nouvelle session</h2><p class="sub">' + (nbListe ? 'Reprend les ' + esc(nbListe) + ' article' + (nbListe > 1 ? 's' : '') + ' de la liste. Les articles sont comptés comme dans n\'importe quelle session : le journal garde les écarts.' : 'Choisis le périmètre et le mode de comptage. Les autres sessions ouvertes ne sont pas touchées.') + '</p>'; }
function htmlInventaireNouvelle(magasins, parListe) {
  return '<label class="fl" style="margin-top:6px"><span class="flab">Nom</span><input id="ivn" autocomplete="off" maxlength="80" placeholder="ex. Atelier octobre"></label>' +
    '<label class="fl"><span class="flab">Magasin</span><select id="ivm"><option value="">Tous les magasins</option>' + magasins.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('') + '</select></label>' +
    '<label class="fl"' + (parListe ? ' style="display:none"' : '') + '><span class="flab">Zone (début d\'emplacement)</span><input id="ivz" list="ivzl" autocomplete="off" maxlength="80" placeholder="facultatif, ex. R12"></label><datalist id="ivzl"></datalist>' +
    '<label class="fl"><span class="flab">Comptage</span><select id="ivc"><option value="">Quantité attendue visible</option><option value="1">À l\'aveugle, écart révélé après la saisie</option></select></label>' +
    '<div id="ivt" style="display:none"><div class="g2"><label class="fl"><span class="flab">Écart toléré</span><input id="ivv" inputmode="decimal" value="2" autocomplete="off"></label>' +
    '<label class="fl"><span class="flab">En</span><select id="ivu"><option value="u">unités</option><option value="p">pour cent</option></select></label></div>' +
    '<p class="hint" style="margin-top:6px">Jusqu\'à cet écart, le comptage est enregistré sans message (le stock prend la quantité comptée). Au-delà, l\'écart est montré. 0 : tout écart est montré.</p></div>';
}
function htmlOptionsZones(zones) { return zones.map(function (z) { return '<option value="' + esc(z) + '">'; }).join(''); }
/* pied de l'ecran Inventaire : le bouton « Nouvelle session » est toujours a portee, sans defiler */
function htmlInventairePied() { return '<div class="row"><button type="button" class="btn cancel" id="ivx">Fermer</button><button type="button" class="btn pri" id="ivnew">Nouvelle session</button></div>'; }
function htmlNouvelleSessionPied() { return '<div class="row"><button type="button" class="btn cancel" id="ivnx">Annuler</button><button type="button" class="btn pri" id="ivgo">Démarrer la session</button></div>'; }
