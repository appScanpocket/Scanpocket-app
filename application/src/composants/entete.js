/* En-tete de l'application : titre + version + environnement + roles, bouton de synchro (HTML pur) */
function htmlEntete(version, envNom, roles, sync) {
  return '<div class="htit"><h1>Scanpocket <small id="hv">v' + esc(version) + (envNom && envNom !== 'PROD' ? ' · ' + esc(envNom) : '') + (roles && roles.length ? ' · ' + roles.map(function (r) { return esc(libelleRole(r)); }).join('+<wbr>') : '') + '</small></h1></div>' +
    '<button id="sync" type="button"' + (sync.hors ? ' class="off"' : '') + '>' + esc(sync.texte) + '</button>';
}
