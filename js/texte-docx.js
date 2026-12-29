// Fichiers .docx du traitement de texte : window.TexteDocx.ecrire() et window.TexteDocx.lire(fichier).
// Tout se passe dans le navigateur : aucun fichier n'est envoyé sur Internet, aucune bibliothèque extérieure.
window.TexteDocx = (() => {
  const T = Texte, { CM, PT, ZW, STYLES, PUCES, NUMEROS } = T;
  const NS = 'http://schemas.openxmlformats.org/', W = NS + 'wordprocessingml/2006/main', R = NS + 'officeDocument/2006/relationships', M = NS + 'officeDocument/2006/math';
  const TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  const ENTETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const xml = (t) => String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tw = (px) => Math.round(px * 15); // pixels → vingtièmes de point
  const EMU = 9525;

  // ───────── Archive zip (même principe que js/excel.js)
  const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (o) => { let c = -1; for (const x of o) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const zipper = (fichiers) => {
    const corps = [], index = [];
    let pos = 0, taille = 0;
    for (const [nom, contenu] of fichiers) {
      const n = new TextEncoder().encode(nom), d = typeof contenu === 'string' ? new TextEncoder().encode(contenu) : contenu, somme = crc(d);
      const tete = (central) => {
        const v = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0;
        v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
        if (central) v.setUint16(4, 20, true);
        v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x800, true); v.setUint16(12 + o, 0x21, true);
        v.setUint32(14 + o, somme, true); v.setUint32(18 + o, d.length, true); v.setUint32(22 + o, d.length, true); v.setUint16(26 + o, n.length, true);
        if (central) v.setUint32(42, pos, true);
        return new Uint8Array(v.buffer);
      };
      index.push(tete(true), n);
      corps.push(tete(false), n, d);
      taille += 46 + n.length;
      pos += 30 + n.length + d.length;
    }
    const fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
    fin.setUint32(12, taille, true); fin.setUint32(16, pos, true);
    return new Blob([...corps, ...index, fin.buffer], { type: TYPE + 'document' });
  };
  const dezipper = (buffer) => {
    const v = new DataView(buffer), entrees = new Map();
    let p = buffer.byteLength - 22;
    while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--;
    if (p < 0) throw new Error('illisible');
    const n = v.getUint16(p + 10, true);
    p = v.getUint32(p + 16, true);
    for (let i = 0; i < n; i++) {
      const ln = v.getUint16(p + 28, true), nom = new TextDecoder().decode(new Uint8Array(buffer, p + 46, ln));
      entrees.set(nom.toLowerCase(), { methode: v.getUint16(p + 10, true), taille: v.getUint32(p + 20, true), debut: v.getUint32(p + 42, true) });
      p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    let total = 0;
    return async (nom) => {
      const e = entrees.get(nom.toLowerCase());
      if (!e) return null;
      const brut = new Uint8Array(buffer, e.debut + 30 + v.getUint16(e.debut + 26, true) + v.getUint16(e.debut + 28, true), e.taille);
      if (e.methode === 0) return brut;
      if (e.methode !== 8) throw new Error('illisible');
      const flux = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), bouts = [];
      for (;;) { const { done, value } = await flux.read(); if (done) break; total += value.length; if (total > 200e6) { flux.cancel(); throw new Error('trop lourd'); } bouts.push(value); }
      return new Uint8Array(await new Blob(bouts).arrayBuffer());
    };
  };

  // ═════════ Écrire ═════════
  const FLUO = { '#ffff00': 'yellow', '#00ff00': 'green', '#00ffff': 'cyan', '#ff00ff': 'magenta', '#0000ff': 'blue', '#ff0000': 'red', '#000080': 'darkBlue', '#008080': 'darkCyan', '#008000': 'darkGreen', '#800080': 'darkMagenta', '#800000': 'darkRed', '#808000': 'darkYellow', '#808080': 'darkGray', '#c0c0c0': 'lightGray', '#000000': 'black' };
  const rpr = (a) => `<w:rFonts w:ascii="${xml(a.police)}" w:hAnsi="${xml(a.police)}" w:cs="${xml(a.police)}"/>${a.gras ? '<w:b/>' : '<w:b w:val="0"/>'}${a.italique ? '<w:i/>' : '<w:i w:val="0"/>'}${a.barre ? '<w:strike/>' : ''}<w:color w:val="${a.couleur.slice(1).toUpperCase()}"/><w:sz w:val="${Math.round(a.taille * 2)}"/><w:szCs w:val="${Math.round(a.taille * 2)}"/>${FLUO[a.fond] ? `<w:highlight w:val="${FLUO[a.fond]}"/>` : ''}${a.souligne ? '<w:u w:val="single"/>' : ''}${a.fond && !FLUO[a.fond] ? `<w:shd w:val="clear" w:color="auto" w:fill="${a.fond.slice(1).toUpperCase()}"/>` : ''}${a.va ? `<w:vertAlign w:val="${a.va === 'super' ? 'superscript' : 'subscript'}"/>` : ''}`;
  const bord = (nom, s, cote, espace) => {
    const l = parseFloat(s[`border${cote}Width`]), st = s[`border${cote}Style`];
    if (!l || st === 'none' || st === 'hidden') return '';
    // L'épaisseur demandée est lue dans le style : le navigateur l'arrondit au pixel à l'affichage.
    return `<w:${nom} w:val="${{ double: 'double', dashed: 'dashed', dotted: 'dotted' }[st] || 'single'}" w:sz="${Math.max(2, Math.round(((s.pt?.[cote] || l / PT) * 8) / (st === 'double' ? 3 : 1)))}" w:space="${espace}" w:color="${(T.hexa(s[`border${cote}Color`]) || '#000000').slice(1).toUpperCase()}"/>`;
  };
  const lireBords = (e) => {
    const c = getComputedStyle(e), s = { pt: {} };
    for (const k of ['Top', 'Right', 'Bottom', 'Left']) { for (const x of ['Width', 'Style', 'Color']) s[`border${k}${x}`] = c[`border${k}${x}`]; const v = e.style[`border${k}Width`]; if (/pt$/.test(v)) s.pt[k] = parseFloat(v); }
    return s;
  };
  // Image de la page → octets ; une forme dessinée devient une image PNG, lisible par tous les logiciels.
  const octets = async (im) => {
    let d = im.dataset.f ? null : T.IMAGES[im.dataset.i].data;
    if (!d) {
      const [l, h] = T.taille(im), i = new Image(), c = document.createElement('canvas');
      i.src = 'data:image/svg+xml,' + encodeURIComponent(T.formeSvg(JSON.parse(im.dataset.f), l, h));
      await i.decode();
      c.width = Math.max(1, Math.round(l * 3)); c.height = Math.max(1, Math.round(h * 3));
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      d = c.toDataURL('image/png');
    }
    const m = /^data:image\/(png|jpeg|gif);base64,(.*)$/s.exec(d);
    return { ext: m[1], o: Uint8Array.from(atob(m[2]), (x) => x.charCodeAt(0)) };
  };

  const ecrire = async () => {
    const S = T.sections(), page = S[0].c, fichiers = [], rels = [], exts = new Set(), nums = [];
    const rel = (type, cible, ext) => { rels.push(`<Relationship Id="rId${rels.length + 1}" Type="${R}/${type}" Target="${xml(cible)}"${ext ? ' TargetMode="External"' : ''}/>`); return `rId${rels.length}`; };
    rel('styles', 'styles.xml'); rel('numbering', 'numbering.xml'); rel('settings', 'settings.xml');
    let nImages = 0;
    const media = new Map();

    const image = async (im) => {
      const cle = im.dataset.i || 'f' + ++nImages;
      let id = media.get(cle);
      if (!id) { const x = await octets(im), n = `image${media.size + 1}.${x.ext}`; exts.add(x.ext); fichiers.push(['word/media/' + n, x.o]); id = rel('image', 'media/' + n); media.set(cle, id); }
      const [l, h] = T.taille(im), no = ++nImages + 100, ext = `cx="${Math.round(l * EMU)}" cy="${Math.round(h * EMU)}"`;
      const props = `<wp:docPr id="${no}" name="${im.dataset.f ? 'Forme' : 'Image'} ${no}"${im.dataset.f ? ` descr="forme:${xml(im.dataset.f)}"` : ''}/><wp:cNvGraphicFramePr/>`;
      const g = `<a:graphic xmlns:a="${NS}drawingml/2006/main"><a:graphicData uri="${NS}drawingml/2006/picture"><pic:pic xmlns:pic="${NS}drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${no}" name="Image ${no}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${ext}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
      const hab = im.dataset.h;
      if (!hab) return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent ${ext}/>${props}${g}</wp:inline></w:drawing></w:r>`;
      const libre = hab === 'libre', p = im.closest('p'), a = T.placeDe(im), b = T.placeDe(p), cote = !libre && !im.style.marginLeft && !im.style.marginRight, x = a.x - b.x + parseFloat(getComputedStyle(p).marginLeft), y = libre || im.style.marginTop ? a.y - b.y : 0, seule = hab === 'gauche' && im.style.marginRight;
      return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="115200" distR="115200" simplePos="0" relativeHeight="${1000 + no}" behindDoc="${im.dataset.r ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column">${!cote ? `<wp:posOffset>${Math.round(x * EMU)}</wp:posOffset>` : `<wp:align>${hab === 'droite' ? 'right' : 'left'}</wp:align>`}</wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>${Math.round(y * EMU)}</wp:posOffset></wp:positionV><wp:extent ${ext}/>${libre ? '<wp:wrapNone/>' : seule ? '<wp:wrapTopAndBottom/>' : '<wp:wrapSquare wrapText="bothSides"/>'}${props}${g}</wp:anchor></w:drawing></w:r>`;
    };
    const texte = (t, a) => t.replaceAll(ZW, '').split(/(\t|\n)/).filter(Boolean).map((x) => `<w:r><w:rPr>${rpr(a)}</w:rPr>${x === '\t' ? '<w:tab/>' : x === '\n' ? '<w:br/>' : `<w:t xml:space="preserve">${xml(x)}</w:t>`}</w:r>`).join('');
    const contenu = async (n) => {
      let s = '';
      const l = [...n.childNodes];
      for (const x of l) {
        if (x.nodeType === 3) { let t = x.data; if (n.nodeName === 'P' && x === n.lastChild && t.endsWith('\n')) t = t.slice(0, -1); s += texte(t, T.allure(x)); } else if (x.nodeName === 'BR') { const p = x.closest('p'); let q = x; while (q !== p && !q.nextSibling) q = q.parentNode; if (q !== p) s += '<w:r><w:br/></w:r>'; } else if (x.nodeName === 'IMG') s += await image(x);
        else if (x.classList?.contains('eq')) { const a = T.allure(x); s += Equations.omml(x.dataset.e, `<w:color w:val="${a.couleur.slice(1)}"/><w:sz w:val="${Math.round(a.taille * 2)}"/>`); } else if (x.nodeName === 'A' && x.getAttribute('href')) s += `<w:hyperlink r:id="${rel('hyperlink', x.getAttribute('href').replace(/[\s<>"{}|\\^`]/g, encodeURIComponent), true)}">${await contenu(x)}</w:hyperlink>`;
        else s += await contenu(x);
      }
      return s;
    };
    let liste = {}; // listes numérotées en cours dans le bloc
    const para = async (p, avant, sect = '') => {
      const c = getComputedStyle(p), l = p.dataset.l, n = +p.dataset.n || 0, s = p.dataset.s || '';
      let num = '';
      if (!l) liste = {}; else {
        const cle = NUMEROS[l] ? l : 'puce-' + l;
        if (PUCES[l]) { if (!nums.some((x) => x.cle === cle)) nums.push({ cle, l }); num = nums.findIndex((x) => x.cle === cle) + 1; } else {
          // Même règle qu'à l'écran : une liste s'arrête au premier paragraphe ordinaire.
          if (p.dataset.m === T.marque(l, 1) || !liste[n] || liste[n].l !== l) { nums.push({ l, n }); liste[n] = { l, num: nums.length }; }
          for (const k of Object.keys(liste)) if (+k > n) delete liste[k];
          num = liste[n].num;
        }
      }
      const b = lireBords(p), lat = (cote) => (parseFloat(b[`border${cote}Width`]) ? 4 : 1);
      const bords = bord('top', b, 'Top', 1) + bord('left', b, 'Left', lat('Left')) + bord('bottom', b, 'Bottom', 1) + bord('right', b, 'Right', lat('Right')) + (bord('between', b, 'Bottom', 1) || bord('between', b, 'Top', 1));
      const fond = T.hexa(c.backgroundColor), ptBas = (e) => (e?.nodeName === 'P' ? parseFloat(getComputedStyle(e).marginBottom) : 0);
      const mt = p.style.marginTop ? parseFloat(p.style.marginTop) * PT : (STYLES[s]?.avant || 0) * PT;
      const lh = p.style.lineHeight, ligne = /pt$/.test(lh) ? ` w:line="${Math.round(parseFloat(lh) * 20)}" w:lineRule="exact"` : ` w:line="${lh ? Math.round((parseFloat(lh) / 1.22) * 240) : 240}" w:lineRule="auto"`;
      const gauche = tw(parseFloat(c.marginLeft)) + (l ? 720 * (n + 1) : 0), prem = l ? -357 : tw(parseFloat(c.textIndent));
      const al = { center: 'center', right: 'right', justify: 'both' }[c.textAlign] || 'left';
      const taquets = p.dataset.t ? `<w:tabs>${p.dataset.t.split(' ').map((t) => /^([lcrd])(\d+)(.?)$/.exec(t)).filter(Boolean).sort((a, b) => a[2] - b[2]).map((t) => `<w:tab w:val="${{ l: 'left', c: 'center', r: 'right', d: 'decimal' }[t[1]]}"${t[3] ? ` w:leader="${{ '.': 'dot', '-': 'hyphen', _: 'underscore' }[t[3]]}"` : ''} w:pos="${t[2]}"/>`).join('')}</w:tabs>` : '';
      return `<w:p><w:pPr>${s ? `<w:pStyle w:val="${s}"/>` : ''}<w:keepLines/>${p.hasAttribute('data-sp') || p.matches('table[data-sp]>tbody>tr:first-child>td:first-child>p:first-child') ? '<w:pageBreakBefore/>' : ''}<w:widowControl w:val="0"/>${num ? `<w:numPr><w:ilvl w:val="${n}"/><w:numId w:val="${num}"/></w:numPr>` : ''}${bords ? `<w:pBdr>${bords}</w:pBdr>` : ''}${fond ? `<w:shd w:val="clear" w:color="auto" w:fill="${fond.slice(1).toUpperCase()}"/>` : ''}${taquets}<w:spacing w:before="${tw(Math.max(0, mt - ptBas(avant)))}" w:after="${tw(parseFloat(c.marginBottom))}"${ligne}/><w:ind w:left="${gauche}" w:right="${tw(p.style.marginRight ? parseFloat(p.style.marginRight) * CM : 0)}" ${prem < 0 ? `w:hanging="${-prem}"` : `w:firstLine="${prem}"`}/><w:jc w:val="${al}"/><w:rPr>${rpr(T.allure(p.querySelector('span:not(.eq):last-of-type') && T.vide(p) ? p.querySelector('span') : p))}</w:rPr>${sect}</w:pPr>${await contenu(p)}</w:p>`;
    };
    const paragraphes = async (bloc) => { liste = {}; let s = ''; for (const p of bloc.children) { if (p.nodeName === 'P') s += await para(p, p.previousElementSibling); else if (p.nodeName === 'TABLE') { liste = {}; s += await tableau(p); liste = {}; } } return s; };
    const tableau = async (t) => {
      const g = T.grille(t), l = [...t.querySelector('colgroup').children].map((c) => tw(parseFloat(c.style.width)));
      const total = l.reduce((a, b) => a + b, 0), ml = t.style.marginLeft, retrait = ml === 'auto' ? 0 : tw(parseFloat(ml) || 0), hab = t.dataset.h;
      const flotte = hab ? `<w:tblpPr w:leftFromText="181" w:rightFromText="181" w:vertAnchor="text" w:horzAnchor="text" ${hab === 'droite' && !parseFloat(t.style.marginRight) ? 'w:tblpXSpec="right"' : `w:tblpX="${(hab === 'droite' ? tw(T.placeDans(t.parentNode) - parseFloat(t.style.marginRight)) - total : retrait) || 1}"`} w:tblpY="1"/>` : '';
      let s = `<w:tbl><w:tblPr>${flotte}<w:tblW w:w="${total}" w:type="dxa"/>${ml === 'auto' ? `<w:jc w:val="${t.style.marginRight === 'auto' ? 'center' : 'right'}"/>` : ''}<w:tblInd w:w="${hab ? 0 : retrait}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="108" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${l.map((x) => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>`;
      for (let r = 0; r < g.length; r++) {
        const ht = parseFloat(t.rows[r].style.height);
        s += `<w:tr><w:trPr>${t.rows[r].dataset.k ? '<w:cantSplit/>' : ''}${ht ? `<w:trHeight w:val="${tw(ht)}" w:hRule="atLeast"/>` : ''}</w:trPr>`;
        for (let c = 0; c < g[r].length;) {
          const x = g[r][c], debut = r === 0 || g[r - 1][c] !== x, st = getComputedStyle(x), b = lireBords(x), fond = T.hexa(st.backgroundColor);
          s += `<w:tc><w:tcPr><w:tcW w:w="${l.slice(c, c + x.colSpan).reduce((a, v) => a + v, 0)}" w:type="dxa"/>${x.colSpan > 1 ? `<w:gridSpan w:val="${x.colSpan}"/>` : ''}${x.rowSpan > 1 ? (debut ? '<w:vMerge w:val="restart"/>' : '<w:vMerge/>') : ''}<w:tcBorders>${bord('top', b, 'Top', 0)}${bord('left', b, 'Left', 0)}${bord('bottom', b, 'Bottom', 0)}${bord('right', b, 'Right', 0)}</w:tcBorders>${fond ? `<w:shd w:val="clear" w:color="auto" w:fill="${fond.slice(1).toUpperCase()}"/>` : ''}${x.style.padding || x.style.paddingLeft ? `<w:tcMar>${[['top', 'Top'], ['left', 'Left'], ['bottom', 'Bottom'], ['right', 'Right']].map(([n, k]) => `<w:${n} w:w="${tw(parseFloat(x.style['padding' + k]) || 0)}" w:type="dxa"/>`).join('')}</w:tcMar>` : ''}${st.verticalAlign === 'middle' ? '<w:vAlign w:val="center"/>' : st.verticalAlign === 'bottom' ? '<w:vAlign w:val="bottom"/>' : ''}</w:tcPr>${debut ? await paragraphes(x) : '<w:p/>'}</w:tc>`;
          c += x.colSpan;
        }
        s += '</w:tr>';
      }
      return s + '</w:tbl>';
    };

    // En-tête et pied de page
    const base = { police: 'Calibri', taille: 11, couleur: '#595959' }, champ = (c) => `<w:r><w:rPr>${rpr(base)}</w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr>${rpr(base)}</w:rPr><w:instrText xml:space="preserve"> ${c} </w:instrText></w:r><w:r><w:rPr>${rpr(base)}</w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr>${rpr(base)}</w:rPr><w:t>1</w:t></w:r><w:r><w:rPr>${rpr(base)}</w:rPr><w:fldChar w:fldCharType="end"/></w:r>`;
    const parties = [], proprietes = S.map(({ c: page }, k) => {
    const d = T.dims(page), numero = k ? JSON.parse(S[k].b.dataset.sec).np : page.np;
    let refs = '';
    for (const [e, nom, balise, avant] of [[page.tete, 'header', 'hdr', S[k - 1]?.c.tete], [page.pied, 'footer', 'ftr', S[k - 1]?.c.pied]]) {
      // Sans mention, une section garde l'en-tête de la précédente.
      if (k ? JSON.stringify(e) === JSON.stringify(avant) : !e.t && !e.n) continue;
      const no = parties.length + 1;
      const num = e.n === 'n' ? champ('PAGE') : e.n === 'nt' ? texte('Page ', base) + champ('PAGE') + texte(' sur ', base) + champ('NUMPAGES') : '';
      fichiers.push([`word/${nom}${no}.xml`, `${ENTETE}<w:${balise} xmlns:w="${W}" xmlns:r="${R}"><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="${e.a}"/></w:pPr>${texte(e.t + (e.t && num ? T.separateur(e.t) : ''), base)}${num}</w:p></w:${balise}>`]);
      parties.push([`/word/${nom}${no}.xml`, TYPE + nom + '+xml']);
      refs += `<w:${nom}Reference w:type="default" r:id="${rel(nom, `${nom}${no}.xml`)}"/>`;
    }
    let cadre = '';
    if (page.cadre) {
      const [e, st, c] = page.cadre.split(' '), sz = Math.round((parseFloat(e) * 8) / (st === 'double' ? 3 : 1));
      cadre = `<w:pgBorders w:offsetFrom="page">${['top', 'left', 'bottom', 'right'].map((k) => `<w:${k} w:val="${st === 'double' ? 'double' : 'single'}" w:sz="${sz}" w:space="24" w:color="${c.slice(1).toUpperCase()}"/>`).join('')}</w:pgBorders>`;
    }
    return `<w:sectPr>${refs}<w:pgSz w:w="${page.o === 'p' ? 11906 : 16838}" w:h="${page.o === 'p' ? 16838 : 11906}"${page.o === 'l' ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${tw(d.mh)}" w:right="${tw(d.md)}" w:bottom="${tw(d.mb)}" w:left="${tw(d.mg)}" w:header="708" w:footer="708" w:gutter="0"/>${cadre}${numero ? `<w:pgNumType w:start="${numero}"/>` : ''}</w:sectPr>`;
    });
    const sect = proprietes[S.length - 1];
    let corps = '', k = 0;
    for (const b of [...T.doc.children]) {
      if (S[k + 1]?.b === b) k++;
      if (b.nodeName === 'TABLE') { liste = {}; corps += await tableau(b); } else corps += await para(b, b.previousElementSibling, S[k + 1] && S[k + 1].b === b.nextElementSibling ? proprietes[k] : '');
    }
    fichiers.unshift(['word/document.xml', `${ENTETE}<w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:m="${M}" xmlns:wp="${NS}drawingml/2006/wordprocessingDrawing"><w:body>${corps}${sect}</w:body></w:document>`]);

    const vrai = (v) => ({ police: v.police, taille: v.taille, couleur: v.couleur, gras: v.gras, italique: v.italique });
    const noms = { titre: 'Title', soustitre: 'Subtitle', titre1: 'heading 1', titre2: 'heading 2' };
    fichiers.push(['word/styles.xml', `${ENTETE}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`
      + Object.entries(STYLES).filter(([k]) => k).map(([k, v]) => `<w:style w:type="paragraph" w:styleId="${k}"><w:name w:val="${noms[k]}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="${(v.avant || 0) * 20}" w:after="${(v.apres || 0) * 20}"/>${v.niveau != null ? `<w:outlineLvl w:val="${v.niveau}"/>` : ''}</w:pPr><w:rPr>${rpr(vrai(v))}</w:rPr></w:style>`).join('') + '</w:styles>']);
    // Une définition par sorte de liste, puis une numérotation par liste pour repartir de 1.
    const sortes = [...Object.keys(PUCES), ...Object.keys(NUMEROS)];
    const niveau = (l, i) => { const f = { num: ['decimal', `%${i + 1}.`], parenthese: ['decimal', `%${i + 1})`], lettre: ['lowerLetter', `%${i + 1})`], majuscule: ['upperLetter', `%${i + 1}.`], romain: ['upperRoman', `%${i + 1}.`] }[l] || ['bullet', PUCES[l]]; return `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${f[0]}"/><w:lvlText w:val="${f[1]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (i + 1)}" w:hanging="357"/></w:pPr>${l === 'coche' || l === 'fleche' ? '<w:rPr><w:rFonts w:ascii="Segoe UI Symbol" w:hAnsi="Segoe UI Symbol" w:hint="default"/></w:rPr>' : ''}</w:lvl>`; };
    fichiers.push(['word/numbering.xml', `${ENTETE}<w:numbering xmlns:w="${W}">${sortes.map((l, k) => `<w:abstractNum w:abstractNumId="${k}"><w:multiLevelType w:val="hybridMultilevel"/>${Array.from({ length: 6 }, (_, i) => niveau(l, i)).join('')}</w:abstractNum>`).join('')}${nums.map((x, i) => `<w:num w:numId="${i + 1}"><w:abstractNumId w:val="${sortes.indexOf(x.l)}"/>${NUMEROS[x.l] ? `<w:lvlOverride w:ilvl="${x.n}"><w:startOverride w:val="1"/></w:lvlOverride>` : ''}</w:num>`).join('')}</w:numbering>`]);
    fichiers.push(['word/settings.xml', `${ENTETE}<w:settings xmlns:w="${W}"><w:defaultTabStop w:val="709"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`]);
    fichiers.push(['word/_rels/document.xml.rels', `${ENTETE}<Relationships xmlns="${NS}package/2006/relationships">${rels.join('')}</Relationships>`]);
    fichiers.unshift(['_rels/.rels', `${ENTETE}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`]);
    fichiers.unshift(['[Content_Types].xml', `${ENTETE}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...exts].map((e) => `<Default Extension="${e}" ContentType="image/${e}"/>`).join('')}<Override PartName="/word/document.xml" ContentType="${TYPE}document.main+xml"/>${['styles', 'numbering', 'settings'].map((p) => `<Override PartName="/word/${p}.xml" ContentType="${TYPE}${p}+xml"/>`).join('')}${parties.map(([p, t]) => `<Override PartName="${p}" ContentType="${t}"/>`).join('')}</Types>`]);
    return zipper(fichiers);
  };

  // ═════════ Lire ═════════
  const lire = async (buffer) => {
    const entree = dezipper(buffer), notes = new Set();
    const lireXml = async (nom) => { const o = await entree(nom); if (!o) return null; const x = new DOMParser().parseFromString(new TextDecoder().decode(o), 'application/xml'); if (x.querySelector('parsererror')) throw new Error('illisible'); return x.documentElement; };
    const relations = async (nom) => { const i = nom.lastIndexOf('/'), dossier = nom.slice(0, i + 1), x = await lireXml(`${dossier}_rels/${nom.slice(i + 1)}.rels`), m = {}; if (x) for (const r of x.children) { let c = r.getAttribute('Target'); if (r.getAttribute('TargetMode') !== 'External') { c = c.startsWith('/') ? c.slice(1) : dossier + c; const p = []; for (const b of c.split('/')) if (b === '..') p.pop(); else if (b !== '.') p.push(b); c = p.join('/'); } m[r.getAttribute('Id')] = { cible: c, type: r.getAttribute('Type').split('/').pop() }; } return m; };
    const principal = Object.values(await relations('/').catch(() => ({}))).find((r) => r.type === 'officeDocument')?.cible.replace(/^\//, '') || 'word/document.xml';
    const racine = await lireXml(principal);
    if (!racine) throw new Error('illisible');
    const rels = await relations(principal), partie = async (type) => { const r = Object.values(rels).find((x) => x.type === type); return r ? lireXml(r.cible) : null; };
    const [xStyles, xNum, xTheme] = await Promise.all(['styles', 'numbering', 'theme'].map(partie));

    const enfants = (n, nom) => (n ? [...n.children].filter((c) => c.localName === nom) : []), enfant = (n, ...ch) => { for (const c of ch) n = enfants(n, c)[0]; return n; };
    const at = (n, a) => (n ? n.getAttributeNS(W, a) ?? n.getAttribute('w:' + a) : null), val = (n, ...ch) => at(enfant(n, ...ch), 'val');
    const oui = (n, nom) => { const e = enfant(n, nom); return e ? !['0', 'false', 'none', 'off'].includes(at(e, 'val')) : undefined; };
    const coul = (v) => (/^[\da-f]{6}$/i.test(v || '') ? '#' + v.toLowerCase() : v === 'auto' ? '' : undefined);
    const theme = {};
    if (xTheme) for (const k of ['major', 'minor']) theme[k] = xTheme.getElementsByTagNameNS('*', k + 'Font')[0]?.getElementsByTagNameNS('*', 'latin')[0]?.getAttribute('typeface');

    // Mise en forme : seules les propriétés présentes sont renvoyées, pour les empiler ensuite.
    const lireR = (n) => {
      const a = {};
      if (!n) return a;
      const f = enfant(n, 'rFonts');
      if (f) { const t = at(f, 'asciiTheme'); const p = t ? theme[t.startsWith('major') ? 'major' : 'minor'] : at(f, 'ascii') || at(f, 'hAnsi'); if (p) a.police = p; }
      for (const [k, b] of [['gras', 'b'], ['italique', 'i'], ['barre', 'strike'], ['cache', 'vanish'], ['maj', 'caps'], ['pmaj', 'smallCaps']]) { const v = oui(n, b); if (v !== undefined) a[k] = v; }
      const u = val(n, 'u'); if (u) a.souligne = u !== 'none';
      const s = val(n, 'sz'); if (s) a.taille = +s / 2;
      const c = coul(val(n, 'color')); if (c !== undefined) a.couleur = c || 'auto';
      const h = val(n, 'highlight'); if (h) a.fond = Object.keys(FLUO).find((k) => FLUO[k] === h) || ''; else { const x = coul(at(enfant(n, 'shd'), 'fill')); if (x !== undefined) a.fond = x; }
      const v = val(n, 'vertAlign'); if (v) a.va = { superscript: 'super', subscript: 'sub' }[v] || '';
      return a;
    };
    const lireBord = (b) => { if (!b) return undefined; const v = at(b, 'val'); if (!v || v === 'nil' || v === 'none') return ''; const st = /double|triple/i.test(v) ? 'double' : /dash/i.test(v) ? 'dashed' : v === 'dotted' ? 'dotted' : 'solid'; return `${((+at(b, 'sz') || 4) / 8) * (st === 'double' ? 3 : 1)}pt ${st} ${coul(at(b, 'color')) || '#000000'}`; };
    const lireP = (n) => {
      const a = {};
      if (!n) return a;
      const jc = val(n, 'jc'); if (jc) a.al = { center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify' }[jc] || '';
      const s = enfant(n, 'spacing');
      if (s) { for (const [k, x] of [['avant', 'before'], ['apres', 'after']]) if (at(s, x) !== null) a[k] = +at(s, x) / 20; for (const [k, x] of [['avant', 'beforeAutospacing'], ['apres', 'afterAutospacing']]) if (at(s, x) !== null) a['auto' + k] = ['1', 'true', 'on'].includes(at(s, x)); if (at(s, 'line') !== null) a.ligne = [+at(s, 'line'), at(s, 'lineRule') || 'auto']; }
      const i = enfant(n, 'ind');
      if (i) { const g = at(i, 'left') ?? at(i, 'start'); if (g !== null) a.gauche = +g / 20; const d = at(i, 'right') ?? at(i, 'end'); if (d !== null) a.droite = +d / 20; if (at(i, 'hanging') !== null) a.prem = -at(i, 'hanging') / 20; else if (at(i, 'firstLine') !== null) a.prem = +at(i, 'firstLine') / 20; }
      const num = enfant(n, 'numPr'); if (num) { if (val(num, 'numId') !== null) a.num = val(num, 'numId'); if (val(num, 'ilvl') !== null) a.niv = +val(num, 'ilvl'); }
      const f = coul(at(enfant(n, 'shd'), 'fill')); if (f !== undefined) a.fond = f;
      const b = enfant(n, 'pBdr'); if (b) { a.bords = {}; for (const [k, c] of [['top', 'borderTop'], ['bottom', 'borderBottom'], ['left', 'borderLeft'], ['right', 'borderRight']]) { const v = lireBord(enfant(b, k)); if (v) a.bords[c] = v; } }
      const cx = oui(n, 'contextualSpacing'); if (cx !== undefined) a.serre = cx;
      const sp = oui(n, 'pageBreakBefore'); if (sp !== undefined) a.sp = sp;
      const tabs = enfants(enfant(n, 'tabs'), 'tab');
      if (tabs.length) a.taquets = Object.fromEntries(tabs.map((t) => [Math.round(+at(t, 'pos')), { type: { clear: '', bar: '', center: 'c', right: 'r', end: 'r', decimal: 'd' }[at(t, 'val')] ?? 'l', suite: { dot: '.', middleDot: '.', hyphen: '-', underscore: '_', heavy: '_' }[at(t, 'leader')] || '' }]));
      return a;
    };
    const cumul = (...l) => { const o = Object.assign({}, ...l); if (o.taquets) o.taquets = Object.assign({}, ...l.map((x) => x.taquets)); return o; }; // les taquets s'ajoutent d'un niveau à l'autre
    const styles = {};
    let defautP = '';
    for (const s of enfants(xStyles, 'style')) { const id = at(s, 'styleId'); styles[id] = s; if (at(s, 'type') === 'paragraph' && at(s, 'default') === '1') defautP = id; }
    const dd = enfant(xStyles, 'docDefaults'), base = { r: { police: 'Times New Roman', taille: 10, couleur: 'auto', ...lireR(enfant(dd, 'rPrDefault', 'rPr')) }, p: lireP(enfant(dd, 'pPrDefault', 'pPr')) }, cache = {};
    const style = (id, vus = []) => { if (!id || !styles[id] || vus.includes(id)) return { r: {}, p: {} }; if (cache[id]) return cache[id]; const s = styles[id], b = style(val(s, 'basedOn'), [...vus, id]); return (cache[id] = { r: { ...b.r, ...lireR(enfant(s, 'rPr')) }, p: cumul(b.p, lireP(enfant(s, 'pPr'))) }); };
    const connu = (id) => { if (STYLES[id]) return id; const n = (val(styles[id], 'name') || '').toLowerCase(); return { title: 'titre', titre: 'titre', subtitle: 'soustitre', 'heading 1': 'titre1', 'heading 2': 'titre2' }[n] || ''; };

    // Listes
    const listes = {};
    if (xNum) {
      const abs = {};
      for (const a of enfants(xNum, 'abstractNum')) abs[at(a, 'abstractNumId')] = a;
      for (const n of enfants(xNum, 'num')) { const l = {}; for (const v of enfants(abs[val(n, 'abstractNumId')], 'lvl')) l[at(v, 'ilvl')] = { f: val(v, 'numFmt'), t: val(v, 'lvlText') || '', debut: +(val(v, 'start') || 1), p: lireP(enfant(v, 'pPr')) }; listes[at(n, 'numId')] = l; }
    }
    const sorte = (v) => {
      if (v.f === 'bullet') return { '–': 'tiret', '-': 'tiret', '—': 'tiret', '✓': 'coche', '\uf0fc': 'coche', '➢': 'fleche', '\uf0d8': 'fleche', '▪': 'carre', '\uf0a7': 'carre' }[v.t] || 'puce';
      if ((v.t.match(/%/g) || []).length > 1) notes.add('Les numéros du type « 1.1 » : seul le dernier nombre est gardé.');
      if (v.debut !== 1) notes.add('Les listes qui ne commencent pas à 1.');
      if (v.f === 'decimal') return v.t.endsWith(')') ? 'parenthese' : 'num';
      return { lowerLetter: 'lettre', upperLetter: 'majuscule', upperRoman: 'romain', lowerRoman: 'romain' }[v.f] || 'num';
    };

    const css = (a, b) => { // ce qui change de b vers a
      const l = [], t = a.va ? 0.65 : 1;
      if (a.police !== b.police) l.push(`font-family:${T.pile(a.police)}`);
      if (a.taille !== b.taille || a.va) l.push(`font-size:${a.taille * t}pt`);
      if (!!a.gras !== !!b.gras) l.push(`font-weight:${a.gras ? 700 : 400}`);
      if (!!a.italique !== !!b.italique) l.push(`font-style:${a.italique ? 'italic' : 'normal'}`);
      if (a.couleur !== b.couleur) l.push(`color:${a.couleur}`);
      return l.join(';');
    };
    const cssPlus = (a) => [a.souligne || a.barre ? `text-decoration:${a.souligne ? 'underline ' : ''}${a.barre ? 'line-through' : ''}` : '', a.fond ? `background-color:${a.fond}` : '', a.va ? `vertical-align:${a.va}` : ''].filter(Boolean).join(';');

    // Image rognée : seule la partie visible est gardée.
    const rogner = async (f, [g, h, d, b]) => {
      const url = URL.createObjectURL(f), im = new Image();
      im.src = url;
      try {
        await im.decode();
        const L = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(L * (1 - g - d))); c.height = Math.max(1, Math.round(H * (1 - h - b)));
        c.getContext('2d').drawImage(im, -g * L, -h * H, L, H);
        const type = f.type === 'image/jpeg' && Math.min(g, h, d, b) >= 0 ? f.type : 'image/png';
        return new File([await new Promise((ok) => { c.toBlob(ok, type, 0.92); })], 'image', { type });
      } finally { URL.revokeObjectURL(url); }
    };
    const image = async (dessin) => {
      const cadre = [...dessin.children].find((c) => c.localName === 'inline' || c.localName === 'anchor'), blip = dessin.getElementsByTagNameNS('*', 'blip')[0];
      const id = blip && (blip.getAttributeNS(R, 'embed') || blip.getAttribute('r:embed')), r = rels[id];
      if (!cadre || !r) { notes.add(dessin.getElementsByTagNameNS('*', 'chart').length ? 'Les graphiques.' : 'Des dessins (formes, zones de texte dessinées, SmartArt).'); return null; }
      const ext = r.cible.split('.').pop().toLowerCase(), type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' }[ext], o = await entree(r.cible);
      const im = document.createElement('img'), e = enfant(cadre, 'extent'), l = +e.getAttribute('cx') / EMU, h = +e.getAttribute('cy') / EMU, descr = enfant(cadre, 'docPr')?.getAttribute('descr') || '';
      im.alt = '';
      let f = null;
      if (descr.startsWith('forme:')) try { const x = JSON.parse(descr.slice(6)), c = (v) => (/^#[\da-f]{6}$/i.test(v) ? v : ''); f = { t: String(x.t), f: c(x.f), c: c(x.c), e: Math.min(20, Math.max(0.5, +x.e || 1)) }; } catch (err) {}
      if (f) im.dataset.f = JSON.stringify(f); else {
        if (!type || !o) { notes.add('Une image dans un format que le navigateur ne lit pas.'); return null; }
        const rogne = [...dessin.getElementsByTagNameNS('*', 'srcRect')].find((x) => x.attributes.length), bords = ['l', 't', 'r', 'b'].map((k) => (+rogne?.getAttribute(k) || 0) / 1e5);
        try { let f = new File([o], 'image', { type }); if (bords.some((x) => Math.abs(x) > 0.0005)) f = await rogner(f, bords); im.dataset.i = T.nouvelleImage((await T.preparerImage(f)).data); } catch (err) { notes.add('Une image abîmée ou illisible.'); return null; }
      }
      im.style.width = l + 'px'; im.style.height = h + 'px';
      if (cadre.localName === 'anchor') {
        // Position demandée : elle est posée une fois le document dans la page (ancrer, dans texte-editeur.js).
        const H = enfant(cadre, 'positionH'), V = enfant(cadre, 'positionV'), w = [...cadre.children].find((x) => x.localName.startsWith('wrap')), lu = (n, k) => enfant(n, k)?.textContent.trim() || null;
        const wrap = !w || w.localName === 'wrapNone' ? 'aucun' : w.localName === 'wrapTopAndBottom' ? 'haut' : w.getAttribute('wrapText') || 'bothSides';
        im.dataset.h = 'libre';
        if (wrap === 'aucun' && ['1', 'true'].includes(cadre.getAttribute('behindDoc'))) im.dataset.r = '1';
        im.dataset.a = JSON.stringify({ w: wrap, h: H?.getAttribute('relativeFrom') || 'column', ha: lu(H, 'align'), x: (+lu(H, 'posOffset') || 0) / EMU, v: V?.getAttribute('relativeFrom') || 'paragraph', va: lu(V, 'align'), y: (+lu(V, 'posOffset') || 0) / EMU });
      }
      return im;
    };

    // Contenu d'un paragraphe : une liste de morceaux ; 'saut' = saut de page.
    const morceaux = async (n, ctx, l = []) => {
      for (const x of n.children) {
        switch (x.localName) {
          case 'r': {
            const rs = val(x, 'rPr', 'rStyle'), a = { ...ctx.r, ...style(rs).r, ...lireR(enfant(x, 'rPr')) };
            if (a.cache) { notes.add('Le texte masqué.'); break; }
            for (const y of x.children) {
              let t = null;
              switch (y.localName) {
                case 't': t = y.textContent; break;
                case 'tab': case 'ptab': t = '\t'; break;
                case 'noBreakHyphen': t = '\u2011'; break;
                case 'softHyphen': t = '\u00ad'; break;
                case 'cr': l.push('br'); break;
                case 'br': l.push(at(y, 'type') === 'page' ? 'saut' : 'br'); break;
                case 'sym': { const c = parseInt(at(y, 'char'), 16); t = { 0xf0b7: '•', 0xf0fc: '✓', 0xf0e0: '→', 0xf0f0: '⇒', 0xf0a8: '☐', 0xf028: '☎', 0xf02a: '✉' }[c] || '□'; if (t === '□') notes.add('Certains symboles, remplacés par □.'); break; }
                case 'drawing': { const im = await image(y); if (im) l.push(im); await zoneTexte(y, ctx); break; }
                case 'AlternateContent': { const c = enfant(y, 'Choice') || enfant(y, 'Fallback'); for (const z of c?.children || []) if (z.localName === 'drawing') { const im = await image(z); if (im) l.push(im); await zoneTexte(z, ctx); } break; }
                case 'pict': case 'object': notes.add('Des objets ou dessins d’un ancien format.'); await zoneTexte(y, ctx); break;
                case 'fldChar': { const c = at(y, 'fldCharType'); if (c === 'begin') ctx.champ++; if (c === 'separate') ctx.champ--; if (c === 'end') { if (ctx.sep) ctx.sep--; else if (ctx.champ) ctx.champ--; } if (c === 'separate') ctx.sep = (ctx.sep || 0) + 1; break; }
                case 'footnoteReference': case 'endnoteReference': notes.add('Les notes de bas de page.'); break;
                case 'commentReference': notes.add('Les commentaires.'); break;
                default:
              }
              if (t && !ctx.champ) { if (a.maj) t = t.toUpperCase(); if (a.pmaj) notes.add('Les petites majuscules.'); l.push({ t, a, u: ctx.lien }); }
            }
            break;
          }
          case 'hyperlink': { const id = x.getAttributeNS(R, 'id') || x.getAttribute('r:id'), u = rels[id]?.cible; await morceaux(x, Object.assign(Object.create(ctx), { lien: /^(https?|mailto):/i.test(u || '') ? u : null }), l); break; }
          case 'oMath': case 'oMathPara': { const t = Equations.depuisOmml(x, () => notes.add('Certaines équations, simplifiées : à vérifier.')).trim(); if (t) { const e = T.creerEq(t), k = val(x.getElementsByTagNameNS(W, 'rPr')[0], 'sz'); if (k && +k / 2 !== ctx.r.taille) e.style.fontSize = +k / 2 + 'pt'; const c = coul(val(x.getElementsByTagNameNS(W, 'rPr')[0], 'color')); if (c && c !== ctx.r.couleur) e.style.color = c; l.push(e); } break; }
          case 'ins': case 'smartTag': case 'fldSimple': case 'moveTo': case 'bdo': case 'dir': if (x.localName === 'ins') notes.add('Le suivi des modifications : le texte est repris comme si tout était accepté.'); await morceaux(x, ctx, l); break;
          case 'del': case 'moveFrom': notes.add('Le suivi des modifications : le texte est repris comme si tout était accepté.'); break;
          case 'sdt': await morceaux(enfant(x, 'sdtContent') || x, ctx, l); break;
          default:
        }
      }
      return l;
    };
    const enAttente = []; // textes des zones de texte, replacés après le paragraphe
    const zoneTexte = async (n) => { const z = n.getElementsByTagNameNS(W, 'txbxContent')[0]; if (!z) return; notes.add('Les zones de texte : leur texte est replacé dans la page, après le paragraphe.'); enAttente.push(...(await blocs(z, true))); };

    let sautAvant = false;
    const compteurs = {}; // numérotations déjà commencées
    let dernier = null;
    const para = async (n) => {
      const pp = enfant(n, 'pPr'), id = val(pp, 'pStyle') || defautP, s = connu(id), st = style(id);
      const numStyle = st.p.num, direct = lireP(pp), num = direct.num ?? numStyle, niv = direct.niv ?? st.p.niv ?? 0, lv = num && num !== '0' ? listes[num]?.[niv] : null;
      const P = cumul(base.p, styleTab.p, st.p, lv ? lv.p : {}, direct), S = STYLES[s];
      if (P.autoavant) P.avant = 14; if (P.autoapres) P.apres = 14; // espaces « automatiques »
      // Équation seule sur sa ligne : centrée, sauf indication contraire.
      const eqs = [...n.children].filter((x) => x.localName === 'oMathPara');
      if (eqs.length && !enfants(n, 'r').some((x) => enfant(x, 't'))) { const j = [...eqs[0].getElementsByTagNameNS('*', 'jc')].find((x) => x.parentNode.localName === 'oMathParaPr'); P.al = { left: '', right: 'right' }[j?.getAttributeNS(M, 'val')] ?? 'center'; }
      // Couleur « automatique » : blanche sur un fond foncé, noire sinon.
      const f = P.fond || fondCellule, fonce = f && [0.3, 0.59, 0.11].reduce((t, k, i) => t + k * parseInt(f.slice(1 + 2 * i, 3 + 2 * i), 16), 0) < 85;
      const fixer = (a) => (a.couleur === 'auto' ? { ...a, couleur: fonce ? '#ffffff' : '#000000' } : a), r = { ...fixer({ ...base.r, ...styleTab.r, ...(id === defautP ? Object.fromEntries(Object.entries(st.r).filter(([k, v]) => !(k in styleTab.r) || v !== base.r[k])) : st.r) }) };
      const marqueR = fixer({ ...r, ...lireR(enfant(pp, 'rPr')) });
      const l = (await morceaux(n, { r, champ, lien: null })).map((m) => (m.a ? { ...m, a: fixer(m.a) } : m));
      // Tout le texte a la même police ou la même taille : le paragraphe la prend, sinon ses lignes seraient trop hautes.
      const as = l.filter((m) => m.a).map((m) => m.a);
      for (const k of ['police', 'taille']) if (as.length && as.every((a) => a[k] === as[0][k])) r[k] = as[0][k];
      const rs = { ...S, gras: !!S.gras, italique: !!S.italique };
      const faire = () => {
        const p = document.createElement('p');
        if (s) p.dataset.s = s;
        const taq = Object.entries(P.taquets || {}).filter(([x, t]) => t.type && +x > 0).map(([x, t]) => t.type + x + t.suite).join(' ');
        if (taq && (direct.taquets || l.some((m) => m.t === '\t'))) p.dataset.t = taq;
        let c = css(r, rs);
        if (P.droite) c += `;margin-right:${(P.droite / 72 * 2.54).toFixed(2)}cm`;
        if (P.al) c += `;text-align:${P.al}`;
        if (P.fond) c += `;background-color:${P.fond}`;
        if ((P.avant || 0) !== (S.avant || 0)) c += `;margin-top:${P.avant || 0}pt`;
        if ((P.apres || 0) !== (S.apres || 0)) c += `;margin-bottom:${P.apres || 0}pt`;
        if (P.ligne) { const [v, k] = P.ligne; if (k === 'exact') c += `;line-height:${v / 20}pt`; else if (k === 'auto' && v !== 240) c += `;line-height:${((v / 240) * 1.22).toFixed(3)}`; }
        p.style.cssText = c;
        for (const [k, v] of Object.entries(P.bords || {})) { p.style[k] = v; if (k === 'borderTop' || k === 'borderBottom') p.style[k.replace('border', 'padding')] = '1pt'; else if (!lv) p.style[k.replace('border', 'padding')] = '4pt'; }
        if (lv) {
          p.dataset.l = sorte(lv); if (niv) p.dataset.n = Math.min(5, niv);
          const reste = (P.gauche || 0) - 36 * (niv + 1);
          if (reste > 1) p.style.marginLeft = (reste / 72 * 2.54).toFixed(2) + 'cm';
          if (NUMEROS[p.dataset.l]) { if (compteurs[num + ':' + niv] && dernier !== 'liste') notes.add('Les listes numérotées coupées par un paragraphe : elles repartent à 1.'); compteurs[num + ':' + niv] = true; }
          dernier = 'liste';
        } else { if (P.gauche) p.style.marginLeft = (P.gauche / 72 * 2.54).toFixed(2) + 'cm'; if (P.prem) p.style.textIndent = (P.prem / 72 * 2.54).toFixed(2) + 'cm'; dernier = null; }
        espaces.set(p, { serre: P.serre, id, num, av: P.autoavant, ap: P.autoapres });
        return p;
      };
      const out = [faire()];
      if (P.sp || sautAvant) out[0].dataset.sp = '1';
      sautAvant = false;
      let p = out[0], lien = null;
      const rempli = (q) => q.childNodes.length > 0;
      for (const [i, m] of l.entries()) {
        if (m === 'saut') {
          if (i === l.length - 1) { sautAvant = true; break; }
          if (rempli(p)) { p = faire(); out.push(p); } else if (out.length === 1 && !p.dataset.sp) { /* saut en tête : le paragraphe entier passe à la page suivante */ }
          p.dataset.sp = '1'; lien = null;
          continue;
        }
        if (m === 'br') { p.append(document.createElement('br')); continue; }
        if (m instanceof Node) { p.append(m); lien = null; continue; }
        const enLien = !!m.u, a = enLien ? { ...m.a, souligne: false } : m.a, c = [css(a, r), cssPlus(a)].filter(Boolean).join(';');
        let e = document.createTextNode(m.t);
        if (c) { const x = document.createElement('span'); x.style.cssText = c; x.append(e); e = x; }
        if (enLien) { if (!lien || lien.getAttribute('href') !== m.u) { lien = document.createElement('a'); lien.href = m.u; p.append(lien); } lien.append(e); } else {
          lien = null;
          const av = p.lastChild;
          if (c && av?.nodeName === 'SPAN' && !av.classList.contains('eq') && av.style.cssText === e.style.cssText) av.append(m.t); else p.append(e);
        }
      }
      // Image au milieu, avec la place d'écrire des deux côtés : dans la page, le texte ne passe que d'un côté.
      for (const q of out) {
        const im = [...q.querySelectorAll('img[data-a]')].map((i) => [i, JSON.parse(i.dataset.a)]).filter(([, a]) => a.w === 'bothSides' && !a.ha && ['column', 'margin'].includes(a.h));
        const g = Math.min(...im.map(([, a]) => a.x)), d = largeurCol - Math.max(...im.map(([i, a]) => a.x + parseFloat(i.style.width)));
        if (im.length && g > 96 && d > 96 && q.textContent.trim()) notes.add('Une image avec du texte à gauche et à droite : le texte passe d’un seul côté.');
      }
      for (const q of out) {
        if (!rempli(q)) { const c = css(marqueR, r); if (c) q.style.cssText += ';' + c; q.append(document.createElement('br')); } else if (q.lastChild.nodeName === 'BR') q.append(document.createElement('br'));
        if (q.lastChild.nodeName === 'A') q.append(ZW);
      }
      return out;
    };
    const champ = 0, espaces = new Map();
    let styleTab = { r: {}, p: {} }; // mise en forme donnée par le style du tableau à la cellule en cours
    let fondCellule = '', largeurCol = 600;
    const tableau = async (n) => {
      const sautTableau = sautAvant;
      sautAvant = false;
      const pr = enfant(n, 'tblPr'), t = document.createElement('table'), tb = document.createElement('tbody'), cg = document.createElement('colgroup');
      const bordsStyle = (id, vus = []) => (!id || vus.includes(id) || !styles[id] ? null : enfant(styles[id], 'tblPr', 'tblBorders') || bordsStyle(val(styles[id], 'basedOn'), [...vus, id]));
      const idSt = val(pr, 'tblStyle');
      // Marges intérieures des cellules (0,19 cm à gauche et à droite si rien n'est dit)
      const margesStyle = (id, vus = []) => (!id || vus.includes(id) || !styles[id] ? null : enfant(styles[id], 'tblPr', 'tblCellMar') || margesStyle(val(styles[id], 'basedOn'), [...vus, id]));
      const margeDe = (n, k) => { const e = enfant(n, k) || enfant(n, { left: 'start', right: 'end' }[k] || k); return e && at(e, 'type') !== 'pct' ? +at(e, 'w') || 0 : undefined; };
      const marT = Object.fromEntries([['top', 0], ['right', 108], ['bottom', 0], ['left', 108]].map(([k, v]) => [k, margeDe(enfant(pr, 'tblCellMar'), k) ?? margeDe(margesStyle(idSt), k) ?? v]));
      // Style du tableau : première ligne, première colonne, lignes alternées… selon ce que le tableau demande.
      const chaine = []; for (let id = idSt; id && styles[id] && !chaine.includes(styles[id]); id = val(styles[id], 'basedOn')) chaine.unshift(styles[id]);
      const look = enfant(pr, 'tblLook'), hexaLook = parseInt(at(look, 'val') || '0', 16), veut = (nom, bit) => (at(look, nom) !== null ? ['1', 'true', 'on'].includes(at(look, nom)) : !!(hexaLook & bit));
      const L = { ligne1: veut('firstRow', 0x20), ligneN: veut('lastRow', 0x40), col1: veut('firstColumn', 0x80), colN: veut('lastColumn', 0x100), bandesH: !veut('noHBand', 0x200), bandesV: !veut('noVBand', 0x400) };
      const parties = (r, c, fin, nr, nc) => {
        const h = L.ligne1 && r === 0, b = L.ligneN && r === nr - 1, g = L.col1 && c === 0, d = L.colN && fin >= nc, l = [];
        const taille = (nom) => +(chaine.map((s) => val(s, 'tblPr', nom)).filter(Boolean).pop() || 1);
        if (L.bandesV && !g && !d) l.push(Math.floor((c - (L.col1 ? 1 : 0)) / taille('tblStyleColBandSize')) % 2 ? 'band2Vert' : 'band1Vert');
        if (L.bandesH && !h && !b) l.push(Math.floor((r - (L.ligne1 ? 1 : 0)) / taille('tblStyleRowBandSize')) % 2 ? 'band2Horz' : 'band1Horz');
        if (g) l.push('firstCol'); if (d) l.push('lastCol'); if (h) l.push('firstRow'); if (b) l.push('lastRow');
        if (h && g) l.push('nwCell'); if (h && d) l.push('neCell'); if (b && g) l.push('swCell'); if (b && d) l.push('seCell');
        return l.flatMap((q) => chaine.flatMap((s) => enfants(s, 'tblStylePr').filter((x) => at(x, 'type') === q)));
      };
      const baseTab = { r: Object.assign({}, ...chaine.map((s) => lireR(enfant(s, 'rPr')))), p: cumul({}, ...chaine.map((s) => lireP(enfant(s, 'pPr')))) };
      const parDefaut = (nom) => lireBord(enfant(enfant(pr, 'tblBorders'), nom)) ?? lireBord(enfant(bordsStyle(idSt), nom)) ?? '';
      let l = enfants(enfant(n, 'tblGrid'), 'gridCol').map((c) => +at(c, 'w') / 15);
      const rangs = [];
      const collecter = (x) => { for (const c of x.children) if (c.localName === 'tr') rangs.push(c); else if (c.localName === 'sdt') collecter(enfant(c, 'sdtContent') || c); };
      collecter(n);
      const colAvant = largeurCol, max = colAvant, totalG = l.reduce((a, b) => a + b, 0) || 1, k = totalG > max * 1.15 ? max / totalG : 1;
      const nc = Math.max(l.length, 1), ouvertes = [];
      const lignes = [];
      for (const [r, tr] of rangs.entries()) {
        const ligne = document.createElement('tr'), ht = +val(tr, 'trPr', 'trHeight') || 0;
        if (oui(enfant(tr, 'trPr'), 'cantSplit')) ligne.dataset.k = '1';
        if (ht) ligne.style.height = (ht / 15).toFixed(1) + 'px';
        let c = +(val(tr, 'trPr', 'gridBefore') || 0);
        for (let i = 0; i < c; i++) { const v = document.createElement('td'), p = document.createElement('p'); p.append(document.createElement('br')); v.append(p); ligne.append(v); ouvertes[i] = null; }
        const tcs = [];
        for (const x of tr.children) if (x.localName === 'tc') tcs.push(x); else if (x.localName === 'sdt') tcs.push(...enfants(enfant(x, 'sdtContent'), 'tc'));
        for (const tc of tcs) {
          const p = enfant(tc, 'tcPr'), larg = Math.min(+(val(p, 'gridSpan') || 1), 60), vm = enfant(p, 'vMerge');
          if (vm && at(vm, 'val') !== 'restart' && ouvertes[c]) { const h = ouvertes[c]; h.td.rowSpan++; if (h.bas) h.td.style.borderBottom = lireBord(enfant(enfant(p, 'tcBorders'), 'bottom')) ?? (r === rangs.length - 1 ? parDefaut('bottom') : parDefaut('insideH')); c += larg; continue; }
          const td = document.createElement('td'), b = enfant(p, 'tcBorders'), cond = parties(r, c, c + larg, rangs.length, nc);
          const bordCond = (k, dedans) => { let v; for (const x of cond) { const t = enfant(x, 'tcPr', 'tcBorders') || enfant(x, 'tblPr', 'tblBorders'), type = at(x, 'type'); const ligne = /Row|Horz/.test(type), col = /Col|Vert/.test(type); const bordDuGroupe = k === 'top' ? !/Col|Vert/.test(type) || r === 0 : k === 'bottom' ? !/Col|Vert/.test(type) || r === rangs.length - 1 : k === 'left' ? col || c === 0 || !ligne : col || c + larg >= nc || !ligne; v = lireBord(enfant(t, bordDuGroupe ? k : dedans)) ?? v; } return v; };
          if (larg > 1) td.colSpan = larg;
          for (const [k, cote, bordExt, dedans] of [['top', 'borderTop', r === 0, 'insideH'], ['bottom', 'borderBottom', r === rangs.length - 1, 'insideH'], ['left', 'borderLeft', c === 0, 'insideV'], ['right', 'borderRight', c + larg >= nc, 'insideV']]) { const v = lireBord(enfant(b, k)) ?? (enfant(pr, 'tblBorders') ? undefined : bordCond(k, dedans)) ?? parDefaut(bordExt ? k : dedans); if (v) td.style[cote] = v; }
          const f = coul(at(enfant(p, 'shd'), 'fill')) ?? [...chaine, ...cond].map((x) => coul(at(enfant(x, 'tcPr', 'shd'), 'fill'))).filter((x) => x !== undefined).pop(); if (f) td.style.backgroundColor = f;
          const va = val(p, 'vAlign'); if (va === 'center') td.style.verticalAlign = 'middle'; else if (va === 'bottom') td.style.verticalAlign = 'bottom';
          const mar = ['top', 'right', 'bottom', 'left'].map((q) => margeDe(enfant(p, 'tcMar'), q) ?? marT[q]);
          if (mar.join() !== '0,108,0,108') td.style.padding = mar.map((x) => (x / 15).toFixed(2) + 'px').join(' ');
          const fondAvant = fondCellule;
          fondCellule = f || fondAvant;
          largeurCol = (l.slice(c, c + larg).reduce((a, b) => a + b, 0) || 80) * k - (mar[1] + mar[3]) / 15;
          const styleAvant = styleTab;
          styleTab = { r: Object.assign({}, baseTab.r, ...cond.map((x) => lireR(enfant(x, 'rPr')))), p: cumul(baseTab.p, ...cond.map((x) => lireP(enfant(x, 'pPr')))) };
          td.append(...(await blocs(tc, true)));
          styleTab = styleAvant;
          fondCellule = fondAvant; largeurCol = colAvant;
          ligne.append(td);
          ouvertes[c] = vm ? { td, bas: true } : null;
          c += larg;
        }
        lignes.push([ligne, c]);
        tb.append(ligne);
      }
      const n2 = Math.max(nc, ...lignes.map((x) => x[1]));
      while (l.length < n2) l.push(l[l.length - 1] || 80);
      // Lignes plus courtes que les autres : complétées par une cellule vide.
      for (const [li, c] of lignes) if (c < n2) { const v = document.createElement('td'), p = document.createElement('p'); p.append(document.createElement('br')); v.append(p); if (n2 - c > 1) v.colSpan = n2 - c; li.append(v); }
      l = l.map((x) => Math.max(8, x * k));
      for (const x of l) { const c = document.createElement('col'); c.style.width = x + 'px'; cg.append(c); }
      t.style.width = l.reduce((a, b) => a + b, 0) + 'px';
      t.append(cg, tb);
      if (sautTableau || tb.querySelector('tr:first-child p[data-sp]')) t.dataset.sp = '1';
      tb.querySelectorAll('p[data-sp]').forEach((p) => p.removeAttribute('data-sp'));
      // Place du tableau dans la largeur : centré, à droite, décalé, ou à côté du texte.
      const large = l.reduce((a, b) => a + b, 0), jc = val(pr, 'jc'), ind = enfant(pr, 'tblInd'), fl = enfant(pr, 'tblpPr'), px = (v) => v.toFixed(2) + 'px';
      if (fl) {
        if (at(fl, 'vertAnchor') === 'page' && !at(fl, 'tblpYSpec')) t.dataset.y = Math.round((+at(fl, 'tblpY') || 0) / 15);
        const sp = at(fl, 'tblpXSpec'), x = sp ? { center: (max - large) / 2, right: max - large, outside: max - large }[sp] || 0 : (+at(fl, 'tblpX') || 0) / 15 - (at(fl, 'horzAnchor') === 'page' ? marges[3] * CM : 0), d = max - large - x;
        const c = T.cote(x, d, '');
        if (c === 'seule') { if (Math.abs(x) > 1) t.style.marginLeft = px(x); } else { t.dataset.h = c; if (c === 'gauche' ? Math.abs(x) > 1 : Math.abs(d) > 1) t.style[c === 'gauche' ? 'marginLeft' : 'marginRight'] = px(c === 'gauche' ? x : d); }
      } else if (jc === 'center') t.style.marginLeft = t.style.marginRight = 'auto';
      else if (jc === 'right' || jc === 'end') t.style.marginLeft = 'auto';
      else { const x = ((+at(ind, 'w') || 0) - (ancien && !n.parentNode.closest('tc') ? marT.left : 0)) / 15; if (Math.abs(x) > 1 && at(ind, 'type') !== 'pct') t.style.marginLeft = px(x); }
      return t;
    };
    const blocs = async (n, dansCellule) => {
      const out = [];
      let avant = null, precedent = null; // espace après du paragraphe précédent
      for (const x of n.children) {
        const debutX = out.length;
        if (x.localName === 'p') {
          const l = await para(x);
          for (const p of l) {
            // Dans le fichier les espaces s'ajoutent, dans la page le plus grand des deux compte.
            let a = p.style.marginTop ? parseFloat(p.style.marginTop) : STYLES[p.dataset.s || '']?.avant || 0;
            const e = espaces.get(p), v = precedent && espaces.get(precedent), liste = e.num && v?.num === e.num, colle = v && v.id === e.id;
            if ((e.av && (liste || !precedent)) || (e.serre && colle)) { a = 0; p.style.marginTop = '0pt'; }
            if (v && ((v.ap && liste) || (v.serre && colle))) { precedent.style.marginBottom = '0pt'; avant = 0; }
            if (avant && a && !(e.av && v?.ap)) p.style.marginTop = a + avant + 'pt';
            precedent = p;
            avant = p.style.marginBottom ? parseFloat(p.style.marginBottom) : STYLES[p.dataset.s || '']?.apres || 0;
          }
          out.push(...l, ...enAttente.splice(0));
        } else if (x.localName === 'tbl') {
          avant = null; precedent = null;
          out.push(await tableau(x), ...enAttente.splice(0));
        } else if (['sdt', 'ins', 'customXml'].includes(x.localName)) out.push(...(await blocs(enfant(x, 'sdtContent') || x, dansCellule)));
        // Premier bloc d'une nouvelle section
        if (secAvant && out.length > debutX) { if (secAvant.saut) out[debutX].dataset.sp = '1'; else out[debutX].dataset.sec = JSON.stringify(secAvant); secAvant = null; }
        const fin = x.localName === 'p' && enfant(x, 'pPr', 'sectPr');
        if (fin && !dansCellule) { const c = configs[sects.indexOf(fin) + 1]; if (c) { secAvant = c.change; marges = c.page.m; largeurCol = largeurDe(c.page); } }
      }
      if (dansCellule && !out.length) { const p = document.createElement('p'); p.append(document.createElement('br')); out.push(p); }
      return out;
    };

    // Page : une mise en page par section, chacune reprenant l'en-tête de la précédente si elle n'en a pas.
    const xReglages = await partie('settings'), ancien = +(enfants(enfant(xReglages, 'compat'), 'compatSetting').find((x) => at(x, 'name') === 'compatibilityMode')?.getAttributeNS(W, 'val') || 12) < 15;
    const corps = enfant(racine, 'body'), sects = [...racine.getElementsByTagNameNS(W, 'sectPr')].filter((x) => x.parentNode.localName !== 'sectPrChange'), configs = [];
    const largeurDe = (page) => ((page.o === 'p' ? 21 : 29.7) - page.m[1] - page.m[3]) * CM;
    let secAvant = null;
    for (const [no, sect] of sects.entries()) {
      const avant = configs[no - 1]?.page, page = { ...T.PAGE0(), ...avant, cadre: '' };
      configs.push({ page });
      const z = enfant(sect, 'pgSz'), m = enfant(sect, 'pgMar');
      if (z) { const w = +at(z, 'w'), h = +at(z, 'h'); page.o = w > h ? 'l' : 'p'; if (Math.abs(Math.min(w, h) - 11906) > 60 || Math.abs(Math.max(w, h) - 16838) > 60) notes.add('Le format du papier : la page passe en A4.'); }
      if (m) page.m = ['top', 'right', 'bottom', 'left'].map((k) => Math.min(8, Math.max(0, Math.round((Math.abs(+at(m, k)) / 567) * 100) / 100)));
      const b = lireBord(enfant(sect, 'pgBorders', 'top')); if (b) page.cadre = b;
      if (+at(enfant(sect, 'cols'), 'num') > 1) notes.add('Les colonnes : le texte passe sur une seule colonne.');
      const np = +(at(enfant(sect, 'pgNumType'), 'start') || 0); delete page.np; if (np > (no ? 0 : 1)) page.np = np;
      for (const [nom, cle] of [['header', 'tete'], ['footer', 'pied']]) {
        const refs = enfants(sect, nom + 'Reference'), ref = refs.find((x) => at(x, 'type') === 'default');
        if (refs.length > 1) notes.add('Les en-têtes et pieds de page différents selon les pages.');
        const r = ref && rels[ref.getAttributeNS(R, 'id') || ref.getAttribute('r:id')], h = r && (await lireXml(r.cible));
        if (!h) continue;
        let t = '', dansChamp = false, code = '', resultat = false;
        for (const x of h.getElementsByTagName('*')) {
          if (x.namespaceURI !== W) continue;
          if (x.localName === 'p' && t && !t.endsWith(' ')) t += ' ';
          if (x.localName === 'fldSimple') { const c = at(x, 'instr') || ''; if (/\bPAGE\b/.test(c)) t += '\u0001'; else if (/\bNUMPAGES\b/.test(c)) t += '\u0002'; }
          if (x.localName === 'fldChar') { const c = at(x, 'fldCharType'); if (c === 'begin') { dansChamp = true; code = ''; resultat = false; } else if (c === 'separate') resultat = true; else { const num = /\bNUMPAGES\b/.test(code) ? '\u0002' : /\bPAGE\b/.test(code) ? '\u0001' : ''; t += num; dansChamp = false; } }
          if (x.localName === 'instrText') code += x.textContent;
          if (x.localName === 't' && !x.closest('fldSimple') && !(dansChamp && (!resultat || /\b(NUM)?PAGES?\b/.test(code)))) t += x.textContent;
          if (x.localName === 'tab' && x.parentNode.localName === 'r') t += '   ';
        }
        if (h.getElementsByTagNameNS(W, 'drawing').length || h.getElementsByTagNameNS(W, 'tbl').length || h.getElementsByTagNameNS(W, 'pict').length || [...h.getElementsByTagNameNS(W, 'tab')].some((x) => x.parentNode.localName === 'r') || enfants(h, 'p').length > 1) notes.add('La présentation des en-têtes et pieds de page : seul leur texte est repris.');
        t = t.trim();
        let k, n = '';
        if ((k = /^(.*?)(?:\s+–\s+)?Page \u0001 sur \u0002$/s.exec(t))) { t = k[1]; n = 'nt'; } else if ((k = /^(.*?)(?:\s+–\s+)?\u0001$/s.exec(t))) { t = k[1]; n = 'n'; } else if (/[\u0001\u0002]/.test(t)) { t = t.replace(/[\u0001\u0002]/g, ''); n = 'n'; notes.add('La place du numéro de page : il est mis à la fin.'); }
        page[cle] = { t: t.trim(), a: { center: 'center', right: 'right', end: 'right' }[val(enfant(enfant(h, 'p'), 'pPr'), 'jc')] || 'left', n };
      }
      if (enfant(sect, 'titlePg')) notes.add('La première page différente (en-tête et pied de page).');
      if (avant) {
        const change = Object.fromEntries(Object.keys(page).filter((k) => k === 'np' || JSON.stringify(page[k]) !== JSON.stringify(avant[k])).map((k) => [k, page[k]])), suite = val(sect, 'type') === 'continuous';
        configs[no].change = Object.keys(change).length ? change : suite ? null : { saut: true };
        if (suite && change.m && !change.o) notes.add('Des marges qui changent au milieu d’une page : le changement se fait à la page suivante.');
        if (['oddPage', 'evenPage'].includes(val(sect, 'type'))) notes.add('Les sections qui commencent sur une page paire ou impaire : elles commencent à la page suivante.');
      }
    }
    const page = configs[0]?.page || T.PAGE0();
    let marges = page.m;
    largeurCol = largeurDe(page);
    const l = await blocs(corps, false);
    return { blocs: l, page, notes: [...notes] };
  };

  return { ecrire, lire };
})();
