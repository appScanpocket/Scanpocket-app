/* Ecrans « E-mails » (Administration) : regles par evenement, envois planifies, editeur d'une regle, journal des e-mails. Calculs : emails.js.
   Le service d'envoi (script Google) recoit l'environnement dans chaque appel (voir Plan\CONTRAT_APPLI_CODEGS.md). */
var emlEtat = null, edEtat = null, mjEtat = null;
var TEXTE_LECTURE_SEULE = 'Lecture seule : droits Admin requis pour modifier.';
function ouvrirEmails() {
  if (!peut('admin', Roles.liste())) { toast('Droits insuffisants'); return; }
  var d = fenetreAction('mldlg', 'mlh', 'mlc', 'mlf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicEmails); d.addEventListener('change', changeEmails); }
  emlEtat = { message: '', declencheur: 'Déclencheur : …', duree: '365', lectureSeule: emailsLectureSeule(Roles.liste()) }; /* le SecurityOfficer lit, seul l'Admin ecrit (regles Firebase) */
  $('mlh').innerHTML = htmlEmailsEntete(); $('mlf').innerHTML = htmlEmailsPied();
  arreterScanner();
  dessinerEmails();
  if (!d.open) d.showModal();
  Emails.charger().then(function () {
    var cfg = Emails.etat().regles.cfg, k = (cfg && cfg.days !== undefined) ? String(cfg.days) : '365';
    emlEtat.duree = ['30', '90', '180', '365', '0'].indexOf(k) > -1 ? k : '365';
    emlEtat.message = Emails.urlService() ? '' : "⚠ Aucune URL de service e-mail : renseigne-la dans « Adresse du service d'envoi ».";
    dessinerEmails();
    if (Emails.urlService()) declencheurMail('trigger_status'); else { emlEtat.declencheur = 'Déclencheur : service e-mail non configuré.'; dessinerEmails(); }
  });
}
function dessinerEmails() {
  var e = Emails.etat(), s = emlEtat; if (!s || !$('mlc')) return;
  var champ = document.activeElement && /^(mailUrl)$/.test(document.activeElement.id || '');
  if (champ) return;
  $('mlc').innerHTML = htmlEmailsCorps({ regles: e.regles, planifies: e.planifies, utilisateurs: e.utilisateurs, declencheur: s.declencheur, duree: s.duree, url: ld(KMAILURL, ''), message: s.message, lectureSeule: !!s.lectureSeule });
}
function messageEmails(t) { emlEtat.message = t; if ($('mls')) $('mls').textContent = t; }
/* etat du declencheur horaire du service d'envoi */
function afficherDeclencheur(j) {
  if (!j || !j.ok) emlEtat.declencheur = 'Déclencheur : indisponible' + (j && j.error ? ' (' + j.error + ')' : '') + '.';
  else emlEtat.declencheur = j.active ? 'Déclencheur : ✓ actif, vérifie ' + (j.minutes === 30 ? 'toutes les 30 minutes' : 'toutes les heures') + '.' : 'Déclencheur : ✗ inactif — les envois planifiés ne partent pas. Clique sur « Activer ».';
  dessinerEmails();
}
function declencheurMail(action) {
  emlEtat.declencheur = 'Déclencheur : …'; dessinerEmails();
  var freq = $('mtfq') ? Number($('mtfq').value) : 60;
  Emails.appeler({ action: action, minutes: freq }).then(afficherDeclencheur).catch(function () { emlEtat.declencheur = 'Déclencheur : service non joignable ou URL absente.'; dessinerEmails(); });
}
function enregistrerRegleMail(ev, regle, ok) {
  Emails.ecrireRegle(ev, regle).then(function () { Emails.etat().regles[ev] = regle; if (ok) ok(); }).catch(function () { messageEmails("⚠ Enregistrement impossible (droits Admin requis)."); dessinerEmails(); });
}
function changeEmails(ev) {
  var t = ev.target, e = Emails.etat();
  if (emlEtat && emlEtat.lectureSeule) { toast(TEXTE_LECTURE_SEULE); dessinerEmails(); return; }
  var ligne = t.closest('[data-ev]'), plan = t.closest('[data-sid]');
  if (ligne && t.hasAttribute('data-on')) {
    var id = ligne.getAttribute('data-ev'), r = e.regles[id] || { roles: [], people: [] }; r.on = t.checked;
    enregistrerRegleMail(id, r, function () { messageEmails('Enregistré.'); dessinerEmails(); }); return;
  }
  if (plan && t.hasAttribute('data-son')) {
    var sid = plan.getAttribute('data-sid'), s = e.planifies[sid]; s.on = t.checked;
    Emails.ecrirePlan(sid, s).then(function () { messageEmails('Enregistré.'); }).catch(function () { messageEmails('⚠ Enregistrement impossible.'); }); return;
  }
  if (t.id === 'mlk') { emlEtat.duree = t.value; Emails.ecrireDuree(Number(t.value)).then(function () { messageEmails('Durée de conservation enregistrée.'); }).catch(function () { messageEmails('⚠ Enregistrement impossible.'); }); return; }
  if (t.id === 'mailUrl') { var u = t.value.trim(); if (u) sv(KMAILURL, u); else del(KMAILURL); t.value = u || MAIL_URL_DEFAUT; }
}
function clicEmails(ev) {
  var b = ev.target.closest('button'); if (!b || !emlEtat) return;
  var e = Emails.etat(), ligne = b.closest('[data-ev]'), plan = b.closest('[data-sid]');
  if (b.id === 'mlx') { $('mldlg').close(); return; }
  if (emlEtat.lectureSeule && b.id !== 'mljb') { toast(TEXTE_LECTURE_SEULE); return; } /* seul le journal reste accessible */
  if (ligne && b.hasAttribute('data-ed')) { ouvrirRegle(ligne.getAttribute('data-ev')); return; }
  if (plan && b.hasAttribute('data-sed')) { ouvrirRegle('sched:' + plan.getAttribute('data-sid')); return; }
  if (plan && b.hasAttribute('data-snow')) {
    messageEmails('Envoi en cours…');
    Emails.appeler({ action: 'sched_now', id: plan.getAttribute('data-sid') }).then(function (j) { messageEmails(j.ok ? (j.sent ? '✓ ' + j.sent + ' e-mail(s) envoyé(s).' : 'Rien à envoyer' + (j.note ? ' (' + j.note + ')' : '') + '.') : '✗ ' + (j.error || 'refusé')); })
      .catch(function () { messageEmails('✗ Service non joignable ou URL absente.'); }); return;
  }
  if (b.id === 'msadd') { ouvrirRegle('sched:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), true); return; }
  if (b.id === 'mlrec') {
    Promise.all(MAILEV.map(function (x) {
      var c = MREC[x[0]], r = { on: !!c.on, req: !!c.req, roles: c.roles || [], people: [] };
      return Emails.ecrireRegle(x[0], r).then(function () { e.regles[x[0]] = r; });
    })).then(function () { messageEmails('Réglages conseillés appliqués.'); dessinerEmails(); }).catch(function () { messageEmails('⚠ Enregistrement impossible (droits Admin requis).'); });
    return;
  }
  if (b.id === 'mlt') { messageEmails('Envoi du test…'); Emails.appeler({ action: 'test' }).then(function (j) { messageEmails(j.ok ? '✓ E-mail de test envoyé à ton adresse de connexion.' : '✗ ' + (j.error || 'refusé')); }).catch(function () { messageEmails('✗ Service non joignable ou URL absente.'); }); return; }
  if (b.id === 'mtin') { declencheurMail('trigger_install'); return; }
  if (b.id === 'mtof') { declencheurMail('trigger_remove'); return; }
  if (b.id === 'mljb') ouvrirJournalMail();
}
/* ----- editeur d'une regle ou d'un envoi planifie ----- */
function ouvrirRegle(cle, nouveau) {
  var e = Emails.etat(), planifie = cle.indexOf('sched:') === 0, id = planifie ? cle.slice(6) : cle;
  var r = planifie ? (e.planifies[id] || planParDefaut()) : (e.regles[id] || {}), tk = planifie ? 'sched_' + (r.report || 'acommander') : id;
  var d = fenetreAction('mrdlg', 'mrh', 'mrc', 'mrf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicRegle); d.addEventListener('change', changeRegle); }
  edEtat = { cle: cle, id: id, planifie: planifie, tk: tk, nouveau: !!nouveau || (planifie && !e.planifies[id]) };
  var def = DEF_TPL[tk] || { s: '', m: '' }, sansDemandeur = planifie || MAIL_SANS_DEMANDEUR.indexOf(id) > -1;
  var personnes = choixPersonnes(e.utilisateurs);
  $('mrh').innerHTML = htmlRegleEntete(planifie ? 'Envoi planifié' : MAILEV.filter(function (x) { return x[0] === id; })[0][1]);
  $('mrc').innerHTML = htmlRegleCorps({ planifie: planifie, r: r, req: !!r.req, masquerDemandeur: sansDemandeur, aide: MAIL_SANS_DEMANDEUR.indexOf(id) > -1 ? "Il n'y a pas de demandeur pour cet événement." : '', tags: TPL_TAGS[tk] || [], sujet: r.subject || def.s, msg: r.msg || def.m, personnes: personnes });
  $('mrf').innerHTML = htmlReglePied(planifie && !edEtat.nouveau);
  if (!d.open) d.showModal();
}
function changeRegle(ev) {
  var t = ev.target, ed = edEtat; if (!ed) return;
  if (t.id === 'mrfq') { $('mrdww').style.display = t.value === 'week' ? '' : 'none'; $('mrdmw').style.display = t.value === 'month' ? '' : 'none'; return; }
  if (t.id === 'mrrp') {
    $('mrjrw').style.display = t.value === 'peremptions' ? '' : 'none'; /* l'horizon n'existe que pour les peremptions */
    /* le modele par defaut suit le rapport choisi, tant que le texte n'a pas ete change */
    var ancien = DEF_TPL[ed.tk] || { s: '', m: '' }, nk = 'sched_' + t.value, neuf = DEF_TPL[nk];
    if (neuf && $('mrsj').value === ancien.s && $('mrmsg').value === ancien.m) { $('mrsj').value = neuf.s; $('mrmsg').value = neuf.m; }
    ed.tk = nk; $('mrtags').textContent = 'Mots disponibles : ' + (TPL_TAGS[nk] || []).map(function (k) { return '{' + k + '}'; }).join(' ');
  }
}
function nomEnvMail() { var n = String(ENV.name || 'PROD').toUpperCase(); return n === 'PROD' ? '' : n; }
function clicRegle(ev) {
  var b = ev.target.closest('button'), ed = edEtat; if (!b || !ed) return;
  var e = Emails.etat();
  if (b.id === 'mrx') { $('mrdlg').close(); return; }
  if (b.id === 'mrrs') { var d0 = DEF_TPL[ed.tk]; if (d0) { $('mrsj').value = d0.s; $('mrmsg').value = d0.m; $('mrpvb').style.display = 'none'; } return; }
  if (b.id === 'mrpv') {
    var v = exemplesModele(nomEnvMail()), msg = $('mrmsg').value, bouton = /\{lien\}/.test(msg) ? '' : (ed.tk === 'seuil' ? "Ouvrir l'article" : (ed.tk === 'resume' || ed.tk === 'sched_acommander' ? 'Voir les articles à commander' : (ed.tk === 'sched_demandes' || ed.tk === 'sched_peremptions' ? "Ouvrir l'application" : (ed.tk === 'inventaire' ? 'Ouvrir le rapport' : 'Ouvrir la demande'))));
    $('mrpvb').style.display = ''; $('mrpvb').innerHTML = htmlApercuMail(remplirModele($('mrsj').value, v, false), remplirModele(msg, v, true), bouton); return;
  }
  if (b.id === 'mrdel') {
    confirmer('Supprimer cet envoi planifié ?', 'Supprimer', function () {
      Emails.supprimerPlan(ed.id).then(function () { delete e.planifies[ed.id]; $('mrdlg').close(); messageEmails('Envoi supprimé.'); dessinerEmails(); }).catch(function () { toast('Suppression impossible'); });
    }); return;
  }
  if (b.id !== 'mrs') return;
  var roles = [].map.call(document.querySelectorAll('#mrr input:checked'), function (c) { return c.getAttribute('data-r'); });
  var gens = [].map.call(document.querySelectorAll('#mrp input:checked'), function (c) { return c.getAttribute('data-p'); });
  var def = DEF_TPL[ed.tk] || { s: '', m: '' }, sj = $('mrsj').value.trim(), mg = $('mrmsg').value.replace(/\s+$/, '');
  if (sj.length > 200 || mg.length > 3000) { toast('Texte trop long (objet 200 caractères, message 3000)'); return; }
  if (ed.planifie) {
    if (!roles.length && !gens.length) { toast('Choisis au moins un destinataire'); return; }
    var prev = e.planifies[ed.id] || {};
    var plan = { on: prev.on === undefined ? true : !!prev.on, report: $('mrrp').value, freq: $('mrfq').value, hour: Number($('mrhr').value), dow: Number($('mrdw').value), dom: Number($('mrdm').value), onlyIfAny: $('mroi').checked, roles: roles, people: gens };    if (sj && sj !== def.s) plan.subject = sj; if (mg && mg !== def.m) plan.msg = mg;
    Emails.ecrirePlan(ed.id, plan).then(function () { e.planifies[ed.id] = plan; $('mrdlg').close(); messageEmails('Envoi planifié enregistré.'); dessinerEmails(); }).catch(function () { toast('Enregistrement impossible (droits Admin requis)'); });
    return;
  }
  var demandeur = $('mrq') ? $('mrq').checked : false, ancien = e.regles[ed.id] || {};
  var regle = { on: !!ancien.on || roles.length > 0 || gens.length > 0 || demandeur, req: demandeur && MAIL_SANS_DEMANDEUR.indexOf(ed.id) < 0, roles: roles, people: gens };
  if (sj && sj !== def.s) regle.subject = sj; if (mg && mg !== def.m) regle.msg = mg;
  Emails.ecrireRegle(ed.id, regle).then(function () { e.regles[ed.id] = regle; $('mrdlg').close(); messageEmails('Règle enregistrée.'); dessinerEmails(); }).catch(function () { toast('Enregistrement impossible (droits Admin requis)'); });
}
/* ----- journal des e-mails ----- */
function ouvrirJournalMail() {
  var d = fenetreAction('mjdlg', 'mjh', 'mjb', 'mjf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicJournalMail); d.addEventListener('input', dessinerJournalMail); }
  mjEtat = { rows: [] };
  $('mjh').innerHTML = htmlMailJournalEntete(); $('mjb').innerHTML = htmlMailJournalFiltre(); $('mjf').innerHTML = htmlMailJournalPied(Roles.liste());
  $('mjl').innerHTML = '<p class="hint" style="padding:8px">Chargement…</p>';
  if (!d.open) d.showModal();
  chargerJournalMail();
}
function chargerJournalMail() {
  /* deux etapes separees : une erreur de lecture (code HTTP) et une erreur d'affichage ne se confondent plus */
  Emails.journal().then(function (rows) {
    mjEtat.rows = rows;
    try { dessinerJournalMail(); } catch (e) { $('mjl').innerHTML = '<p class="hint" style="padding:8px">' + esc(causeAffichageJournal(e)) + '</p>'; }
  }, function (e) { $('mjl').innerHTML = '<p class="hint" style="padding:8px">' + esc(causeLectureJournal(e)) + '</p>'; });
}
function lignesJournalMail() {
  var q = fold($('mjs').value.trim());
  return mjEtat.rows.filter(function (x) { return !q || fold([x.ev, aliasDe(x.to), aliasDe(x.by), x.subject, x.err || ''].join(' ')).indexOf(q) > -1; });
}
function dessinerJournalMail() {
  if (!mjEtat || !$('mjl')) return;
  var l = lignesJournalMail();
  $('mjc').textContent = l.length + ' ligne(s)' + (mjEtat.rows.length >= 200 ? ' (les 200 plus récentes)' : '');
  $('mjl').innerHTML = htmlMailJournalListe(l);
}
function clicJournalMail(ev) {
  var b = ev.target.closest('button'); if (!b || !mjEtat) return;
  if (b.id === 'mjx') { $('mjdlg').close(); return; }
  if (b.id === 'mje') {
    if (!mjEtat.rows.length) { toast('Rien à exporter'); return; }
    telechargerTableur([['Date', 'Événement', 'Destinataire', 'Objet', 'Résultat', 'Erreur', 'Déclenché par']].concat(mjEtat.rows.map(function (x) { return [x.at, x.ev, aliasDe(x.to), x.subject, x.ok === false ? 'échec' : 'envoyé', x.err || '', aliasDe(x.by)]; })), 'journal-emails-' + jourFichier() + '.xlsx'); return;
  }
  if (b.id === 'mjn') {
    var j = Number($('mjk').value), lib = $('mjk').options[$('mjk').selectedIndex].textContent;
    var refus = refusNettoyageMail(j, Roles.liste()); if (refus) { toast(refus); return; } /* garde-fou : aucune requete */
    var lancer = function () {
      Emails.appeler({ action: 'clean', days: j }).then(function (r) { toast(r.ok ? r.removed + ' ligne(s) supprimée(s)' : 'Refusé : ' + (r.error || 'erreur')); chargerJournalMail(); }).catch(function () { toast('Service e-mail non joignable'); });
    };
    if (j === 0) confirmerCode('Supprimer tout le journal des e-mails', "Tout le journal sera effacé dans l'environnement " + String(ENV.name || 'PROD').toUpperCase() + ". C'est irréversible : pense à exporter le journal avant.", lancer);
    else confirmer('Supprimer du journal des e-mails tout ce qui date de plus de ' + lib + " ? Pense à exporter le journal avant : c'est irréversible.", 'Nettoyer', lancer);
  }
}
