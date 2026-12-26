/* Panneau « Scanner » de l'accueil (HTML pur) : bouton, options, pas +/-, saisie du code ou lecteur Bluetooth */
function htmlPanneauScanner(precis, flash) {
  return '<section class="panel" aria-label="Scanner">' +
    '<button class="btn pri big" id="scanBtn" type="button">Scanner</button>' +
    '<div id="reader"></div><p class="hint" id="rd" style="margin:6px 0 0"></p>' +
    '<div style="display:flex;gap:18px;flex-wrap:wrap;margin:8px 0 0">' +
    '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="pm" style="width:auto;min-height:0;margin:0"' + (precis ? ' checked' : '') + '> Mode précis (plus lent)</label>' +
    '<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="flashCb" style="width:auto;min-height:0;margin:0"' + (flash ? ' checked' : '') + '> Flash</label></div>' +
    '<div class="bcrow scrow">' +
    '<label class="fl step"><span class="flab">Pas +/−</span><input id="step" type="text" inputmode="decimal" value="1" style="text-align:center"></label>' +
    '<label class="fl" style="flex:1 1 0;min-width:0"><span class="flab">Code saisi ou lecteur Bluetooth</span><input id="manual" type="text" autocomplete="off" enterkeyhint="done"></label>' +
    '<button class="btn pri" id="manualBtn" type="button">OK</button></div></section>';
}
