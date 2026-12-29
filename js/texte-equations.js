// Équations du traitement de texte.
// Une équation est gardée sous forme d'une ligne de texte, par exemple « (3x+2)/4 = √(x+1) ».
// Ce fichier la transforme en écriture mathématique pour la page (MathML) et pour le fichier .docx (OMML),
// et relit les équations d'un fichier .docx.
const Equations = (() => {
  const MOTS = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', omega: 'ω', Omega: 'Ω', inf: '∞' };
  const DROITS = ['sin', 'cos', 'tan', 'ln', 'log', 'exp', 'lim', 'min', 'max'];
  const SIGNES = [['<=>', '⇔'], ['<=', '≤'], ['>=', '≥'], ['!=', '≠'], ['~=', '≈'], ['=>', '⇒'], ['->', '→'], ['+-', '±'], ['*', '×'], ['-', '−'], [':', ':']];
  const FERME = { '(': ')', '[': ']', '{': '}' };

  // ───────── Lecture de la ligne de texte
  const morceaux = (s) => {
    const l = [];
    let i = 0, blanc = false;
    const mettre = (t, v, n) => { l.push({ t, v, blanc }); blanc = false; i += n; };
    while (i < s.length) {
      const r = s.slice(i);
      let m;
      if ((m = /^\s+/.exec(r))) { blanc = true; i += m[0].length; continue; }
      if ((m = /^"([^"]*)"?/.exec(r))) { mettre('texte', m[1], m[0].length); continue; }
      if ((m = /^\d+(?:[ \u00a0\u202f]\d{3}(?!\d))*(?:[.,]\d+)?/.exec(r))) { mettre('n', m[0].replace(/ /g, '\u202f'), m[0].length); continue; }
      if ((m = /^(racine|vec|barre)(?=\s*\()/.exec(r))) { mettre('fn', m[1], m[0].length); continue; }
      if (r[0] === '√') { mettre('fn', 'racine', 1); continue; }
      if ((m = /^[A-Za-z]+/.exec(r))) {
        const mot = m[0];
        if (MOTS[mot]) mettre('i', MOTS[mot], mot.length);
        else if (DROITS.includes(mot)) mettre('droit', mot, mot.length);
        else {
          const f = DROITS.find((d) => mot.startsWith(d));
          if (f) mettre('droit', f, f.length); else mettre('i', mot[0], 1);
        }
        continue;
      }
      const sg = SIGNES.find(([a]) => r.startsWith(a));
      if (sg) { mettre('o', sg[1], sg[0].length); continue; }
      const c = String.fromCodePoint(r.codePointAt(0));
      if ('/^_()[]{};'.includes(c)) mettre(c, c, 1);
      else if (/[\p{L}∞°%€]/u.test(c)) mettre('i', c, c.length);
      else mettre('o', c, c.length);
    }
    return l;
  };

  const lire = (texte) => {
    const l = morceaux(texte);
    let p = 0;
    const suite = (fins) => {
      const c = [];
      while (p < l.length && !fins.includes(l[p].t)) c.push(fraction(fins));
      return c.length === 1 ? c[0] : { t: 'suite', c };
    };
    // Une fraction prend ce qui est collé de chaque côté du « / » : 3x/2 = (3x)/2.
    const fraction = (fins) => {
      let a = colle(fins);
      while (p < l.length && l[p].t === '/') {
        p++;
        const b = p < l.length && !fins.includes(l[p].t) ? colle(fins) : { t: 'vide' };
        a = { t: 'frac', a: nu(a), b: nu(b) };
      }
      return a;
    };
    const nu = (x) => (x.t === 'par' && x.o === '(' && x.f === ')' ? x.x : x);
    const operateur = (m) => m.t === 'o' || m.t === ';' || m.t === ')' || m.t === ']' || m.t === '}';
    const colle = (fins) => {
      if (l[p].t === '/') return { t: 'vide' };
      const c = [];
      do { c.push(scripts(fins)); }
      while (p < l.length && c[c.length - 1].t !== 'o' && !l[p].blanc && !operateur(l[p]) && l[p].t !== '/' && !fins.includes(l[p].t));
      return c.length === 1 ? c[0] : { t: 'suite', c };
    };
    const scripts = (fins) => {
      let b = l[p].t === '^' || l[p].t === '_' ? { t: 'vide' } : atome();
      let h = null, d = null;
      while (p < l.length && (l[p].t === '^' || l[p].t === '_')) {
        const haut = l[p++].t === '^';
        let x = { t: 'vide' };
        if (p < l.length && !fins.includes(l[p].t)) {
          if (l[p].t === 'o') { const s = atome(); x = p < l.length && !operateur(l[p]) ? { t: 'suite', c: [s, nu(atome())] } : s; } else x = nu(atome());
        }
        if (haut) h = x; else d = x;
      }
      return h || d ? { t: 'scripts', b, h, d } : b;
    };
    const atome = () => {
      const m = l[p++];
      if (m.t === 'fn') {
        if (p >= l.length) return { t: m.v, x: { t: 'vide' } };
        if (l[p].t !== '(') return { t: m.v, x: scripts([]) };
        p++;
        let x = suite([')', ';']), n = null;
        if (p < l.length && l[p].t === ';') { p++; n = x; x = suite([')']); }
        p++;
        return { t: m.v, x, n };
      }
      if (FERME[m.t]) {
        // Les intervalles français ont des crochets dans les deux sens : [2 ; 5[ se lit comme une suite de signes.
        let k = p, niveau = 1;
        while (k < l.length && niveau) { if (l[k].t === m.t) niveau++; else if (l[k].t === FERME[m.t]) niveau--; k++; }
        if (niveau || m.t === '[') return { t: 'o', v: m.v };
        const x = suite([FERME[m.t]]);
        p++;
        return { t: 'par', o: m.t, f: FERME[m.t], x };
      }
      return { t: ['n', 'i', 'droit', 'texte'].includes(m.t) ? m.t : 'o', v: m.v };
    };
    const c = [];
    while (p < l.length) c.push(fraction([]));
    return { t: 'suite', c };
  };

  // ───────── Vers la page
  const x = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ml = (n) => {
    switch (n.t) {
      case 'suite': return `<mrow>${n.c.map(ml).join('')}</mrow>`;
      case 'vide': return '<mi mathvariant="normal">□</mi>';
      case 'n': return `<mn>${x(n.v)}</mn>`;
      case 'i': return /[°%€]/.test(n.v) ? `<mi mathvariant="normal">${x(n.v)}</mi>` : `<mi>${x(n.v)}</mi>`;
      case 'droit': return `<mi mathvariant="normal">${n.v}</mi><mspace width="0.17em"></mspace>`;
      case 'texte': return `<mtext>${x(n.v.replace(/ /g, '\u00a0'))}</mtext>`;
      case 'o': return `<mo${/[[\](){}|]/.test(n.v) ? ' stretchy="false"' : ''}>${x(n.v)}</mo>`;
      case 'frac': return `<mfrac displaystyle="true">${bloc(n.a)}${bloc(n.b)}</mfrac>`;
      case 'scripts': return n.h && n.d ? `<msubsup>${bloc(n.b)}${bloc(n.d)}${bloc(n.h)}</msubsup>` : n.h ? `<msup>${bloc(n.b)}${bloc(n.h)}</msup>` : `<msub>${bloc(n.b)}${bloc(n.d)}</msub>`;
      case 'racine': return n.n ? `<mroot>${bloc(n.x)}${bloc(n.n)}</mroot>` : `<msqrt>${ml(n.x)}</msqrt>`;
      case 'vec': return `<mover accent="true">${bloc(n.x)}<mo stretchy="true">→</mo></mover>`;
      case 'barre': return `<mover accent="true">${bloc(n.x)}<mo stretchy="true">¯</mo></mover>`;
      case 'par': return `<mrow><mo>${n.o}</mo>${ml(n.x)}<mo>${n.f}</mo></mrow>`;
    }
    return '';
  };
  const bloc = (n) => `<mrow>${ml(n)}</mrow>`;
  const html = (texte) => `<math xmlns="http://www.w3.org/1998/Math/MathML">${ml(lire(texte))}</math>`;

  // ───────── Vers le fichier .docx ; rpr : police et couleur du texte autour
  const omml = (texte, rpr = '') => {
    const run = (v, droit) => `<m:r>${droit ? `<m:rPr>${droit === 'nor' ? '<m:nor/>' : '<m:sty m:val="p"/>'}</m:rPr>` : ''}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/>${rpr}</w:rPr><m:t xml:space="preserve">${x(v)}</m:t></m:r>`;
    const e = (nom, n) => `<m:${nom}>${n ? om(n) : ''}</m:${nom}>`;
    const om = (n) => {
      switch (n.t) {
        case 'suite': return n.c.map(om).join('');
        case 'vide': return run('□', true);
        case 'droit': return run(n.v + ' ', true);
        case 'n': return run(n.v, true);
        case 'texte': return run(n.v, 'nor');
        case 'i': case 'o': return run(n.v, /[°%€]/.test(n.v));
        case 'frac': return `<m:f>${e('num', n.a)}${e('den', n.b)}</m:f>`;
        case 'scripts': return n.h && n.d ? `<m:sSubSup>${e('e', n.b)}${e('sub', n.d)}${e('sup', n.h)}</m:sSubSup>` : n.h ? `<m:sSup>${e('e', n.b)}${e('sup', n.h)}</m:sSup>` : `<m:sSub>${e('e', n.b)}${e('sub', n.d)}</m:sSub>`;
        case 'racine': return `<m:rad><m:radPr>${n.n ? '' : '<m:degHide m:val="1"/>'}</m:radPr>${e('deg', n.n)}${e('e', n.x)}</m:rad>`;
        case 'vec': return `<m:acc><m:accPr><m:chr m:val="\u20d7"/></m:accPr>${e('e', n.x)}</m:acc>`;
        case 'barre': return `<m:bar><m:barPr><m:pos m:val="top"/></m:barPr>${e('e', n.x)}</m:bar>`;
        case 'par': return `<m:d><m:dPr><m:begChr m:val="${n.o}"/><m:endChr m:val="${n.f}"/></m:dPr>${e('e', n.x)}</m:d>`;
      }
      return '';
    };
    return `<m:oMath>${om(lire(texte))}</m:oMath>`;
  };

  // ───────── Depuis un fichier .docx : renvoie la ligne de texte. inconnu() est appelé pour ce qui ne peut pas être repris.
  const depuisOmml = (noeud, inconnu) => {
    const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
    const enfant = (n, nom) => [...n.children].find((c) => c.namespaceURI === M && c.localName === nom);
    const val = (n, ...chemin) => { for (const c of chemin) n = n && enfant(n, c); return n && n.getAttributeNS(M, 'val'); };
    const contenu = (n) => (n ? [...n.children].map(lin).join('') : '');
    const groupe = (n) => { const t = contenu(n).trim(); return /^[\p{L}\d]$/u.test(t) ? t : `(${t})`; };
    const base = (n) => { const t = contenu(n).trim(); return /^([\p{L}]|\d+(,\d+)?|\([^()]*\))$/u.test(t) ? t : `(${t})`; };
    const lin = (n) => {
      if (n.namespaceURI !== M) return n.localName === 'r' || n.localName === 'ins' ? contenu(n) : '';
      switch (n.localName) {
        case 'r': {
          const t = [...n.children].filter((c) => c.localName === 't').map((c) => c.textContent).join('');
          const droit = val(n, 'rPr', 'sty') === 'p' || (enfant(n, 'rPr') && enfant(enfant(n, 'rPr'), 'nor'));
          // Un mot écrit droit (« cm », « environ ») reste un mot ; les nombres, signes et fonctions passent tels quels.
          return droit && /\p{L}{2}|^\s*\p{L}\s*$/u.test(t) && !DROITS.includes(t.trim()) ? `"${t}"` : t.replace(/"/g, '').replace(/\p{L}{3,}(?:[ \u00a0]\p{L}+)*/gu, (m) => (DROITS.includes(m) ? m : `"${m}"`));
        }
        case 'f': return ` ${groupe(enfant(n, 'num'))}/${groupe(enfant(n, 'den'))} `; // les espaces séparent la fraction de ce qui l'entoure
        case 'sSup': return `${base(enfant(n, 'e'))}^${groupe(enfant(n, 'sup'))}`;
        case 'sSub': return `${base(enfant(n, 'e'))}_${groupe(enfant(n, 'sub'))}`;
        case 'sSubSup': return `${base(enfant(n, 'e'))}_${groupe(enfant(n, 'sub'))}^${groupe(enfant(n, 'sup'))}`;
        case 'rad': { const d = contenu(enfant(n, 'deg')).trim(); return `${d ? `racine(${d} ; ` : '√('}${contenu(enfant(n, 'e'))})`; }
        case 'acc': { const c = val(n, 'accPr', 'chr'); if (c === '\u20d7' || c === '→') return `vec(${contenu(enfant(n, 'e'))})`; if (c === '\u0305' || c === '¯') return `barre(${contenu(enfant(n, 'e'))})`; inconnu(); return contenu(enfant(n, 'e')); }
        case 'bar': return `barre(${contenu(enfant(n, 'e'))})`;
        case 'd': { const o = val(n, 'dPr', 'begChr') ?? '(', f = val(n, 'dPr', 'endChr') ?? ')'; return o + [...n.children].filter((c) => c.localName === 'e').map(contenu).join(' ; ') + f; }
        case 'func': return `${contenu(enfant(n, 'fName'))}${contenu(enfant(n, 'e'))}`;
        case 'oMath': case 'oMathPara': case 'e': case 'fName': case 'box': case 'borderBox': return contenu(n);
        case 'nary': inconnu(); return `${val(n, 'naryPr', 'chr') || '∫'}_${groupe(enfant(n, 'sub'))}^${groupe(enfant(n, 'sup'))} ${contenu(enfant(n, 'e'))}`;
        case 'rPr': case 'ctrlPr': case 'fPr': case 'radPr': case 'dPr': case 'oMathParaPr': return '';
        default: inconnu(); return contenu(n);
      }
    };
    return lin(noeud);
  };

  return { html, omml, depuisOmml };
})();
