/* Ecrans « E-mails » (HTML pur) : regles par evenement, envois planifies, editeur d'une regle, journal des e-mails envoyes */
var JOURS_MIN_NETTOYAGE_MAIL = 30; /* le service refuse un nettoyage de moins de 30 jours (contrat Code.gs, action clean : 30 a 3650) */
/* nettoyage MANUEL du journal : 0 = tout supprimer (code de confirmation), reserve au SuperAdmin (droit « purge ») ; le nettoyage AUTOMATIQUE (DUREES_MAIL) n'offre pas cette option */
var DUREES_NETTOYAGE_MAIL = [['30', '1 mois'], ['90', '3 mois'], ['180', '6 mois'], ['365', '12 mois'], ['1095', '3 ans']];
/* message ou '' : 0 (tout) reserve au SuperAdmin, sinon 30 jours au minimum (fonction pure, appelee avant toute requete) */
function refusNettoyageMail(jours, roles) {
  if (jours === 0) return peut('purge', roles) ? '' : 'Tout supprimer : réservé au SuperAdmin';
  return jours >= JOURS_MIN_NETTOYAGE_MAIL ? '' : 'Durée minimale : ' + JOURS_MIN_NETTOYAGE_MAIL + ' jours' + (peut('purge', roles) ? ', ou « Tout supprimer »' : '');
}
function dureesNettoyageMail(roles) { return peut('purge', roles) ? DUREES_NETTOYAGE_MAIL.concat([['0', 'Tout supprimer (tout le journal)']]) : DUREES_NETTOYAGE_MAIL; }
var DUREES_MAIL =[['30', '1 mois'], ['90', '3 mois'], ['180', '6 mois'], ['365', '12 mois'], ['0', 'Toujours']];
function htmlOptions(liste, choisi) { return liste.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(choisi) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
function htmlEmailsEntete() { return '<h2>E-mails</h2><p class="sub">Quand un événement arrive dans l\'application, un e-mail part aux personnes choisies. Coche les événements à signaler, puis « Modifier » pour choisir qui reçoit.</p>'; }
/* d = { regles, planifies, utilisateurs, declencheur, duree, url, message, lectureSeule } ; lectureSeule (SecurityOfficer) : tout est grise sauf le journal */
function htmlEmailsCorps(d) {
  var dis = d.lectureSeule ? ' disabled' : '';
  var evenements = MAILEV.map(function (e) {
    var r = d.regles[e[0]];
    return '<div class="snap mrow" data-ev="' + e[0] + '"><label class="lchk" style="font-weight:700;flex:1 1 100%;margin:0"><input type="checkbox" data-on' + dis + (r && r.on ? ' checked' : '') + '> ' + esc(e[1]) + '</label>' +
      '<small style="flex:1">→ ' + esc(descriptionDestinataires(r, d.utilisateurs)) + '</small><button type="button" class="btn" data-ed' + dis + '>Modifier</button></div>';
  }).join('');
  var ids = Object.keys(d.planifies).sort(function (a, b) { return String(d.planifies[a].report).localeCompare(String(d.planifies[b].report)) || a.localeCompare(b); });
  var plans = ids.length ? ids.map(function (k) {
    var s = d.planifies[k];
    return '<div class="snap mrow" data-sid="' + esc(k) + '"><label class="lchk" style="font-weight:700;flex:1 1 100%;margin:0"><input type="checkbox" data-son' + dis + (s.on ? ' checked' : '') + '> ' + esc(descriptionPlan(s)) + '</label>' +
      '<small style="flex:1">→ ' + esc(descriptionDestinataires(s, d.utilisateurs)) + '</small><button type="button" class="btn" data-sed' + dis + '>Modifier</button><button type="button" class="btn" data-snow' + dis + '>Envoyer maintenant</button></div>';
  }).join('') : '<p class="hint" style="margin:0">Aucun envoi planifié.</p>';
  return (d.lectureSeule ? '<p class="hint" id="mlro" role="status" style="font-weight:700;margin:0 0 8px">Lecture seule : droits Admin requis pour modifier.</p>' : '') +
    evenements + '<h3 class="phs">Envois planifiés</h3>' + plans +
    '<button type="button" class="btn" id="msadd"' + dis + ' style="width:100%;margin:8px 0">Ajouter un envoi planifié</button>' +
    '<p class="hint" id="mtst" style="margin:6px 0 4px">' + esc(d.declencheur) + '</p>' +
    '<label class="fl"><span class="flab">Vérification</span><select id="mtfq"' + dis + '><option value="60">toutes les heures (conseillé)</option><option value="30">toutes les 30 minutes</option></select></label>' +
    '<div class="row" style="flex-wrap:wrap"><button type="button" class="btn" id="mtin"' + dis + ' style="flex:1">Activer le déclencheur</button><button type="button" class="btn" id="mtof"' + dis + ' style="flex:1">Désactiver</button></div>' +
    '<button type="button" class="btn" id="mlrec"' + dis + ' style="margin:10px 0;width:100%">Appliquer les réglages conseillés</button>' +
    '<label class="fl"><span class="flab">Garder le journal des e-mails pendant</span><select id="mlk"' + dis + '>' + htmlOptions(DUREES_MAIL, d.duree) + '</select></label>' +
    '<div class="row" style="flex-wrap:wrap"><button type="button" class="btn" id="mljb" style="flex:1">Journal des e-mails</button><button type="button" class="btn" id="mlt"' + dis + ' style="flex:1">Envoyer un test</button></div>' +
    '<details style="margin:10px 0"><summary style="cursor:pointer;color:var(--mute)">Adresse du service d\'envoi</summary><label class="fl"><span class="flab">URL du service e-mail</span><input id="mailUrl"' + dis + ' value="' + esc(d.url) + '" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off"></label>' +
    '<p class="hint" style="margin:6px 0 0">Elle ne change que si le script Google est redéployé comme « nouveau déploiement ». Laisse vide pour garder l\'adresse d\'origine.</p></details>' +
    '<p class="hint" id="mls" style="margin:6px 0 0">' + esc(d.message || '') + '</p>';
}
function htmlEmailsPied() { return '<div class="row"><button type="button" class="btn cancel" id="mlx">Fermer</button></div>'; }
/* ----- editeur d'une regle ----- */
/* g = { titre, planifie (vrai : envoi planifie), existant (plan deja enregistre), r (regle ou plan), req, aide, tags, sujet, msg, personnes [{code, nom, sansCode}], masquerDemandeur } */
function htmlRegleEntete(titre) { return '<h2>' + esc(titre) + '</h2>'; }
function htmlRegleCorps(g) {
  var r = g.r, jours = [], heures = [], i;
  for (i = 1; i <= 28; i++) jours.push([i, String(i)]); for (i = 0; i < 24; i++) heures.push([i, i + ' h']);
  var plan = !g.planifie ? '' : '<div id="mrsch">' +
    '<label class="fl"><span class="flab">Rapport envoyé</span><select id="mrrp">' + htmlOptions([['acommander', 'Articles à commander'], ['demandes', 'Demandes en cours'], ['peremptions', 'Péremptions à traiter']], r.report || 'acommander') + '</select></label>' +
    '<p class="hint" id="mrjrw" style="margin:-4px 0 8px;' + (r.report === 'peremptions' ? '' : 'display:none') + '">L\'horizon (' + esc(Peremption.jours()) + ' jours) est le réglage de l\'environnement : il se modifie dans l\'écran « Péremptions » (Admin).</p>' +
    '<label class="fl"><span class="flab">Fréquence</span><select id="mrfq">' + htmlOptions([['day', 'Chaque jour'], ['week', 'Chaque semaine'], ['month', 'Chaque mois']], r.freq || 'week') + '</select></label>' +
    '<div class="g2"><label class="fl" id="mrdww" style="' + ((r.freq || 'week') === 'week' ? '' : 'display:none') + '"><span class="flab">Jour</span><select id="mrdw">' + htmlOptions(DOWL.slice(1).map(function (n, k) { return [k + 1, n.charAt(0).toUpperCase() + n.slice(1)]; }), r.dow || 1) + '</select></label>' +
    '<label class="fl" id="mrdmw" style="' + (r.freq === 'month' ? '' : 'display:none') + '"><span class="flab">Jour du mois</span><select id="mrdm">' + htmlOptions(jours, r.dom || 1) + '</select></label>' +
    '<label class="fl"><span class="flab">Heure</span><select id="mrhr">' + htmlOptions(heures, r.hour === undefined ? 8 : r.hour) + '</select></label></div>' +
    '<label class="lchk" style="margin-top:14px"><input type="checkbox" id="mroi"' + (r.onlyIfAny !== false ? ' checked' : '') + '> N\'envoyer que s\'il y a quelque chose à signaler</label></div>';
  return '<p class="hint" style="margin:0 0 6px">' + esc(g.aide) + '</p>' + plan +
    (g.masquerDemandeur ? '' : '<label class="lchk" style="margin-top:10px"><input type="checkbox" id="mrq"' + (g.req ? ' checked' : '') + '> Le demandeur</label>') +
    '<p class="hint" style="margin:10px 0 2px">Toutes les personnes ayant le rôle</p><div id="mrr" class="lopts">' +
    RLB.map(function (x) { return '<label class="lchk"><input type="checkbox" data-r="' + x[0] + '"' + ((r.roles || []).indexOf(x[0]) > -1 ? ' checked' : '') + '> ' + esc(x[1]) + '</label>'; }).join('') + '</div>' +
    '<p class="hint" style="margin:8px 0 2px">Des personnes précises</p><div id="mrp" class="mrpers">' +
    (g.personnes.length ? g.personnes.map(function (p) { return '<label class="lchk"><input type="checkbox" data-p="' + esc(p.code) + '"' + (p.sansCode ? ' disabled' : ((r.people || []).indexOf(p.code) > -1 ? ' checked' : '')) + '> ' + esc(p.nom) + ' <small>' + (p.sansCode ? 'sans code : non sélectionnable' : esc(p.code)) + '</small></label>'; }).join('') : '<p class="hint">Liste des utilisateurs indisponible.</p>') + '</div>' +
    '<p class="hint" style="margin:14px 0 2px;font-weight:700">Texte du message</p>' +
    '<label class="fl"><span class="flab">Objet</span><input id="mrsj" autocomplete="off" value="' + esc(g.sujet) + '"></label>' +
    '<label class="fl"><span class="flab">Message</span><textarea id="mrmsg" rows="9" style="font-family:inherit">' + esc(g.msg) + '</textarea></label>' +
    '<p class="hint" id="mrtags" style="margin:6px 0 4px">Mots disponibles : ' + g.tags.map(function (k) { return '{' + k + '}'; }).join(' ') + '</p>' +
    '<p class="hint" style="margin:0 0 6px">Mise en forme : **gras** · *italique* · [texte](https://…) · « - » en début de ligne = puce · ligne vide = nouveau paragraphe. Une ligne dont une valeur est vide disparaît. Un bouton « Ouvrir … » est ajouté en bas, sauf si tu places toi-même {lien} dans le message.</p>' +
    '<div class="row"><button type="button" class="btn" id="mrpv">Aperçu</button><button type="button" class="btn" id="mrrs">Texte d\'origine</button></div><div id="mrpvb" class="mrapercu" style="display:none"></div>';
}
function htmlReglePied(supprimable) {
  return '<div class="row">' + (supprimable ? '<button type="button" class="btn danger" id="mrdel">Supprimer</button>' : '') + '<button type="button" class="btn cancel" id="mrx">Annuler</button><button type="button" class="btn pri" id="mrs">Enregistrer</button></div>';
}
/* mise en forme simple des messages (gras, italique, lien, puces) : aperçu uniquement */
function mdEnLigne(s) {
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  return s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
}
function mdEnHtml(t) {
  var out = [];
  String(t).replace(/\r/g, '').split(/\n{2,}/).forEach(function (b) {
    var ls = b.split('\n').filter(function (l) { return l.trim() !== ''; });
    if (!ls.length) return;
    if (ls.every(function (l) { return /^\s*- /.test(l); })) out.push('<ul style="margin:6px 0 6px 18px;padding:0">' + ls.map(function (l) { return '<li>' + mdEnLigne(l.replace(/^\s*- /, '')) + '</li>'; }).join('') + '</ul>');
    else out.push('<p style="margin:8px 0">' + ls.map(mdEnLigne).join('<br>') + '</p>');
  });
  return out.join('');
}
function htmlApercuMail(sujet, msg, bouton) {
  return '<p style="margin:0 0 6px;color:#555"><b>Objet :</b> ' + esc(sujet) + '</p>' + mdEnHtml(msg) + (bouton ? '<p><span style="background:#ffc300;color:#14213d;font-weight:700;padding:8px 14px;border-radius:8px;display:inline-block">' + esc(bouton) + '</span></p>' : '');
}
/* ----- journal des e-mails ----- */
function htmlMailJournalEntete() { return '<h2>Journal des e-mails</h2><p class="sub">Les 200 derniers envois.</p>'; }
function htmlMailJournalFiltre() {
  return '<input id="mjs" type="search" placeholder="Filtrer (personne, objet, événement…)" aria-label="Filtrer" style="margin-bottom:6px"><p class="hint" id="mjc" style="margin:0 0 4px"></p><div id="mjl"></div>';
}
function htmlMailJournalListe(lignes) {
  return lignes.length ? lignes.map(function (x) {
    return '<div class="snap" style="display:block"><b>' + esc(x.subject || x.ev) + '</b><small>' + esc(x.at || '') + ' · ' + esc(x.ev || '') + (x.to ? ' → ' + esc(aliasDe(x.to)) : '') + '</small><small style="' + (x.ok === false ? 'color:var(--bad);font-weight:700' : '') + '">' + (x.ok === false ? '✗ Échec : ' + esc(x.err || '') : '✓ Envoyé') + (x.by ? ' · déclenché par ' + esc(aliasDe(x.by)) : '') + '</small></div>';
  }).join('') : '<p class="hint" style="padding:8px">Aucun e-mail.</p>';
}
function htmlMailJournalPied(roles) {
  return '<label class="fl"><span class="flab">Nettoyer : supprimer ce qui date de plus de</span><select id="mjk">' + htmlOptions(dureesNettoyageMail(roles), '365') + '</select></label>' +
    '<div class="row" style="flex-wrap:wrap"><button type="button" class="btn" id="mje" style="flex:1">Export Excel</button><button type="button" class="btn danger" id="mjn" style="flex:1">Nettoyer le journal</button></div><div class="row"><button type="button" class="btn cancel" id="mjx">Fermer</button></div>';
}
