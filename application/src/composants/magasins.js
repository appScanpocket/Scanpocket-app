/* Ecran « Magasins » (HTML pur) : la liste des magasins avec « Retirer », et la saisie d'un nouveau magasin. noms = Magasins.liste() (le principal d'abord) */
function htmlMagasinsEntete() { return '<h2>Magasins</h2><p class="sub">Les lignes de stock choisissent leur magasin dans cette liste. « ' + esc(DEFMAG) + ' » existe toujours.</p>'; }
function htmlMagasinsCorps(noms) {
  return noms.map(function (n) {
    return '<div class="snap"><div><b>' + esc(n) + '</b>' + (n === DEFMAG ? '<small>Magasin par défaut</small>' : '') + '</div>' +
      (n === DEFMAG ? '' : '<button type="button" class="btn danger" data-rm="' + esc(n) + '">Retirer</button>') + '</div>';
  }).join('') + '<label class="fl" style="margin-top:22px"><span class="flab">Nouveau magasin</span><input id="mgn" autocomplete="off" enterkeyhint="done"></label>';
}
function htmlMagasinsPied() { return '<div class="row"><button type="button" class="btn cancel" id="mgx">Fermer</button><button type="button" class="btn pri" id="mga">Ajouter</button></div>'; }
