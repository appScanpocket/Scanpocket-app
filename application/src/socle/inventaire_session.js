/* Inventaire en cours : sessions communes (calcul pur : aucun acces a l'ecran, a la base ni au reseau). Plan : Plan\INVENTAIRE_SESSIONS.md
   Une session = { nom, t0 (debut), mg (magasin, '' = tous), by, aveugle (vrai : quantite attendue masquee), tv (ecart tolere), tu ('u' unites ou 'p' pour cent), fin, finBy }.
   Une ligne de stock est « comptee » dans une session si elle a un mouvement « inventaire » plus recent que le debut de la session : aucun stockage de comptage. */

var SESSION_ARTICLES_MAX = 500; /* taille maximale de la liste d'articles d'une session (meme limite dans les regles Firebase v270) */
/* cle d'une ligne de stock : code de la piece + identifiant de la ligne */
function cleLigneInv(code, idLigne) { return code + '|' + idLigne; }
/* ligne visee par un mouvement : celle qu'il nomme, sinon la premiere ligne de la piece (comme pour le stock par ligne) */
function ligneDuMouvement(it, m) {
  var L = linesOf(it), id = m && m.lg;
  return (id && L.some(function (l) { return l.id === id; })) ? id : L[0].id;
}
function sessionOuverte(s) { return !!s && !s.fin; }
function sessionsOuvertes(sessions) { return (sessions || []).filter(sessionOuverte); }
/* la ligne fait partie du perimetre de la session : le magasin (tous si vide), puis la zone s'il y en a une :
   l'emplacement de la ligne commence par s.em (ex. « R12 » couvre « R12-N1 », « R12-N2 »...), sans tenir compte des majuscules ni des accents */
function dansLePerimetre(s, l) {
  if (s.mg && (l.mg || DEFMAG) !== s.mg) return false;
  return !s.em || fold(l.em).indexOf(fold(s.em)) === 0;
}

/* une session peut etre LIMITEE A UNE LISTE d'articles (champ cod : codes des articles, 500 au plus, cree depuis « Articles dormants ») : seules les lignes de ces articles font partie du perimetre */
function codesDeSession(s) { return s && s.cod ? (Array.isArray(s.cod) ? s.cod : Object.keys(s.cod).map(function (k) { return s.cod[k]; })) : null; }
function articleDansSession(s, code) { var c = codesDeSession(s); return !c || c.indexOf(code) > -1; }
/* lignes du perimetre : [{ cle, it, l }] sur les fiches vivantes */
function lignesDuPerimetre(s, pieces) {
  var out = [];
  (pieces || []).forEach(function (it) {
    if (!it || it.del || !articleDansSession(s, it.code)) return;
    linesOf(it).forEach(function (l) { if (dansLePerimetre(s, l)) out.push({ cle: cleLigneInv(it.code, l.id), it: it, l: l }); });
  });
  return out;
}
/* derniers comptages de la session : { cle: mouvement } (le plus recent), pour les mouvements « inventaire » entre le debut et la fin de la session ; trouver(code) = fiche vivante ou undefined */
function comptagesDeSession(s, journal, trouver) {
  var out = {};
  (journal || []).forEach(function (m) {
    if (!m || m.type !== 'inventaire' || m.t < s.t0 || (s.fin && m.t > s.fin)) return;
    var it = trouver(m.code); if (!it) return;
    var k = cleLigneInv(it.code, ligneDuMouvement(it, m));
    if (!out[k] || m.t > out[k].t) out[k] = m;
  });
  return out;
}
/* avancement : total, comptees, reste (lignes du perimetre sans comptage), comptages */
function avancementSession(s, pieces, journal, trouver) {
  var lignes = lignesDuPerimetre(s, pieces), comptages = comptagesDeSession(s, journal, trouver);
  var reste = lignes.filter(function (x) { return !comptages[x.cle]; });
  return { total: lignes.length, comptees: lignes.length - reste.length, reste: reste, comptages: comptages };
}

