// Fichiers Excel (.xlsx) des tableurs : boutons « Télécharger en Excel » et « Ouvrir un fichier ».
// Tout se passe dans le navigateur : aucun fichier n'est envoyé sur Internet, aucune bibliothèque extérieure.
// Le script utilise les variables du tableur (SHEETS, S, ai, val…) et doit être chargé après selection.js
// et avant retour.js.
{
  // ───────── Noms des fonctions : français du tableur → [anglais du fichier Excel, nombre d'arguments minimum, maximum]
  const FONCTIONS = {
    SOMME: ['SUM', 1, 255], MOYENNE: ['AVERAGE', 1, 255], ARRONDI: ['ROUND', 2, 2], MIN: ['MIN', 1, 255], MAX: ['MAX', 1, 255],
    SI: ['IF', 2, 3], ABS: ['ABS', 1, 1], ENT: ['INT', 1, 1], RACINE: ['SQRT', 1, 1], PUISSANCE: ['POWER', 2, 2],
    PRODUIT: ['PRODUCT', 1, 255], NB: ['COUNT', 1, 255], PENTE: ['SLOPE', 2, 2], ORDONNEE: ['INTERCEPT', 2, 2],
    PREVISION: ['FORECAST', 3, 3], 'NB.SI': ['COUNTIF', 2, 2], 'SOMME.SI': ['SUMIF', 2, 3], 'MOYENNE.SI': ['AVERAGEIF', 2, 3],
    NBVAL: ['COUNTA', 1, 255], 'NB.VIDE': ['COUNTBLANK', 1, 1], ET: ['AND', 1, 255], OU: ['OR', 1, 255], NON: ['NOT', 1, 1],
    MEDIANE: ['MEDIAN', 1, 255], ECARTYPE: ['STDEV', 1, 255], ECARTYPEP: ['STDEVP', 1, 255], 'ARRONDI.SUP': ['ROUNDUP', 2, 2],
    'ARRONDI.INF': ['ROUNDDOWN', 2, 2], TRONQUE: ['TRUNC', 1, 2], MOD: ['MOD', 2, 2], PI: ['PI', 0, 0], ALEA: ['RAND', 0, 0],
    'ALEA.ENTRE.BORNES': ['RANDBETWEEN', 2, 2], LN: ['LN', 1, 1], LOG10: ['LOG10', 1, 1], LOG: ['LOG', 1, 2], EXP: ['EXP', 1, 1],
    CONCATENER: ['CONCATENATE', 1, 255], VPM: ['PMT', 3, 5], VC: ['FV', 3, 5], VA: ['PV', 3, 5], NPM: ['NPER', 3, 5],
    INTPER: ['IPMT', 4, 6], PRINCPER: ['PPMT', 4, 6],
  };
  const FRANCAIS = { 'STDEV.S': 'ECARTYPE', 'STDEV.P': 'ECARTYPEP', 'FORECAST.LINEAR': 'PREVISION' };
  for (const [fr, [en]] of Object.entries(FONCTIONS)) FRANCAIS[en] = fr;
  const NMAX = 6; // nombre de feuilles que le tableur accepte
  const nomFeuille = (i) => window.nomsFeuilles?.[i] || 'Feuil' + (i + 1); // noms choisis par la page (TP), sinon Feuil1, Feuil2…
  const INVISIBLE = '\u200b'; // devant un texte à ne pas prendre pour un nombre ou une formule

  // ───────── Formules
  // Lit une formule morceau par morceau et vérifie qu'elle est bien construite. Renvoie son écriture dans
  // l'autre langue, ou lance une erreur. sens : 'fr>en' (vers Excel) ou 'en>fr' (depuis Excel).
  // Rien d'autre que des nombres, textes, cellules, opérateurs et fonctions connues ne passe : le tableur
  // calcule en exécutant la formule, un fichier venu d'ailleurs ne doit rien pouvoir y glisser.
  const traduire = (texte, sens) => {
    const versExcel = sens === 'fr>en';
    const refus = (m) => { throw new Error(m); };
    const pile = [];
    let sortie = '', i = 0, attend = true; // attend : un nombre, une cellule… est attendu ici
    const lire = (re) => { re.lastIndex = i; const m = re.exec(texte); if (m) i = re.lastIndex; return m; };
    const operande = (t) => { if (!attend) refus('formule'); sortie += t; attend = false; };
    while (i < texte.length) {
      let m;
      if (lire(/\s+/y)) continue;
      if ((m = lire(/"(?:[^"]|"")*"/y))) {
        if (!versExcel && m[0].slice(1, -1).includes('"')) refus('formule');
        operande(m[0]);
      } else if (!versExcel && lire(/(?:'(?:[^']|'')*'|[\p{L}\d_.[\]]+)!/uy)) refus('autre feuille');
      else if ((m = lire(/#REF!?/y))) versExcel ? operande('#REF!') : refus('formule');
      else if (!versExcel && (m = lire(/\$?([A-Z]{1,3}):\$?([A-Z]{1,3})(?![A-Z\d(])/y))) {
        if (!/^[A-O]$/.test(m[1]) || !/^[A-O]$/.test(m[2])) refus('hors grille');
        operande(`${m[1]}1:${m[2]}${NR}`);
      } else if ((m = lire(/(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\w.(])/y))) {
        if (!/^[A-O]$/.test(m[2]) || +m[4] < 1 || +m[4] > NR) refus('hors grille');
        let ref = m[0];
        const fin = lire(/:(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\w.(])/y);
        if (fin) {
          if (!/^[A-O]$/.test(fin[2]) || +fin[4] < 1 || +fin[4] > NR) refus('hors grille');
          ref += fin[0];
        }
        operande(ref);
      } else if ((m = lire(versExcel ? /\d+(?:[.,]\d+)?/y : /(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?/y))) {
        let n = m[0];
        if (versExcel) n = n.replace(',', '.');
        else {
          if (/E|^\.|\.$/.test(n)) n = Number(n).toFixed(15).replace(/\.?0+$/, '');
          n = n.replace('.', ',');
        }
        operande(n);
        if (lire(/\s*%/y)) sortie += '%';
      } else if ((m = lire(/([A-Z_][A-Z\d._]*)\s*\(/y))) {
        const nom = m[1].replace(/^(_XLFN\.|_XLWS\.)+/, '');
        const fr = versExcel ? (FONCTIONS[nom] ? nom : FRANCAIS[nom]) : FRANCAIS[nom];
        if (!fr && !versExcel) refus('fonction ' + nom);
        operande((fr ? (versExcel ? FONCTIONS[fr][0] : fr) : nom) + '(');
        attend = true;
        pile.push({ fr, args: 0 });
      } else if (!versExcel && (m = lire(/(TRUE|FALSE)\b/y))) operande(m[1] === 'TRUE' ? '1' : '0');
      else if (lire(/\(/y)) { operande('('); attend = true; pile.push(null); }
      else if (lire(/\)/y)) {
        if (!pile.length) refus('formule');
        const f = pile.pop();
        if (f) {
          const vide = attend && f.args === 0 && /\($/.test(sortie);
          if (attend && !vide) refus('formule');
          const n = vide ? 0 : f.args + 1;
          if (f.fr) {
            const [en, min, max] = FONCTIONS[f.fr];
            if (n === 1 && min === 2 && versExcel && en.startsWith('ROUND')) sortie += ',0';
            else if (n < min || n > max) refus('formule');
          }
        } else if (attend) refus('formule');
        sortie += ')';
        attend = false;
      } else if (lire(versExcel ? /[;,]/y : /,/y)) {
        const f = pile[pile.length - 1];
        if (!f || attend) refus('formule');
        f.args++;
        sortie += versExcel ? ',' : ';';
        attend = true;
      } else if ((m = lire(/<>|<=|>=|[<>=+\-*/^&]/y))) {
        if (m[0] === '&' && !versExcel) refus('opérateur &');
        if (attend && !/[+-]/.test(m[0])) refus('formule');
        sortie += m[0];
        attend = true;
      } else refus('formule');
    }
    if (attend || pile.length) refus('formule');
    return sortie;
  };

  // Décale les cellules d'une formule partagée (Excel ne l'écrit qu'une fois pour toute une colonne).
  const numCol = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const nomCol = (n) => (n > 25 ? nomCol(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26));
  const decaler = (f, dc, dr) => f.replace(/("(?:[^"]|"")*"|'(?:[^']|'')*'!)|(\$?)\b([A-Z]{1,3})(\$?)(\d+)\b(?![(.])/g, (m, q, a, c, b, r) => {
    if (q) return q;
    const nc = a ? numCol(c) : numCol(c) + dc, nr = b ? +r : +r + dr;
    return nc < 0 || nr < 1 ? '#REF!' : a + nomCol(nc) + b + nr;
  });

  // ───────── Archive zip
  const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (o) => { let c = -1; for (const x of o) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const zipper = (fichiers) => {
    const corps = [], index = [];
    let pos = 0, taille = 0;
    for (const [nom, contenu] of fichiers) {
      const n = new TextEncoder().encode(nom), d = typeof contenu === 'string' ? new TextEncoder().encode(contenu) : contenu;
      const tete = (central) => {
        const v = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0;
        v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
        if (central) v.setUint16(4, 20, true);
        v.setUint16(4 + o, 20, true);
        v.setUint16(6 + o, 0x800, true);
        v.setUint16(12 + o, 0x21, true); // 1er janvier 1980
        v.setUint32(14 + o, crc(d), true);
        v.setUint32(18 + o, d.length, true);
        v.setUint32(22 + o, d.length, true);
        v.setUint16(26 + o, n.length, true);
        if (central) v.setUint32(42, pos, true);
        return new Uint8Array(v.buffer);
      };
      index.push(tete(true), n);
      taille += 46 + n.length;
      corps.push(tete(false), n, d);
      pos += 30 + n.length + d.length;
    }
    const fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true);
    fin.setUint16(8, fichiers.length, true);
    fin.setUint16(10, fichiers.length, true);
    fin.setUint32(12, taille, true);
    fin.setUint32(16, pos, true);
    return new Blob([...corps, ...index, fin.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
  const dezipper = (buffer) => {
    const v = new DataView(buffer), entrees = new Map();
    let p = buffer.byteLength - 22;
    while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--;
    if (p < 0) throw new Error('illisible');
    const n = v.getUint16(p + 10, true);
    p = v.getUint32(p + 16, true);
    for (let i = 0; i < n; i++) {
      const ln = v.getUint16(p + 28, true);
      const nom = new TextDecoder().decode(new Uint8Array(buffer, p + 46, ln));
      entrees.set(nom.toLowerCase(), { methode: v.getUint16(p + 10, true), taille: v.getUint32(p + 20, true), debut: v.getUint32(p + 42, true) });
      p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    let total = 0;
    const lire = async (nom) => {
      const e = entrees.get(nom.toLowerCase());
      if (!e) return null;
      const d = e.debut + 30 + v.getUint16(e.debut + 26, true) + v.getUint16(e.debut + 28, true);
      const brut = new Uint8Array(buffer, d, e.taille);
      if (e.methode === 0) return brut;
      if (e.methode !== 8) throw new Error('illisible');
      const flux = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const bouts = [];
      for (;;) {
        const { done, value } = await flux.read();
        if (done) break;
        total += value.length;
        if (total > 150e6) { flux.cancel(); throw new Error('trop lourd'); }
        bouts.push(value);
      }
      return new Uint8Array(await new Blob(bouts).arrayBuffer());
    };
    return { existe: (nom) => entrees.has(nom.toLowerCase()), noms: [...entrees.keys()], lire };
  };

  // Le tableur calcule toujours sur sa feuille courante S : on la change le temps d'un calcul.
  const surFeuille = (feuille, fn) => {
    const avant = S;
    S = feuille; val = {};
    try { return fn(); } finally { S = avant; val = {}; }
  };
  const PX = 9525; // un pixel dans l'unité des dessins Excel
  const hautLigne = (s, r) => {
    if (s.rowH[r]) return s.rowH[r];
    let h = 20;
    for (let c = 0; c < NC; c++) { const t = s.sty[K(c, r)]; if (t && t.fs > 11 && s.raw[K(c, r)]) h = Math.max(h, Math.round(t.fs * 1.75)); }
    return h;
  };
  const couleur = (c) => (/^#[\da-f]{6}$/i.test(c || '') ? c.toUpperCase() : null);

  // ═════════ Télécharger ═════════
  const xml = (t) => String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ENTETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'http://schemas.openxmlformats.org/';
  const REL = NS + 'officeDocument/2006/relationships';
  const relations = (liste) => `${ENTETE}<Relationships xmlns="${NS}package/2006/relationships">${liste.map(([type, cible, ext], i) =>
    `<Relationship Id="rId${i + 1}" Type="${REL}/${type}" Target="${xml(cible)}"${ext ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`;

  const graphique = (o, nomFeuille) => {
    const D = chartData(o), R = colonnesPlage(o.range);
    if (!D || !D.series.length) return null;
    const entete = D.series[0].vals.length < R.r2 - R.r1 + 1, avecCat = D.series.length < R.cols.length;
    const r0 = entete ? R.r1 + 1 : R.r1;
    const plage = (c, a, b) => `'${nomFeuille}'!$${CN(c)}$${a}` + (b && b !== a ? `:$${CN(c)}$${b}` : '');
    const { ct } = o, plein = (c) => `<a:solidFill><a:srgbClr val="${c.slice(1)}"/></a:solidFill>`;
    const nombres = (v) => `<c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${v.length}"/>${v.map((x, i) => `<c:pt idx="${i}"><c:v>${x}</c:v></c:pt>`).join('')}</c:numCache>`;
    const textes = (v) => `<c:strCache><c:ptCount val="${v.length}"/>${v.map((x, i) => `<c:pt idx="${i}"><c:v>${xml(x)}</c:v></c:pt>`).join('')}</c:strCache>`;
    const series = D.series.map((s, i) => {
      const c = R.cols[i + (avecCat ? 1 : 0)], teinte = PAL[i % 6];
      let x = `<c:ser><c:idx val="${i}"/><c:order val="${i}"/>`;
      if (entete) x += `<c:tx><c:strRef><c:f>${plage(c, R.r1)}</c:f>${textes([s.name])}</c:strRef></c:tx>`;
      if (ct === 'line') x += `<c:spPr><a:ln w="28575">${plein(teinte)}</a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr>${plein(teinte)}</c:spPr></c:marker>`;
      else if (ct === 'scatter') x += `<c:spPr><a:ln w="19050"><a:noFill/></a:ln></c:spPr><c:marker><c:symbol val="diamond"/><c:size val="7"/><c:spPr>${plein(teinte)}</c:spPr></c:marker>`;
      else if (ct === 'pie') {
        x += s.vals.map((_, j) => `<c:dPt><c:idx val="${j}"/><c:bubble3D val="0"/><c:spPr>${plein(PAL[j % 6])}</c:spPr></c:dPt>`).join('');
        x += '<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/></c:dLbls>';
      } else x += `<c:spPr>${plein(teinte)}</c:spPr>`;
      if (ct === 'col' || ct === 'bar') x += '<c:invertIfNegative val="0"/>';
      if (o.trend && i === 0 && ct !== 'pie' && ct !== 'bar') {
        const eq = o.trend.eq ? 1 : 0;
        x += `<c:trendline><c:spPr><a:ln w="19050">${plein('#C0504D')}<a:prstDash val="dash"/></a:ln></c:spPr><c:trendlineType val="${{ lin: 'linear', exp: 'exp', poly: 'poly' }[o.trend.t]}"/>${o.trend.t === 'poly' ? '<c:order val="2"/>' : ''}<c:dispRSqr val="${eq}"/><c:dispEq val="${eq}"/></c:trendline>`;
      }
      const cat = R.cols[0], fin = R.r2;
      if (avecCat) x += ct === 'scatter' ? `<c:xVal><c:numRef><c:f>${plage(cat, r0, fin)}</c:f>${nombres(D.cats)}</c:numRef></c:xVal>`
        : `<c:cat><c:strRef><c:f>${plage(cat, r0, fin)}</c:f>${textes(D.cats)}</c:strRef></c:cat>`;
      const y = ct === 'scatter' ? 'yVal' : 'val';
      x += `<c:${y}><c:numRef><c:f>${plage(c, r0, fin)}</c:f>${nombres(s.vals)}</c:numRef></c:${y}>`;
      if (ct === 'line' || ct === 'scatter') x += '<c:smooth val="0"/>';
      return x + '</c:ser>';
    }).join('');
    const axes = '<c:axId val="111"/><c:axId val="222"/>';
    const corps = {
      col: `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${series}<c:gapWidth val="43"/>${axes}</c:barChart>`,
      bar: `<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>${series}<c:gapWidth val="43"/>${axes}</c:barChart>`,
      line: `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${series}<c:marker val="1"/>${axes}</c:lineChart>`,
      area: `<c:areaChart><c:grouping val="standard"/><c:varyColors val="0"/>${series}${axes}</c:areaChart>`,
      scatter: `<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>${series}${axes}</c:scatterChart>`,
      pie: `<c:pieChart><c:varyColors val="1"/>${series}<c:firstSliceAng val="0"/></c:pieChart>`,
    }[ct];
    const axe = (type, id, autre, place, grille, sens, croise) => `<c:${type}><c:axId val="${id}"/><c:scaling><c:orientation val="${sens}"/></c:scaling><c:delete val="0"/><c:axPos val="${place}"/>${grille ? '<c:majorGridlines><c:spPr><a:ln><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>' : ''}<c:numFmt formatCode="General" sourceLinked="${grille ? 0 : 1}"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${autre}"/><c:crosses val="${croise}"/>${type === 'valAx' ? `<c:crossBetween val="${ct === 'scatter' ? 'midCat' : 'between'}"/>` : '<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/>'}</c:${type}>`;
    const horiz = ct === 'bar';
    const lesAxes = ct === 'pie' ? '' : axe(ct === 'scatter' ? 'valAx' : 'catAx', 111, 222, horiz ? 'l' : 'b', false, horiz ? 'maxMin' : 'minMax', 'autoZero')
      + axe('valAx', 222, 111, horiz ? 'b' : 'l', true, 'minMax', horiz ? 'max' : 'autoZero');
    const titre = o.title != null ? o.title : D.series.length === 1 ? D.series[0].name : '';
    const legende = D.series.length > 1 || ct === 'pie';
    return `${ENTETE}<c:chartSpace xmlns:c="${NS}drawingml/2006/chart" xmlns:a="${NS}drawingml/2006/main" xmlns:r="${REL}"><c:roundedCorners val="0"/><c:chart>`
      + (titre ? `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:rPr lang="fr-FR" sz="1400" b="1"/><a:t>${xml(titre)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>` : '')
      + `<c:autoTitleDeleted val="${titre ? 0 : 1}"/><c:plotArea><c:layout/>${corps}${lesAxes}</c:plotArea>`
      + (legende ? '<c:legend><c:legendPos val="r"/><c:overlay val="0"/></c:legend>' : '')
      + '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>';
  };

  // Image du tableur (adresse data:) → octets. Les formats qu'Excel ne lit pas sont convertis en PNG.
  const octetsImage = async (src) => {
    let m = /^data:image\/(png|jpeg|gif);base64,(.*)$/s.exec(src);
    if (!m) {
      const im = new Image();
      im.src = src;
      await im.decode();
      const c = document.createElement('canvas');
      c.width = im.naturalWidth || 300; c.height = im.naturalHeight || 200;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      m = /^data:image\/(png);base64,(.*)$/s.exec(c.toDataURL('image/png'));
    }
    return { ext: m[1], octets: Uint8Array.from(atob(m[2]), (x) => x.charCodeAt(0)) };
  };

  const exporter = async () => {
    const feuilles = SHEETS.map((s) => JSON.parse(JSON.stringify(s)));
    const fichiers = [], types = [], notes = new Map(), noter = (quoi, ou) => notes.set(quoi, [...(notes.get(quoi) || []), ou]);
    // Styles : chaque police, fond, bordure… est écrit une seule fois.
    const registre = (...debut) => { const l = [...debut]; return { l, no: (x) => { let i = l.indexOf(x); if (i < 0) i = l.push(x) - 1; return i; } }; };
    const police = (t) => `<font>${t.b ? '<b/>' : ''}${t.i ? '<i/>' : ''}${t.u ? '<u/>' : ''}<sz val="${+t.fs || 11}"/><color rgb="FF${(couleur(t.fc) || '#000000').slice(1)}"/><name val="${xml(t.ff || 'Calibri')}"/><family val="2"/></font>`;
    const polices = registre(police({})), fonds = registre('<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>');
    const bords = registre('<border><left/><right/><top/><bottom/><diagonal/></border>'), formats = registre(), dxfs = registre();
    const cellXfs = registre('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');
    const style = (t = {}, f = {}, lien) => {
      let code = '';
      const type = f.t || 'std';
      if (type !== 'std' || f.d != null) {
        const d = Math.min(f.d ?? 2, 20), milliers = f.s != null ? f.s : type === 'eur';
        code = (milliers ? '#,##0' : '0') + (d ? '.' + '0'.repeat(d) : '') + (type === 'eur' ? '\\ "€"' : type === 'pct' ? '\\ %' : '');
      }
      const trait = (nom, v) => (v ? `<${nom} style="${{ 1: 'thin', 2: 'medium', 3: 'double' }[v]}"><color rgb="FF000000"/></${nom}>` : `<${nom}/>`);
      const no = code ? 164 + formats.no(code) : 0;
      const p = polices.no(police(lien ? { ...t, u: 1, fc: '#0000FF' } : t));
      const fond = couleur(t.bg) ? fonds.no(`<fill><patternFill patternType="solid"><fgColor rgb="FF${couleur(t.bg).slice(1)}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
      const b = bords.no(`<border>${trait('left', t.bl)}${trait('right', t.br)}${trait('top', t.bt)}${trait('bottom', t.bb)}<diagonal/></border>`);
      const al = (t.h || t.ind ? ` horizontal="${t.h || 'left'}"` : '') + (t.v && t.v !== 'bottom' ? ` vertical="${t.v === 'middle' ? 'center' : 'top'}"` : '') + (t.wrap ? ' wrapText="1"' : '') + (t.ind ? ` indent="${t.ind}"` : '');
      return cellXfs.no(`<xf numFmtId="${no}" fontId="${p}" fillId="${fond}" borderId="${b}" xfId="0"${no ? ' applyNumberFormat="1"' : ''}${p ? ' applyFont="1"' : ''}${fond ? ' applyFill="1"' : ''}${b ? ' applyBorder="1"' : ''}${al ? ` applyAlignment="1"><alignment${al}/></xf>` : '/>'}`);
    };
    let nDessins = 0, nGraph = 0, nImages = 0;
    const extensions = new Set();

    for (const [i, s] of feuilles.entries()) {
      const nom = nomFeuille(i), liens = [];
      // Cellules
      const cellules = surFeuille(s, () => {
        const lignes = [];
        for (let r = 1; r <= NR; r++) {
          let l = '';
          for (let c = 0; c < NC; c++) {
            const k = K(c, r), brut = s.raw[k] ?? '';
            if (brut === '' && !s.sty[k] && !s.fmt[k] && !s.links[k]) continue;
            const st = style(s.sty[k], s.fmt[k], s.links[k]), a = `<c r="${k}"${st ? ` s="${st}"` : ''}`;
            const texte = (t) => `${a} t="inlineStr"><is><t xml:space="preserve">${xml(t)}</t></is></c>`;
            if (brut === '') { l += a + '/>'; continue; }
            if (brut[0] === '=') {
              let f = null;
              try { f = traduire(majuscules(brut.slice(1)), 'fr>en'); } catch (e) {}
              if (f === null) { noter('Formules incomplètes, écrites comme du texte', `${nom} ${k}`); l += texte(brut); continue; }
              let v; const o = show(k);
              if (o.err) v = [' t="e"', o.t === '#NOM?' ? '#NAME?' : o.t === '#REF!' ? '#REF!' : '#VALUE!'];
              else { const x = get(k); v = typeof x === 'number' ? ['', x] : [' t="str"', xml(x)]; }
              l += `${a}${v[0]}><f>${xml(f)}</f><v>${v[1]}</v></c>`;
              continue;
            }
            const x = get(k);
            l += typeof x === 'number' && isFinite(x) ? `${a}><v>${x}</v></c>` : texte(brut.startsWith(INVISIBLE) ? brut.slice(1) : brut);
          }
          const h = s.rowH[r] ? ` ht="${Math.min(409, s.rowH[r] * 0.75)}" customHeight="1"` : '';
          if (l || h) lignes.push(`<row r="${r}"${h}>${l}</row>`);
        }
        return lignes.join('');
      });
      const relsFeuille = [];
      let hyper = '';
      for (const [k, url] of Object.entries(s.links)) { relsFeuille.push(['hyperlink', url.trim().replace(/[\s<>"{}|\\^`]/g, encodeURIComponent), true]); hyper += `<hyperlink ref="${k}" r:id="rId${relsFeuille.length}"/>`; }
      const regles = s.rules.map((q, n) => {
        const dxf = dxfs.no(`<dxf><font><color rgb="FF${(couleur(q.fc) || '#000000').slice(1)}"/></font><fill><patternFill><bgColor rgb="FF${(couleur(q.bg) || '#FFFFFF').slice(1)}"/></patternFill></fill></dxf>`);
        return `<conditionalFormatting sqref="${K(q.c1, q.r1)}:${K(q.c2, q.r2)}"><cfRule type="cellIs" dxfId="${dxf}" priority="${n + 1}" stopIfTrue="1" operator="${{ '>': 'greaterThan', '<': 'lessThan', '=': 'equal' }[q.op]}"><formula>${+q.v}</formula></cfRule></conditionalFormatting>`;
      }).join('');

      // Graphiques, images, formes et zones de texte
      if (s.objs.length) {
        const relsDessin = [];
        let dessin = '';
        for (const [n, o] of s.objs.entries()) {
          let c = 0, r = 1, x = Math.max(0, o.x - 40), y = Math.max(0, o.y - 20);
          while (c < NC - 1 && x >= s.colW[c]) x -= s.colW[c++];
          while (r < 500 && y >= hautLigne(s, r)) y -= hautLigne(s, r++);
          const ext = `cx="${Math.round(o.w * PX)}" cy="${Math.round(o.h * PX)}"`, id = `id="${n + 2}" name="${{ chart: 'Graphique', img: 'Image', text: 'Zone de texte' }[o.type] || 'Forme'} ${n + 1}"`;
          const xfrm = `<a:xfrm><a:off x="${Math.round(Math.max(0, o.x - 40) * PX)}" y="${Math.round(Math.max(0, o.y - 20) * PX)}"/><a:ext ${ext}/></a:xfrm>`;
          let forme;
          if (o.type === 'chart') {
            const g = surFeuille(s, () => graphique(o, nom));
            if (!g) { noter('Graphiques sans données, laissés de côté', nom); continue; }
            fichiers.push([`xl/charts/chart${++nGraph}.xml`, g]);
            types.push([`/xl/charts/chart${nGraph}.xml`, 'drawingml.chart']);
            relsDessin.push(['chart', `../charts/chart${nGraph}.xml`]);
            forme = `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr ${id}/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${NS}drawingml/2006/chart"><c:chart xmlns:c="${NS}drawingml/2006/chart" r:id="rId${relsDessin.length}"/></a:graphicData></a:graphic></xdr:graphicFrame>`;
          } else if (o.type === 'img') {
            let im;
            try { im = await octetsImage(o.src); } catch (e) { noter('Images illisibles, laissées de côté', nom); continue; }
            extensions.add(im.ext);
            fichiers.push([`xl/media/image${++nImages}.${im.ext}`, im.octets]);
            relsDessin.push(['image', `../media/image${nImages}.${im.ext}`]);
            forme = `<xdr:pic><xdr:nvPicPr><xdr:cNvPr ${id}/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${relsDessin.length}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr>${xfrm}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>`;
          } else {
            const texte = o.type === 'text', trait = !texte && (o.shape === 'line' || o.shape === 'arrow');
            // Une ligne du tableur est tracée au milieu de son cadre.
            if (trait) { y += o.h / 2; }
            const geo = trait ? 'line' : o.shape === 'ellipse' ? 'ellipse' : 'rect';
            const ligne = texte ? '<a:ln w="9525"><a:solidFill><a:srgbClr val="7F7F7F"/></a:solidFill></a:ln>' : `<a:ln w="${trait ? 28575 : 19050}"><a:solidFill><a:srgbClr val="385D8A"/></a:solidFill>${o.shape === 'arrow' ? '<a:tailEnd type="triangle"/>' : ''}</a:ln>`;
            const fond = trait ? '' : `<a:solidFill><a:srgbClr val="${texte ? 'FFFFFF' : '4F81BD'}"/></a:solidFill>`;
            const paras = (texte ? o.text || '' : '').split('\n').map((t) => `<a:p>${t ? `<a:r><a:rPr lang="fr-FR" sz="1100"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:rPr><a:t>${xml(t)}</a:t></a:r>` : '<a:endParaRPr lang="fr-FR" sz="1100"/>'}</a:p>`).join('');
            forme = `<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr ${id}/><xdr:cNvSpPr${texte ? ' txBox="1"' : ''}/></xdr:nvSpPr><xdr:spPr>${trait ? xfrm.replace(/cy="\d+"/, 'cy="0"') : xfrm}<a:prstGeom prst="${geo}"><a:avLst/></a:prstGeom>${fond}${ligne}</xdr:spPr><xdr:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${paras}</xdr:txBody></xdr:sp>`;
            if (trait) forme = forme.replace(/<xdr:txBody>.*<\/xdr:txBody>/s, '');
          }
          const taille = o.type === 'shape' && (o.shape === 'line' || o.shape === 'arrow') ? ext.replace(/cy="\d+"/, 'cy="0"') : ext;
          dessin += `<xdr:oneCellAnchor><xdr:from><xdr:col>${c}</xdr:col><xdr:colOff>${Math.round(x * PX)}</xdr:colOff><xdr:row>${r - 1}</xdr:row><xdr:rowOff>${Math.round(y * PX)}</xdr:rowOff></xdr:from><xdr:ext ${taille}/>${forme}<xdr:clientData/></xdr:oneCellAnchor>`;
        }
        if (dessin) {
          fichiers.push([`xl/drawings/drawing${++nDessins}.xml`, `${ENTETE}<xdr:wsDr xmlns:xdr="${NS}drawingml/2006/spreadsheetDrawing" xmlns:a="${NS}drawingml/2006/main" xmlns:r="${REL}">${dessin}</xdr:wsDr>`]);
          types.push([`/xl/drawings/drawing${nDessins}.xml`, 'drawing']);
          if (relsDessin.length) fichiers.push([`xl/drawings/_rels/drawing${nDessins}.xml.rels`, relations(relsDessin)]);
          relsFeuille.push(['drawing', `../drawings/drawing${nDessins}.xml`]);
          liens.push(`<drawing r:id="rId${relsFeuille.length}"/>`);
        }
      }
      fichiers.push([`xl/worksheets/sheet${i + 1}.xml`, `${ENTETE}<worksheet xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${REL}">`
        + `<sheetViews><sheetView${s.grid ? '' : ' showGridLines="0"'}${i === ai ? ' tabSelected="1"' : ''} zoomScale="${Math.min(400, Math.max(10, Math.round((s.zoom || 1) * 100)))}" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
        + `<cols>${s.colW.slice(0, NC).map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${Math.min(255, w / 7).toFixed(4)}" customWidth="1"/>`).join('')}</cols><sheetData>${cellules}</sheetData>`
        + (s.merges.length ? `<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${K(m.c1, m.r1)}:${K(m.c2, m.r2)}"/>`).join('')}</mergeCells>` : '')
        + regles + (hyper ? `<hyperlinks>${hyper}</hyperlinks>` : '') + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>' + liens.join('') + '</worksheet>']);
      types.push([`/xl/worksheets/sheet${i + 1}.xml`, 'spreadsheetml.worksheet']);
      if (relsFeuille.length) fichiers.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, relations(relsFeuille)]);
    }
    const bloc = (nom, l) => `<${nom} count="${l.length}">${l.join('')}</${nom}>`;
    fichiers.push(['xl/styles.xml', `${ENTETE}<styleSheet xmlns="${NS}spreadsheetml/2006/main">`
      + (formats.l.length ? bloc('numFmts', formats.l.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xml(f)}"/>`)) : '')
      + bloc('fonts', polices.l) + bloc('fills', fonds.l) + bloc('borders', bords.l) + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + bloc('cellXfs', cellXfs.l) + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' + bloc('dxfs', dxfs.l) + '</styleSheet>']);
    types.push(['/xl/styles.xml', 'spreadsheetml.styles']);
    fichiers.push(['xl/workbook.xml', `${ENTETE}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${REL}"><bookViews><workbookView activeTab="${ai}"/></bookViews><sheets>${feuilles.map((_, i) => `<sheet name="${nomFeuille(i)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`]);
    fichiers.push(['xl/_rels/workbook.xml.rels', relations([...feuilles.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml']])]);
    fichiers.push(['_rels/.rels', relations([['officeDocument', 'xl/workbook.xml']])]);
    const TYPE = 'application/vnd.openxmlformats-officedocument.';
    fichiers.unshift(['[Content_Types].xml', `${ENTETE}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...extensions].map((e) => `<Default Extension="${e}" ContentType="image/${e}"/>`).join('')}<Override PartName="/xl/workbook.xml" ContentType="${TYPE}spreadsheetml.sheet.main+xml"/>${types.map(([p, t]) => `<Override PartName="${p}" ContentType="${TYPE}${t}+xml"/>`).join('')}</Types>`]);
    return { blob: zipper(fichiers), notes };
  };
  const majuscules = (f) => f.replace(/("[^"]*")|[^"]+/g, (m, q) => q || m.toUpperCase());

  // ═════════ Ouvrir ═════════
  const tous = (n, nom) => (n ? [...n.getElementsByTagNameNS('*', nom)] : []);
  const un = (n, nom) => (n ? n.getElementsByTagNameNS('*', nom)[0] || null : null);
  const fils = (n, nom) => (n ? [...n.children].filter((x) => x.localName === nom) : []);
  const attr = (n, nom, defaut = null) => (n && n.hasAttribute(nom) ? n.getAttribute(nom) : defaut);
  const vrai = (n) => !!n && !['0', 'false', 'none'].includes(attr(n, 'val', '1'));
  const attrR = (n, nom) => { for (const a of n.attributes) if (a.localName === nom && a.prefix) return a.value; return null; };
  const INDEX = '000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF'.split(' ');
  const INDEXEES = [...INDEX, ...INDEX, ...'800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'.split(' ')];
  const teinter = (hex, t) => {
    const v = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return v.map((x) => Math.round(t < 0 ? x * (1 + t) : x + (255 - x) * t).toString(16).padStart(2, '0')).join('');
  };
  const FORMATS = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 5: '#,##0\\ "€"', 6: '#,##0\\ "€"', 7: '#,##0.00\\ "€"', 8: '#,##0.00\\ "€"', 9: '0%', 10: '0.00%', 11: '0.00E+00', 12: '# ?/?', 13: '# ??/??', 14: 'dd/mm/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm', 19: 'h:mm:ss', 20: 'h:mm', 21: 'h:mm:ss', 22: 'dd/mm/yyyy h:mm', 37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 41: '#,##0', 42: '#,##0\\ "€"', 43: '#,##0.00', 44: '#,##0.00\\ "€"', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss', 48: '0.0E+0' };

  const lireFormat = (code) => {
    const c = code.split(';')[0];
    const nu = c.replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[[^\]]*\]/g, (m) => (/^\[[hms]+\]$/i.test(m) ? m : ''));
    if (/[dmyhs]/i.test(nu) && !/general/i.test(nu)) return { date: nu.toLowerCase() };
    const f = {};
    if (/^\s*(general|standard|@)?\s*$/i.test(nu)) return /"|\\[^\s]/.test(c) ? { perdu: 1 } : f;
    const d = (/\.([0#?]+)/.exec(nu)?.[1] || '').length;
    const euro = /€|EUR/.test(c), reste = c.replace(/"\s*€?\s*"|\\\s|_.|\*./g, '').replace(/\[\$€[^\]]*\]|€|EUR/g, '');
    f.t = nu.includes('%') ? 'pct' : euro ? 'eur' : 'num';
    f.d = d;
    f.s = /[#0],[#0]/.test(nu) ? 1 : 0;
    if (/E[+-]|\?\/|\/\d/i.test(nu)) return { perdu: 1 };
    return { ...f, perdu: /"[^"]+"|\[\$(?!€|-)[^\]]+\]|[$£¥]/.test(reste) ? 1 : 0 };
  };
  const ecrireDate = (n, f, en1904) => {
    const d = new Date(Math.round(((n < 60 && !en1904 ? n + 1 : n) + (en1904 ? 1462 : 0) - 25569) * 86400) * 1000), p = (x) => String(x).padStart(2, '0');
    const jour = /[dy]/.test(f), heure = /[hs]/.test(f);
    const h = /\[h/.test(f) ? Math.floor(n * 24 + 1e-9) : p(d.getUTCHours());
    return [jour ? (/d/.test(f) ? p(d.getUTCDate()) + '/' : '') + p(d.getUTCMonth() + 1) + (/y/.test(f) ? '/' + d.getUTCFullYear() : '') : '',
      heure ? h + ':' + p(d.getUTCMinutes()) + (/s/.test(f) ? ':' + p(d.getUTCSeconds()) : '') : ''].filter(Boolean).join(' ') || p(d.getUTCMonth() + 1);
  };

  const importer = async (fichier) => {
    if (fichier.size > 20e6) throw new Error('trop lourd');
    const buffer = await fichier.arrayBuffer(), debut = new Uint8Array(buffer.slice(0, 4));
    if (debut[0] === 0xd0 && debut[1] === 0xcf) throw new Error('ancien');
    if (debut[0] !== 0x50 || debut[1] !== 0x4b) throw new Error('format');
    const zip = dezipper(buffer);
    const lireXml = async (nom) => {
      const o = await zip.lire(nom);
      if (!o) return null;
      const d = new DOMParser().parseFromString(new TextDecoder(o[0] === 0xff ? 'utf-16le' : 'utf-8').decode(o), 'application/xml');
      if (d.getElementsByTagName('parsererror').length) throw new Error('illisible');
      return d;
    };
    const lireRels = async (nom) => {
      const i = nom.lastIndexOf('/'), dossier = nom.slice(0, i + 1), d = await lireXml(`${dossier}_rels/${nom.slice(i + 1)}.rels`), m = new Map();
      for (const r of tous(d, 'Relationship')) {
        let cible = attr(r, 'Target', '');
        const ext = attr(r, 'TargetMode') === 'External';
        if (!ext) cible = new URL(cible, 'http://x/' + dossier).pathname.slice(1);
        m.set(attr(r, 'Id'), { type: attr(r, 'Type', '').split('/').pop(), cible: ext ? cible : decodeURIComponent(cible), ext });
      }
      return m;
    };
    const parType = (m, t) => [...m.values()].find((r) => r.type === t)?.cible;
    const chemin = parType(await lireRels(''), 'officeDocument');
    const classeur = chemin && (await lireXml(chemin));
    if (!classeur || !un(classeur, 'sheets')) throw new Error('format');
    const rels = await lireRels(chemin);
    const en1904 = ['1', 'true'].includes(attr(un(classeur, 'workbookPr'), 'date1904'));
    const notes = new Map(), noter = (quoi, ou) => { if (!notes.has(quoi)) notes.set(quoi, []); if (ou && !notes.get(quoi).includes(ou)) notes.get(quoi).push(ou); };

    // Textes, thème, styles
    const texteXml = (n) => {
      const morceaux = fils(n, 't').concat(fils(n, 'r').flatMap((r) => fils(r, 't')));
      return { t: morceaux.map((x) => x.textContent).join('').replace(/_x([\dA-F]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\r\n?/g, '\n'), mixte: fils(n, 'r').length > 1 };
    };
    const chaines = tous(await lireXml(parType(rels, 'sharedStrings') || '?'), 'si').map(texteXml);
    const theme = un(await lireXml(parType(rels, 'theme') || '?'), 'clrScheme');
    const teintes = theme ? [...theme.children].map((x) => attr(x.firstElementChild, 'lastClr') || attr(x.firstElementChild, 'val')) : ['000000', 'FFFFFF', '1F497D', 'EEECE1', '4F81BD', 'C0504D', '9BBB59', '8064A2', '4BACC6', 'F79646', '0000FF', '800080'];
    [teintes[0], teintes[1], teintes[2], teintes[3]] = [teintes[1], teintes[0], teintes[3], teintes[2]];
    const lireCouleur = (n) => {
      if (!n) return null;
      let h = attr(n, 'rgb')?.slice(-6) || (attr(n, 'theme') !== null ? teintes[+attr(n, 'theme')] : INDEXEES[+attr(n, 'indexed', '99')]);
      if (!/^[\da-f]{6}$/i.test(h || '')) return null;
      if (attr(n, 'tint')) h = teinter(h, +attr(n, 'tint'));
      return '#' + h.toLowerCase();
    };
    const styles = await lireXml(parType(rels, 'styles') || '?'), codes = { ...FORMATS };
    for (const f of tous(un(styles, 'numFmts'), 'numFmt')) codes[attr(f, 'numFmtId')] = attr(f, 'formatCode', '');
    const polices = fils(un(styles, 'fonts'), 'font').map((f) => {
      const t = {}, un1 = (n) => fils(f, n)[0];
      if (vrai(un1('b'))) t.b = 1;
      if (vrai(un1('i'))) t.i = 1;
      if (vrai(un1('u'))) t.u = 1;
      const nom = attr(un1('name'), 'val', ''), taille = +attr(un1('sz'), 'val', 11), fc = lireCouleur(un1('color'));
      if (nom && nom !== 'Calibri' && /^[\w À-ÿ.-]+$/.test(nom)) t.ff = nom;
      if (taille && taille !== 11) t.fs = Math.min(96, Math.max(4, taille));
      if (fc && fc !== '#000000') t.fc = fc;
      return t;
    });
    const fonds = fils(un(styles, 'fills'), 'fill').map((f) => {
      const p = un(f, 'patternFill'), type = attr(p, 'patternType', 'none');
      if (!p) return un(f, 'gradientFill') ? { bg: lireCouleur(un(f, 'color')) } : {};
      const bg = type === 'none' || type === 'gray125' ? null : lireCouleur(un(p, 'fgColor')) || (type === 'solid' ? null : lireCouleur(un(p, 'bgColor')));
      return bg ? { bg } : {};
    });
    const bords = fils(un(styles, 'borders'), 'border').map((b) => {
      const t = {};
      for (const [cle, noms] of [['bl', ['left', 'start']], ['br', ['right', 'end']], ['bt', ['top']], ['bb', ['bottom']]]) {
        const s = attr(noms.map((n) => fils(b, n)[0]).find(Boolean), 'style', 'none');
        if (s !== 'none') t[cle] = s === 'double' ? 3 : /^(medium|thick)/.test(s) ? 2 : 1;
      }
      return t;
    });
    const xfs = fils(un(styles, 'cellXfs'), 'xf').map((x) => {
      const sty = { ...polices[+attr(x, 'fontId', 0)], ...fonds[+attr(x, 'fillId', 0)], ...bords[+attr(x, 'borderId', 0)] }, al = fils(x, 'alignment')[0];
      const h = attr(al, 'horizontal'), v = attr(al, 'vertical', 'bottom');
      if (/^(left|center|right)$/.test(h || '')) sty.h = h; else if (h === 'centerContinuous') sty.h = 'center';
      if (v === 'center' || v === 'top') sty.v = v === 'center' ? 'middle' : 'top';
      if (['1', 'true'].includes(attr(al, 'wrapText'))) sty.wrap = 1;
      if (+attr(al, 'indent', 0)) sty.ind = Math.min(15, +attr(al, 'indent'));
      return { sty, fmt: lireFormat(codes[attr(x, 'numFmtId', 0)] || '') };
    });
    const dxfs = fils(un(styles, 'dxfs'), 'dxf').map((d) => ({ bg: lireCouleur(un(un(d, 'fill'), 'bgColor')) || lireCouleur(un(un(d, 'fill'), 'fgColor')), fc: lireCouleur(un(un(d, 'font'), 'color')) }));

    const refPlage = (r) => {
      const m = /^\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(r || '');
      return m ? { c1: numCol(m[1]), r1: +m[2], c2: numCol(m[3] || m[1]), r2: +(m[4] || m[2]) } : null;
    };
    const dedans = (R) => R && R.c1 < NC && R.r1 <= NR;
    const borner = (R) => ({ ...R, c2: Math.min(R.c2, NC - 1), r2: Math.min(R.r2, NR) });

    const lireFeuille = async (nom, cible, ou) => {
      const doc = await lireXml(cible);
      if (!doc) throw new Error('illisible');
      const relsF = await lireRels(cible), s = blankS(), F0 = `${ou} `;
      s.colW = s.colW.map(() => 96);
      const vue = un(doc, 'sheetView');
      if (['0', 'false'].includes(attr(vue, 'showGridLines'))) s.grid = 0;
      if (un(vue, 'pane')) noter('Volets figés (non disponibles ici)', ou);
      const largeur = +attr(un(doc, 'sheetFormatPr'), 'defaultColWidth', 0);
      if (largeur) s.colW = s.colW.map(() => Math.max(96, Math.round(largeur * 7)));
      const styleCol = [];
      for (const c of tous(un(doc, 'cols'), 'col')) {
        for (let i = +attr(c, 'min'); i <= Math.min(NC, +attr(c, 'max')); i++) {
          const masquee = ['1', 'true'].includes(attr(c, 'hidden'));
          if (masquee) noter('Colonnes ou lignes masquées, affichées ici', `${F0}colonne ${nomCol(i - 1)}`);
          else if (attr(c, 'width')) s.colW[i - 1] = Math.max(8, Math.round(+attr(c, 'width') * 7));
          if (attr(c, 'style')) styleCol[i - 1] = +attr(c, 'style');
        }
      }
      const poser = (k, x) => {
        if (!x) return {};
        if (Object.keys(x.sty).length) s.sty[k] = { ...x.sty };
        const { perdu, date, ...f } = x.fmt;
        if (Object.keys(f).length) s.fmt[k] = f;
        return x.fmt;
      };

      // Cellules : valeur gardée par Excel d'un côté, formule de l'autre
      const garde = {}, formules = {}, dates = {}, partagees = {};
      const ecrire = (k, v) => {
        if (typeof v === 'string') {
          const t = v.trim().replace(/[\s\u00a0\u202f]/g, '').replace(/€$/, '').replace(',', '.');
          return v[0] === '=' || /^-?\d+(\.\d+)?%$/.test(t) || (t !== '' && !isNaN(+t)) ? INVISIBLE + v : v;
        }
        if (dates[k]) return INVISIBLE + ecrireDate(v, dates[k], en1904);
        if (s.fmt[k]?.t === 'pct') { const p = +(v * 100).toPrecision(14); if (/^-?\d+(\.\d+)?$/.test(String(p))) return String(p).replace('.', ',') + '%'; }
        return String(v).replace('.', ',');
      };
      let ligne = 0;
      for (const row of fils(un(doc, 'sheetData'), 'row')) {
        ligne = +attr(row, 'r', ligne + 1);
        let col = -1;
        const visible = ligne <= NR;
        if (visible) {
          if (['1', 'true'].includes(attr(row, 'hidden'))) noter('Colonnes ou lignes masquées, affichées ici', `${F0}ligne ${ligne}`);
          else if (attr(row, 'ht') && ['1', 'true'].includes(attr(row, 'customHeight'))) s.rowH[ligne] = Math.max(12, Math.round((+attr(row, 'ht') * 4) / 3));
          if (attr(row, 's') && ['1', 'true'].includes(attr(row, 'customFormat'))) for (let c = 0; c < NC; c++) poser(K(c, ligne), xfs[+attr(row, 's')]);
        }
        for (const c of fils(row, 'c')) {
          const m = /^([A-Z]+)(\d+)$/.exec(attr(c, 'r', '')), f = fils(c, 'f')[0], vn = fils(c, 'v').find((x) => x.textContent !== '' || attr(c, 't') === 'str'), is = fils(c, 'is')[0], type = attr(c, 't', 'n');
          col = m ? numCol(m[1]) : col + 1;
          let formule = f?.textContent || '';
          if (attr(f, 't') === 'shared') {
            const si = attr(f, 'si');
            if (formule) partagees[si] = { formule, col, ligne };
            else if (partagees[si]) formule = decaler(partagees[si].formule, col - partagees[si].col, ligne - partagees[si].ligne);
          } else if (attr(f, 't') === 'dataTable') formule = 'TABLE()';
          if (!visible || col >= NC) {
            if (vn || is || formule) noter(`Cellules au-delà de la colonne O ou de la ligne ${NR}, non reprises`, `${F0}${nomCol(col)}${ligne}`);
            continue;
          }
          const k = K(col, ligne);
          delete s.sty[k]; delete s.fmt[k];
          const fmt = poser(k, xfs[+attr(c, 's', 0)]);
          let v;
          if (is || (type === 's' && vn)) {
            const t = is ? texteXml(is) : chaines[+vn.textContent] || { t: '' };
            if (t.mixte) noter('Textes avec plusieurs mises en forme dans la même cellule : une seule gardée', F0 + k);
            v = t.t;
          } else if (vn) {
            const t = vn.textContent;
            v = type === 'n' ? +t : type === 'b' ? (formule ? +t : t === '1' ? 'VRAI' : 'FAUX') : t;
            if (type === 'e') { garde[k] = undefined; v = undefined; const e = { '#NAME?': '#NOM?', '#VALUE!': '#VALEUR!', '#NUM!': '#NOMBRE!', '#NULL!': '#NUL!' }[t] || t; if (!formule) s.raw[k] = e; else formules[k] = { erreur: e }; }
            if (type === 'd') v = t.slice(0, 10).split('-').reverse().join('/');
          }
          if (v === '' && !formule) continue;
          if (fmt.date && typeof v === 'number') { dates[k] = fmt.date; noter('Dates et heures, écrites comme du texte', F0 + k); }
          if (fmt.perdu && v !== undefined) noter('Formats de nombre particuliers (fractions, unités, autres monnaies…), affichés en nombre simple', F0 + k);
          if (v !== undefined) garde[k] = v;
          if (formule) formules[k] = { ...formules[k], en: formule };
          else if (v !== undefined) s.raw[k] = ecrire(k, v);
        }
      }
      styleCol.forEach((x, c) => { for (let r = 1; r <= NR; r++) { const k = K(c, r); if (!s.sty[k] && !s.fmt[k] && s.raw[k] === undefined && !(k in formules)) poser(k, xfs[x]); } });

      // Formules : traduites, puis recalculées une par une et comparées au résultat gardé par Excel.
      const gardeValeur = (k, f, pourquoi) => {
        const v = garde[k];
        if (v !== undefined) { s.raw[k] = ecrire(k, v); noter('Formules non disponibles ici : seul le résultat est gardé' + pourquoi, F0 + k); }
        else if (f.erreur) { s.raw[k] = f.erreur; noter('Formules non disponibles ici : seul le résultat est gardé' + pourquoi, F0 + k); }
        else { s.raw[k] = INVISIBLE + '=' + f.en; noter('Formules non disponibles ici et sans résultat dans le fichier : leur texte est gardé' + pourquoi, F0 + k); }
      };
      const raison = (m) => (m.startsWith('fonction ') ? ` (${m})` : m === 'autre feuille' ? ' (calcul avec une autre feuille)' : m === 'hors grille' ? ' (calcul avec une cellule hors de la grille)' : m === 'opérateur &' ? ' (opérateur &)' : '');
      for (const [k, f] of Object.entries(formules)) {
        if (dates[k]) { gardeValeur(k, f, ' (date)'); continue; }
        try { s.raw[k] = '=' + traduire(majuscules(f.en), 'en>fr'); } catch (e) { gardeValeur(k, f, raison(e.message)); }
      }
      surFeuille(s, () => {
        for (const [k, f] of Object.entries(formules)) {
          if (s.raw[k][0] !== '=' || f.erreur || /RAND(BETWEEN)?\(/i.test(f.en)) continue;
          const v = garde[k];
          val = {};
          for (const j in garde) if (j !== k && garde[j] !== undefined && !dates[j]) val[j] = garde[j];
          let x, ok = true;
          try { x = get(k); } catch (e) { ok = false; }
          if (v === undefined) { if (!ok) noter('Formules que ce tableur ne sait pas calculer, à vérifier', F0 + k); continue; }
          if (ok) ok = typeof v === 'number' ? typeof x === 'number' && Math.abs(x - v) <= 1e-6 * Math.max(1, Math.abs(v)) : String(x) === String(v);
          if (!ok) gardeValeur(k, f, ' (résultat différent ici)');
        }
      });

      // Colonnes élargies si un nombre ou une date serait coupé : un nombre tronqué serait trompeur.
      surFeuille(s, () => {
        for (const k in s.raw) {
          const o = show(k), c = k.charCodeAt(0) - 65;
          if (o.num || dates[k]) s.colW[c] = Math.max(s.colW[c], Math.min(240, Math.ceil((o.t.length * 7.6 * (s.sty[k]?.fs || 11)) / 11) + 10));
        }
      });

      // Fusions, liens, mise en forme conditionnelle
      for (const m of tous(doc, 'mergeCell')) { const R = refPlage(attr(m, 'ref')); if (dedans(R)) { const B = borner(R); if (B.c1 !== B.c2 || B.r1 !== B.r2) s.merges.push({ c1: B.c1, c2: B.c2, r1: B.r1, r2: B.r2 }); } }
      for (const h of tous(doc, 'hyperlink')) {
        const R = refPlage(attr(h, 'ref')), url = relsF.get(attrR(h, 'id'))?.cible;
        if (!dedans(R)) continue;
        if (url && /^(https?|mailto):/i.test(url)) s.links[K(R.c1, R.r1)] = url;
        else noter('Liens vers une feuille ou un fichier', F0 + K(R.c1, R.r1));
      }
      const regles = [];
      for (const cf of tous(doc, 'conditionalFormatting')) for (const q of fils(cf, 'cfRule')) {
        const op = { greaterThan: '>', lessThan: '<', equal: '=' }[attr(q, 'operator')], v = fils(q, 'formula')[0]?.textContent, d = dxfs[+attr(q, 'dxfId', -1)];
        if (attr(q, 'type') !== 'cellIs' || !op || !/^-?[\d.]+$/.test(v || '') || !d) { noter('Mises en forme conditionnelles particulières', F0 + attr(cf, 'sqref', '')); continue; }
        for (const r of attr(cf, 'sqref', '').split(' ')) { const R = refPlage(r); if (dedans(R)) { const B = borner(R); regles.push({ p: +attr(q, 'priority', 0), q: { c1: B.c1, c2: B.c2, r1: B.r1, r2: B.r2, op, v: +v, bg: d.bg || '#ffffff', fc: d.fc || '#000000' } }); } }
      }
      s.rules = regles.sort((a, b) => a.p - b.p).map((x) => x.q);
      for (const [balise, texte] of [['dataValidation', 'Listes déroulantes et contrôles de saisie'], ['autoFilter', 'Filtres'], ['tablePart', 'Tableaux avec filtres (les données sont gardées)'], ['sheetProtection', 'Protection de la feuille']]) if (un(doc, balise)) noter(texte, ou);
      for (const r of relsF.values()) if (r.type === 'comments') noter('Commentaires', ou); else if (r.type === 'pivotTable') noter('Tableaux croisés dynamiques (seules les valeurs sont gardées)', ou);

      // Graphiques, images, formes
      const chDessin = parType(relsF, 'drawing');
      if (chDessin && zip.existe(chDessin)) {
        const dessin = await lireXml(chDessin), relsD = await lireRels(chDessin);
        const xCol = (c) => 40 + s.colW.slice(0, c).reduce((a, b) => a + b, 0) + Math.max(0, c - NC) * 96;
        const yLig = (r) => { let y = 20; for (let i = 1; i <= r; i++) y += hautLigne(s, i); return y; };
        const point = (n) => { const v = (t) => +(fils(n, t)[0]?.textContent || 0); return { x: xCol(v('col')) + v('colOff') / PX, y: yLig(v('row')) + v('rowOff') / PX }; };
        for (const a of dessin.documentElement.children) {
          const corps = [...a.children].find((x) => ['graphicFrame', 'pic', 'sp', 'cxnSp', 'grpSp', 'AlternateContent'].includes(x.localName));
          if (!corps) continue;
          const de = fils(a, 'from')[0], vers = fils(a, 'to')[0], ext = fils(a, 'ext')[0], pos = fils(a, 'pos')[0];
          const p = de ? point(de) : pos ? { x: 40 + +attr(pos, 'x', 0) / PX, y: 20 + +attr(pos, 'y', 0) / PX } : { x: 60, y: 40 };
          const q = vers ? point(vers) : null, l = Math.round(ext ? +attr(ext, 'cx') / PX : q ? q.x - p.x : 300), h = Math.round(ext ? +attr(ext, 'cy') / PX : q ? q.y - p.y : 200);
          const o = { x: Math.round(p.x), y: Math.round(p.y), w: Math.max(60, l), h: Math.max(40, h) };
          if (p.x > xCol(NC) || p.y > yLig(NR)) { noter('Graphiques, images ou formes placés hors de la grille', ou); continue; }
          let objet = null, quoi = 'Dessins et formes particuliers';
          if (corps.localName === 'graphicFrame') {
            quoi = 'Graphiques d’un type ou d’une disposition non disponibles';
            const g = relsD.get(attrR(un(corps, 'chart') || corps, 'id'));
            if (g && zip.existe(g.cible)) objet = lireGraphique(await lireXml(g.cible), nom, s);
          } else if (corps.localName === 'pic') {
            quoi = 'Images d’un format non disponible';
            const im = relsD.get(attrR(un(corps, 'blip') || corps, 'embed')), type = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', bmp: 'bmp', webp: 'webp' }[(im?.cible || '').split('.').pop().toLowerCase()];
            if (type && !im.ext) {
              const src = await new Promise(async (ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(new Blob([await zip.lire(im.cible)], { type: 'image/' + type })); });
              objet = { type: 'img', src };
            }
          } else if (corps.localName === 'sp' || corps.localName === 'cxnSp') {
            const texte = fils(corps, 'txBody').flatMap((t) => fils(t, 'p')).map((x) => tous(x, 't').map((y) => y.textContent).join('')).join('\n');
            const geo = attr(un(corps, 'prstGeom'), 'prst', ''), fleche = ['tailEnd', 'headEnd'].some((t) => attr(un(corps, t), 'type', 'none') !== 'none');
            if (texte.trim() || attr(un(corps, 'cNvSpPr'), 'txBox') === '1') objet = { type: 'text', text: texte };
            else if (geo === 'rect' || geo === 'ellipse') objet = { type: 'shape', shape: geo };
            else if (/^(line|straightConnector1)$/.test(geo) && h < 12) { objet = { type: 'shape', shape: fleche ? 'arrow' : 'line' }; o.h = 30; o.y = Math.max(0, o.y - 15 + Math.round(h / 2)); }
          }
          if (objet) s.objs.push({ ...objet, ...o, id: s.nid++ });
          else noter(quoi, ou);
        }
      }
      return s;
    };

    const lireGraphique = (doc, nom, s) => {
      const zone = un(doc, 'plotArea'), genres = zone ? [...zone.children].filter((x) => /Chart$/.test(x.localName)) : [];
      if (genres.length !== 1) return null;
      const g = genres[0], ct = { barChart: attr(un(g, 'barDir'), 'val') === 'bar' ? 'bar' : 'col', lineChart: 'line', pieChart: 'pie', areaChart: 'area', scatterChart: 'scatter' }[g.localName];
      if (!ct || /stacked/i.test(attr(fils(g, 'grouping')[0], 'val', ''))) return null;
      const plage = (n) => {
        const f = un(n, 'f')?.textContent || '', i = f.lastIndexOf('!');
        return i > 0 && f.slice(0, i).replace(/^'|'$/g, '').replace(/''/g, "'") === nom ? refPlage(f.slice(i + 1)) : null;
      };
      const series = fils(g, 'ser').map((x) => {
        const cat = fils(x, ct === 'scatter' ? 'xVal' : 'cat')[0], tx = fils(x, 'tx')[0];
        return { v: plage(fils(x, ct === 'scatter' ? 'yVal' : 'val')[0]), cat: cat && plage(cat), aCat: !!cat, tx: tx && plage(tx), aTx: !!tx };
      });
      const p = series[0];
      if (!p?.v) return null;
      const { r1, r2, c1 } = p.v, memes = (R) => R && R.c1 === R.c2 && R.r1 === r1 && R.r2 === r2;
      if (series.some((x, i) => !memes(x.v) || (i && x.v.c1 <= series[i - 1].v.c1) || x.aCat !== p.aCat || (x.aCat && (!memes(x.cat) || x.cat.c1 !== p.cat.c1 || x.cat.c1 >= c1)) || x.aTx !== p.aTx || (x.aTx && (!x.tx || x.tx.r1 !== r1 - 1 || x.tx.c1 !== x.v.c1)))) return null;
      const cols = [...(p.aCat ? [p.cat.c1] : []), ...series.map((x) => x.v.c1)], fin = cols[cols.length - 1], r0 = p.aTx ? r1 - 1 : r1;
      if (fin >= NC || r2 > NR) return null;
      // Colonnes voisines : une seule plage. Sinon, ou si le tableur ne la comprend pas de la même façon : une plage par colonne.
      const o = { type: 'chart', ct, range: `${K(cols[0], r0)}:${K(fin, r2)}` };
      const compris = () => {
        const D = surFeuille(s, () => chartData(o));
        return D && D.series.length === series.length && D.series[0].vals.length === r2 - r1 + 1;
      };
      if (fin - cols[0] !== cols.length - 1 || !compris()) {
        o.range = cols.map((c) => `${K(c, r0)}:${K(c, r2)}`).join(';');
        if (!compris()) return null;
      }
      const titre = fils(un(doc, 'chart'), 'title')[0], texte = tous(titre, 't').map((x) => x.textContent).join('');
      if (texte) o.title = texte; else if (!titre) o.title = '';
      const t = un(g, 'trendline');
      if (t) {
        const type = { linear: 'lin', exp: 'exp', poly: 'poly' }[attr(un(t, 'trendlineType'), 'val')];
        if (type && (type !== 'poly' || attr(un(t, 'order'), 'val', '2') === '2')) o.trend = { t: type, eq: attr(un(t, 'dispEq'), 'val', '0') === '1' ? 1 : 0 };
        else noter('Courbes de tendance d’un type non disponible', nom);
      }
      return o;
    };

    const SH = [], renommees = [];
    let actif = +attr(un(classeur, 'workbookView'), 'activeTab', 0);
    for (const [n, f] of tous(un(classeur, 'sheets'), 'sheet').entries()) {
      const nom = attr(f, 'name', ''), r = rels.get(attrR(f, 'id'));
      if (r?.type !== 'worksheet') { noter('Feuilles qui ne contiennent qu’un graphique', nom); continue; }
      if (SH.length >= NMAX) { noter(`Feuilles au-delà de la ${NMAX}e`, nom); continue; }
      if (n === actif) actif = SH.length;
      const ici = nomFeuille(SH.length);
      if (nom !== ici) renommees.push(`« ${nom} » devient ${ici}`);
      SH.push(await lireFeuille(nom, r.cible, ici));
    }
    if (!SH.length) throw new Error('format');
    if (renommees.length) notes.set('Noms des feuilles', renommees);
    if (zip.noms.some((x) => /vbaproject\.bin$/.test(x))) noter('Macros');
    const nb = SH.length;
    while (SH.length < 3) SH.push(blankS());
    return { SH, ai: actif < nb ? actif : 0, notes };
  };

  // ═════════ Boutons et messages ═════════
  const style = document.createElement('style');
  style.textContent = `
.retour .excel{order:1;display:flex;flex-wrap:wrap;gap:8px;margin-left:auto}
.retour .excel button{min-height:36px;padding:4px 14px;border:0;border-radius:4px;background:#fff;color:#16202e;font:700 15px/1.3 "Segoe UI",system-ui,Arial,sans-serif;cursor:pointer}
.retour .excel button:hover{background:#dbe5f3}
.retour a:focus-visible,.retour .excel button:focus-visible{outline:3px solid #ffc533;outline-offset:2px}
.fichier{width:min(640px,calc(100vw - 32px));max-height:calc(100vh - 32px);box-sizing:border-box;padding:24px;border:0;border-radius:6px;background:#fff;color:#16202e;font:16px/1.5 "Segoe UI",system-ui,Arial,sans-serif;overflow:auto}
.fichier::backdrop{background:rgba(22,32,46,.6)}
.fichier h2{margin:0 0 12px;font-size:20px;line-height:1.3;overflow-wrap:anywhere}
.fichier p{margin:0 0 12px}
.fichier ul{margin:0 0 16px;padding-left:20px}
.fichier li{margin-bottom:8px;overflow-wrap:anywhere}
.fichier li span{display:block;color:#4a5566;font-size:14px}
.fichier div{display:flex;flex-wrap:wrap;gap:12px;justify-content:flex-end}
.fichier button{min-height:40px;padding:6px 18px;border:2px solid #16202e;border-radius:4px;background:#fff;color:#16202e;font:inherit;font-weight:700;cursor:pointer}
.fichier button.oui{background:#16202e;color:#fff}`;
  document.head.append(style);

  const creer = (nom, texte, ...enfants) => { const e = document.createElement(nom); if (texte) e.textContent = texte; e.append(...enfants); return e; };
  // Montre un message ; renvoie true si l'élève choisit le bouton « oui ».
  const message = (titre, paragraphes, notes, oui, non) => new Promise((ok) => {
    const d = creer('dialog', '', creer('h2', titre), ...paragraphes.map((p) => creer('p', p)));
    d.className = 'fichier';
    if (notes?.size) d.append(creer('ul', '', ...[...notes].map(([quoi, ou]) => creer('li', quoi, ...(ou.length ? [creer('span', ou.slice(0, 12).join(', ') + (ou.length > 12 ? ` et ${ou.length - 12} autres` : ''))] : [])))));
    const boutons = creer('div'), bouton = (t, v) => { const b = creer('button', t); b.type = 'button'; b.onclick = () => d.close(v); boutons.append(b); return b; };
    if (non) bouton(non, '');
    bouton(oui, 'oui').className = 'oui';
    d.append(boutons);
    // Les raccourcis clavier du tableur ne doivent pas agir derrière le message.
    d.addEventListener('keydown', (e) => e.stopPropagation());
    d.onclose = () => { d.remove(); ok(d.returnValue === 'oui'); };
    document.body.append(d);
    d.showModal();
  });

  const depart = window.travail();
  let nomFichier = location.pathname.includes('amortissement') ? 'Tableau d’amortissement' : 'Tableur';

  const telecharger = async () => {
    window.valider();
    window.travail(); // range la feuille courante avec les autres
    try {
      const { blob, notes } = await exporter(), a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nomFichier + '.xlsx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      if (notes.size) await message('Fichier Excel téléchargé', ['À savoir :'], notes, 'Fermer');
    } catch (e) {
      console.error(e);
      await message('Fichier Excel non téléchargé', ['Le fichier n’a pas pu être préparé. Le travail est toujours dans le tableur.'], null, 'Fermer');
    } finally { render(); }
  };

  const REFUS = {
    ancien: 'Ce fichier est au vieux format Excel (.xls) ou protégé par un mot de passe. L’ouvrir dans Excel ou LibreOffice, puis l’enregistrer au format .xlsx, sans mot de passe.',
    format: 'Ce n’est pas un fichier Excel .xlsx. Depuis un autre tableur, enregistrer ou télécharger d’abord le document au format Excel (.xlsx).',
    'trop lourd': 'Ce fichier est trop lourd pour le tableur du site.',
  };
  const ouvrir = async (fichier) => {
    window.valider();
    const enCours = window.travail() !== depart;
    let lu;
    try { lu = await importer(fichier); } catch (e) {
      if (!REFUS[e.message]) console.error(e);
      await message('Fichier non ouvert', [REFUS[e.message] || 'Ce fichier est abîmé ou illisible.', 'Rien n’a changé dans le tableur.'], null, 'Fermer');
      return;
    } finally { render(); }
    const textes = [];
    if (enCours) textes.push('Le travail actuel, sur toutes les feuilles, va être remplacé. Pour le garder, annuler puis le télécharger en Excel.');
    if (lu.notes.size) textes.push('Dans ce tableur, tout le fichier ne peut pas être repris :');
    if (textes.length && !(await message(`Ouvrir « ${fichier.name} » ?`, textes, lu.notes, 'Ouvrir', 'Annuler'))) return;
    undoS = []; redoS = []; selObj = null; sel = { a: { c: 0, r: 1 }, f: { c: 0, r: 1 } };
    window.reprendre({ SH: lu.SH, ai: lu.ai });
    nomFichier = fichier.name.replace(/\.xls[xm]$/i, '');
  };

  const choix = creer('input');
  choix.type = 'file';
  choix.accept = '.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  choix.hidden = true;
  choix.onchange = () => { const f = choix.files[0]; choix.value = ''; if (f) ouvrir(f); };
  const b1 = creer('button', 'Ouvrir un fichier'), b2 = creer('button', 'Télécharger en Excel'), zone = creer('div', '', b1, b2, choix);
  b1.type = b2.type = 'button';
  b1.onclick = () => choix.click();
  b2.onclick = telecharger;
  zone.className = 'excel';
  document.querySelector('.retour').append(zone);
}
