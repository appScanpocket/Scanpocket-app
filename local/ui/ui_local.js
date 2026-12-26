/* Interface propre au serveur local (ajoutee a l'application par construire.js ; l'application d'origine n'est pas modifiee) :
   - la cloche d'alertes de l'en-tete (les messages qui partaient par e-mail) ;
   - l'ecran « Codes d'activation » de l'administrateur (a la place du lien « choisir mon mot de passe » envoye par e-mail). */
(function () {
  var css = document.createElement('style');
  css.textContent = '#cloche{position:relative;min-height:36px;min-width:40px;border:1px solid var(--acc);background:transparent;color:var(--acc);border-radius:999px;padding:4px 10px;font:600 14px Barlow,system-ui,sans-serif;cursor:pointer}' +
    '#cn{position:absolute;top:-6px;right:-4px;min-width:18px;height:18px;line-height:18px;border-radius:9px;background:#B3261E;color:#fff;font-size:11px;text-align:center;padding:0 4px}#cn:empty{display:none}' +
    'dialog#ovl{border:0;padding:0;margin:auto 0 0;max-width:none;width:100%;background:transparent;overflow:visible}dialog#ovl::backdrop{background:rgba(0,0,0,.55)}' +
    '#ovl .pn{margin:0 auto;box-sizing:border-box;background:var(--card,#fff);color:var(--ink,#14213d);width:100%;max-width:640px;max-height:88vh;overflow:auto;border-radius:14px 14px 0 0;padding:14px}' +
    '#ovl h2{margin:0 0 8px}#ovl ul{list-style:none;margin:0;padding:0}#ovl li{border-top:1px solid var(--line,#ddd);padding:8px 0}#ovl li.nl b.s{color:#7C3AED}' +
    '#ovl pre{white-space:pre-wrap;font:inherit;margin:4px 0 0}#ovl small{color:var(--mute,#666)}#ovl .gros{font:700 28px/1.2 monospace;letter-spacing:2px;margin:8px 0;word-break:break-all}';
  document.head.appendChild(css);

  var nb = 0, dernier = 0, ouvert = false;
  window.nbAlertes = 0;
  function api(chemin, corps) {
    return Session.jeton().then(function (jeton) {
      var o = { headers: { Authorization: 'Bearer ' + jeton } };
      if (corps) { o.method = 'POST'; o.body = JSON.stringify(corps); }
      return fetch(chemin, o).then(function (r) { return r.json(); });
    });
  }
  function afficher(n) { nb = n; window.nbAlertes = n; var c = document.getElementById('cn'); if (c) c.textContent = n ? (n > 99 ? '99+' : String(n)) : ''; }
  function rafraichir(force) {
    var t = Date.now();
    if (!Session.courante() || !navigator.onLine || (document.hidden && !force) || (!force && t - dernier < 20000)) return Promise.resolve();
    dernier = t;
    return api('/alertes?env=' + encodeURIComponent(nomEnv())).then(function (j) { if (j && j.ok) { afficher(j.nonLues); return j; } }).catch(function () { /* hors ligne : on garde le compteur */ });
  }
  setInterval(function () { rafraichir(false); }, 45000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) rafraichir(false); });
  if (typeof Donnees !== 'undefined' && Donnees.surChangement) Donnees.surChangement(function () { rafraichir(false); });

  function fermer() { var o = document.getElementById('ovl'); if (o) { try { o.close(); } catch (e) { /* deja fermee */ } o.remove(); } ouvert = false; }
  function ouvrir(titre, html, apresOuverture) {
    fermer(); ouvert = true;
    var o = document.createElement('dialog'); o.id = 'ovl'; /* une boite modale : elle passe AU-DESSUS des ecrans de l'application, eux-memes des boites modales */
    o.innerHTML = '<div class="pn" role="dialog" aria-modal="true"><h2>' + esc(titre) + '</h2><div id="ovlc">' + html + '</div><div class="row" style="margin-top:12px"><button type="button" class="btn cancel" id="ovlx">Fermer</button></div></div>';
    document.body.appendChild(o); o.showModal();
    o.addEventListener('close', function () { ouvert = false; });
    o.addEventListener('click', function (e) { if (e.target === o || e.target.id === 'ovlx') fermer(); });
    if (apresOuverture) apresOuverture(o);
  }
  function quand(t) { try { return new Date(t).toLocaleString('fr-BE', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } }

  /* ----- cloche ----- */
  function ouvrirAlertes() {
    ouvrir('Alertes', '<p class="hint">Chargement…</p>');
    api('/alertes?env=' + encodeURIComponent(nomEnv())).then(function (j) {
      if (!j || !j.ok) { document.getElementById('ovlc').innerHTML = '<p>Alertes indisponibles' + (navigator.onLine ? '' : ' (hors ligne)') + '.</p>'; return; }
      afficher(j.nonLues);
      var l = j.alertes;
      document.getElementById('ovlc').innerHTML = l.length ?
        '<ul>' + l.map(function (a) { return '<li' + (a.lu ? '' : ' class="nl"') + '><b class="s">' + esc(a.sujet) + '</b><br><small>' + esc(quand(a.t)) + '</small><pre>' + esc(a.texte.split('\n-- \n')[0]) + '</pre></li>'; }).join('') + '</ul>' +
        (j.nonLues ? '<div class="row"><button type="button" class="btn pri" id="alu">Tout marquer comme lu</button></div>' : '') : '<p>Aucune alerte.</p>';
      var b = document.getElementById('alu');
      if (b) b.onclick = function () { api('/alertes/lues', { env: nomEnv() }).then(function () { afficher(0); fermer(); }); };
    }).catch(function () { var c = document.getElementById('ovlc'); if (c) c.innerHTML = '<p>Alertes indisponibles.</p>'; });
  }

  /* ----- codes d'activation (administrateur) ----- */
  function ouvrirCodes() {
    ouvrir('Codes d\'activation', '<p class="hint">Chargement…</p>');
    Promise.all([Donnees.lireChemin('personnes'), Emails.appeler({ action: 'codes_activation' })]).then(function (a) {
      var pers = a[0] || {}, att = {}; ((a[1] && a[1].codes) || []).forEach(function (c) { att[c.personne] = c; });
      var c = document.getElementById('ovlc'); if (!c) return;
      var lignes = Object.keys(pers).filter(function (k) { return pers[k] && pers[k].etat === 'actif' && pers[k].cle; }).sort().map(function (k) {
        var p = pers[k], en = att[k];
        return '<li><b>' + esc(p.nom || k) + '</b><br><small>' + esc(emailDeCle(p.cle)) + '</small>' +
          (en ? '<div class="gros" data-c="' + esc(k) + '">' + esc(en.code) + '</div><small>Code valable jusqu\'au ' + esc(quand(en.expire)) + '</small><br>' : '') +
          '<button type="button" class="btn" data-n="' + esc(p.cle) + '" data-k="' + esc(k) + '">' + (en ? 'Nouveau code' : 'Créer un code') + '</button></li>';
      });
      c.innerHTML = '<p class="hint">Un code permet à une personne de choisir son mot de passe (première fois, ou mot de passe oublié). Transmettez-lui son code <b>de vive voix ou par message</b> ; il vaut 72 heures et ne sert qu\'une fois. Elle ouvre ensuite <b>' + esc(location.origin) + '/activer</b> (ou « Première fois » sur l\'écran de connexion).</p>' +
        '<ul>' + (lignes.join('') || '<li>Aucune personne active.</li>') + '</ul><p id="alerr" role="alert"></p>';
      c.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('button[data-n]') : null; if (!b) return;
        b.disabled = true;
        Emails.appeler({ action: 'nouveau_code', cle: b.getAttribute('data-n') }).then(function (r) {
          if (!r.ok) { document.getElementById('alerr').textContent = r.error || 'Création impossible'; b.disabled = false; return; }
          ouvrirCodes();
        }).catch(function () { document.getElementById('alerr').textContent = 'Service injoignable'; b.disabled = false; });
      };
    }).catch(function () { var c = document.getElementById('ovlc'); if (c) c.innerHTML = '<p>Chargement impossible (droits Admin ou SecurityOfficer requis, ou hors ligne).</p>'; });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('#cloche, #uact') : null; if (!t) return;
    e.preventDefault(); if (t.id === 'cloche') ouvrirAlertes(); else ouvrirCodes();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ouvert) fermer(); });
  setTimeout(function () { rafraichir(true); }, 3000);
})();