/* ----- une ligne dans plusieurs sessions ----- */
/* sessions ouvertes dont le perimetre contient la ligne */
function sessionsDeLaLigne(sessions, l) { return sessionsOuvertes(sessions).filter(function (s) { return dansLePerimetre(s, l); }); }
/* ecart tolere par une session : jusqu'a tv unites, ou tv pour cent de la quantite attendue ; un ecart nul est toujours tolere */
function ecartToleParSession(s, ecart, attendu) {
  var e = Math.abs(ecart); if (!e) return true;
  var tv = Math.max(0, num(s.tv));
  return e <= (s.tu === 'p' ? Math.abs(attendu) * tv / 100 : tv);
}
/* regle la plus prudente : la ligne est a l'aveugle si une session qui la contient l'est ; un ecart n'est tolere que s'il l'est par TOUTES les sessions a l'aveugle */
function modeComptageLigne(sessionsLigne) {
  var aveugles = (sessionsLigne || []).filter(function (s) { return s.aveugle; });
  return { aveugle: aveugles.length > 0, sessions: aveugles };
}
/* apres la saisie d'un comptage : faut-il reveler l'ecart ? (a l'aveugle seulement, ecart au-dessus de la tolerance) */
function reveleEcart(sessionsLigne, compte, attendu) {
  var mode = modeComptageLigne(sessionsLigne); if (!mode.aveugle) return false;
  var ecart = r3(compte - attendu);
  return !mode.sessions.every(function (s) { return ecartToleParSession(s, ecart, attendu); });
}

/* ----- creation et fin ----- */
/* problemes de la saisie d'une nouvelle session (liste vide = correct). saisie = { nom, mg, aveugle, tv, tu } ; magasins = noms connus */
function problemesNouvelleSession(sessions, saisie, magasins) {
  var p = [], nom = String(saisie.nom || '').trim();
  if (!nom) p.push('Donne un nom à la session.');
  else if (sessionsOuvertes(sessions).some(function (s) { return fold(s.nom) === fold(nom); })) p.push('Une session ouverte porte déjà ce nom.');
  if (saisie.mg && (magasins || []).indexOf(saisie.mg) < 0) p.push('Ce magasin n\'existe pas.');
  if (saisie.aveugle && (String(saisie.tv).trim() === '' || !isFinite(num(saisie.tv)) || num(saisie.tv) < 0)) p.push('L\'écart toléré doit être un nombre positif ou nul.');
  if (saisie.aveugle && saisie.tu === 'p' && num(saisie.tv) > 100) p.push('Un écart toléré en pour cent ne peut pas dépasser 100.');
  if (Array.isArray(saisie.cod) && !saisie.cod.length) p.push('La liste d\'articles est vide.');
  if (Array.isArray(saisie.cod) && saisie.cod.length > SESSION_ARTICLES_MAX) p.push('Une session sur une liste accepte ' + SESSION_ARTICLES_MAX + ' articles au plus : réduis la période ou choisis un magasin.');
  return p;
}
/* l'enregistrement a ecrire ; l'ecart tolere n'est garde que pour une session a l'aveugle */
function fabriquerSession(saisie, moi, maintenant) {
  var s = { nom: String(saisie.nom).trim().slice(0, 80), t0: maintenant, mg: saisie.mg || '', by: String(moi || ''), aveugle: !!saisie.aveugle };
  if (String(saisie.em || '').trim()) s.em = String(saisie.em).trim().slice(0, 80);
  if (Array.isArray(saisie.cod) && saisie.cod.length) { var vus = {}; s.cod = saisie.cod.map(String).filter(function (c) { if (!c || vus[c]) return false; vus[c] = 1; return true; }).slice(0, SESSION_ARTICLES_MAX); }
  if (s.aveugle) { s.tv = Math.max(0, num(saisie.tv)); s.tu = saisie.tu === 'p' ? 'p' : 'u'; }
  return s;
}
function fabriquerFinSession(s, moi, maintenant) {
  var o = {}; for (var f in s) o[f] = s[f];
  o.fin = maintenant; o.finBy = String(moi || ''); return o;
}

/* ----- libelles (texte pour l'affichage) ----- */
function libelleTolerance(s) { return s.aveugle ? 'écart toléré ' + fmt(num(s.tv)) + (s.tu === 'p' ? ' %' : (num(s.tv) > 1 ? ' unités' : ' unité')) : ''; }
function libellePerimetre(s) { var c = codesDeSession(s); return (s.mg ? 'Magasin ' + s.mg : 'Tous les magasins') + (s.em ? ' · zone ' + s.em : '') + (c ? ' · liste de ' + c.length + ' article' + (c.length > 1 ? 's' : '') : ''); }
function libelleModeSession(s) { return s.aveugle ? 'À l\'aveugle · ' + libelleTolerance(s) : 'Quantité attendue visible'; }

