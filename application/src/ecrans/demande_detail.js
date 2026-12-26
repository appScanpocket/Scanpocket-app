/* Ecran d'une demande en trois zones : a approuver / refuser / cloturer (decide), a receptionner (receive), ou simple consultation.
   Les boutons appellent Demandes.decider et Demandes.receptionner. Aucun e-mail n'est envoye depuis DEV. */
var detEtat = null;
function ouvrirDetailDemande(id, depuis) {
  detEtat = { id: id, depuis: depuis || '', qty: null, dest: null, motif: '', com: '' };
  var d = fenetreAction('rddlg', 'rdh', 'rdb', 'rdf');
  if (!d.dataset.pret) { d.dataset.pret = '1'; d.addEventListener('click', clicDetailDemande); d.addEventListener('input', saisieDetailDemande); }
  if ($('rdlg')) $('rdlg').close();
  if ($('pdlg')) $('pdlg').close();
  arreterScanner();
  dessinerDetailDemande();
  if (!d.open) d.showModal();
}
/* ouvre la gestion d'une demande : modifier si c'est possible (ma demande en attente), sinon son detail */
function ouvrirGestionDemande(id, modifier, depuis) {
  var x = Demandes.trouver(id); if (!x) return;
  if (modifier && peutModifierDemande(x, Roles.liste(), auteurCourant())) { ouvrirModificationDemande(x, depuis); return; }
  ouvrirDetailDemande(id, depuis);
}
/* ferme le detail et revient a l'ecran d'ou l'on vient */
function fermerDetailDemande() { var depuis = detEtat && detEtat.depuis, code = detEtat && Demandes.trouver(detEtat.id) ? Demandes.trouver(detEtat.id).r.code : ''; $('rddlg').close(); detEtat = null; retourDemande(depuis, code); }
function dessinerDetailDemande() {
  var e = detEtat; if (!e) return;
  var x = Demandes.trouver(e.id);
  if (!x) { $('rdh').innerHTML = '<h2>Demande</h2><p class="sub">Demande introuvable.</p>'; $('rdb').innerHTML = ''; $('rdf').innerHTML = '<div class="row"><button type="button" class="btn cancel" id="rdx">Fermer</button></div>'; return; }
  var roles = Roles.liste(), moi = auteurCourant(), mode = modeDemande(x, roles, moi), it = Donnees.trouver(x.r.code), ctx = Journal.contexte();
  var rest = Math.max(0, r3(x.r.qty - x.got));
  var prix = it && peut('prix', roles) ? Prix.en(it.code, todayIso()) : null;
  var d = { x: x, nomPiece: it ? it.name : x.r.code, mode: mode, qty: e.qty !== null ? e.qty : (mode === 'receive' ? rest : x.r.qty), rest: rest,
    cartes: it && lgMulti(it) ? cartesLignes(it, stocksParLigne(it, (ctx.parLigne || {})[it.code]), prix) : null,
    destination: e.dest || x.r.lg || (it && lgMulti(it) ? linesOf(it)[0].id : ''), motif: e.motif, commentaire: e.com,
    peutCloturer: peut('decide', roles), peutModifier: peutModifierDemande(x, roles, moi),
    bandeau: OPEN[x.st] ? htmlBandeauDemande(x, it, roles, moi, true) : '' };
  $('rdh').innerHTML = htmlDetailEntete(d); $('rdb').innerHTML = htmlDetailCorps(d); $('rdf').innerHTML = htmlDetailPied(d);
}
/* le journal a change : les fenetres de demande ouvertes se mettent a jour */
function redessinerFenetresDemande() {
  if ($('cdlg') && $('cdlg').open) dessinerCommander();
  if ($('rdlg') && $('rdlg').open) dessinerDemandes();
  redessinerDetailDemande();
}
/* la demande a change (autre appareil, synchro) : l'ecran se met a jour sauf pendant une saisie */
function redessinerDetailDemande() {
  if (!detEtat || !$('rddlg') || !$('rddlg').open) return;
  if (document.activeElement && /^(rq_q|rmot|rcom)$|rmot|rcom/.test((document.activeElement.id || '') + ' ' + (document.activeElement.className || ''))) return;
  dessinerDetailDemande();
}
function clicDetailDemande(ev) {
  var e = detEtat; if (!e) return;
  var t = ev.target;
  if (t.closest('#rdx')) { fermerDetailDemande(); return; }
  var x = Demandes.trouver(e.id); if (!x) return;
  var roles = Roles.liste(), mode = modeDemande(x, roles, auteurCourant()), rest = Math.max(0, r3(x.r.qty - x.got));
  var courante = function () { return e.qty !== null ? e.qty : (mode === 'receive' ? rest : x.r.qty); };
  if (t.closest('#rq_m') || t.closest('#rq_p')) { e.qty = Math.max(1, r3(courante() + (t.closest('#rq_m') ? -1 : 1))); dessinerDetailDemande(); return; }
  var carte = t.closest('.ld.pick[data-l]');
  if (carte) { e.dest = carte.getAttribute('data-l'); dessinerDetailDemande(); return; }
  var ap = t.closest('button[data-ap]'), rf = t.closest('button[data-rf]'), rc = t.closest('button[data-rc]'), cl = t.closest('button[data-cl]'), cs = t.closest('button[data-cs]'), ch = t.closest('button[data-ch]');
  var fin = function (message) { toast(message); e.qty = null; e.motif = ''; e.dest = null; e.com = ''; fermerDetailDemande(); };
  var refus = { droits: 'Droits insuffisants', deja: 'Décision déjà enregistrée', quantite: 'Quantité non modifiée : demande non approuvée', introuvable: 'Demande introuvable' };
  if (ch) { ouvrirModificationDemande(x, e.depuis); return; }
  if (ap || rf) {
    Demandes.decider(x.r.id, ap ? 'approbation' : 'refus', e.motif.trim(), ap ? courante() : undefined).then(function (r) { if (r.ok) fin(ap ? 'Demande approuvée' : 'Demande refusée'); else toast(refus[r.raison] || 'Décision non enregistrée'); });
  } else if (rc) {
    var q = courante();
    Demandes.receptionner(x.r.id, q, e.dest || x.r.lg, e.com.trim()).then(function (r) { if (r.ok) fin('Réception enregistrée : +' + fmt(q)); else toast(r.raison === 'quantite' ? 'Indique la quantité reçue' : (refus[r.raison] || 'Réception non enregistrée')); });
  } else if (cl) {
    confirmer('Clôturer cette demande ? Le reste éventuel ne sera plus attendu.', 'Clôturer', function () { Demandes.decider(x.r.id, 'cloture', '').then(function (r) { if (r.ok) fin('Demande clôturée'); else toast(refus[r.raison] || 'Clôture non enregistrée'); }); });
  } else if (cs) {
    confirmer('Clôturer cette demande sans suite ? Elle ne sera ni approuvée ni refusée.', 'Clôturer', function () { Demandes.decider(x.r.id, 'cloture', e.motif.trim() || 'Sans suite').then(function (r) { if (r.ok) fin('Demande clôturée sans suite'); else toast(refus[r.raison] || 'Clôture non enregistrée'); }); });
  }
}
function saisieDetailDemande(ev) {
  var e = detEtat, c = ev.target; if (!e) return;
  if (c.id === 'rq_q') e.qty = Math.max(1, r3(num(c.value)));
  else if (c.classList.contains('rmot')) e.motif = c.value;
  else if (c.classList.contains('rcom')) e.com = c.value;
}
