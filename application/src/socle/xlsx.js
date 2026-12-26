/* Export Excel (.xlsx) sans bibliotheque (calcul pur) : archive ZIP « stockee » (sans compression) contenant une feuille.
   Les cellules sont du texte, sauf les petits nombres (jusqu'a 9 chiffres, sans zero devant) ecrits comme nombres. La premiere ligne est l'en-tete (gras, figee). */
function xlsxCol(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function xlsxEsc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
/* lignes = [[en-tete...], [cellules...], ...] ; renvoie les octets du fichier */
function xlsxBytes(lignes) {
  var wid = [];
  var corps = lignes.map(function (r, ri) {
    return '<row r="' + (ri + 1) + '">' + r.map(function (v, ci) {
      var t = String(v == null ? '' : v), ref = xlsxCol(ci) + (ri + 1);
      wid[ci] = Math.max(wid[ci] || 8, Math.min(60, t.length + 2));
      if (t === '') return '';
      if (ri > 0 && /^-?(0|[1-9]\d{0,8})([.,]\d{1,6})?$/.test(t)) return '<c r="' + ref + '"><v>' + t.replace(',', '.') + '</v></c>';
      return '<c r="' + ref + '" t="inlineStr"' + (ri === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + xlsxEsc(t) + '</t></is></c>';
    }).join('') + '</row>';
  }).join('');
  var cols = '<cols>' + wid.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
  var NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', OOX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return zipStore([
    { name: '[Content_Types].xml', text: H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + OOX + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + OOX + 'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + OOX + 'styles+xml"/></Types>' },
    { name: '_rels/.rels', text: H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', text: H + '<workbook ' + NS + ' xmlns:r="' + REL + '"><sheets><sheet name="Scanpocket" sheetId="1" r:id="rId1"/></sheets></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', text: H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + REL + '/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', text: H + '<styleSheet ' + NS + '><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>' },
    { name: 'xl/worksheets/sheet1.xml', text: H + '<worksheet ' + NS + '><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + cols + '<sheetData>' + corps + '</sheetData></worksheet>' }
  ]);
}