/* ----- bandeaux de l'accueil et liste « Voir ce qui reste » ----- */
/* une entree par session ouverte : avancement a afficher */
function bandeauxInventaire(sessions, pieces, journal, trouver) {
  return sessionsOuvertes(sessions).sort(function (a, b) { return a.t0 - b.t0; }).map(function (s) {
    var av = avancementSession(s, pieces, journal, trouver);
    return { id: s.id, nom: s.nom, perimetre: libellePerimetre(s), total: av.total, comptees: av.comptees, pct: av.total ? Math.round(av.comptees * 100 / av.total) : 100 };
  });
}
/* lignes restantes dans l'ordre de la ronde : par emplacement (rack 2 avant rack 10), puis par nom */
function resteTrie(reste) {
  return reste.slice().sort(function (a, b) { return String(a.l.em).localeCompare(String(b.l.em), 'fr', { numeric: true }) || String(a.it.name).localeCompare(String(b.it.name), 'fr'); });
}
/* filtre par texte : code, nom, reference, emplacement, magasin, lot (sans majuscules ni accents) */
function filtrerReste(reste, q) {
  q = fold(q).trim(); if (!q) return reste;
  return reste.filter(function (x) { return fold([x.it.code, x.it.name, x.it.ref || '', x.l.em, x.l.mg, x.l.lt].join(' ')).indexOf(q) >= 0; });
}
/* zones proposees a la creation : debuts d'emplacement des lignes du magasin (« R12 » puis « R12-N1 »...), du plus court au plus long ; mg vide = tous les magasins */
function zonesProposees(pieces, mg) {
  var vu = {};
  (pieces || []).forEach(function (it) {
    if (!it || it.del) return;
    linesOf(it).forEach(function (l) {
      if (mg && (l.mg || DEFMAG) !== mg) return;
      var em = String(l.em || '').trim(); if (!em) return;
      var morceaux = em.split(/([-_\/.\s]+)/), cumul = '';
      for (var i = 0; i < morceaux.length; i += 2) { cumul += (i ? morceaux[i - 1] : '') + morceaux[i]; if (cumul) vu[cumul] = 1; }
    });
  });
  return Object.keys(vu).sort(function (a, b) { return a.length - b.length || a.localeCompare(b, 'fr', { numeric: true }); });
}

/* ----- comptage a l'aveugle d'une piece ----- */
/* lignes a l'aveugle : { idLigne: [sessions aveugles ouvertes qui contiennent la ligne et ne l'ont pas encore comptee] } ; journal = toutes les lignes du journal */
function lignesAveugles(sessions, it, journal, trouver) {
  var out = {}, L = linesOf(it);
  sessionsOuvertes(sessions).forEach(function (s) {
    if (!s.aveugle || !articleDansSession(s, it.code)) return;
    var cp = null;
    L.forEach(function (l) {
      if (!dansLePerimetre(s, l)) return;
      if (!cp) cp = comptagesDeSession(s, journal, trouver);
      if (cp[cleLigneInv(it.code, l.id)]) return;
      (out[l.id] = out[l.id] || []).push(s);
    });
  });
  return out;
}

/* sessions ouvertes qui concernent la piece : [{ id, nom, total (lignes de la piece dans la session), comptees, aveugle }] */
function inventairesDeLaPiece(sessions, it, journal, trouver) {
  var L = linesOf(it);
  return sessionsOuvertes(sessions).map(function (s) {
    var dedans = L.filter(function (l) { return dansLePerimetre(s, l); }); if (!dedans.length) return null;
    var cp = comptagesDeSession(s, journal, trouver);
    return { id: s.id, nom: s.nom, total: dedans.length, comptees: dedans.filter(function (l) { return cp[cleLigneInv(it.code, l.id)]; }).length, aveugle: !!s.aveugle };
  }).filter(Boolean);
}

/* pieces qui ont encore au moins une ligne a compter dans une session ouverte : { code: true } (pastille de la liste) */
function codesAInventorier(sessions, pieces, journal, trouver) {
  var out = {};
  sessionsOuvertes(sessions).forEach(function (s) {
    avancementSession(s, pieces, journal, trouver).reste.forEach(function (x) { out[x.it.code] = true; });
  });
  return out;
}
