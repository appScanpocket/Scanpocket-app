/* Ecran Piece : statuts de l'en-tete (calcul pur). Deux niveaux : l'etat du stock, puis le suivi d'approvisionnement
   (ou l'action a faire), puis la peremption proche. Trois reperes au maximum, la pastille de mode s'ajoute a part. */
function perProche(it, aujourdhui) {
  var lim = new Date(); lim.setDate(lim.getDate() + 30);
  var li = lim.getFullYear() + '-' + ('0' + (lim.getMonth() + 1)).slice(-2) + '-' + ('0' + lim.getDate()).slice(-2), best = null;
  linesOf(it).forEach(function (l) { if (l.pe && l.pe <= li && (!best || l.pe < best)) best = l.pe; });
  return best;
}
/* renvoie [{ texte, cls, tip }] */
function statutsPiece(it, tot, demandes) {
  var c = [], open = demandeOuverte(demandes, it.code), k = lowCalc(it, tot, demandes), has = it.mn !== undefined && it.mn !== null && it.mn !== '';
  if (tot < 0) c.push({ texte: 'Stock négatif', cls: 'st-r', tip: 'À corriger par un inventaire' });
  else if (tot === 0) c.push({ texte: 'Rupture de stock', cls: 'st-r' });
  else if (has && k.low && open) c.push({ texte: 'Sous le seuil · ' + fmt(tot) + ' / ' + fmt(it.mn), cls: 'st-m' });
  if (open) {
    if (open.st === 'partielle') c.push({ texte: 'Partiellement reçue : ' + fmt(open.got) + ' / ' + fmt(open.r.qty), cls: 'st-o' });
    else if (open.st === 'approuvee') c.push({ texte: 'Approuvée · à réceptionner : ' + fmt(open.r.qty), cls: 'st-o' });
    else c.push({ texte: 'Demande en attente : ' + fmt(open.r.qty), cls: 'st-j' });
  } else if (has && k.low && k.order > 0) c.push({ texte: 'À commander : ' + fmt(k.order), cls: 'st-r' });
  var pe = perProche(it); if (pe) c.push({ texte: 'Péremption : ' + dfi(pe), cls: 'st-v' });
  return c.slice(0, 3);
}
