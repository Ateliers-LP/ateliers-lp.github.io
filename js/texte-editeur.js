// Traitement de texte du site : la page, le ruban, les tableaux, les images. Aucune bibliothèque extérieure.
// Le document est une suite de paragraphes <p> et de tableaux <table>. Un paragraphe porte :
//   data-s  style (titre, titre1…)        data-l / data-n  liste et niveau      data-m  puce ou numéro affiché (calculé)
//   data-t  taquets de tabulation, en vingtièmes de point : l1937 (gauche), c (centré), r (droite), d (décimal) ; « . », « - » ou « _ » ajouté = suite
//   data-sp saut de page avant            style=""         mise en forme du paragraphe
//   data-sec début d'une section : { o, m, cadre, tete, pied }, ce qui change par rapport à la section d'avant
// Un tableau peut être dans une cellule ; data-h (gauche, droite) le place à côté du texte.
// Le texte mis en forme est dans des <span style="">. Images : <img data-i> (photo) ou <img data-f> (forme dessinée).
// js/texte-docx.js écrit et lit les fichiers, js/retour.js garde le travail dans le navigateur.
const Texte = (() => {
  const $ = (id) => document.getElementById(id);
  const doc = $('doc'), vue = $('vue'), zone = $('zone'), feuilles = $('feuilles'), pagesEl = $('pages'), calque = $('calque');
  const CM = 96 / 2.54, PT = 96 / 72, ECART = 18, ZW = '\u200b';
  const xml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const POLICES = {
    Calibri: 'Calibri, Carlito, sans-serif', Arial: 'Arial, Arimo, "Liberation Sans", sans-serif', 'Times New Roman': '"Times New Roman", Tinos, "Liberation Serif", serif',
    'Trebuchet MS': '"Trebuchet MS", "Fira Sans", sans-serif', Verdana: 'Verdana, "DejaVu Sans", sans-serif', Georgia: 'Georgia, Gelasio, serif', Cambria: 'Cambria, Caladea, serif',
    'Courier New': '"Courier New", Cousine, "Liberation Mono", monospace', 'Comic Sans MS': '"Comic Sans MS", "Comic Neue", cursive', Andika: 'Andika, sans-serif', 'Barlow Semi Condensed': '"Barlow Semi Condensed", sans-serif',
  };
  const pile = (nom) => POLICES[nom] || `"${nom.replace(/["\\]/g, '')}", sans-serif`;
  const TAILLES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
  // Styles : servent à la fois à la page et au fichier .docx (tailles en points)
  const STYLES = {
    '': { nom: 'Normal', police: 'Calibri', taille: 11, couleur: '#000000' },
    titre: { nom: 'Titre', police: 'Cambria', taille: 26, couleur: '#17365d', apres: 15 },
    soustitre: { nom: 'Sous-titre', police: 'Cambria', taille: 12, couleur: '#4f81bd', italique: true, apres: 10 },
    titre1: { nom: 'Titre 1', police: 'Cambria', taille: 14, couleur: '#365f91', gras: true, avant: 24, apres: 4, niveau: 0 },
    titre2: { nom: 'Titre 2', police: 'Cambria', taille: 13, couleur: '#4f81bd', gras: true, avant: 10, apres: 2, niveau: 1 },
  };
  const PUCES = { puce: '•', tiret: '–', coche: '✓', fleche: '➢', carre: '▪' };
  const NUMEROS = { num: '1.', parenthese: '1)', lettre: 'a)', majuscule: 'A.', romain: 'I.' };
  const romain = (n) => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, l]) => { while (n >= v) { s += l; n -= v; } return s; }, '');
  const lettre = (n) => String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26));
  const marque = (l, n) => PUCES[l] || { num: `${n}.`, parenthese: `${n})`, lettre: `${lettre(n)})`, majuscule: `${lettre(n).toUpperCase()}.`, romain: `${romain(n)}.` }[l] || '';

  {
    const s = document.createElement('style');
    s.textContent = Object.entries(STYLES).filter(([k]) => k).map(([k, v]) => `.texte p[data-s=${k}]{font-family:${pile(v.police)};font-size:${v.taille}pt;color:${v.couleur};${v.gras ? 'font-weight:700;' : ''}${v.italique ? 'font-style:italic;' : ''}margin-top:${v.avant || 0}pt;margin-bottom:${v.apres || 0}pt}`).join('\n');
    document.head.append(s);
  }
  const pousses = document.head.appendChild(document.createElement('style')); // décalages entre les pages, hors du document

  const PAGE0 = () => ({ o: 'p', m: [2.5, 2.5, 2.5, 2.5], cadre: '', tete: { t: '', a: 'left' }, pied: { t: '', a: 'center', n: '' } });
  let page = PAGE0(), zoom = 1, nomFichier = '';
  const IMAGES = {}; // identifiant → { data (adresse data:), url (adresse courte pour la page) }
  // Sections du document : la première suit « page », les autres commencent à un bloc data-sec.
  const lireSec = (b) => { try { return JSON.parse(b.dataset.sec) || {}; } catch (e) { return {}; } };
  const sections = () => { let c = page; return [{ b: null, c }, ...[...doc.children].filter((b) => b.dataset.sec).map((b) => ({ b, c: (c = { ...c, ...lireSec(b) }) }))]; };
  const secIci = () => { const n = dansDoc() ? sel().focusNode : memo?.[2]; let k = 0; if (n && doc.contains(n)) sections().forEach((s, i) => { if (s.b && (s.b.contains(n) || s.b.compareDocumentPosition(n) & 4)) k = i; }); return k; };
  const dims = (c = sections()[secIci()].c) => {
    const l = (c.o === 'p' ? 21 : 29.7) * CM, h = (c.o === 'p' ? 29.7 : 21) * CM, [mh, md, mb, mg] = c.m.map((x) => x * CM);
    return { l, h, mh, md, mb, mg, larg: l - mg - md, haut: h - mh - mb };
  };
  const largeurMax = () => Math.max(...sections().map((s) => dims(s.c).l)); // les feuilles plus étroites sont centrées

  // ═════════ Images et formes ═════════
  const nouvelleImage = (data) => {
    const id = 'i' + Math.random().toString(36).slice(2, 9);
    const [, type, b64] = /^data:([^;,]+);base64,(.*)$/s.exec(data);
    IMAGES[id] = { data, url: URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type })) };
    return id;
  };
  const formeSvg = (f, l, h) => {
    const e = f.e, c = f.c || 'none', m = e / 2, attr = `fill="${xml(f.f || 'none')}" stroke="${xml(c)}" stroke-width="${e}"`;
    const pointe = Math.min(12, l / 3, h / 2);
    const d = {
      rect: `<rect x="${m}" y="${m}" width="${l - e}" height="${h - e}" ${attr}/>`,
      arrondi: `<rect x="${m}" y="${m}" width="${l - e}" height="${h - e}" rx="${Math.min(l, h) / 6}" ${attr}/>`,
      ellipse: `<ellipse cx="${l / 2}" cy="${h / 2}" rx="${(l - e) / 2}" ry="${(h - e) / 2}" ${attr}/>`,
      triangle: `<path d="M${l / 2} ${e}L${l - e} ${h - m}H${e}Z" ${attr}/>`,
      trait: `<path d="M0 ${h / 2}H${l}" stroke="${xml(c)}" stroke-width="${e}"/>`,
      vertical: `<path d="M${l / 2} 0V${h}" stroke="${xml(c)}" stroke-width="${e}"/>`,
      fleche: `<path d="M0 ${h / 2}H${l - pointe}" stroke="${xml(c)}" stroke-width="${e}"/><path d="M${l} ${h / 2}L${l - pointe} ${h / 2 - pointe / 1.6}V${h / 2 + pointe / 1.6}Z" fill="${xml(c)}"/>`,
    }[f.t] || '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h}" viewBox="0 0 ${l} ${h}">${d}</svg>`;
  };
  const taille = (im) => [parseFloat(im.style.width) || 100, parseFloat(im.style.height) || 100];
  const dessiner = (im) => { const [l, h] = taille(im); im.src = 'data:image/svg+xml,' + encodeURIComponent(formeSvg(JSON.parse(im.dataset.f), l, h)); };
  const hydrater = (racine) => racine.querySelectorAll('img').forEach((im) => {
    try { if (im.dataset.f) dessiner(im); else if (IMAGES[im.dataset.i]) im.src = IMAGES[im.dataset.i].url; else im.remove(); } catch (e) { im.remove(); }
    im.draggable = false;
  });
  // Une image trop lourde est réduite, pour que le travail puisse être gardé dans le navigateur.
  const preparerImage = async (fichier) => {
    const url = URL.createObjectURL(fichier), im = new Image();
    im.src = url;
    try { await im.decode(); } catch (e) { throw new Error('image illisible'); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
    const l = im.naturalWidth || 400, h = im.naturalHeight || 300, r = Math.min(1, 1600 / Math.max(l, h));
    if (r === 1 && fichier.size < 500e3 && /^image\/(png|jpeg|gif)$/.test(fichier.type)) {
      const data = await new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = ko; f.readAsDataURL(fichier); });
      return { data, l, h };
    }
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(l * r)); c.height = Math.max(1, Math.round(h * r));
    const ctx = c.getContext('2d');
    ctx.drawImage(im, 0, 0, c.width, c.height);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    let opaque = true;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { opaque = false; break; }
    return { data: opaque ? c.toDataURL('image/jpeg', 0.85) : c.toDataURL('image/png'), l, h };
  };

  // ═════════ Repères dans le texte ═════════
  const estTexte = (n) => n.nodeType === 3;
  const estAtome = (n) => n.nodeType === 1 && (n.nodeName === 'IMG' || n.nodeName === 'BR' || n.classList.contains('eq'));
  const longueur = (n) => (estTexte(n) ? n.length : estAtome(n) ? 1 : [...n.childNodes].reduce((s, c) => s + longueur(c), 0));
  const paras = (racine = doc) => [...racine.querySelectorAll('p')];
  const element = (n) => (n && n.nodeType === 1 ? n : n && n.parentElement);
  const paraDe = (n) => { const p = element(n)?.closest('p'); return p && doc.contains(p) ? p : null; };
  const celDe = (n) => { const c = element(n)?.closest('td'); return c && doc.contains(c) ? c : null; };
  // Position = [paragraphe, nombre de caractères depuis son début]
  const position = (n, o) => {
    let p = paraDe(n);
    if (!p) { // entre deux blocs
      const e = n.childNodes[o], q = e && (e.nodeName === 'P' ? e : e.querySelector?.('p'));
      if (q) return [q, 0];
      const tous = n === doc || doc.contains(n) ? paras(n) : [];
      p = tous[tous.length - 1] || paras().pop();
      return [p, longueur(p)];
    }
    const eq = element(n).closest('.eq');
    if (eq) { o = [...eq.parentNode.childNodes].indexOf(eq); n = eq.parentNode; }
    let c = 0;
    (function va(x) {
      if (x === n) { if (estTexte(x)) c += o; else for (let i = 0; i < o && i < x.childNodes.length; i++) c += longueur(x.childNodes[i]); return true; }
      if (estTexte(x)) c += x.length;
      else if (estAtome(x)) c++;
      else for (const y of x.childNodes) if (va(y)) return true;
      return false;
    })(p);
    return [p, c];
  };
  const point = (p, o) => {
    let r = null, dernier = null;
    (function va(x) {
      for (const y of x.childNodes) {
        if (estTexte(y)) { if (o <= y.length) { r = [y, o]; return true; } o -= y.length; dernier = null; }
        else if (estAtome(y)) { if (o === 0) { r = [x, [...x.childNodes].indexOf(y)]; return true; } o--; dernier = [x, [...x.childNodes].indexOf(y) + 1]; }
        else if (va(y)) return true;
      }
      return false;
    })(p);
    return r || dernier || [p, p.childNodes.length && p.lastChild.nodeName !== 'BR' ? p.childNodes.length : 0];
  };
  const texteP = (p) => { let t = ''; (function va(x) { for (const y of x.childNodes) { if (estTexte(y)) t += y.data; else if (estAtome(y)) t += y.nodeName === 'BR' ? '\n' : '\ufffc'; else va(y); } })(p); return t; };
  const vide = (p) => !p.querySelector('img,.eq') && p.textContent.replace(/\u200b/g, '') === '';

  // Dernière sélection dans la page : les menus et les champs du ruban prennent le focus.
  let memo = null;
  const sel = () => getSelection();
  const dansDoc = () => { const s = sel(); return s.rangeCount && doc.contains(s.anchorNode) && doc.contains(s.focusNode); };
  const noterSel = () => {
    if (!dansDoc()) return;
    const s = sel();
    memo = [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset];
  };
  const reprendreSel = () => {
    if (dansDoc() && document.activeElement === doc) return;
    doc.focus({ preventScroll: true });
    try { if (memo && doc.contains(memo[0]) && doc.contains(memo[2])) { sel().setBaseAndExtent(...memo); return; } } catch (e) {}
    curseur(paras()[0], 0);
  };
  const curseur = (p, o) => { const [n, k] = point(p, o); sel().collapse(n, k); noterSel(); };
  const choisir = (p, a, q, b) => { sel().setBaseAndExtent(...point(p, a), ...point(q, b)); noterSel(); };
  const repere = () => {
    if (!dansDoc()) return null;
    const s = sel(), l = paras(), [p, a] = position(s.anchorNode, s.anchorOffset), [q, b] = position(s.focusNode, s.focusOffset);
    return [l.indexOf(p), a, l.indexOf(q), b];
  };
  const revenir = (r) => { const l = paras(); if (r && l[r[0]] && l[r[2]]) choisir(l[r[0]], r[1], l[r[2]], r[3]); else curseur(l[0], 0); };

  // ═════════ Annuler, rétablir ═════════
  let passe = [], futur = [], genre = '', heure = 0, interne = false;
  const nu = (h) => h.replace(/ src="(?:blob:|data:image\/svg)[^"]*"/g, '');
  const instant = () => ({ h: nu(doc.innerHTML), page: JSON.stringify(page), s: repere() });
  const memoriser = (g = '') => {
    const t = Date.now();
    if (g && g === genre && t - heure < 1500) { heure = t; return; }
    genre = g; heure = t;
    passe.push(instant());
    if (passe.length > 150) passe.shift();
    futur = [];
  };
  const remettre = (e) => {
    choisirImage(null);
    doc.innerHTML = e.h;
    page = JSON.parse(e.page);
    hydrater(doc);
    doc.focus({ preventScroll: true });
    revenir(e.s);
    genre = '';
    miseEnPage();
    voirCurseur();
  };
  const annuler = () => { if (!passe.length) return; const m = instant(); remettre(passe.pop()); futur.push(m); };
  const retablir = () => { if (!futur.length) return; const m = instant(); remettre(futur.pop()); passe.push(m); };

  // Garde le document bien formé, quoi que fasse le navigateur pendant la saisie.
  const creerP = (modele) => { const p = document.createElement('p'); if (modele) p.style.cssText = modele.style.cssText; p.append(document.createElement('br')); return p; };
  const soigner = () => {
    let touche = false;
    for (const bloc of [doc, ...doc.querySelectorAll('td')]) {
      let p = null;
      for (const n of [...bloc.childNodes]) {
        if (n.nodeName === 'P' || n.nodeName === 'TABLE') { p = null; continue; }
        if (n.nodeType === 1 && /^(DIV|H\d|UL|OL|LI)$/.test(n.nodeName)) { const q = document.createElement('p'); q.append(...n.childNodes); n.replaceWith(q); p = null; touche = true; continue; }
        if (!p) { p = document.createElement('p'); n.before(p); }
        p.append(n);
        touche = true;
      }
      if (!bloc.querySelector('p')) { bloc.append(creerP()); touche = true; }
    }
    doc.querySelectorAll('td [data-sp],td [data-sec]').forEach((b) => { b.removeAttribute('data-sp'); b.removeAttribute('data-sec'); });
    for (const t of doc.querySelectorAll('table')) {
      if (!t.rows.length) { t.remove(); touche = true; } else if (!t.nextElementSibling || t.nextElementSibling.nodeName === 'TABLE') { t.after(creerP()); touche = true; }
    }
    for (const p of doc.querySelectorAll('p')) {
      if (!p.firstChild) p.append(document.createElement('br'));
      if (p.lastChild.nodeType === 1 && p.lastChild.classList.contains('eq')) p.append(ZW);
    }
    if (!doc.querySelector('p')) { doc.append(creerP()); touche = true; }
    return touche;
  };

  // ═════════ Taquets de tabulation ═════════
  // Chaque tabulation est seule dans un <span> dont le « tab-size » est réglé pour que la suite tombe sur son taquet.
  const lireTaquets = (t) => [...(t || '').matchAll(/([lcrd])(\d+)([.\-_]?)/g)].map((m) => ({ type: m[1], x: +m[2] / 15, suite: m[3] })).sort((a, b) => a.x - b.x);
  const ecrireTaquets = (l) => l.sort((a, b) => a.x - b.x).map((t) => t.type + Math.round(t.x * 15) + t.suite).join(' ');
  let faits = new WeakMap(), saisie = false;
  const tabuler = () => {
    if (saisie) return;
    const aCouper = [];
    for (const p of doc.querySelectorAll('p')) {
      if (!p.dataset.t) { p.querySelectorAll('span[style*="tab-size"]').forEach((e) => { e.style.tabSize = ''; e.removeAttribute('data-p'); if (!e.getAttribute('style')) e.replaceWith(...e.childNodes); }); continue; }
      const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.includes('\t') && (n.data !== '\t' || n.parentNode.nodeName !== 'SPAN' || n.parentNode.childNodes.length > 1)) aCouper.push(n);
    }
    if (aCouper.length) {
      const avant = repere();
      for (let n of aCouper) {
        while (n && n.data.includes('\t')) {
          const i = n.data.indexOf('\t');
          if (i) n = n.splitText(i);
          const reste = n.length > 1 ? n.splitText(1) : null;
          isoler(n);
          n = reste;
        }
      }
      if (avant && dansDoc()) revenir(avant);
    }
    for (const p of doc.querySelectorAll('p[data-t]')) {
      const spans = [...p.querySelectorAll('span')].filter((e) => e.textContent === '\t' && !e.closest('.eq'));
      if (!spans.length) continue;
      const cle = p.innerHTML + p.style.cssText + p.dataset.t + (p.dataset.s || '') + p.clientWidth;
      if (faits.get(p) === cle) continue;
      const taquets = lireTaquets(p.dataset.t), c = getComputedStyle(p);
      const bord = p.getBoundingClientRect().left / zoom + parseFloat(c.borderLeftWidth) + parseFloat(c.paddingLeft), colonne = p.getBoundingClientRect().left / zoom - parseFloat(c.marginLeft), marge = bord - colonne;
      const centre = c.textAlign === 'center' || c.textAlign === 'right';
      spans.forEach((e) => { e.style.tabSize = '1px'; });
      spans.forEach((e, i) => {
        const x = e.getClientRects()[0]; if (!x) return;
        const ici = x.left / zoom - bord + marge;
        let t = centre ? null : taquets.find((q) => q.x > ici + 1), cible;
        if (ici < marge - 1 && (!t || t.x > marge)) { t = null; cible = marge; } else if (!t) cible = (Math.floor((ici + 1) / (709 / 15)) + 1) * (709 / 15); else {
          cible = t.x;
          if (t.type !== 'l') { // largeur du texte qui suit, jusqu'à la tabulation ou la ligne suivante
            const r = document.createRange(), br = [...p.querySelectorAll('br')].find((b) => e.compareDocumentPosition(b) & 4), stop = [spans[i + 1], br].filter(Boolean).sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1))[0];
            r.setStartAfter(e);
            if (stop) r.setEndBefore(stop); else r.setEnd(p, p.childNodes.length);
            if (t.type === 'd') { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (r.comparePoint(n, 0) === 0 && /[,.]/.test(n.data) && r.comparePoint(n, n.data.search(/[,.]/)) === 0) { r.setEnd(n, n.data.search(/[,.]/)); break; } }
            const l = r.getBoundingClientRect().width / zoom;
            cible = Math.max(ici, cible - (t.type === 'c' ? l / 2 : l) - 0.5);
          }
        }
        const v = cible - marge;
        e.style.tabSize = (v > 0.1 ? v.toFixed(2) : v < -0.1 ? (-v).toFixed(2) : 2000) + 'px'; // avant le bord du texte, le navigateur compte en négatif
        if (t?.suite) e.dataset.p = { '.': 'points', '-': 'tirets', _: 'trait' }[t.suite]; else e.removeAttribute('data-p');
      });
      faits.set(p, p.innerHTML + p.style.cssText + p.dataset.t + (p.dataset.s || '') + p.clientWidth);
    }
  };

  // ═════════ Mise en page ═════════
  let placement = []; // pour chaque bloc : page, haut et bas dans la page
  let nbPages = 1;
  const numeroter = () => {
    for (const bloc of [doc, ...doc.querySelectorAll('td')]) {
      let c = [];
      for (const p of bloc.children) {
        if (p.nodeName !== 'P') { c = []; continue; }
        const l = p.dataset.l;
        if (!l) { c = []; if (p.hasAttribute('data-m')) p.removeAttribute('data-m'); continue; }
        const n = +p.dataset.n || 0;
        if (NUMEROS[l]) { c.length = Math.min(c.length, n + 1); c[n] = c[n] && c[n].l === l ? { l, v: c[n].v + 1 } : { l, v: 1 }; }
        const m = marque(l, c[n]?.v);
        if (p.dataset.m !== m) p.dataset.m = m;
      }
    }
  };
  const separateur = (t) => (/[\p{L}\p{N})]$/u.test(t) ? '  –  ' : ' '); // entre le texte et le numéro de page
  const texteEntete = (e, i, n) => { const num = e.n === 'n' ? String(i) : e.n === 'nt' ? `Page ${i} sur ${n}` : ''; return e.t + (e.t && num ? separateur(e.t) : '') + num; };
  const decorPage = (el, i, n, page) => {
    const d = dims(page);
    if (page.cadre) { const c = document.createElement('div'); c.className = 'cadre'; c.style.border = page.cadre; el.append(c); }
    for (const [cl, e] of [['he', page.tete], ['pi', page.pied]]) {
      const t = texteEntete(e, i, n), x = document.createElement('div');
      x.className = cl;
      x.style.cssText = `left:${d.mg}px;width:${d.larg}px;text-align:${e.a};${cl === 'he' ? 'top' : 'bottom'}:${1.25 * CM}px`;
      x.textContent = t;
      if (t) el.append(x);
    }
  };
  // Une image sans place à côté d'elle : les lignes vides passent dessous, comme les lignes de texte (data-v, calculé).
  const degager = () => {
    doc.querySelectorAll('p[data-v]').forEach((p) => p.removeAttribute('data-v'));
    for (const im of doc.querySelectorAll('img[data-h=gauche][style*="margin-right"]')) {
      const r = im.getBoundingClientRect();
      for (let q = paraDe(im)?.nextElementSibling; q?.nodeName === 'P'; q = q.nextElementSibling) {
        const b = q.getBoundingClientRect();
        if (b.top > r.bottom - 1) break;
        if (b.bottom > r.top + 1 && texteP(q).replace(/[\u200b\ufffc\n]/g, '') === '' && !q.querySelector('.eq,img:not([data-h])')) { q.dataset.v = '1'; break; }
      }
    }
  };
  let P = []; // pages : { s: section, d: dimensions, y: haut de la feuille, t: haut du texte dans #doc }
  const basImages = (b) => Math.max(b.getBoundingClientRect().bottom, ...[...(b.nodeName === 'P' ? b.querySelectorAll('img[data-h=gauche],img[data-h=droite]') : [])].map((im) => im.getBoundingClientRect().bottom));
  let lieux = new Map(); // lignes et blocs des tableaux coupés entre deux pages : { de, a, h (hauteurs) }
  const blanc = (b) => b.nodeName === 'P' && vide(b) && !b.style.borderTop && !b.style.borderBottom;
  const flotte = (b) => b.nodeName === 'TABLE' && !!b.dataset.h;
  const miseEnPage = () => {
    numeroter();
    const S = sections(), D = S.map((s) => dims(s.c)), d0 = D[0], lmax = Math.max(...D.map((d) => d.l)), gauche = (k) => (lmax - D[k].l) / 2 + D[k].mg;
    doc.style.left = gauche(0) + 'px'; doc.style.top = d0.mh + 'px'; doc.style.width = d0.larg + 'px'; doc.style.minHeight = '';
    pousses.textContent = '';
    const blocs = [...doc.children], regles = [];
    let k = 0;
    const sec = blocs.map((b) => (S[k + 1]?.b === b ? ++k : k));
    // Autres sections : leurs blocs prennent la place et la largeur de leur propre page.
    for (k = 1; k < S.length; k++) {
      const dx = gauche(k) - gauche(0), dl = D[k].larg - d0.larg;
      if (Math.abs(dx) < 0.01 && Math.abs(dl) < 0.01) continue;
      blocs.forEach((b, i) => {
        if (sec[i] !== k) return;
        let x = dx;
        if (b.nodeName === 'TABLE') {
          const l = b.offsetWidth, part = b.dataset.h ? (b.dataset.h === 'droite' ? 1 : 0) : b.style.marginLeft === 'auto' ? (b.style.marginRight === 'auto' ? 0.5 : 1) : 0;
          x += part * (part === 1 && b.dataset.h ? dl : Math.max(0, D[k].larg - l) - Math.max(0, d0.larg - l));
        }
        regles.push(`#doc>:nth-child(${i + 1}){position:relative;left:${x.toFixed(2)}px;${b.nodeName === 'P' ? `margin-right:${((parseFloat(b.style.marginRight) || 0) * (/cm$/.test(b.style.marginRight) ? CM : 1) - dl).toFixed(2)}px!important` : ''}}`);
      });
    }
    pousses.textContent = regles.join('\n');
    tabuler();
    degager();
    const base = doc.getBoundingClientRect().top;
    const mes = blocs.map((b) => { const r = b.getBoundingClientRect(); return [(r.top - base) / zoom, (r.bottom - base) / zoom, basImages(b) - r.bottom]; });
    P = [];
    const nouvelle = (s) => { const a = P[P.length - 1], y = a ? a.y + a.d.h + ECART : 0; P.push({ s, d: D[s], y, t: y + D[s].mh - d0.mh, no: (a?.s !== s && (S[s].b ? lireSec(S[s].b) : page).np) || (a ? a.no + 1 : 1) }); return P[P.length - 1]; };
    let pg = nouvelle(0), decal = 0, basAvant = 0, suivre = false;
    placement = []; lieux = new Map();
    const bas = (p) => p.t + p.d.haut + 0.5, haut = (e) => (e.getBoundingClientRect().top - base) / zoom, pied = (e) => (basImages(e) - base) / zoom, suivante = (n, k) => P[n + 1] || nouvelle(k);
    // La ligne d'un tableau peut-elle commencer avant « fin » ? Oui si elle tient, ou si le début de chaque cellule tient.
    const commence = (l, dt, fin) => pied(l) + dt <= fin || (!l.dataset.k && [...l.cells].every((c) => { const p = c.firstElementChild; return p.nodeName === 'TABLE' ? commence(p.rows[0], dt, fin) : pied(p) + dt <= fin; }));
    // Coupe un tableau entre les pages. dt : décalage déjà donné ; n : page où il commence. Renvoie [hauteur ajoutée, dernière page].
    const couper = (t, ici, dt, n, k) => {
      let plus = 0;
      [...t.rows].forEach((l, j) => {
        let a = haut(l) + dt + plus, z = pied(l) + dt + plus;
        const ou = `${ici}>tbody>tr:nth-child(${j + 1})`, cel = (c) => `${ou}>td:nth-child(${c + 1})`;
        if (z > bas(P[n]) && j && a > P[n].t + 0.5 && !commence(l, dt + plus, bas(P[n]))) { // toute la ligne passe à la page suivante
          const p = suivante(n++, k), pousse = p.t - a;
          [...l.cells].forEach((x, c) => regles.push(`${cel(c)}{padding-top:${(pousse + parseFloat(getComputedStyle(x).paddingTop)).toFixed(3)}px!important}`));
          plus += pousse; a += pousse; z += pousse;
        }
        const de = n;
        if (z > bas(P[n])) { // la ligne continue sur la page suivante
          let fin = z, m = de;
          while (fin > bas(P[m])) { const p = suivante(m, k); fin += p.t - P[m].t - P[m].d.haut; m++; }
          [...l.cells].forEach((x, c) => {
            if (x.rowSpan > 1) return;
            let q = de, pc = 0, avant = haut(x) + parseFloat(getComputedStyle(x).paddingTop);
            [...x.children].forEach((b, i) => {
              const d = dt + plus + pc, h = haut(b), y = h + d, w = pied(b) + d, tab = b.nodeName === 'TABLE', flot = flotte(b);
              if (y > bas(P[q])) q++; else if (w > bas(P[q]) && y > P[q].t + 0.5 && !(tab && commence(b.rows[0], d, bas(P[q])))) {
                const p = suivante(q++, k);
                regles.push(`${cel(c)}>:nth-child(${i + 1}){margin-top:${(h - avant + p.t - y).toFixed(3)}px!important;clear:none!important}`);
                pc += p.t - y;
              }
              const debut = q;
              if (tab && pied(b) + dt + plus + pc > bas(P[q])) { const [e, f] = couper(b, `${cel(c)}>:nth-child(${i + 1})`, dt + plus + pc, q, k); pc += e; q = f; }
              lieux.set(b, { de: debut, a: q });
              if (!flot) avant = (b.getBoundingClientRect().bottom - base) / zoom;
            });
            fin = Math.max(fin, avant + dt + plus + pc + parseFloat(getComputedStyle(x).paddingBottom));
          });
          while (fin > bas(P[n])) { suivante(n, k); n++; }
          regles.push(`${ou}{height:${(fin - a).toFixed(3)}px!important}${ou}>td{vertical-align:top!important}`);
          plus += fin - z; z = fin;
        }
        lieux.set(l, { de, a: n, y: a, z });
      });
      return [plus, n];
    };
    blocs.forEach((b, i) => {
      let t = mes[i][0] + decal, fin = mes[i][1] + decal, mt = null, trop = 0;
      const flot = flotte(b), tab = b.nodeName === 'TABLE', images = mes[i][2] / zoom, aller = (y) => {
        const pousse = y - t;
        mt = t - basAvant + pousse;
        regles.push(`#doc>:nth-child(${i + 1}){margin-top:${mt.toFixed(3)}px!important;clear:none!important}`);
        if (!flot) decal += pousse;
        t += pousse; fin += pousse;
        suivre = flot; // le texte à côté d'un tableau change de page avec lui
      };
      const change = i && sec[i] !== sec[i - 1], reste = images ? pg.d.mb - 4 : 0, plein = (fin > bas(pg) || fin + images > bas(pg) + reste) && !(tab && commence(b.rows[0], t - mes[i][0], bas(pg)));
      // Des lignes vides en bas de page, juste avant un saut, ne font pas une page blanche.
      const enTrop = () => { for (let j = i; j < blocs.length; j++) { if (sec[j] !== sec[i] || blocs[j].hasAttribute('data-sp')) return j > i; if (!blanc(blocs[j])) return false; } return false; };
      if (i && (change || b.hasAttribute('data-sp'))) { pg = nouvelle(sec[i]); aller(pg.t); } else if (i && !suivre && plein && t > pg.t + 0.5) {
        // Une image qui dépasse remonte s'il n'y a que des lignes vides au-dessus ; sinon tout passe à la page suivante.
        const seul = images && fin + images - t < pg.d.haut && placement.every((x) => x.page < P.length - 1 || (x.fin === x.page && blanc(x.b)));
        if (seul) aller(t - (fin + images - pg.t - pg.d.haut - reste)); else if (!enTrop()) { if (images && fin <= bas(pg)) trop = fin + images - bas(pg) - reste + 1; pg = nouvelle(sec[i]); aller(pg.t); }
      } else if (suivre) { if (t < pg.t) aller(pg.t); if (!flot) suivre = false; }
      const h0 = t - pg.t, p0 = P.length - 1;
      if (tab && fin > bas(pg)) { const [plus, n] = couper(b, `#doc>:nth-child(${i + 1})`, t - mes[i][0], p0, sec[i]); pg = P[n]; if (!flot) decal += plus; fin += plus; }
      if (!blanc(b)) while (fin > bas(pg)) pg = nouvelle(sec[i]);
      placement.push({ b, page: p0, haut: h0, fin: P.length - 1, mt, trop });
      if (!flot) basAvant = fin;
    });
    pousses.textContent = regles.join('\n');
    nbPages = P.length;
    doc.style.minHeight = pg.t + pg.d.haut + 'px';
    const cle = JSON.stringify([S.map((s) => s.c), P.map((p) => [p.s, p.no])]);
    if (pagesEl.dataset.cle !== cle) {
      pagesEl.dataset.cle = cle;
      pagesEl.replaceChildren(...P.map((p, i) => {
        const f = document.createElement('div');
        f.className = 'feuille';
        f.style.cssText = `top:${p.y}px;left:${(lmax - p.d.l) / 2}px;width:${p.d.l}px;height:${p.d.h}px`;
        decorPage(f, p.no, nbPages, S[p.s].c);
        return f;
      }));
    }
    zone.style.width = lmax * zoom + 'px';
    zone.style.height = (pg.y + pg.d.h) * zoom + 'px';
    feuilles.style.transform = `scale(${zoom})`;
    dessinerCalque();
    etat();
  };
  let prevu = 0;
  const bientot = () => { prevu ||= requestAnimationFrame(() => { prevu = 0; miseEnPage(); voirCurseur(); }); };
  const rectSel = () => {
    const s = sel();
    if (!dansDoc()) return null;
    const r = document.createRange();
    try { r.setStart(s.focusNode, s.focusOffset); } catch (e) { return null; }
    const q = r.getClientRects()[0];
    return q || element(s.focusNode).getBoundingClientRect();
  };
  const voirCurseur = () => {
    const r = rectSel(), v = vue.getBoundingClientRect();
    if (!r || document.activeElement !== doc) return;
    if (r.top + Math.min(r.height, 60) > v.bottom - 8) vue.scrollTop += r.top + Math.min(r.height, 60) - v.bottom + 40;
    else if (r.top < v.top + 20) vue.scrollTop -= v.top + 40 - r.top;
  };
  const mots = () => (paras().map(texteP).join('\n').replace(/\u200b/g, '').match(/[\p{L}\p{N}](?:[\p{L}\p{N}'’.,@/-]*[\p{L}\p{N}])?/gu) || []).length;
  let compte = 0, minuterieMots = 0;
  const etat = () => {
    const s = sel(), p = dansDoc() && paraDe(s.focusNode);
    let pg = 1;
    if (p) { let b = p; while (b.parentNode !== doc) b = b.parentNode; pg = (placement.find((x) => x.b === b)?.page ?? 0) + 1; }
    $('etat').textContent = `Page ${pg} sur ${nbPages} · ${compte} mot${compte > 1 ? 's' : ''}`;
    clearTimeout(minuterieMots);
    minuterieMots = setTimeout(() => { const m = mots(); if (m !== compte) { compte = m; etat(); } }, 400);
  };
  const regler = (z) => {
    const v = vue.getBoundingClientRect(), y = (vue.scrollTop + v.height / 2) / zoom;
    zoom = Math.min(3, Math.max(0.25, Math.round(z * 100) / 100));
    $('zoomtxt').textContent = Math.round(zoom * 100) + ' %';
    miseEnPage();
    dessinerRegle();
    vue.scrollTop = y * zoom - v.height / 2;
  };
  const zoomLargeur = () => Math.floor(((vue.clientWidth - 16) / largeurMax()) * 100) / 100;
  // Taquets du paragraphe où se trouve le curseur ; x : bord gauche de sa colonne dans la page
  const origine = () => { if (!dansDoc()) return null; const p = position(sel().anchorNode, sel().anchorOffset)[0]; return p && { p, x: placeDe(p).x - parseFloat(getComputedStyle(p).marginLeft) - (largeurMax() - dims().l) / 2, l: lireTaquets(p.dataset.t) }; };
  const cleRegle = (o) => (o ? JSON.stringify(dims()) + Math.round(o.x) + '|' + (o.p.dataset.t || '') : '');
  const dessinerRegle = () => {
    const d = dims(), r = $('regle'), l = d.l * zoom;
    r.setAttribute('width', l); r.setAttribute('height', 18);
    r.style.width = l + 'px';
    let s = `<rect x="${d.mg * zoom}" y="3" width="${d.larg * zoom}" height="12" fill="#fff"/>`;
    const u = CM * zoom;
    for (let c = -Math.floor(d.mg / CM); c * CM <= d.l - d.mg; c++) {
      const x = d.mg * zoom + c * u;
      s += c ? `<text x="${x}" y="12.5" text-anchor="middle">${Math.abs(c)}</text>` : '';
      s += `<path d="M${x + u / 2} 7v4" stroke="#6d8bb3"/>`;
    }
    const o = origine();
    if (o) for (const [i, t] of o.l.entries()) {
      const x = (o.x + t.x) * zoom, trace = { l: 'M0 4v8h6', c: 'M0 4v8M-4 12h8', r: 'M0 4v8h-6', d: 'M0 4v8M-4 12h8M3 8h1' }[t.type];
      s += `<g data-k="${i}" transform="translate(${x} 0)"><path d="M-7 0h14v18h-14z" fill="transparent"/><path d="${trace}" fill="none" stroke="#c00000" stroke-width="2"/></g>`;
    }
    r.innerHTML = s;
    r.dataset.cle = cleRegle(o);
  };

  // ═════════ Tableaux ═════════
  const grille = (t) => {
    const g = [...t.rows].map(() => []);
    [...t.rows].forEach((l, r) => { let c = 0; for (const x of l.cells) { while (g[r][c]) c++; for (let i = 0; i < x.rowSpan && g[r + i]; i++) for (let j = 0; j < x.colSpan; j++) g[r + i][c + j] = x; c += x.colSpan; } });
    return g;
  };
  const coord = (g, x) => { for (let r = 0; r < g.length; r++) { const c = g[r].indexOf(x); if (c >= 0) return { r, c, r2: r + x.rowSpan - 1, c2: c + x.colSpan - 1 }; } return null; };
  // Rectangle de cellules choisi à la souris, ou null si la sélection reste dans une seule cellule.
  const rectangle = () => {
    if (!dansDoc()) return null;
    const s = sel();
    let a = celDe(s.anchorNode), b = celDe(s.focusNode);
    while (a && !a.closest('table').contains(b)) a = celDe(a.closest('table').parentNode);
    if (!a || !b) return null;
    const t = a.closest('table');
    while (b.closest('table') !== t) b = celDe(b.closest('table').parentNode);
    return a === b ? null : etendre(t, a, b);
  };
  const etendre = (t, a, b) => {
    const g = grille(t), A = coord(g, a), B = coord(g, b);
    if (!A || !B) return null;
    const z = { r: Math.min(A.r, B.r), c: Math.min(A.c, B.c), r2: Math.max(A.r2, B.r2), c2: Math.max(A.c2, B.c2) };
    for (let change = true; change;) {
      change = false;
      for (let r = z.r; r <= z.r2; r++) for (let c = z.c; c <= z.c2; c++) {
        const k = g[r][c] && coord(g, g[r][c]);
        if (!k) continue;
        for (const [n, f] of [['r', Math.min], ['c', Math.min], ['r2', Math.max], ['c2', Math.max]]) { const v = f(z[n], k[n]); if (v !== z[n]) { z[n] = v; change = true; } }
      }
    }
    const cellules = [...new Set(g.slice(z.r, z.r2 + 1).flatMap((l) => l.slice(z.c, z.c2 + 1)))].filter(Boolean);
    return { t, g, ...z, cellules };
  };
  const zoneCellules = () => {
    const r = rectangle();
    if (r) return r;
    const c = dansDoc() && celDe(sel().anchorNode);
    return c && celDe(sel().focusNode) === c ? etendre(c.closest('table'), c, c) : null;
  };
  const creerTableau = (lignes, colonnes, larg = dims().larg) => {
    const t = document.createElement('table'), l = larg / colonnes;
    t.style.width = larg + 'px';
    const cg = document.createElement('colgroup');
    for (let i = 0; i < colonnes; i++) { const c = document.createElement('col'); c.style.width = l + 'px'; cg.append(c); }
    const tb = document.createElement('tbody');
    for (let r = 0; r < lignes; r++) { const tr = document.createElement('tr'); for (let i = 0; i < colonnes; i++) { const td = creerTd(); for (const k of COTES) td.style[k] = '0.75pt solid #000000'; tr.append(td); } tb.append(tr); }
    t.append(cg, tb);
    return t;
  };
  const COTES = ['borderTop', 'borderRight', 'borderBottom', 'borderLeft'];
  const creerTd = (modele) => {
    const td = document.createElement('td');
    if (modele) td.style.cssText = modele.style.cssText;
    const p0 = modele?.querySelector('p'), p = creerP(p0);
    td.append(p);
    return td;
  };
  const cols = (t) => [...(t.querySelector('colgroup')?.children || [])];
  // Place disponible pour un tableau ou une image : la page, ou la cellule où il se trouve.
  const placeDans = (n) => { const c = celDe(n); if (!c) return dims().larg; const s = getComputedStyle(c); return c.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); };
  const ajuster = (t, f) => [t, ...t.querySelectorAll('table')].forEach((x) => poserLargeurs(x, largeurs(x).map((v) => v * f)));
  const largeurs = (t) => cols(t).map((c) => parseFloat(c.style.width));
  const poserLargeurs = (t, l) => { cols(t).forEach((c, i) => { c.style.width = l[i] + 'px'; }); t.style.width = l.reduce((a, b) => a + b, 0) + 'px'; };
  const insererLigne = (apres) => {
    const z = zoneCellules(); if (!z) return;
    memoriser();
    const i = apres ? z.r2 + 1 : z.r, tr = document.createElement('tr'), vus = new Set(), modele = z.g[apres ? z.r2 : z.r];
    modele.forEach((x, c) => {
      if (i > 0 && i < z.g.length && z.g[i - 1][c] === z.g[i][c]) { if (!vus.has(z.g[i][c])) { vus.add(z.g[i][c]); z.g[i][c].rowSpan++; } return; }
      if (vus.has(x)) return;
      vus.add(x);
      const td = creerTd(x);
      if (x.colSpan > 1) td.colSpan = x.colSpan;
      tr.append(td);
    });
    if (i < z.t.rows.length) z.t.rows[i].before(tr); else z.t.tBodies[0].append(tr);
    const p = tr.querySelector('p'); if (p) curseur(p, 0);
    fini();
  };
  const insererColonne = (apres) => {
    const z = zoneCellules(); if (!z) return;
    memoriser();
    const i = apres ? z.c2 + 1 : z.c, l = largeurs(z.t), ref = apres ? z.c2 : z.c, vus = new Set();
    let premier = null;
    z.g.forEach((ligne, r) => {
      if (i > 0 && i < ligne.length && ligne[i - 1] === ligne[i]) { if (!vus.has(ligne[i])) { vus.add(ligne[i]); ligne[i].colSpan++; } return; }
      const m = ligne[ref];
      if (vus.has(m)) return;
      vus.add(m);
      const td = creerTd(m);
      if (m.rowSpan > 1) td.rowSpan = m.rowSpan;
      let suivant = null;
      for (let c = i; c < ligne.length; c++) if (ligne[c].parentNode === z.t.rows[r]) { suivant = ligne[c]; break; }
      if (suivant) suivant.before(td); else z.t.rows[r].append(td);
      premier ||= td;
    });
    const nl = [...l.slice(0, i), l[ref], ...l.slice(i)], total = l.reduce((a, b) => a + b, 0), f = Math.min(1, Math.max(total, placeDans(z.t.parentNode)) / nl.reduce((a, b) => a + b, 0));
    const c = document.createElement('col'), cs = cols(z.t);
    if (cs[i]) cs[i].before(c); else z.t.querySelector('colgroup').append(c);
    poserLargeurs(z.t, nl.map((x) => x * f));
    if (premier) curseur(premier.querySelector('p'), 0);
    fini();
  };
  const oterTableau = (t) => { const p = t.nextElementSibling; t.remove(); soigner(); curseur(p && p.nodeName === 'P' ? p : paras()[0], 0); };
  const supprimerLignes = () => {
    const z = zoneCellules(); if (!z) return;
    memoriser();
    if (z.r === 0 && z.r2 === z.g.length - 1) { oterTableau(z.t); fini(); return; }
    for (const x of new Set(z.g.slice(z.r, z.r2 + 1).flat())) {
      const k = coord(z.g, x), dedans = Math.min(k.r2, z.r2) - Math.max(k.r, z.r) + 1;
      if (k.r < z.r) x.rowSpan -= dedans;
      else if (k.r2 > z.r2) { // commence dans une ligne supprimée et continue après
        x.rowSpan -= dedans;
        const l = z.g[z.r2 + 1]; let suivant = null;
        for (let c = k.c2 + 1; c < l.length; c++) if (l[c].parentNode === z.t.rows[z.r2 + 1]) { suivant = l[c]; break; }
        if (suivant) suivant.before(x); else z.t.rows[z.r2 + 1].append(x);
      }
    }
    for (let r = z.r2; r >= z.r; r--) z.t.rows[r].remove();
    curseur(z.t.rows[Math.min(z.r, z.t.rows.length - 1)].querySelector('p') || z.t.querySelector('p'), 0);
    fini();
  };
  const supprimerColonnes = () => {
    const z = zoneCellules(); if (!z) return;
    memoriser();
    if (z.c === 0 && z.c2 === z.g[0].length - 1) { oterTableau(z.t); fini(); return; }
    const l = largeurs(z.t);
    for (const x of new Set(z.g.flatMap((li) => li.slice(z.c, z.c2 + 1)))) {
      const k = coord(z.g, x), dedans = Math.min(k.c2, z.c2) - Math.max(k.c, z.c) + 1;
      if (x.colSpan > dedans) x.colSpan -= dedans; else x.remove();
    }
    cols(z.t).slice(z.c, z.c2 + 1).forEach((c) => c.remove());
    [...z.t.rows].forEach((r) => { if (!r.cells.length) r.remove(); });
    poserLargeurs(z.t, l.filter((_, i) => i < z.c || i > z.c2));
    curseur(z.t.querySelector('p'), 0);
    fini();
  };
  const fusionner = () => {
    const z = rectangle(); if (!z) { avertir('Sélectionner d’abord plusieurs cellules, en glissant la souris de l’une à l’autre.'); return; }
    memoriser();
    const [a, ...reste] = z.cellules;
    for (const x of reste) { for (const p of [...x.children]) if (p.nodeName === 'TABLE' || !vide(p)) a.append(p); x.remove(); }
    if (a.children.length > 1 && a.firstElementChild.nodeName === 'P' && vide(a.firstElementChild)) a.firstElementChild.remove();
    a.colSpan = z.c2 - z.c + 1; a.rowSpan = z.r2 - z.r + 1;
    // Lignes devenues vides : elles sont retirées.
    [...z.t.rows].forEach((r, i) => { if (!r.cells.length) { for (const x of new Set(grille(z.t)[i])) if (x.rowSpan > 1) x.rowSpan--; r.remove(); } });
    curseur(a.querySelector('p'), 0);
    fini();
  };
  const scinder = () => {
    const z = zoneCellules(); if (!z) return;
    const x = z.cellules[0], k = coord(z.g, x);
    if (z.cellules.length > 1 || (x.colSpan === 1 && x.rowSpan === 1)) { avertir('Cliquer dans une cellule fusionnée pour la séparer.'); return; }
    memoriser();
    x.colSpan = 1; x.rowSpan = 1;
    for (let r = k.r; r <= k.r2; r++) {
      let ref = null;
      for (let c = k.c2 + 1; c < z.g[r].length; c++) if (z.g[r][c].parentNode === z.t.rows[r]) { ref = z.g[r][c]; break; }
      for (let c = k.c; c <= k.c2; c++) { if (r === k.r && c === k.c) continue; const td = creerTd(x); if (ref) ref.before(td); else z.t.rows[r].append(td); }
    }
    fini();
  };
  const bordCellule = (g, r, c, cote, v) => {
    const x = g[r]?.[c]; if (!x) return;
    x.style[cote] = v;
    const [dr, dc, face] = { borderTop: [-1, 0, 'borderBottom'], borderBottom: [1, 0, 'borderTop'], borderLeft: [0, -1, 'borderRight'], borderRight: [0, 1, 'borderLeft'] }[cote];
    const y = g[r + dr]?.[c + dc];
    if (y && y !== x) y.style[face] = v;
  };
  let traitMenu = { e: 0.75, s: 'solid', c: '#000000' };
  const bordures = (quoi) => {
    const v = quoi === 'aucune' ? '' : `${traitMenu.e}pt ${traitMenu.s} ${traitMenu.c}`;
    const nom = { haut: 'borderTop', bas: 'borderBottom', gauche: 'borderLeft', droite: 'borderRight' };
    memoriser();
    const z = zoneCellules();
    if (z) {
      for (let r = z.r; r <= z.r2; r++) for (let c = z.c; c <= z.c2; c++) {
        const k = coord(z.g, z.g[r][c]);
        for (const [n, cote, bord, bordZ] of [['haut', 'borderTop', r === k.r, r === z.r], ['bas', 'borderBottom', r === k.r2, r === z.r2], ['gauche', 'borderLeft', c === k.c, c === z.c], ['droite', 'borderRight', c === k.c2, c === z.c2]]) {
          if (!bord) continue;
          if (quoi === 'toutes' || quoi === 'aucune' || (quoi === n && bordZ) || (quoi === 'cadre' && bordZ) || (quoi === 'interieures' && !bordZ)) bordCellule(z.g, r, c, cote, v);
        }
      }
    } else for (const p of choisis()) {
      for (const [n, cote] of Object.entries(nom)) if (quoi === n || ['toutes', 'cadre', 'aucune'].includes(quoi)) p.style[cote] = v;
      const cotes = !!(p.style.borderLeft || p.style.borderRight);
      if (!p.dataset.l) p.style.paddingLeft = p.style.borderLeft ? '4pt' : '';
      p.style.paddingRight = cotes && p.style.borderRight ? '4pt' : '';
      p.style.paddingTop = p.style.borderTop ? '1pt' : ''; p.style.paddingBottom = p.style.borderBottom ? '1pt' : '';
    }
    fini();
  };

  // ═════════ Mise en forme ═════════
  // Morceaux de page choisis : un seul en général, un par cellule dans un tableau.
  const plages = () => {
    const z = rectangle();
    if (z) return z.cellules.map((c) => { const r = document.createRange(); r.selectNodeContents(c); return r; });
    return dansDoc() ? [sel().getRangeAt(0)] : [];
  };
  const choisis = () => {
    const l = new Set();
    for (const r of plages()) {
      const tous = paras().filter((p) => r.intersectsNode(p));
      if (tous.length > 1 && !r.collapsed) { const [p, o] = position(r.endContainer, r.endOffset); if (o === 0 && p === tous[tous.length - 1] && !celDe(r.endContainer)?.isSameNode(r.commonAncestorContainer)) tous.pop(); }
      tous.forEach((p) => l.add(p));
    }
    if (!l.size && dansDoc()) { const p = position(sel().anchorNode, sel().anchorOffset)[0]; if (p) l.add(p); }
    return [...l];
  };
  // Textes choisis, coupés aux bords de la sélection.
  const textes = () => {
    const l = [];
    for (const r of plages()) {
      let { startContainer: a, startOffset: i, endContainer: b, endOffset: j } = r;
      if (estTexte(b) && j > 0 && j < b.length) b.splitText(j);
      if (estTexte(a) && i > 0 && i < a.length) { const n = a.splitText(i); if (b === a) { b = n; j -= i; } a = n; i = 0; }
      const q = document.createRange();
      q.setStart(a, i); q.setEnd(b, Math.min(j, estTexte(b) ? b.length : b.childNodes.length));
      const w = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.length || !n.parentNode.closest('p') || n.parentNode.closest('.eq') || !q.intersectsNode(n)) continue;
        if ((n === b && j === 0) || (n === a && i === n.length)) continue;
        l.push(n);
      }
    }
    return l;
  };
  // Met un texte seul dans son <span>, sans toucher à ses voisins.
  const isoler = (t) => {
    let n = t, css = [];
    for (;;) {
      const par = n.parentNode;
      if (par.nodeName !== 'SPAN') break;
      if (n.previousSibling) { const g = par.cloneNode(false); while (par.firstChild !== n) g.append(par.firstChild); par.before(g); }
      if (n.nextSibling) { const d = par.cloneNode(false); while (n.nextSibling) d.append(n.nextSibling); par.after(d); }
      css.unshift(par.style.cssText);
      n = par;
    }
    const s = document.createElement('span');
    s.style.cssText = css.join(';');
    n.replaceWith(s);
    s.append(t);
    return s;
  };
  const DESCEND = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'color'];
  const poser = (s, prop, v) => {
    const petit = s.nodeName === 'SPAN' && s.style.verticalAlign;
    if (prop === 'fontSize' && petit) { s.style.fontSize = v ? parseFloat(v) * 0.65 + 'pt' : '.65em'; return; }
    if (prop === 'verticalAlign') {
      const f = s.style.fontSize, avant = s.style.verticalAlign;
      if (v && !avant) s.style.fontSize = f ? parseFloat(f) * 0.65 + 'pt' : '.65em';
      if (!v && avant) s.style.fontSize = /em$/.test(f) ? '' : f ? Math.round((parseFloat(f) / 0.65) * 2) / 2 + 'pt' : '';
    }
    s.style[prop] = v;
    if (!s.getAttribute('style')) s.removeAttribute('style');
  };
  const decor = (s, quoi, oui) => { const d = new Set((s.style.textDecorationLine || s.style.textDecoration).split(' ').filter((x) => x === 'underline' || x === 'line-through')); if (oui) d.add(quoi); else d.delete(quoi); s.style.textDecoration = [...d].join(' '); };
  const mettre = (prop, v) => { // v : valeur CSS, ou fonction (span → valeur)
    reprendreSel();
    memoriser();
    const fait = (s) => { const x = typeof v === 'function' ? v(s) : v; if (prop === 'underline' || prop === 'line-through') decor(s, prop, x); else poser(s, prop, x); };
    if (sel().isCollapsed) {
      const [n] = [sel().anchorNode], p = paraDe(n) || position(sel().anchorNode, sel().anchorOffset)[0];
      if (vide(p) && DESCEND.includes(prop) && !p.querySelector('span')) { fait(p); curseur(p, 0); } else {
        // Curseur seul : un caractère invisible porte la mise en forme du texte qui va être tapé.
        let t = estTexte(n) && n.data === ZW ? n : null;
        if (!t) {
          t = document.createTextNode(ZW);
          const r = sel().getRangeAt(0);
          if (estTexte(n) && r.startOffset === n.length && n.nextSibling === null) n.after(t); else r.insertNode(t);
          p.querySelectorAll(':scope > br:last-child').forEach((b) => { if (p.childNodes.length > 1) b.remove(); });
        }
        fait(isoler(t));
        sel().collapse(t, 1);
      }
    } else {
      const l = textes(), z = rectangle(), s0 = sel(), avant = repere();
      l.forEach((t) => fait(isoler(t)));
      for (const p of choisis()) {
        // Paragraphe choisi en entier : ce qu'on tapera à la suite garde la même mise en forme.
        if (DESCEND.includes(prop) && (vide(p) || (typeof v !== 'function' && p.lastChild && (z || (s0.containsNode(p, true) && l.includes(dernierTexte(p)) && l.includes(premierTexte(p))))))) fait(p);
        if (prop === 'color' || prop === 'fontSize') p.querySelectorAll('.eq').forEach((e) => { if (z || s0.containsNode(e, true)) fait(e); });
        recoller(p);
      }
      revenir(avant);
    }
    fini();
  };
  const listeTextes = (p) => { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), l = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (n.length && !n.parentNode.closest('.eq')) l.push(n); return l; };
  const premierTexte = (p) => listeTextes(p)[0], dernierTexte = (p) => listeTextes(p).pop();
  // Réunit les <span> voisins de même style.
  const recoller = (p) => {
    for (const s of [...p.querySelectorAll('span:not(.eq)')]) {
      if (s.closest('.eq')) continue;
      if (!s.childNodes.length) { s.remove(); continue; }
      const a = s.previousSibling;
      if (!s.getAttribute('style')) { s.replaceWith(...s.childNodes); continue; }
      if (a && a.nodeName === 'SPAN' && !a.classList.contains('eq') && a.getAttribute('style') === s.getAttribute('style')) { a.append(...s.childNodes); s.remove(); }
    }
  };
  const hexa = (c) => { const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c); return !m || m[4] === '0' ? '' : '#' + [1, 2, 3].map((i) => (+m[i]).toString(16).padStart(2, '0')).join(''); };
  const nomPolice = (f) => { const n = f.split(',')[0].trim().replace(/^["']|["']$/g, ''); return Object.keys(POLICES).find((k) => k.toLowerCase() === n.toLowerCase()) || n; };
  // Mise en forme réelle d'un endroit du texte
  const allure = (n) => {
    const e = element(n), s = getComputedStyle(e), a = { police: nomPolice(s.fontFamily), taille: parseFloat(s.fontSize) / PT, gras: +s.fontWeight >= 600, italique: s.fontStyle === 'italic', couleur: hexa(s.color) || '#000000', fond: '', souligne: false, barre: false, va: '' };
    for (let x = e; x && x.nodeName !== 'P' && x !== doc; x = x.parentElement) {
      const d = x.style.textDecoration + (x.nodeName === 'A' ? ' underline' : '');
      if (d.includes('underline')) a.souligne = true;
      if (d.includes('line-through')) a.barre = true;
      if (!a.fond) a.fond = hexa(getComputedStyle(x).backgroundColor);
      if (x.style.verticalAlign && !a.va) a.va = x.style.verticalAlign;
    }
    if (a.va) a.taille /= 0.65;
    a.taille = Math.round(a.taille * 2) / 2;
    return a;
  };
  const ici = () => { // endroit qui sert de référence pour les boutons
    const s = sel();
    if (!s.isCollapsed) { const r = plages()[0], w = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (n.length && r.intersectsNode(n) && !(n === r.startContainer && r.startOffset === n.length)) return n; }
    return s.anchorNode === doc ? doc.querySelector('p') : s.anchorNode;
  };
  const basculer = (prop, nom, oui, non) => { reprendreSel(); const a = allure(ici()); mettre(prop, a[nom] === true || a[nom] === oui ? non : oui); };
  const changerParas = (f) => { reprendreSel(); memoriser(); const l = choisis(); l.forEach(f); fini(); };
  const lister = (l) => changerParas((p) => { if (!l) { delete p.dataset.l; delete p.dataset.n; } else { p.dataset.l = l; p.style.textIndent = ''; p.style.paddingLeft = ''; } });
  const listeIci = () => choisis()[0]?.dataset.l;
  const retrait = (sens) => changerParas((p) => {
    if (p.dataset.l) { const n = (+p.dataset.n || 0) + sens; if (n < 0) { delete p.dataset.l; delete p.dataset.n; } else if (n) p.dataset.n = Math.min(5, n); else delete p.dataset.n; return; }
    const v = Math.max(0, (parseFloat(p.style.marginLeft) || 0) + sens * 1.25);
    p.style.marginLeft = v ? v + 'cm' : '';
  });
  const styler = (s) => changerParas((p) => {
    if (s) p.dataset.s = s; else delete p.dataset.s;
    for (const x of [...DESCEND, 'marginTop', 'marginBottom']) p.style[x] = '';
    p.querySelectorAll('span:not(.eq)').forEach((e) => { if (!e.closest('.eq')) DESCEND.forEach((x) => { if (!(x === 'fontSize' && e.style.verticalAlign)) e.style[x] = ''; }); });
  });
  const effacerForme = () => {
    reprendreSel();
    memoriser();
    if (sel().isCollapsed) return;
    const avant = repere();
    textes().forEach((t) => isoler(t).removeAttribute('style'));
    for (const p of choisis()) { if (vide(p) || (premierTexte(p) && !p.querySelector('span[style]:not(.eq)'))) { p.style.cssText = ''; delete p.dataset.s; } recoller(p); }
    revenir(avant);
    fini();
  };
  let pinceau = null;

  // ═════════ Insérer ═════════
  const natif = (c, v) => { interne = true; try { return document.execCommand(c, false, v); } finally { interne = false; } };
  const viderCellules = (z) => { for (const c of z.cellules) { const p = [...c.children].find((x) => x.nodeName === 'P'); [...c.children].forEach((x) => x !== p && x.remove()); p.replaceChildren(document.createElement('br')); } };
  const effacerSel = () => {
    const z = rectangle();
    if (z) { viderCellules(z); curseur(z.cellules[0].querySelector('p'), 0); } else if (!sel().isCollapsed) { natif('delete'); if (soigner()) curseur(paras()[0], 0); }
  };
  // Point d'insertion au niveau du paragraphe : les <span> autour du curseur sont coupés en deux.
  const couper = () => {
    const r = sel().getRangeAt(0);
    let n = r.startContainer, o = r.startOffset;
    const p = paraDe(n) || position(n, o)[0];
    if (!p.contains(n)) return [p, 0];
    if (estTexte(n)) { const s = o < n.length ? n.splitText(o) : null; o = [...n.parentNode.childNodes].indexOf(n) + 1; if (s && n.length === 0) { n.remove(); o--; n = s.parentNode; } else n = n.parentNode; }
    while (n !== p) {
      const g = n.cloneNode(false);
      while (n.childNodes.length > o) g.append(n.childNodes[o]);
      const k = [...n.parentNode.childNodes].indexOf(n) + 1;
      if (g.childNodes.length) n.after(g);
      o = k; n = n.parentNode;
    }
    return [p, o];
  };
  const apres = (n) => { const p = paraDe(n); let k = 0; for (const x of p.childNodes) { k += longueur(x); if (x === n) break; } curseur(p, k); };
  const insererEnLigne = (...noeuds) => {
    effacerSel();
    const [p, o] = couper();
    noeuds.forEach((n, i) => p.insertBefore(n, p.childNodes[o + i] || null));
    if (p.lastChild.nodeName === 'BR' && p.childNodes.length > 1) p.lastChild.remove();
    apres(noeuds[noeuds.length - 1]);
  };
  const insererBlocs = (blocs) => { // paragraphes et tableaux, à l'endroit du curseur
    effacerSel();
    const cel = celDe(sel().anchorNode);
    if (cel) { // un tableau trop large est réduit à la largeur de la cellule
      const max = placeDans(cel);
      for (const t of blocs) if (t.nodeName === 'TABLE') { delete t.dataset.h; t.style.margin = ''; const l = largeurs(t).reduce((a, b) => a + b, 0); if (l > max) ajuster(t, max / l); }
    }
    let p = position(sel().anchorNode, sel().anchorOffset)[0];
    if (!vide(p)) { const [, o] = couper(), q = p.cloneNode(false); q.removeAttribute('data-sp'); q.removeAttribute('data-sec'); while (p.childNodes.length > o) q.append(p.childNodes[o]); p.after(q); if (vide(p)) { p.before(...blocs); p.remove(); p = q; } else p = q; p.before(...blocs.filter((b) => !b.contains(p))); if (vide(p) && blocs[blocs.length - 1].nodeName === 'P') p.remove(); } else {
      p.before(...blocs);
      if (blocs[blocs.length - 1].nodeName === 'P') p.remove();
    }
    soigner();
    const d = blocs[blocs.length - 1];
    if (d.nodeName === 'P') curseur(d, longueur(d)); else curseur(d.nextElementSibling, 0);
  };
  const insererTexte = (t) => {
    const lignes = t.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\u200b]/g, '').split('\n');
    if (lignes.length > 1 && lignes[lignes.length - 1] === '') lignes.pop();
    effacerSel();
    if (lignes[0]) natif('insertText', lignes[0]);
    if (lignes.length === 1) return;
    natif('insertParagraph');
    const p = position(sel().anchorNode, sel().anchorOffset)[0], a = sel().anchorNode, sp = element(a).closest('span:not(.eq)');
    p.removeAttribute('data-sp'); p.removeAttribute('data-sec');
    for (const l of lignes.slice(1, -1)) {
      const q = p.cloneNode(false);
      if (l) { const s = sp && p.contains(sp) ? sp.cloneNode(false) : null; if (s) { s.append(l); q.append(s); } else q.append(l); } else q.append(document.createElement('br'));
      p.before(q);
    }
    if (lignes[lignes.length - 1]) natif('insertText', lignes[lignes.length - 1]);
  };
  const insererImages = async (fichiers) => {
    let ratees = 0;
    for (const f of fichiers) {
      let x;
      try { x = await preparerImage(f); } catch (e) { ratees++; continue; }
      reprendreSel();
      memoriser();
      const d = dims(), max = placeDans(sel().anchorNode), r = Math.min(1, max / x.l, (d.haut * 0.6) / x.h);
      const im = document.createElement('img');
      im.dataset.i = nouvelleImage(x.data); im.alt = ''; im.draggable = false;
      im.style.width = Math.round(x.l * r) + 'px'; im.style.height = Math.round(x.h * r) + 'px';
      im.src = IMAGES[im.dataset.i].url;
      insererEnLigne(im);
      fini();
      choisirImage(im);
    }
    if (ratees) avertir('Cette image ne peut pas être lue par le navigateur.');
  };
  const insererForme = (t) => {
    reprendreSel(); memoriser();
    const im = document.createElement('img'), plat = t === 'trait' || t === 'fleche', larg = t === 'vertical' ? 20 : plat ? 200 : 140, h = plat ? 20 : t === 'vertical' ? 140 : 90;
    im.dataset.f = JSON.stringify({ t, f: plat || t === 'vertical' ? '' : '#dce6f2', c: '#1f497d', e: 2 });
    im.style.width = larg + 'px'; im.style.height = h + 'px'; im.alt = ''; im.draggable = false;
    dessiner(im);
    insererEnLigne(im);
    fini();
    im.dataset.h = 'libre'; im.style.left = Math.min(im.offsetLeft, dims().larg - larg) + 'px'; im.style.top = '0px';
    miseEnPage();
    choisirImage(im);
  };
  const creerEq = (t) => { const s = document.createElement('span'); s.className = 'eq'; s.contentEditable = 'false'; s.dataset.e = t; s.innerHTML = Equations.html(t); return s; };

  // ═════════ Image choisie ═════════
  let image = null;
  const choisirImage = (im) => {
    if (image === im) return;
    image = im;
    const o = $('onglets').querySelector('[data-t=image]');
    o.hidden = !im;
    if (im) { $('grp-forme').hidden = !im.dataset.f; onglet('image'); champsImage(); } else if (ongletCourant === 'image') onglet('accueil');
    dessinerCalque();
  };
  const champsImage = () => { if (!image) return; const [l, h] = taille(image); $('im-l').value = (l / CM).toFixed(1); $('im-h').value = (h / CM).toFixed(1); boutons(); };
  const tailler = (l, h) => { image.style.width = l + 'px'; image.style.height = h + 'px'; if (image.dataset.f) dessiner(image); };
  const placeDe = (e) => { const r = e.getBoundingClientRect(), b = feuilles.getBoundingClientRect(); return { x: (r.left - b.left) / zoom, y: (r.top - b.top) / zoom, l: r.width / zoom, h: r.height / zoom }; };
  const dessinerCalque = () => {
    const l = [];
    const div = (cl, x, y, w, h) => { const d = document.createElement('div'); d.className = cl; d.style.cssText = `left:${x}px;top:${y}px;` + (w != null ? `width:${w}px;height:${h}px` : ''); l.push(d); return d; };
    if (image && !doc.contains(image)) { const i = image; image = null; if (i) { $('onglets').querySelector('[data-t=image]').hidden = true; if (ongletCourant === 'image') onglet('accueil'); } }
    if (image) {
      const p = placeDe(image);
      div('contour', p.x - 1, p.y - 1, p.l + 2, p.h + 2);
      for (const [a, b, c] of [[0, 0, 'nwse'], [1, 0, 'nesw'], [0, 1, 'nesw'], [1, 1, 'nwse'], [1, 0.5, 'ew'], [0.5, 1, 'ns']]) {
        const d = div('poignee', p.x + a * p.l - 5, p.y + b * p.h - 5);
        d.style.cursor = c + '-resize';
        d.addEventListener('pointerdown', (ev) => etirer(ev, a, b));
      }
    }
    const z = rectangle();
    if (z) for (const c of z.cellules) { const p = placeDe(c); div('selcel', p.x, p.y, p.l, p.h); }
    calque.replaceChildren(...l);
  };
  const glisser = (ev, bouge, fin) => {
    ev.preventDefault();
    const x0 = ev.clientX, y0 = ev.clientY;
    let fait = false;
    const m = (e) => { if (!fait && Math.hypot(e.clientX - x0, e.clientY - y0) < 3) return; if (!fait) { fait = true; memoriser(); } bouge((e.clientX - x0) / zoom, (e.clientY - y0) / zoom, e); };
    const u = () => { removeEventListener('pointermove', m); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); if (fait) { miseEnPage(); champsImage(); } fin?.(); };
    addEventListener('pointermove', m); addEventListener('pointerup', u); addEventListener('pointercancel', u);
  };
  const etirer = (ev, a, b) => {
    const [l, h] = taille(image), x0 = parseFloat(image.style.left) || 0, y0 = parseFloat(image.style.top) || 0, coin = a !== 0.5 && b !== 0.5, libre = image.dataset.h === 'libre';
    const garde = coin && !image.dataset.f, max = dims().l;
    glisser(ev, (dx, dy) => {
      let nl = a === 0.5 ? l : Math.min(max, Math.max(8, l + (a ? dx : -dx))), nh = b === 0.5 ? h : Math.max(8, h + (b ? dy : -dy));
      if (garde) nh = (nl * h) / l;
      tailler(nl, nh);
      if (libre) { if (!a) image.style.left = x0 + l - nl + 'px'; if (!b) image.style.top = y0 + h - nh + 'px'; }
      dessinerCalque();
    });
  };
  const habiller = (h) => {
    if (!image) return;
    memoriser();
    const p = paraDe(image), a = placeDe(image), b = placeDe(p);
    for (const x of ['left', 'top', 'margin', 'shapeOutside']) image.style[x] = '';
    const libre = h === 'libre' || h === 'derriere';
    delete image.dataset.r;
    if (h === 'derriere') image.dataset.r = '1';
    if (h === 'ligne') delete image.dataset.h; else image.dataset.h = libre ? 'libre' : h;
    if (libre) { image.style.left = a.x - b.x + 'px'; image.style.top = a.y - b.y + 'px'; }
    if (h === 'gauche' || h === 'droite') p.prepend(image);
    fini();
    champsImage();
  };

  // ═════════ Images d'un fichier ouvert ═════════
  // data-a (à l'ouverture seulement) : position demandée par le fichier. Elle est convertie en marges autour de l'image, puis vérifiée.
  const MIN = 2.54 * CM; // en dessous de cette largeur, le texte ne passe pas à côté de l'image
  const cote = (g, d, w) => (w === 'haut' ? 'seule' : w === 'right' ? 'gauche' : w === 'left' ? 'droite' : g > MIN && g >= d ? 'droite' : d > MIN ? 'gauche' : 'seule');
  const ancrer = () => {
    const liste = [...doc.querySelectorAll('img[data-a]')], L = largeurMax();
    const lieux = (im) => { const p = paraDe(im), c = getComputedStyle(p), b = placeDe(p), g = parseFloat(c.marginLeft); return { p, y: b.y, x: b.x - g, l: b.l + g + parseFloat(c.marginRight), interieur: g + parseFloat(c.paddingLeft) + parseFloat(c.borderLeftWidth), bord: g + parseFloat(c.borderLeftWidth) }; };
    const lireInfo = (im) => {
      const a = JSON.parse(im.dataset.a), z = lieux(im), [w, h] = taille(im), f = [...P].reverse().find((q) => q.y <= z.y) || P[0], gx = (L - f.d.l) / 2, page0 = celDe(im) ? null : z;
      const [bx, lx] = { page: [gx, f.d.l], leftMargin: [gx, f.d.mg], rightMargin: [gx + f.d.l - f.d.md, f.d.md], margin: page0 ? [z.x, z.l] : [gx + f.d.mg, f.d.larg] }[a.h] || [z.x, z.l];
      const [by, ly] = { page: [f.y, f.d.h], margin: [f.y + f.d.mh, f.d.haut], topMargin: [f.y, f.d.mh], bottomMargin: [f.y + f.d.h - f.d.mb, f.d.mb] }[a.v] || [z.y, 0];
      const place = (al, b, l, t, o) => b + ({ left: 0, top: 0, inside: 0, center: (l - t) / 2, right: l - t, bottom: l - t, outside: l - t }[al] ?? o);
      return { im, p: z.p, w, h, wrap: a.w, x: place(a.ha, bx, lx, w, a.x) - z.x, y: place(a.va, by, ly, h, a.y) - z.y, l: z.l };
    }, infos = liste.map(lireInfo);
    const flottes = infos.filter((i) => i.wrap !== 'aucun');
    // Une image placée plus haut que son paragraphe est rattachée à un paragraphe d'avant, pour que le texte la contourne.
    for (const i of flottes) while (i.y < -2 && i.p.previousElementSibling?.nodeName === 'P' && !i.p.hasAttribute('data-sp') && !i.p.dataset.sec) { const q = i.p.previousElementSibling; i.y += placeDe(i.p).y - placeDe(q).y; i.p = q; }
    const faits = new Set();
    for (const i of flottes) {
      if (faits.has(i)) continue;
      // Les images côte à côte vont du même côté du texte.
      const g = [i];
      for (let n = 0; n < g.length; n++) for (const j of flottes) if (!g.includes(j) && !faits.has(j) && j.p === i.p && j.y < g[n].y + g[n].h && g[n].y < j.y + j.h) g.push(j);
      const c = cote(Math.min(...g.map((j) => j.x)), i.l - Math.max(...g.map((j) => j.x + j.w)), i.wrap);
      g.sort((a, b) => (c === 'droite' ? b.x - a.x : a.x - b.x)).forEach((j, n) => { faits.add(j); j.c = c; j.seule = c === 'seule' && n === g.length - 1; });
      const premier = [...i.p.childNodes].find((n) => !(n.nodeName === 'IMG' && n.dataset.h)) || null;
      for (const j of g) { i.p.insertBefore(j.im, premier); j.im.dataset.h = c === 'droite' ? 'droite' : 'gauche'; }
    }
    const regler1 = (i) => {
      const s = i.im.style, dr = i.c === 'droite';
      s[dr ? 'marginRight' : 'marginLeft'] = i.mx.toFixed(2) + 'px';
      s.marginTop = i.my.toFixed(2) + 'px';
      if (i.seule) s.marginRight = Math.max(0, i.l - i.x - i.w).toFixed(2) + 'px';
      s.shapeOutside = i.my > 0.5 ? `inset(${i.my.toFixed(2)}px 0 0 0)` : '';
    };
    for (const i of flottes) { const z = lieux(i.im); i.mx = i.c === 'droite' ? i.l - i.x - i.w : i.x - z.interieur; i.my = i.y; regler1(i); }
    for (let n = 0; n < 4; n++) { degager(); for (const i of flottes) {
      const z = lieux(i.im), b = placeDe(i.im), ex = i.x - (b.x - z.x), ey = i.y - (b.y - z.y);
      i.err = [ex, ey];
      if (Math.abs(ex) < 0.5 && Math.abs(ey) < 0.5) continue;
      i.mx += i.c === 'droite' ? -ex : ex; i.my += ey;
      regler1(i);
    } }
    miseEnPage(); titresEnHaut(); remonter();
    // Images sans habillage : en dernier, quand les paragraphes ne bougent plus.
    for (const { im, wrap } of infos) {
      if (wrap === 'aucun') { const i = lireInfo(im), z = lieux(im); im.style.left = (i.x - z.bord).toFixed(2) + 'px'; im.style.top = i.y.toFixed(2) + 'px'; }
      im.removeAttribute('data-a');
    }
  };

  // Tableau que le fichier fixe en haut d'une page (data-y) : il commence une page s'il est arrivé plus bas.
  const titresEnHaut = () => {
    // Deux tableaux fixés sur la même page peuvent être écrits dans le désordre : le plus haut passe devant.
    for (const t of doc.querySelectorAll('#doc>table[data-y]')) {
      const x = placement.find((q) => q.b === t);
      let n = t.nextElementSibling;
      while (n && blanc(n) && !n.hasAttribute('data-sp') && !n.dataset.sec) n = n.nextElementSibling;
      if (x && n?.dataset.y && !n.hasAttribute('data-sp') && !n.dataset.sec && x.haut < 2 * CM && +t.dataset.y > 5 * CM && +n.dataset.y + n.offsetHeight < +t.dataset.y + CM) { t.before(n); const p = n.nextElementSibling; if (p === t) n.after(creerP()); soigner(); miseEnPage(); }
    }
    for (const t of doc.querySelectorAll('#doc>table[data-y]')) {
      const y = +t.dataset.y, x = placement.find((q) => q.b === t), p = P[x?.page];
      t.removeAttribute('data-y');
      if (p && y < p.d.mh + 1.5 * CM && x.haut + p.d.mh > y + 2 * CM) { t.dataset.sp = '1'; miseEnPage(); }
    }
  };

  // Image qui dépasserait du bas de la page : elle remonte dans sa page, comme dans le logiciel d'origine, si elle était décalée vers le bas.
  const remonter = () => {
    for (let n = 0; n < 40; n++) {
      const x = placement.find((q) => q.trop > 0 && !q.b.dataset.vu); if (!x) break;
      x.b.dataset.vu = '1';
      const ims = [...x.b.querySelectorAll('img[data-h=gauche],img[data-h=droite]')], y = (im) => parseFloat(im.style.marginTop) || 0;
      if (ims.length !== 1 || y(ims[0]) < x.trop) continue;
      const v = y(ims[0]) - x.trop;
      ims[0].style.marginTop = v.toFixed(2) + 'px'; ims[0].style.shapeOutside = v > 0.5 ? `inset(${v.toFixed(2)}px 0 0 0)` : '';
      miseEnPage();
    }
    doc.querySelectorAll('[data-vu]').forEach((b) => b.removeAttribute('data-vu'));
  };

  // ═════════ Fenêtres et menus ═════════
  // valider(champs) renvoie un message d'erreur, ou rien pour fermer.
  const fenetre = (titre, corps, { ok = 'OK', annuler: non = 'Annuler', autres = [], valider, pret } = {}) => new Promise((resolve) => {
    noterSel();
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><h2>${xml(titre)}</h2><div class="db">${corps}<p class="err" role="alert" hidden></p></div><div class="df">${non ? `<button type="button" data-non>${xml(non)}</button>` : ''}${autres.map((a) => `<button type="submit" value="${a[0]}">${xml(a[1])}</button>`).join('')}<button type="submit" value="ok" class="ok">${xml(ok)}</button></div></form>`;
    document.body.append(d);
    const f = d.querySelector('form');
    let r = null;
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), choix = e.submitter?.value || 'ok';
      f.querySelectorAll('input[type=checkbox]').forEach((c) => { v[c.name] = c.checked; });
      const err = valider?.(v, choix);
      if (err) { const p = f.querySelector('.err'); p.textContent = err; p.hidden = false; return; }
      r = { ...v, choix };
      d.close();
    });
    d.querySelector('[data-non]')?.addEventListener('click', () => d.close());
    d.addEventListener('close', () => { d.remove(); reprendreSel(); resolve(r); });
    d.showModal();
    // Entrée valide avec le bouton principal, même s'il n'est pas le premier.
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.nodeName === 'INPUT') { e.preventDefault(); f.requestSubmit(f.querySelector('.ok')); } });
    pret?.(f);
  });
  const avertir = (t) => fenetre('Traitement de texte', `<p>${xml(t)}</p>`, { annuler: '' });

  let menuOuvert = null;
  const fermerMenu = () => { if (menuOuvert) { menuOuvert.b.setAttribute('aria-expanded', 'false'); menuOuvert.m.remove(); menuOuvert = null; } };
  const menu = (b, contenu) => {
    const meme = menuOuvert?.b === b;
    fermerMenu();
    if (meme) return;
    const m = document.createElement('div');
    m.className = 'menu';
    for (const x of contenu) {
      if (x === '-') m.append(document.createElement('hr'));
      else if (x instanceof Node) m.append(x);
      else if (typeof x === 'string') { const p = document.createElement('p'); p.textContent = x; m.append(p); } else { const y = document.createElement('button'); y.type = 'button'; if (x[2]) y.style.cssText = x[2]; y.textContent = x[0]; y.onclick = () => { fermerMenu(); x[1](); }; m.append(y); }
    }
    m.addEventListener('mousedown', (e) => { if (!/INPUT|SELECT|OPTION/.test(e.target.nodeName)) e.preventDefault(); });
    document.body.append(m);
    const r = b.getBoundingClientRect(), k = m.getBoundingClientRect();
    m.style.left = Math.max(4, Math.min(r.left, innerWidth - k.width - 4)) + 'px';
    m.style.top = Math.max(4, Math.min(r.bottom + 1, innerHeight - k.height - 4)) + 'px';
    b.setAttribute('aria-expanded', 'true');
    menuOuvert = { b, m };
  };
  addEventListener('pointerdown', (e) => { if (menuOuvert && !menuOuvert.m.contains(e.target) && !menuOuvert.b.contains(e.target)) fermerMenu(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOuvert) { const b = menuOuvert.b; fermerMenu(); b.focus(); } });
  const PALETTE = ['#ffffff', '#000000', '#eeece1', '#1f497d', '#4f81bd', '#c0504d', '#9bbb59', '#8064a2', '#4bacc6', '#f79646'];
  const melange = (c, f) => '#' + [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)).toString(16).padStart(2, '0'); }).join('');
  const VIVES = ['#c00000', '#ff0000', '#ffc000', '#ffff00', '#92d050', '#00b050', '#00b0f0', '#0070c0', '#002060', '#7030a0'];
  const palette = (b, f, rien, courantes = null) => {
    const grille2 = (l) => { const d = document.createElement('div'); d.className = 'coul'; for (const c of l) { const x = document.createElement('button'); x.type = 'button'; x.style.background = c; x.title = c; x.setAttribute('aria-label', 'Couleur ' + c); x.onclick = () => { fermerMenu(); f(c); }; d.append(x); } return d; };
    const autre = document.createElement('label'), i = document.createElement('input');
    i.type = 'color'; i.onchange = () => { fermerMenu(); f(i.value); };
    autre.append('Autre couleur : ', i);
    const tons = [0, 0.8, 0.6, 0.4, -0.25, -0.5].flatMap((t) => PALETTE.map((c, k) => (t === 0 ? c : k === 0 ? melange(c, -(0.05 + 0.1 * [0.8, 0.6, 0.4, -0.25, -0.5].indexOf(t))) : k === 1 ? melange(c, 0.5 - 0.1 * [0.8, 0.6, 0.4, -0.25, -0.5].indexOf(t)) : melange(c, t))));
    menu(b, courantes ? [grille2(courantes), [rien, () => f('')]] : [[rien, () => f('')], 'Couleurs', grille2(tons), 'Couleurs vives', grille2(VIVES), autre]);
  };
  const JAUNES = ['#ffff00', '#00ff00', '#00ffff', '#ff00ff', '#0000ff', '#ff0000', '#000080', '#008080', '#008000', '#800080', '#800000', '#808000', '#808080', '#c0c0c0', '#000000'];
  const coul = { surligner: '#ffff00', couleur: '#ff0000', fond: '#dbe5f1' };
  const barres = () => { for (const k in coul) $('b-' + k).style.background = coul[k] || 'transparent'; };
  const fond = (c) => {
    reprendreSel();
    if (c) coul.fond = c;
    barres();
    const z = zoneCellules();
    if (z) { memoriser(); z.cellules.forEach((x) => { x.style.backgroundColor = c; }); fini(); } else changerParas((p) => { p.style.backgroundColor = c; });
  };
  const etiquette = (t, champ) => { const l = document.createElement('label'); l.append(t, champ); return l; };

  const MENUS = {
    surligner: (b) => palette(b, (c) => { if (c) coul.surligner = c; barres(); mettre('backgroundColor', c); }, 'Aucun surlignage', JAUNES),
    couleur: (b) => palette(b, (c) => { if (c) coul.couleur = c; barres(); mettre('color', c); }, 'Automatique'),
    fond: (b) => palette(b, fond, 'Aucun fond'),
    puces: (b) => menu(b, [...Object.entries(PUCES).map(([k, v]) => [`${v}   Texte`, () => lister(k)]), '-', ['Aucune', () => lister('')]]),
    numeros: (b) => menu(b, [...Object.keys(NUMEROS).map((k) => [[1, 2, 3].map((n) => marque(k, n)).join('  '), () => lister(k)]), '-', ['Aucune', () => lister('')]]),
    interligne: (b) => menu(b, [...[1, 1.15, 1.5, 2, 2.5, 3].map((v) => [String(v).replace('.', ','), () => changerParas((p) => { p.style.lineHeight = v === 1 ? '' : (v * 1.22).toFixed(3); })]), '-',
      ['Ajouter un espace avant', () => changerParas((p) => { p.style.marginTop = '12pt'; })], ['Ajouter un espace après', () => changerParas((p) => { p.style.marginBottom = '10pt'; })], ['Supprimer les espaces', () => changerParas((p) => { p.style.marginTop = p.dataset.s ? '0pt' : ''; p.style.marginBottom = p.dataset.s ? '0pt' : ''; })]]),
    bordures: (b) => {
      const e = document.createElement('select'), c = document.createElement('input');
      e.innerHTML = '<option value="0.5 solid">fin (0,5 pt)</option><option value="0.75 solid">normal (0,75 pt)</option><option value="1.5 solid">épais (1,5 pt)</option><option value="3 solid">très épais (3 pt)</option><option value="2.25 double">double</option><option value="1 dashed">tirets</option><option value="1 dotted">pointillés</option>';
      e.value = `${traitMenu.e} ${traitMenu.s}`;
      e.onchange = () => { const [x, s] = e.value.split(' '); traitMenu.e = +x; traitMenu.s = s; };
      c.type = 'color'; c.value = traitMenu.c; c.oninput = () => { traitMenu.c = c.value; };
      reprendreSel();
      const tab = !!zoneCellules(), f = (q) => () => { reprendreSel(); bordures(q); };
      menu(b, [tab ? 'Cellules choisies' : 'Paragraphe', etiquette('Trait : ', e), etiquette('Couleur : ', c), '-', ...(tab ? [['Toutes les bordures', f('toutes')], ['Contour', f('cadre')], ['Intérieur', f('interieures')]] : [['Cadre', f('cadre')]]), ['En bas', f('bas')], ['En haut', f('haut')], ['À gauche', f('gauche')], ['À droite', f('droite')], '-', ['Aucune bordure', f('aucune')]]);
    },
    tableau: (b) => {
      const d = document.createElement('div'), t = document.createElement('p');
      d.className = 'quad'; t.textContent = 'Choisir la taille';
      const montre = (n) => { const c = n % 10, r = Math.floor(n / 10); [...d.children].forEach((x, i) => x.classList.toggle('on', i % 10 <= c && Math.floor(i / 10) <= r)); t.textContent = `${c + 1} colonne${c ? 's' : ''} × ${r + 1} ligne${r ? 's' : ''}`; };
      for (let i = 0; i < 80; i++) { const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', `${(i % 10) + 1} colonnes, ${Math.floor(i / 10) + 1} lignes`); x.onmouseenter = x.onfocus = () => montre(i); x.onclick = () => { fermerMenu(); tableau(Math.floor(i / 10) + 1, (i % 10) + 1); }; d.append(x); }
      menu(b, [t, d, ['Autre taille…', async () => { const r = await fenetre('Insérer un tableau', '<div class="deux"><label>Colonnes<input type="number" name="c" min="1" max="20" value="4"></label><label>Lignes<input type="number" name="l" min="1" max="100" value="12"></label></div>', { valider: (v) => (+v.c >= 1 && +v.c <= 20 && +v.l >= 1 && +v.l <= 100 ? '' : 'De 1 à 20 colonnes et de 1 à 100 lignes.') }); if (r) tableau(Math.round(r.l), Math.round(r.c)); }]]);
    },
    formes: (b) => menu(b, [['▭  Rectangle', () => insererForme('rect')], ['▢  Rectangle arrondi', () => insererForme('arrondi')], ['◯  Cercle, ovale', () => insererForme('ellipse')], ['△  Triangle', () => insererForme('triangle')], ['―  Trait', () => insererForme('trait')], ['|  Trait vertical', () => insererForme('vertical')], ['→  Flèche', () => insererForme('fleche')]]),
    symboles: (b) => {
      const d = document.createElement('div'); d.className = 'symb';
      for (const c of ['€', '°', '×', '÷', '±', '≈', '≠', '≤', '≥', '√', 'É', 'È', 'À', 'Ç', 'Ê', 'Œ', 'œ', 'æ', '«', '»', '…', '–', '—', '•', '→', '←', '↑', '↓', '⇒', '✓', '☐', '☑', '☎', '✉', '★', '©', '®', '²', '³', 'µ', 'Ω', 'π', 'α', 'β', 'Δ', 'λ', '½', '¼', '‰', '∞']) { const x = document.createElement('button'); x.type = 'button'; x.textContent = c; x.onclick = () => { fermerMenu(); taper(c); }; d.append(x); }
      menu(b, [d]);
    },
    marges: (b) => menu(b, [...[['Normales : 2,5 cm partout', [2.5, 2.5, 2.5, 2.5]], ['Moyennes : 2,5 cm et 2 cm', [2.5, 2, 2.5, 2]], ['Étroites : 1,27 cm partout', [1.27, 1.27, 1.27, 1.27]], ['Larges : 2,5 cm et 5 cm', [2.5, 5, 2.5, 5]]].map(([t, m]) => [t, () => changerPage({ m })]), '-', ['Personnaliser…', async () => {
      const ch = (n, t, v) => `<label>${t} (cm)<input type="number" name="${n}" min="0" max="8" step="0.1" value="${v}"></label>`, [h, d, ba, g] = sections()[secIci()].c.m;
      const r = await fenetre('Marges', `<div class="deux">${ch('h', 'Haut', h)}${ch('b', 'Bas', ba)}${ch('g', 'Gauche', g)}${ch('d', 'Droite', d)}</div>`, { valider: (v) => ([v.h, v.b, v.g, v.d].every((x) => x !== '' && +x >= 0 && +x <= 8) ? '' : 'Entrer des marges entre 0 et 8 cm.') });
      if (r) changerPage({ m: [+r.h, +r.d, +r.b, +r.g] });
    }]]),
    orientation: (b) => menu(b, [['Portrait', () => changerPage({ o: 'p' })], ['Paysage', () => changerPage({ o: 'l' })]]),
    cadre: (b) => menu(b, [['Aucune', () => changerPage({ cadre: '' })], ['Trait fin', () => changerPage({ cadre: '0.75pt solid #000000' })], ['Trait épais', () => changerPage({ cadre: '2.25pt solid #000000' })], ['Double trait', () => changerPage({ cadre: '2.25pt double #000000' })], ['Trait bleu', () => changerPage({ cadre: '1.5pt solid #1f497d' })]]),
    ffond: (b) => palette(b, (c) => forme({ f: c }), 'Aucun remplissage'),
    ftrait: (b) => { palette(b, (c) => forme({ c }), 'Aucun contour'); if (menuOuvert) { menuOuvert.m.append(document.createElement('hr')); for (const e of [1, 2, 4, 6]) { const x = document.createElement('button'); x.type = 'button'; x.textContent = `Épaisseur ${e}`; x.onclick = () => { fermerMenu(); forme({ e }); }; menuOuvert.m.append(x); } } },
  };
  const forme = (x) => { if (!image?.dataset.f) return; memoriser(); image.dataset.f = JSON.stringify({ ...JSON.parse(image.dataset.f), ...x }); dessiner(image); fini(); };
  // Les marges et l'orientation changent pour la section du curseur ; l'en-tête, là où il a été défini.
  const changerPage = (x, k = null) => {
    reprendreSel(); memoriser();
    k ??= secIci();
    const S = sections(), avant = dims(S[k].c).larg;
    if (x.tete || x.pied) while (k && !lireSec(S[k].b)[x.tete ? 'tete' : 'pied']) k--;
    if (k) S[k].b.dataset.sec = JSON.stringify({ ...lireSec(S[k].b), ...x }); else page = { ...page, ...x };
    const larg = dims(sections()[k].c).larg;
    if (larg !== avant) for (let b = S[k].b || doc.firstElementChild; b && b !== S[k + 1]?.b; b = b.nextElementSibling) if (b.nodeName === 'TABLE') { const tot = largeurs(b).reduce((a, c) => a + c, 0); if (Math.abs(tot - avant) < 2 || tot > larg) ajuster(b, larg / tot); }
    fini(); dessinerRegle();
  };
  const tableau = (l, c) => { reprendreSel(); memoriser(); const t = creerTableau(l, c, placeDans(sel().anchorNode)); insererBlocs([t]); curseur(t.querySelector('p'), 0); fini(); };
  const taper = (t) => { reprendreSel(); memoriser(); effacerSel(); natif('insertText', t); fini(); };

  const lien = async () => {
    reprendreSel();
    const a = element(sel().anchorNode)?.closest('a'), t = a ? a.textContent : rectangle() ? '' : sel().toString().replace(/\n/g, ' ');
    const r = await fenetre('Lien', `<label>Texte à afficher<input name="t" value="${xml(t)}"></label><label>Adresse (site ou mail)<input name="u" value="${xml(a?.getAttribute('href') || '')}" placeholder="https://… ou prenom@exemple.fr"></label>`, {
      autres: a ? [['oter', 'Retirer le lien']] : [], valider: (v, c) => (c === 'oter' || adresse(v.u) ? '' : 'Entrer une adresse de site ou de mail.'),
    });
    if (!r) return;
    memoriser();
    if (r.choix === 'oter') { a.replaceWith(...a.childNodes); fini(); return; }
    const n = a || document.createElement('a'), u = adresse(r.u);
    n.href = u;
    if (!a || r.t !== a.textContent) n.textContent = r.t.trim() || r.u.trim();
    if (!a) insererEnLigne(n, document.createTextNode(ZW));
    fini();
  };
  const adresse = (u) => { u = u.trim(); if (/^[^\s@/:]+@[^\s@]+\.\w+$/.test(u)) return 'mailto:' + u; if (/^(https?:\/\/|mailto:)\S+$/i.test(u)) return u; return /^[^\s:]+\.[a-z]{2,}(\/\S*)?$/i.test(u) ? 'https://' + u : ''; };

  const equation = async (e) => {
    reprendreSel();
    const b = [['a/b', '()/()', 1], ['x²', '^2'], ['xⁿ', '^()', 2], ['x₁', '_1'], ['√', '√()', 2], ['∛', 'racine(3 ; )', 11], [Equations.html('vec(AB)'), 'vec()', 4], [Equations.html('barre(x)'), 'barre()', 6], ['×', '×'], ['÷', '÷'], ['≈', '≈'], ['≠', '≠'], ['≤', '≤'], ['≥', '≥'], ['±', '±'], ['π', 'π'], ['α', 'α'], ['Δ', 'Δ'], ['λ', 'λ'], ['Ω', 'Ω'], ['°', '°'], ['∞', '∞'], ['→', '→'], ['∈', '∈']];
    const r = await fenetre('Équation', `<label>Écrire l’équation sur une ligne<input name="t" autocomplete="off" spellcheck="false" value="${xml(e?.dataset.e || '')}" placeholder="(3x+2)/4 = √(x+1)"></label><div class="eq-b">${b.map((x, i) => `<button type="button" data-b="${i}">${x[0]}</button>`).join('')}</div><div class="apercu" aria-live="polite"></div><p>Fraction : <b>a/b</b> · puissance : <b>x^2</b> · indice : <b>u_1</b> · racine : <b>√(x+1)</b> · texte droit : <b>"cm"</b>. Mettre des parenthèses autour de ce qui va ensemble : elles disparaissent dans les fractions.</p>`, {
      ok: e ? 'Modifier' : 'Insérer', valider: (v) => (v.t.trim() ? '' : 'Écrire une équation.'),
      pret: (f) => {
        const i = f.elements.t, voir = () => { f.querySelector('.apercu').innerHTML = i.value.trim() ? Equations.html(i.value) : ''; };
        i.addEventListener('input', voir); voir(); i.focus();
        f.querySelector('.eq-b').addEventListener('click', (ev) => {
          const x = b[ev.target.closest('button')?.dataset.b]; if (!x) return;
          const choix = i.value.slice(i.selectionStart, i.selectionEnd), t = choix && x[1].includes('()') ? x[1].replace('()', `(${choix})`) : x[1], o = i.selectionStart;
          i.setRangeText(t, i.selectionStart, i.selectionEnd, 'end');
          if (x[2] && !choix) i.setSelectionRange(o + x[2], o + x[2]);
          i.focus(); voir();
        });
      },
    });
    if (!r) return;
    memoriser();
    const n = creerEq(r.t.trim());
    if (e) { n.style.cssText = e.style.cssText; e.replaceWith(n); apres(n); } else insererEnLigne(n);
    soigner();
    fini();
  };
  const entete = async (quoi, k = secIci()) => {
    const e = sections()[k].c[quoi], pied = quoi === 'pied', opt = (v, t, c) => `<option value="${v}"${v === c ? ' selected' : ''}>${t}</option>`;
    const r = await fenetre(pied ? 'Pied de page' : 'En-tête', `<label>Texte, répété sur chaque page<input name="t" value="${xml(e.t)}"></label><div class="deux"><label>Position<select name="a">${opt('left', 'À gauche', e.a)}${opt('center', 'Au centre', e.a)}${opt('right', 'À droite', e.a)}</select></label><label>Numéro de page<select name="n">${opt('', 'Aucun', e.n || '')}${opt('n', '1', e.n)}${opt('nt', 'Page 1 sur 2', e.n)}</select></label></div>`);
    if (r) changerPage({ [quoi]: { t: r.t.trim(), a: r.a, n: r.n } }, k);
  };

  // ═════════ Rechercher, remplacer ═════════
  const chercher = (rempl) => { const s = dansDoc() && !rectangle() ? sel().toString() : ''; const c = $('chercher'); c.hidden = false; c.querySelector('.rempl').hidden = !rempl; if (s && !s.includes('\n')) $('ch-t').value = s; $('ch-e').textContent = ''; $('ch-t').focus(); $('ch-t').select(); };
  const suivant = () => {
    const q = $('ch-t').value.toLowerCase(); if (!q) return false;
    const l = paras(), r = memo && doc.contains(memo[2]) ? (() => { const g = document.createRange(); const [a, b] = [position(memo[0], memo[1]), position(memo[2], memo[3])]; const ia = l.indexOf(a[0]), ib = l.indexOf(b[0]); return ia > ib || (ia === ib && a[1] > b[1]) ? [ia, a[1]] : [ib, b[1]]; })() : [0, 0];
    for (let k = 0; k <= l.length; k++) {
      const i = (r[0] + k) % l.length, o = texteP(l[i]).toLowerCase().indexOf(q, k ? 0 : r[1]);
      if (o >= 0 && !(k === l.length && o >= r[1])) { doc.focus({ preventScroll: true }); choisir(l[i], o, l[i], o + q.length); voirCurseur(); $('ch-e').textContent = ''; return true; }
      if (k === l.length && o >= 0) { doc.focus({ preventScroll: true }); choisir(l[i], o, l[i], o + q.length); return true; }
    }
    $('ch-e').textContent = 'Aucun résultat';
    return false;
  };
  const remplacerUn = () => {
    reprendreSel();
    if (sel().toString().toLowerCase() === $('ch-t').value.toLowerCase() && $('ch-t').value) { memoriser(); if ($('ch-r').value) natif('insertText', $('ch-r').value); else natif('delete'); fini(); }
    suivant();
  };
  const remplacerTout = () => {
    const q = $('ch-t').value.toLowerCase(), v = $('ch-r').value; if (!q) return;
    reprendreSel(); memoriser();
    let n = 0;
    for (const p of paras()) {
      const t = texteP(p).toLowerCase(), l = [];
      for (let o = t.indexOf(q); o >= 0; o = t.indexOf(q, o + q.length)) l.push(o);
      for (const o of l.reverse()) { // de la fin vers le début : les positions restent justes
        const r = document.createRange(), a = point(p, o + 1), b = point(p, o + q.length);
        if (estTexte(a[0])) r.setStart(a[0], a[1] - 1); else r.setStart(...point(p, o));
        r.setEnd(...b);
        const premier = r.startContainer, i = r.startOffset;
        r.deleteContents();
        if (estTexte(premier)) premier.insertData(i, v); else r.insertNode(document.createTextNode(v));
        n++;
      }
      if (l.length) { recoller(p); if (!p.textContent && !p.querySelector('img,.eq,br')) p.replaceChildren(document.createElement('br')); }
    }
    curseur(paras()[0], 0);
    fini();
    $('ch-e').textContent = n ? `${n} remplacement${n > 1 ? 's' : ''}` : 'Aucun résultat';
  };

  // ═════════ Copier, coller ═════════
  let presse = null;
  const copie = () => {
    const z = rectangle(), boite = document.createElement('div');
    if (z) {
      const t = document.createElement('table'), tb = document.createElement('tbody'), cg = document.createElement('colgroup');
      cols(z.t).slice(z.c, z.c2 + 1).forEach((c) => cg.append(c.cloneNode()));
      for (let r = z.r; r <= z.r2; r++) { const tr = document.createElement('tr'); for (const x of new Set(z.g[r].slice(z.c, z.c2 + 1))) if (x.parentNode === z.t.rows[r]) tr.append(x.cloneNode(true)); tb.append(tr); }
      t.append(cg, tb);
      poserLargeurs(t, largeurs(z.t).slice(z.c, z.c2 + 1));
      boite.append(t);
    } else {
      const r = sel().getRangeAt(0);
      boite.append(r.cloneContents());
      if (boite.querySelector(':scope > tr, :scope > tbody, :scope > td')) return null;
      // Chaque morceau copié garde toute sa mise en forme, même collé ailleurs.
      const vifs = [], w = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT), c = document.createTreeWalker(boite, NodeFilter.SHOW_TEXT), clones = [];
      for (let n = w.nextNode(); n; n = w.nextNode()) if (r.intersectsNode(n)) vifs.push(n);
      for (let n = c.nextNode(); n; n = c.nextNode()) clones.push(n);
      if (vifs.length === clones.length) clones.forEach((n, i) => {
        if (!n.length || n.parentNode.closest('.eq') || !n.data.trim()) return;
        const a = allure(vifs[i]), s = isoler(n), petit = a.va ? 0.65 : 1;
        s.style.cssText = `font-family:${pile(a.police)};font-size:${a.taille * petit}pt;font-weight:${a.gras ? 700 : 400};font-style:${a.italique ? 'italic' : 'normal'};color:${a.couleur};${a.souligne || a.barre ? `text-decoration:${a.souligne ? 'underline ' : ''}${a.barre ? 'line-through' : ''};` : ''}${a.fond ? `background-color:${a.fond};` : ''}${a.va ? `vertical-align:${a.va}` : ''}`;
      });
    }
    boite.querySelectorAll('.eq').forEach((e) => { if (e.style.length === 0) e.removeAttribute('style'); });
    boite.querySelectorAll('[data-sec]').forEach((e) => e.removeAttribute('data-sec'));
    return boite;
  };
  const surCopie = (e, coupe) => {
    if (!dansDoc() || (sel().isCollapsed && !image)) return;
    let b;
    if (image) { b = document.createElement('div'); b.append(image.cloneNode()); } else b = copie();
    if (!b) return;
    e.preventDefault();
    const id = Math.random().toString(36).slice(2), txt = (b.querySelector('p') ? paras(b).map((p) => { const td = p.closest('td'); return texteP(p) + (td && td.nextElementSibling && p === td.lastElementChild ? '\t' : '\n'); }).join('').replace(/\n$/, '') : texteP(b)).replace(/[\u200b\ufffc]/g, '');
    presse = { id, n: [...b.childNodes].map((x) => x.cloneNode(true)) };
    b.querySelectorAll('img').forEach((im) => { if (IMAGES[im.dataset.i]) im.src = IMAGES[im.dataset.i].data; else im.remove(); });
    b.querySelectorAll('.eq').forEach((x) => x.replaceWith(x.dataset.e));
    e.clipboardData.setData('text/plain', txt);
    e.clipboardData.setData('text/html', `<!--texte:${id}-->${b.innerHTML}`);
    if (coupe) { memoriser(); if (image) { const im = image; choisirImage(null); const p = paraDe(im); im.remove(); soigner(); curseur(p, 0); } else effacerSel(); fini(); }
  };
  const collerInterne = () => {
    const n = presse.n.map((x) => x.cloneNode(true)), boite = document.createElement('div');
    boite.append(...n);
    hydrater(boite);
    if (n.some((x) => x.nodeName === 'P' || x.nodeName === 'TABLE')) insererBlocs([...boite.children]);
    else if (n.length) insererEnLigne(...boite.childNodes);
  };
  const coller = (dt) => {
    const html = dt.getData('text/html'), txt = dt.getData('text/plain'), im = [...dt.files].filter((f) => f.type.startsWith('image/'));
    if (presse && html.includes(`texte:${presse.id}-->`)) { memoriser(); collerInterne(); soigner(); fini(); } else if (txt.trim()) { memoriser(); insererTexte(txt); fini(); } else if (im.length) insererImages(im);
    else if (/<img/i.test(html)) avertir('Cette image ne peut pas être copiée depuis ce site. L’enregistrer sur l’ordinateur, puis utiliser Insertion, Image.');
  };
  const collerBouton = async () => {
    reprendreSel();
    try {
      const dt = new DataTransfer();
      for (const x of await navigator.clipboard.read()) for (const t of x.types) { const b = await x.getType(t); if (t.startsWith('image/')) dt.items.add(new File([b], 'image', { type: t })); else dt.setData(t, await b.text()); }
      // Le navigateur retire le repère des copies internes : comparer le texte.
      if (presse && !dt.files.length) { const d = document.createElement('div'); d.append(...presse.n.map((n) => n.cloneNode(true))); const nu2 = (s) => s.replace(/[\s\u200b\ufffc]/g, ''); if (nu2(d.textContent) && !d.querySelector('.eq') && nu2(d.textContent) === nu2(dt.getData('text/plain'))) { memoriser(); collerInterne(); soigner(); fini(); return; } }
      coller(dt);
    } catch (e) { avertir('Le navigateur n’autorise pas ce bouton. Utiliser les touches Ctrl + V.'); }
  };

  // ═════════ Fichiers ═════════
  const PDF = 'Dans la fenêtre d’impression, choisir la destination « Enregistrer au format PDF », puis le dossier.';
  let prenomDit = '', classeDite = '', nomDit = '';
  const enregistrer = async () => {
    let c0 = classeDite;
    try { c0 ||= (sessionStorage.getItem('classe') || '').toUpperCase(); } catch (e) {}
    const r = await fenetre('Enregistrer sous', `<div class="deux"><label>Classe<select name="c"><option value="">Choisir</option>${['2MTNE', '1MCVA', '1MCVB', 'TMCVA', 'TMCVB'].map((c) => `<option${c === c0 ? ' selected' : ''}>${c}</option>`).join('')}</select></label><label>Prénom<input name="p" autocomplete="off" value="${xml(prenomDit)}"></label></div>
<label>Nom du document<input name="n" autocomplete="off" placeholder="CV, Lettre de motivation…" value="${xml(nomDit)}"></label>
<label>Nom du fichier<input name="f" autocomplete="off" value="${xml(nomFichier)}"></label>
<label>Format<select name="t"><option value="docx">.docx : pour le modifier plus tard</option><option value="pdf">PDF : pour l’envoyer ou l’imprimer</option></select></label><p data-aide></p>`, {
      ok: 'Enregistrer', valider: (v) => (nettoyer(v.f) ? '' : 'Donner un nom au fichier.'),
      pret: (f) => {
        const e = f.elements;
        let main = false;
        const propose = () => { if (!main) e.f.value = [e.c.value, e.p.value, e.n.value].map((x) => nettoyer(x).replace(/\s+/g, '_')).filter(Boolean).join('_'); };
        const aide = () => { f.querySelector('[data-aide]').textContent = e.t.value === 'pdf' ? PDF : window.showSaveFilePicker ? 'Choisir ensuite le dossier : Documents est proposé.' : 'Le fichier arrive dans le dossier Téléchargements.'; };
        for (const k of ['c', 'p', 'n']) e[k].addEventListener('input', propose);
        e.f.addEventListener('input', () => { main = e.f.value !== ''; });
        e.t.addEventListener('change', aide);
        propose(); aide();
        (e.c.value ? e.p.value ? e.n : e.p : e.c).focus();
      },
    });
    if (!r) return;
    classeDite = r.c; prenomDit = r.p; nomDit = r.n;
    const nom = nettoyer(r.f).replace(/\.(docx|pdf)$/i, '');
    nommer(nom);
    if (r.t === 'pdf') { imprimer(); return; }
    const type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    let cible = null;
    if (window.showSaveFilePicker) {
      try { cible = await showSaveFilePicker({ suggestedName: nom + '.docx', startIn: 'documents', types: [{ description: 'Document .docx', accept: { [type]: ['.docx'] } }] }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    try {
      const blob = await window.TexteDocx.ecrire();
      if (cible) { const w = await cible.createWritable(); await w.write(blob); await w.close(); nommer(cible.name.replace(/\.docx$/i, '')); dire(`✓ Fichier enregistré : ${cible.name}`); } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = nom + '.docx';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        dire(`✓ Fichier téléchargé : ${nom}.docx`);
      }
    } catch (e) { console.error(e); avertir('Le fichier n’a pas pu être enregistré. Essayer un autre dossier ou un autre nom.'); }
  };
  const nettoyer = (s) => s.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/^[\s.]+|[\s.]+$/g, '').slice(0, 100);
  const nommer = (n) => { nomFichier = n; $('titre').textContent = `${n || 'Document1'} – Traitement de texte`; };
  const dire = (t) => { $('etat').textContent = t; clearTimeout(minuterieMots); setTimeout(etat, 6000); };
  const ouvrir = async (f) => {
    if (/\.doc$/i.test(f.name)) { avertir('L’ancien format .doc ne peut pas être lu. Ouvrir ce fichier dans son logiciel, l’enregistrer en .docx, puis recommencer.'); return; }
    let lu;
    try {
      if (/\.txt$/i.test(f.name)) { const b = await f.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1252').decode(b); } lu = { blocs: t.replace(/\r\n?/g, '\n').split('\n').map((l) => { const p = document.createElement('p'); p.append(l || document.createElement('br')); return p; }), page: PAGE0(), notes: [] }; } else lu = await window.TexteDocx.lire(await f.arrayBuffer());
    } catch (e) { console.error(e); avertir('Ce fichier ne peut pas être lu. Vérifier que c’est bien un fichier .docx, sans mot de passe.'); return; }
    const plein = !vide(doc) || doc.querySelector('table');
    if (plein || lu.notes.length) {
      const r = await fenetre(`Ouvrir « ${f.name} » ?`, `${plein ? '<p>Le document affiché sera remplacé. L’enregistrer avant, si besoin.</p>' : ''}${lu.notes.length ? `<p>Ne sera pas repris à l’identique :</p><ul>${lu.notes.map((n) => `<li>${xml(n)}</li>`).join('')}</ul><p>Le fichier d’origine n’est pas modifié.</p>` : ''}`, { ok: 'Ouvrir' });
      if (!r) return;
    }
    memoriser();
    choisirImage(null);
    doc.replaceChildren(...lu.blocs);
    page = lu.page;
    hydrater(doc); soigner();
    nommer(nettoyer(f.name.replace(/\.(docx|txt)$/i, '')));
    vue.scrollTop = 0;
    curseur(paras()[0], 0);
    fini(); ancrer(); fini(); dessinerRegle();
  };
  const nouveau = async () => {
    if (!vide(doc) || doc.querySelector('table') || page.tete.t || page.pied.t) { if (!(await fenetre('Nouveau document', '<p>Effacer la page et commencer un document vierge ? Ce qui n’a pas été enregistré dans un fichier sera perdu.</p>', { ok: 'Effacer et commencer' }))) return; }
    choisirImage(null);
    doc.replaceChildren(creerP());
    page = PAGE0(); passe = []; futur = []; genre = '';
    prenomDit = ''; nomDit = ''; nommer('');
    vue.scrollTop = 0;
    curseur(paras()[0], 0);
    fini(); dessinerRegle();
  };

  // Impression et PDF : chaque page est recopiée telle qu'elle est à l'écran.
  const styleImp = document.head.appendChild(document.createElement('style'));
  const preparerImpression = () => {
    miseEnPage();
    const S = sections(), boite = $('impression'), papier = (o) => `size:${o === 'p' ? '210mm 297mm' : '297mm 210mm'};margin:0`;
    styleImp.textContent = `@page{${papier(page.o)}}@page autre{${papier(page.o === 'p' ? 'l' : 'p')}}`;
    // Garde d'un tableau ce qui est sur la page i ; une ligne coupée est refermée en bas et rouverte en haut.
    const garder = (t, c, i) => {
      const g = grille(t), l = [...t.rows], m = [...c.rows], ici = l.map((x) => { const q = lieux.get(x); return !q || (q.de <= i && q.a >= i); });
      l.forEach((x, j) => {
        const q = lieux.get(x);
        if (!ici[j] || !q || q.de === q.a) return;
        const a = Math.max(q.y, P[i].t), z = Math.min(q.z, P[i].t + P[i].d.haut);
        m[j].style.height = z - a - 1 + 'px';
        [...x.cells].forEach((y, k) => { const d = m[j].cells[k]; d.style.verticalAlign = 'top'; const enfants = [...d.children]; [...y.children].forEach((b, n) => { const o = lieux.get(b); if (o && (o.de > i || o.a < i)) enfants[n].remove(); else if (o && b.nodeName === 'TABLE' && o.a > o.de) garder(b, enfants[n], i); }); if (!d.children.length || (y.rowSpan > 1 && q.de < i)) d.replaceChildren(creerP()); });
      });
      const j0 = ici.indexOf(true);
      if (j0 > 0) { // cellules fusionnées commencées plus haut
        let avant = null;
        for (const x of new Set(g[j0])) {
          const k = coord(g, x);
          if (k.r < j0) { const v = x.cloneNode(false); v.rowSpan = k.r2 - j0 + 1; v.append(creerP()); if (avant) avant.after(v); else m[j0].prepend(v); avant = v; } else avant = m[j0].cells[avant ? [...m[j0].cells].indexOf(avant) + 1 : 0];
        }
      }
      m.forEach((x, j) => { if (!ici[j]) x.remove(); });
    };
    boite.replaceChildren(...P.map((p, i) => {
      const f = document.createElement('div'), t = document.createElement('div'), d = p.d, c0 = S[p.s].c;
      f.className = 'imp';
      f.style.cssText = `width:${d.l}px;height:${d.h - 1}px${c0.o === page.o ? '' : ';page:autre'}`;
      decorPage(f, p.no, nbPages, c0);
      t.className = 'texte';
      t.style.cssText = `left:${d.mg}px;top:${d.mh}px;width:${d.larg}px`;
      let premier = true;
      for (const x of placement) {
        if (x.page > i || x.fin < i) continue;
        const c = x.b.cloneNode(true);
        if (x.b.nodeName === 'TABLE' && x.fin > x.page) garder(x.b, c, i);
        if (x.mt !== null && !premier) { c.style.marginTop = `${x.mt}px`; c.style.clear = 'none'; }
        if (premier) c.style.marginTop = x.page < i ? (x.b.nodeName === 'TABLE' ? '0' : `${P[x.page].t + x.haut - p.t}px`) : `${x.haut}px`;
        c.querySelectorAll?.('[contenteditable]').forEach((e) => e.removeAttribute('contenteditable'));
        t.append(c);
        if (!flotte(x.b)) premier = false;
      }
      f.append(t);
      return f;
    }));
  };
  const titrePage = document.title;
  let pretImp = false; // pages déjà prêtes, images comprises
  addEventListener('beforeprint', () => { if (!pretImp) preparerImpression(); document.title = nomFichier || 'Document'; });
  addEventListener('afterprint', () => { pretImp = false; document.title = titrePage; $('impression').replaceChildren(); });
  const preparer = async () => { preparerImpression(); await Promise.all([...$('impression').querySelectorAll('img')].map((i) => i.decode().catch(() => {}))); pretImp = true; };
  const imprimer = async () => { await preparer(); print(); pretImp = false; };

  // ═════════ Commandes du ruban ═════════
  const TOUCHES = {}; // rempli plus bas
  const aligner = (v) => changerParas((p) => { p.style.textAlign = v === 'left' ? '' : v; });
  const verticale = (v) => { reprendreSel(); const z = zoneCellules(); if (!z) return; memoriser(); z.cellules.forEach((c) => { c.style.verticalAlign = v === 'top' ? '' : v; }); fini(); };
  const pas = (sens) => { reprendreSel(); const t = allure(ici()).taille, l = sens > 0 ? TAILLES.find((x) => x > t) || t + 10 : [...TAILLES].reverse().find((x) => x < t) || Math.max(1, t - 1); mettre('fontSize', Math.min(400, l) + 'pt'); };
  const ACTIONS = {
    nouveau, enregistrer, imprimer, ouvrir: () => { $('f-doc').value = ''; $('f-doc').click(); }, annuler, retablir,
    coller: collerBouton, copier: () => { reprendreSel(); document.execCommand('copy'); }, couper: () => { reprendreSel(); document.execCommand('cut'); },
    pinceau: () => { if (pinceau) { pinceau = null; boutons(); return; } reprendreSel(); const p = position(sel().anchorNode, sel().anchorOffset)[0]; pinceau = { a: allure(ici()), css: p.style.cssText, s: p.dataset.s, l: p.dataset.l, n: p.dataset.n, t: p.dataset.t }; boutons(); },
    gras: () => basculer('fontWeight', 'gras', '700', '400'), italique: () => basculer('fontStyle', 'italique', 'italic', 'normal'), souligne: () => basculer('underline', 'souligne', true, false), barre: () => basculer('line-through', 'barre', true, false),
    indice: () => basculer('verticalAlign', 'va', 'sub', ''), exposant: () => basculer('verticalAlign', 'va', 'super', ''),
    plusgrand: () => pas(1), pluspetit: () => pas(-1), effacerforme: effacerForme,
    surligner: () => { reprendreSel(); mettre('backgroundColor', allure(ici()).fond === coul.surligner ? '' : coul.surligner); }, couleur: () => mettre('color', coul.couleur), fondpara: () => fond(coul.fond),
    puces: () => { reprendreSel(); lister(PUCES[listeIci()] ? '' : 'puce'); }, numeros: () => { reprendreSel(); lister(NUMEROS[listeIci()] ? '' : 'num'); }, moinsretrait: () => retrait(-1), plusretrait: () => retrait(1),
    gauche: () => aligner('left'), centrer: () => aligner('center'), droite: () => aligner('right'), justifier: () => aligner('justify'),
    marques: () => { doc.classList.toggle('marques'); boutons(); }, rechercher: () => chercher(false), remplacer: () => chercher(true),
    toutselect: () => { doc.focus(); const l = paras(); choisir(l[0], 0, l[l.length - 1], longueur(l[l.length - 1])); },
    sautpage: () => { reprendreSel(); if (celDe(sel().anchorNode)) { avertir('Un saut de page ne peut pas être placé dans un tableau.'); return; } memoriser(); effacerSel(); natif('insertParagraph'); const p = position(sel().anchorNode, sel().anchorOffset)[0]; p.dataset.sp = '1'; soigner(); fini(); },
    image: () => { noterSel(); $('f-image').value = ''; $('f-image').click(); }, trait: () => changerParas((p) => { p.style.borderBottom = `${traitMenu.e}pt ${traitMenu.s} ${traitMenu.c}`; p.style.paddingBottom = '1pt'; }),
    sanstaquets: () => changerParas((p) => { delete p.dataset.t; }),
    lien, entete: () => entete('tete'), pied: () => entete('pied'), equation: () => equation(), date: () => taper(new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ')),
    orthographe: () => { doc.spellcheck = !doc.spellcheck; doc.blur(); reprendreSel(); boutons(); },
    statistiques: () => { const t = paras().map(texteP).join('').replace(/[\u200b\n]/g, ''); avertir(`${nbPages} page${nbPages > 1 ? 's' : ''}, ${mots()} mots, ${t.length} caractères (${t.replace(/\s/g, '').length} sans les espaces).`); },
    regle: () => { $('regle').toggleAttribute('hidden'); boutons(); }, zoom100: () => regler(1), zoomlargeur: () => regler(zoomLargeur()), zoompage: () => regler((vue.clientHeight - 24) / dims().h), zmoins: () => regler(zoom - 0.1), zplus: () => regler(zoom + 0.1),
    ligneavant: () => insererLigne(false), ligneapres: () => insererLigne(true), colavant: () => insererColonne(false), colapres: () => insererColonne(true), suppligne: supprimerLignes, suppcol: supprimerColonnes,
    supptableau: () => { const z = zoneCellules(); if (z) { memoriser(); oterTableau(z.t); fini(); } }, fusionner, scinder, egaliser: () => { const z = zoneCellules(); if (z) { memoriser(); const l = largeurs(z.t), m = l.reduce((a, b) => a + b, 0) / l.length; poserLargeurs(z.t, l.map(() => m)); fini(); } },
    vhaut: () => verticale('top'), vmilieu: () => verticale('middle'), vbas: () => verticale('bottom'),
    'h-ligne': () => habiller('ligne'), 'h-gauche': () => habiller('gauche'), 'h-droite': () => habiller('droite'), 'h-libre': () => habiller('libre'), 'h-derriere': () => habiller('derriere'), suppimage: () => { if (!image) return; memoriser(); const im = image, p = paraDe(im); choisirImage(null); im.remove(); soigner(); doc.focus({ preventScroll: true }); curseur(p, 0); fini(); },
    'ch-suivant': suivant, 'ch-un': remplacerUn, 'ch-tout': remplacerTout, 'ch-fermer': () => { $('chercher').hidden = true; reprendreSel(); },
  };
  const DE_TABLEAU = ['ligneavant', 'ligneapres', 'colavant', 'colapres', 'suppligne', 'suppcol', 'supptableau', 'fusionner', 'scinder', 'egaliser'];
  const lancer = (c) => { if (DE_TABLEAU.includes(c)) reprendreSel(); ACTIONS[c]?.(); };
  let ongletCourant = 'accueil';
  const onglet = (t) => {
    ongletCourant = t;
    $('onglets').querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('aria-selected', b.dataset.t === t); });
    document.querySelectorAll('.ribbon').forEach((r) => { r.hidden = r.dataset.r !== t; });
  };
  // Fin d'une commande : mettre en page et rafraîchir les boutons.
  const fini = () => { genre = ''; noterSel(); miseEnPage(); boutons(); voirCurseur(); };

  const bouton = (c, oui) => document.querySelectorAll(`[data-c="${c}"]`).forEach((b) => { if (!b.closest('.ribbon')) return; b.classList.toggle('on', !!oui); b.setAttribute('aria-pressed', !!oui); });
  const boutons = () => {
    bouton('marques', doc.classList.contains('marques')); bouton('orthographe', doc.spellcheck); bouton('regle', !$('regle').hasAttribute('hidden')); bouton('pinceau', pinceau);
    if (image) for (const h of ['ligne', 'gauche', 'droite', 'libre', 'derriere']) bouton('h-' + h, (image.dataset.r ? 'derriere' : image.dataset.h || 'ligne') === h);
    if (!dansDoc()) return;
    const a = allure(ici()), p = position(sel().anchorNode, sel().anchorOffset)[0], c = getComputedStyle(p);
    for (const k of ['gras', 'italique', 'souligne', 'barre']) bouton(k, a[k]);
    bouton('indice', a.va === 'sub'); bouton('exposant', a.va === 'super');
    choixListe($('police'), a.police); choixListe($('taille'), String(a.taille));
    const al = { center: 'centrer', right: 'droite', justify: 'justifier' }[c.textAlign] || 'gauche';
    for (const k of ['gauche', 'centrer', 'droite', 'justifier']) bouton(k, k === al);
    bouton('puces', PUCES[p.dataset.l]); bouton('numeros', NUMEROS[p.dataset.l]);
    $('styles').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.st === (p.dataset.s || '')));
    if ($('regle').dataset.cle !== cleRegle(origine())) dessinerRegle();
    const champ = (id, v) => { if (document.activeElement !== $(id)) $(id).value = Math.round(v * 100) / 100; };
    champ('ret-g', (parseFloat(c.marginLeft) || 0) / CM); champ('ret-l', (parseFloat(c.textIndent) || 0) / CM);
    champ('esp-a', p.style.marginTop ? parseFloat(p.style.marginTop) : STYLES[p.dataset.s || '']?.avant || 0); champ('esp-b', p.style.marginBottom ? parseFloat(p.style.marginBottom) : STYLES[p.dataset.s || '']?.apres || 0);
    const t = $('onglets').querySelector('[data-t=tableau]'), dans = !!celDe(sel().anchorNode);
    t.hidden = !dans;
    if (!dans && ongletCourant === 'tableau') onglet('accueil');
  };
  // Règle : cliquer pour poser un taquet, glisser pour le déplacer, le sortir de la règle pour l'enlever.
  $('regle').addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    reprendreSel();
    const o = origine(); if (!o) return;
    const r = $('regle'), g = e.target.closest?.('[data-k]'), l = o.l, lieu = (ev) => Math.round(((ev.clientX - r.getBoundingClientRect().left) / zoom - o.x) / (CM / 4)) * (CM / 4);
    memoriser();
    let t;
    if (g) t = l[+g.dataset.k]; else { t = { type: $('taq-type').value, x: lieu(e), suite: $('taq-suite').value }; if (t.x <= 0) return; l.push(t); }
    const cibles = choisis(), poserT = () => { const v = ecrireTaquets([...l]); cibles.forEach((p) => { if (v) p.dataset.t = v; else delete p.dataset.t; }); miseEnPage(); dessinerRegle(); };
    poserT();
    let hors = false;
    const m = (ev) => { const b = r.getBoundingClientRect(), dehors = ev.clientY > b.bottom + 25 || ev.clientY < b.top - 25, x = lieu(ev); if (dehors !== hors) { hors = dehors; if (hors) l.splice(l.indexOf(t), 1); else l.push(t); } if (x > 0) t.x = x; poserT(); };
    const u = () => { removeEventListener('pointermove', m); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); fini(); };
    addEventListener('pointermove', m); addEventListener('pointerup', u); addEventListener('pointercancel', u);
  });
  const choixListe = (s, v) => { if (![...s.options].some((o) => o.value === v)) { s.querySelector('[data-plus]')?.remove(); const o = new Option(v.replace('.', ','), v); o.dataset.plus = '1'; s.add(o, 0); } s.value = v; };

  // ═════════ Clavier et souris ═════════
  Object.assign(TOUCHES, { p: 'imprimer', s: 'enregistrer', o: 'ouvrir', b: 'gras', g: 'gras', i: 'italique', u: 'souligne', e: 'centrer', j: 'justifier', k: 'lien', f: 'rechercher', h: 'remplacer', y: 'retablir', z: 'annuler' });
  const MAJ = { z: 'retablir', l: 'gauche', r: 'droite' };
  const bordP = (fin) => { const s = sel(); if (!s.isCollapsed || !dansDoc()) return null; const [p, o] = position(s.anchorNode, s.anchorOffset); if (vide(p)) return p; const t = texteP(p); return (fin ? t.slice(o) : t.slice(0, o)).replace(/\u200b/g, '') === '' ? p : null; };
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.isComposing) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase(), c = e.shiftKey ? MAJ[k] : TOUCHES[k];
      if (c && !(/^(INPUT|SELECT)$/.test(document.activeElement.nodeName) && 'zy'.includes(k))) { e.preventDefault(); lancer(c); }
    }
  });
  doc.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (image && !/^(Control|Shift|Alt|Meta)$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); lancer('suppimage'); return; }
      if (image.dataset.h === 'libre' && e.key.startsWith('Arrow')) { e.preventDefault(); memoriser('image'); const d = { ArrowLeft: ['left', -1], ArrowRight: ['left', 1], ArrowUp: ['top', -1], ArrowDown: ['top', 1] }[e.key]; image.style[d[0]] = (parseFloat(image.style[d[0]]) || 0) + d[1] * (e.shiftKey ? 10 : 2) + 'px'; dessinerCalque(); return; }
      const im = image; choisirImage(null); apres(im);
      if (e.key.startsWith('Arrow') || e.key === 'Escape') { e.preventDefault(); return; }
    }
    if (e.key === 'Escape' && pinceau) { pinceau = null; boutons(); }
    if (e.ctrlKey || e.metaKey) { if (e.key === 'Enter') { e.preventDefault(); lancer('sautpage'); } return; }
    const cel = celDe(sel().anchorNode);
    if (e.key === 'Tab') {
      e.preventDefault();
      if (cel && !e.altKey) {
        const t = cel.closest('table'), l = [...t.rows].flatMap((x) => [...x.cells]), i = l.indexOf(cel) + (e.shiftKey ? -1 : 1);
        if (i >= l.length) { curseur(cel.querySelector('p'), 0); insererLigne(true); } else if (i >= 0) { const q = l[i].querySelectorAll('p'); choisir(q[0], 0, q[q.length - 1], longueur(q[q.length - 1])); if (vide(l[i])) curseur(q[0], 0); boutons(); }
        return;
      }
      const p = bordP(false) || (!sel().isCollapsed && choisis().length > 1 ? choisis()[0] : null);
      if (p && (p.dataset.l || !sel().isCollapsed || e.shiftKey)) { retrait(e.shiftKey ? -1 : 1); return; }
      if (!e.shiftKey) { memoriser('frappe'); effacerSel(); natif('insertText', '\t'); apresSaisie(); }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      const p = bordP(false);
      if (p && vide(p) && p.dataset.l) { e.preventDefault(); retrait(-1); return; }
      if (rectangle()) { e.preventDefault(); return; }
    }
    if (e.key === 'Backspace') {
      const p = bordP(false);
      if (!p) return;
      const stop = () => { e.preventDefault(); };
      if (p.dataset.l || parseFloat(p.style.marginLeft) > 0) { stop(); if (p.dataset.l) { memoriser(); delete p.dataset.l; delete p.dataset.n; fini(); } else retrait(-1); return; }
      if (p.hasAttribute('data-sp') || p.dataset.sec) { stop(); memoriser(); p.removeAttribute('data-sp'); p.removeAttribute('data-sec'); fini(); return; }
      const a = p.previousElementSibling;
      if (!a && cel) { stop(); const t = cel.closest('table'); if (t.hasAttribute('data-sp') && cel === t.rows[0].cells[0]) { memoriser(); t.removeAttribute('data-sp'); fini(); } return; }
      if (a?.nodeName === 'TABLE') { stop(); const q = [...a.querySelectorAll('p')].pop(); if (vide(p) && p.nextElementSibling && p.nextElementSibling.nodeName !== 'TABLE') { memoriser(); p.remove(); } curseur(q, longueur(q)); fini(); }
    }
    if (e.key === 'Delete') {
      const p = bordP(true);
      if (!p) return;
      const n = p.nextElementSibling;
      if (!n && cel) e.preventDefault();
      if (n?.nodeName === 'TABLE') { e.preventDefault(); if (vide(p)) { memoriser(); p.remove(); curseur(n.querySelector('p'), 0); fini(); } }
    }
  });
  doc.addEventListener('beforeinput', (e) => {
    if (interne) return;
    if (e.inputType === 'historyUndo') { e.preventDefault(); annuler(); return; }
    if (e.inputType === 'historyRedo') { e.preventDefault(); retablir(); return; }
    if (/^(format|insertFromDrop|deleteByDrag|insertOrderedList|insertUnorderedList|insertHorizontalRule)/.test(e.inputType)) { e.preventDefault(); return; }
    if (/^insertFromPaste/.test(e.inputType)) { e.preventDefault(); return; }
    const frappe = /^insert(Text|CompositionText)$/.test(e.inputType);
    memoriser(frappe && sel().isCollapsed ? 'frappe' : /^delete/.test(e.inputType) && sel().isCollapsed ? 'efface' : '');
    const z = rectangle();
    if (z) { viderCellules(z); curseur(z.cellules[0].querySelector('p'), 0); if (/^delete/.test(e.inputType)) { e.preventDefault(); fini(); } }
  });
  const apresSaisie = (type) => {
    const s = sel();
    if (soigner() && !dansDoc()) curseur(paras()[0], 0);
    if (type === 'insertParagraph' && dansDoc()) {
      const p = position(s.anchorNode, s.anchorOffset)[0], a = p.previousElementSibling;
      p.removeAttribute('data-sp'); p.removeAttribute('data-sec');
      if (a?.nodeName === 'P' && vide(p)) {
        if (a.dataset.s) { delete p.dataset.s; p.replaceChildren(document.createElement('br')); p.style.cssText = ''; curseur(p, 0); }
        if (a.style.borderBottom && !a.style.borderTop && !a.style.borderLeft) { p.style.borderBottom = ''; p.style.paddingBottom = ''; }
      }
    }
    // Le caractère invisible a fini de servir dès qu'on a tapé autre chose.
    const n = s.anchorNode;
    if (n && estTexte(n) && n.length > 1 && n.data.includes(ZW)) { let o = s.anchorOffset; for (let i = n.data.indexOf(ZW); i >= 0; i = n.data.indexOf(ZW)) { n.deleteData(i, 1); if (i < o) o--; } s.collapse(n, o); }
    noterSel();
    bientot();
  };
  doc.addEventListener('input', (e) => { if (!interne && !e.isComposing) apresSaisie(e.inputType); else if (e.isComposing) { saisie = true; bientot(); } });
  doc.addEventListener('compositionend', () => { saisie = false; setTimeout(apresSaisie); });
  doc.addEventListener('copy', (e) => surCopie(e, false));
  doc.addEventListener('cut', (e) => surCopie(e, true));
  doc.addEventListener('paste', (e) => { e.preventDefault(); if (image) { const im = image; choisirImage(null); apres(im); } coller(e.clipboardData); });
  doc.addEventListener('dragstart', (e) => e.preventDefault());
  vue.addEventListener('dragover', (e) => e.preventDefault());
  vue.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = [...e.dataTransfer.files], c = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    doc.focus({ preventScroll: true });
    if (c && doc.contains(c.startContainer)) { sel().collapse(c.startContainer, c.startOffset); noterSel(); }
    const d = f.find((x) => /\.(docx?|txt)$/i.test(x.name));
    if (d) ouvrir(d); else if (f.some((x) => x.type.startsWith('image/'))) insererImages(f.filter((x) => x.type.startsWith('image/')));
    else if (e.dataTransfer.getData('text/plain')) { memoriser(); insererTexte(e.dataTransfer.getData('text/plain')); fini(); }
  });

  // Bord de colonne sous la souris
  const bord = (e) => {
    const c = celDe(e.target); if (!c) return null;
    const r = c.getBoundingClientRect(), t = c.closest('table'), k = coord(grille(t), c);
    if (Math.abs(e.clientX - r.right) < 5) return { t, c: k.c2 };
    if (Math.abs(e.clientX - r.left) < 5 && k.c > 0) return { t, c: k.c - 1 };
    return null;
  };
  doc.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) document.body.classList.toggle('colonne', !!bord(e)); });
  doc.addEventListener('pointerleave', () => document.body.classList.remove('colonne'));
  doc.addEventListener('mousedown', (e) => { if (document.body.classList.contains('colonne') || e.target.nodeName === 'IMG' || (image && imageDerriere(e) === image)) e.preventDefault(); });
  // Image placée derrière le texte : on la prend en cliquant là où il n'y a pas de lettre.
  const imageDerriere = (e) => {
    const im = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.nodeName === 'IMG' && x.dataset.r); if (!im) return null;
    const c = document.caretRangeFromPoint?.(e.clientX, e.clientY), n = c?.startContainer;
    if (n && estTexte(n)) { const r = document.createRange(); r.selectNodeContents(n); if ([...r.getClientRects()].some((b) => e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom)) return null; }
    return im;
  };
  doc.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const im = e.target.nodeName === 'IMG' ? e.target : imageDerriere(e);
    if (im) {
      doc.focus({ preventScroll: true });
      const p = paraDe(im);
      if (image !== im) { apres(im); choisirImage(null); choisirImage(im); }
      if (im.dataset.h === 'libre') { const x = parseFloat(im.style.left) || 0, y = parseFloat(im.style.top) || 0; glisser(e, (dx, dy) => { im.style.left = x + dx + 'px'; im.style.top = y + dy + 'px'; dessinerCalque(); }); } else noterSel(p);
      return;
    }
    choisirImage(null);
    const b = e.pointerType === 'mouse' && bord(e);
    if (!b) return;
    const l = largeurs(b.t), i = b.c, fin = i === l.length - 1;
    glisser(e, (dx) => {
      const n = [...l], min = 0.7 * CM;
      if (fin) n[i] = Math.max(min, Math.min(l[i] + dx, l[i] + placeDans(b.t.parentNode) + (celDe(b.t.parentNode) ? 0 : dims().md) - l.reduce((a, c) => a + c, 0))); else { const m = Math.max(min - l[i], Math.min(dx, l[i + 1] - min)); n[i] += m; n[i + 1] -= m; }
      poserLargeurs(b.t, n);
    }, () => document.body.classList.remove('colonne'));
  });
  doc.addEventListener('click', (e) => {
    const eq = e.target.closest?.('.eq'), a = e.target.closest?.('a');
    if (eq) equation(eq);
    else if (a && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (/^(https?|mailto):/i.test(a.href)) open(a.href, '_blank', 'noopener'); }
  });
  pagesEl.addEventListener('dblclick', (e) => { const f = e.target.closest('.feuille'); if (!f) return; const r = f.getBoundingClientRect(), y = (e.clientY - r.top) / zoom, p = P[[...pagesEl.children].indexOf(f)]; if (y < p.d.mh) entete('tete', p.s); else if (y > p.d.h - p.d.mb) entete('pied', p.s); });
  addEventListener('pointerup', () => {
    if (!pinceau) return;
    setTimeout(() => {
      if (!pinceau || !dansDoc() || sel().isCollapsed || document.activeElement !== doc) return;
      const { a, css, s, l, n, t: taq } = pinceau;
      memoriser();
      const avant = repere(), entiers = choisis().length > 1;
      textes().forEach((t) => { isoler(t).style.cssText = `font-family:${pile(a.police)};font-size:${a.taille * (a.va ? 0.65 : 1)}pt;font-weight:${a.gras ? 700 : 400};font-style:${a.italique ? 'italic' : 'normal'};color:${a.couleur};${a.souligne || a.barre ? `text-decoration:${a.souligne ? 'underline ' : ''}${a.barre ? 'line-through' : ''};` : ''}${a.fond ? `background-color:${a.fond};` : ''}${a.va ? `vertical-align:${a.va}` : ''}`; });
      for (const p of choisis()) {
        if (entiers || (listeTextes(p).length && sel().toString().trim() === texteP(p).replace(/\u200b/g, '').trim())) { p.style.cssText = css; for (const [k, v] of [['s', s], ['l', l], ['n', n], ['t', taq]]) if (v) p.dataset[k] = v; else delete p.dataset[k]; }
        recoller(p);
      }
      pinceau = null;
      revenir(avant);
      fini();
    });
  });
  let prevuSel = 0;
  document.addEventListener('selectionchange', () => {
    noterSel();
    prevuSel ||= requestAnimationFrame(() => { prevuSel = 0; if (!dansDoc()) return; if (image && !sel().isCollapsed) choisirImage(null); boutons(); dessinerCalque(); etat(); });
  });
  vue.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); regler(zoom + (e.deltaY < 0 ? 0.1 : -0.1)); } }, { passive: false });

  // Ruban
  document.addEventListener('mousedown', (e) => { if (e.target.closest('.ribbon button,.qat button,.tabs button')) e.preventDefault(); }); // la sélection reste dans la page
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.c) { fermerMenu(); lancer(b.dataset.c); } else if (b.dataset.m) MENUS[b.dataset.m](b);
    else if (b.dataset.t) { fermerMenu(); onglet(b.dataset.t); }
  });
  $('police').append(...Object.keys(POLICES).map((k) => { const o = new Option(k, k); o.style.fontFamily = POLICES[k]; return o; }));
  $('taille').append(...TAILLES.map((t) => new Option(t, t)));
  $('police').onchange = (e) => mettre('fontFamily', pile(e.target.value));
  $('taille').onchange = (e) => mettre('fontSize', e.target.value + 'pt');
  $('styles').append(...Object.entries(STYLES).map(([k, v]) => { const b = document.createElement('button'), a = document.createElement('b'); b.type = 'button'; b.className = 'st'; b.dataset.st = k; a.textContent = 'AaBb'; a.style.cssText = `font-family:${pile(v.police)};font-size:${Math.min(22, v.taille * 1.35)}px;color:${v.couleur};font-weight:${v.gras ? 700 : 400};font-style:${v.italique ? 'italic' : 'normal'}`; b.append(a, v.nom); b.onclick = () => styler(k); return b; }));
  const champP = (id, f) => { $(id).onchange = () => { const v = parseFloat($(id).value); if (Number.isFinite(v)) changerParas((p) => f(p, v)); }; };
  champP('ret-g', (p, v) => { p.style.marginLeft = v > 0 ? Math.min(15, v) + 'cm' : ''; });
  champP('ret-l', (p, v) => { if (!p.dataset.l) p.style.textIndent = v ? v + 'cm' : ''; });
  champP('esp-a', (p, v) => { p.style.marginTop = Math.max(0, v) + 'pt'; });
  champP('esp-b', (p, v) => { p.style.marginBottom = Math.max(0, v) + 'pt'; });
  const champI = (id, i) => { $(id).onchange = () => { const v = parseFloat($(id).value) * CM; if (!image || !(v > 3)) return; memoriser(); const [l, h] = taille(image), libre = image.dataset.f; tailler(i ? (libre ? l : (v * l) / h) : v, i ? v : libre ? h : (v * h) / l); miseEnPage(); champsImage(); }; };
  champI('im-l', 0); champI('im-h', 1);
  $('f-image').onchange = (e) => insererImages([...e.target.files]);
  $('f-doc').onchange = (e) => { if (e.target.files[0]) ouvrir(e.target.files[0]); };
  $('ch-t').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (suivant()) $('ch-t').focus(); } });
  $('chercher').addEventListener('keydown', (e) => { if (e.key === 'Escape') lancer('ch-fermer'); });
  const trait = (d) => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${d}</svg>`;
  const ICONES = { gauche: '<path d="M1 3h14M1 6.5h9M1 10h14M1 13.5h9"/>', centre: '<path d="M1 3h14M4 6.5h8M1 10h14M4 13.5h8"/>', droite: '<path d="M1 3h14M6 6.5h9M1 10h14M6 13.5h9"/>', justifie: '<path d="M1 3h14M1 6.5h14M1 10h14M1 13.5h14"/>', puces: '<path d="M6 3h9M6 8h9M6 13h9"/><path d="M1.5 3h2M1.5 8h2M1.5 13h2" stroke-width="2.4"/>', numeros: '<path d="M6 3h9M6 8h9M6 13h9"/><path d="M2.5 1v4M1.5 6.5h2l-2 3h2M1.5 11.5h2v3h-2M2 13h1.5" stroke-width="1"/>', plus: '<path d="M1 2.5h14M8 6.2h7M8 9.8h7M1 13.5h14M1 5.5l3.5 2.5L1 10.5z"/>', moins: '<path d="M1 2.5h14M8 6.2h7M8 9.8h7M1 13.5h14M5 5.5L1.5 8 5 10.5z"/>' };
  // Grandes icônes, dessinées ici pour être les mêmes sur tous les ordinateurs.
  const PAGEI = '<path d="M6 2h9l4 4v16H6z" fill="#fff"/><path d="M15 2v4h4"/>', FEUILLE = '<path d="M5 2h14v20H5z" fill="#fff"/>', LIGNES = '<path d="M8 8h8M8 11h8M8 14h8" stroke="#8ea9cf"/>', TEXTE = '<path d="M2 4h20M2 20h20" stroke="#8ea9cf"/>';
  const GRANDES = {
    coller: '<path d="M4 4h12v18H4z" fill="#e8c98a"/><path d="M7 2h6v4H7z" fill="#fff"/><path d="M10 9h10v13H10z" fill="#fff"/><path d="M12.5 13h5M12.5 16h5M12.5 19h5" stroke="#8ea9cf"/>',
    sautpage: '<path d="M6 1h12v8H6zM6 15h12v8H6z" fill="#fff"/><path d="M2 12h20" stroke-dasharray="2.5 2" stroke="#c0504d"/>', tableau: '<path d="M2 4h20v16H2z" fill="#fff"/><path d="M2 4h20v5H2z" fill="#9dbbe0"/><path d="M2 14.5h20M8.7 4v16M15.3 4v16"/>',
    image: '<path d="M2 4h20v16H2z" fill="#dcebfa"/><circle cx="8" cy="9" r="2" fill="#ffc533"/><path d="M2 19l6-6 4 4 5-6 5 6v3H2z" fill="#9bbb59"/>', formes: '<circle cx="9" cy="9" r="6.5" fill="#dce6f2"/><path d="M11 11h11v11H11z" fill="#ffe4a0"/>', trait: '<path d="M4 5h16M4 9h11" stroke="#8ea9cf"/><path d="M2 16h20" stroke-width="2.5"/>',
    lien: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1.5 1.5M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1.5-1.5" stroke-width="2"/>', entete: FEUILLE + '<path d="M5 2h14v5H5z" fill="#9dbbe0"/>', pied: FEUILLE + '<path d="M5 17h14v5H5z" fill="#9dbbe0"/>',
    date: '<path d="M3 5h18v17H3z" fill="#fff"/><path d="M3 5h18v5H3z" fill="#c0504d"/><path d="M8 2v5M16 2v5M7 14h2M11 14h2M15 14h2M7 18h2M11 18h2"/>', marges: FEUILLE + '<path d="M8.5 2v20M15.5 2v20M5 6h14M5 18h14" stroke="#c0504d" stroke-width="1"/>', orientation: '<path d="M3 2h10v14H3z" fill="#fff"/><path d="M8 12h14v10H8z" fill="#dce6f2"/>',
    cadre: FEUILLE + '<path d="M7.5 4.5h9v15h-9z" stroke-width="2"/>', statistiques: PAGEI + '<path d="M9 18v-4M12 18v-7M15 18v-2" stroke-width="2"/>', regle: '<path d="M1 8h22v8H1z" fill="#ffe4a0"/><path d="M5 8v4M9 8v3M13 8v4M17 8v3M21 8v4" stroke-width="1"/>', zoomlargeur: FEUILLE + '<path d="M7 12h10M9.5 9L7 12l2.5 3M14.5 9l2.5 3-2.5 3"/>', zoompage: FEUILLE + LIGNES,
    bordures: '<path d="M3 3h18v18H3z" fill="#fff" stroke-width="2.2"/><path d="M12 3v18M3 12h18" stroke-dasharray="2 2"/>', fond: '<path d="M4 11l8-8 8 8-8 8z" fill="#fff"/><path d="M5 11h14l-7 7z" fill="#4f81bd"/><path d="M21 14c1.5 2 1.5 4 0 4s-1.5-2 0-4z" fill="#4f81bd"/>', ffond: '<path d="M3 5h18v14H3z" fill="#9dbbe0"/>', ftrait: '<path d="M3 5h18v14H3z" fill="#fff" stroke-width="3"/>',
    'h-ligne': TEXTE + '<path d="M2 16h5M17 16h5" stroke="#8ea9cf"/><path d="M9 7h6v9H9z" fill="#9dbbe0"/>', 'h-gauche': TEXTE + '<path d="M13 8h9M13 12h9M13 16h9" stroke="#8ea9cf"/><path d="M2 8h8v8H2z" fill="#9dbbe0"/>', 'h-droite': TEXTE + '<path d="M2 8h9M2 12h9M2 16h9" stroke="#8ea9cf"/><path d="M14 8h8v8h-8z" fill="#9dbbe0"/>', 'h-libre': TEXTE + '<path d="M2 8h20M2 12h20M2 16h20" stroke="#8ea9cf"/><path d="M7 6h10v11H7z" fill="#9dbbe0"/><path d="M12 8v7M8.5 11.5h7"/>',
    'h-derriere': '<path d="M7 6h10v11H7z" fill="#9dbbe0"/>' + TEXTE + '<path d="M2 8h20M2 12h20M2 16h20"/>',
    suppimage: '<path d="M5 5l14 14M19 5L5 19" stroke="#c0504d" stroke-width="3"/>',
  };
  document.querySelectorAll('.rb.big').forEach((b) => { const d = GRANDES[b.dataset.c || b.dataset.m]; if (d) b.querySelector('em').innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1f497d" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; });
  Object.assign(ICONES, {
    enregistrer: '<path d="M1.5 1.5h11l2 2v11h-13z" fill="#4f81bd"/><path d="M4 1.5h7v4H4zM3.500 9h9v5.500h-9z" fill="#fff"/>', annuler: '<path d="M3 6h7a4 4 0 0 1 0 8H6M6 2.500L2.500 6 6 9.500" stroke-width="2"/>', retablir: '<path d="M13 6H6a4 4 0 0 0 0 8h4M10 2.500L13.500 6 10 9.500" stroke-width="2"/>',
    couper: '<path d="M4 1l6 10M12 1L6 11"/><circle cx="4.500" cy="12.500" r="2"/><circle cx="11.500" cy="12.500" r="2"/>', copier: '<path d="M2 1.500h7v9H2z" fill="#fff"/><path d="M6 5h7.500v9.500H6z" fill="#fff"/>', pinceau: '<path d="M13.500 2L8 8" stroke-width="2.500"/><path d="M8.500 7L10 9c-1 4-4 5-8 5 2-1 1.500-4 3-6z" fill="#ffc533"/>',
    rechercher: '<circle cx="6.500" cy="6.500" r="4.500" fill="#fff"/><path d="M10 10l4.500 4.500" stroke-width="2.500"/>', remplacer: '<path d="M2 5h11M10 2l3 3-3 3M14 11H3M6 8l-3 3 3 3"/>', toutselect: '<path d="M2 2h12v12H2z" stroke-dasharray="2 1.500"/><path d="M5 5h6v6H5z" fill="#9dbbe0"/>',
    interligne: '<path d="M7 3h8M7 8h8M7 13h8M3 2v12M1 4l2-2 2 2M1 12l2 2 2-2"/>', bordures: '<path d="M2 2h12v12H2zM8 2v12M2 8h12"/>', fondpara: '<path d="M2.500 7.500L8 2l5.500 5.500L8 13z" fill="#fff"/><path d="M3 8h10l-5 5z" fill="#4f81bd"/>',
  });
  document.querySelectorAll('.qat button,.rb.lbl,.r .rb').forEach((b) => {
    const d = ICONES[b.dataset.c || b.dataset.m]; if (!d || b.classList.contains('dd') || b.dataset.i) return;
    const t = b.classList.contains('lbl') ? b.textContent : b.dataset.m ? '▾' : '', c = b.querySelector('.bar');
    b.innerHTML = trait(d.replace(/\.500/g, '.5')); if (c) b.append(c); b.append(t);
  });
  document.querySelectorAll('[data-i]').forEach((b) => { if (b.nodeName === 'BUTTON') { b.innerHTML = trait(ICONES[b.dataset.i]); b.setAttribute('aria-label', b.title); } });
  document.querySelectorAll('.ribbon button[title],.qat button[title]').forEach((b) => { if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', b.title); });

  // ═════════ Travail gardé par js/retour.js ═════════
  window.travail = () => nu(doc.innerHTML) + JSON.stringify(page);
  window.donnees = () => ({ v: 1, h: nu(doc.innerHTML), page, nom: nomFichier, images: Object.fromEntries([...doc.querySelectorAll('img[data-i]')].map((i) => [i.dataset.i, IMAGES[i.dataset.i].data])) });
  window.contenuDepart = () => 'texte-1';
  window.reprendre = (d) => {
    const cles = {};
    for (const [k, v] of Object.entries(d.images)) cles[k] = nouvelleImage(v);
    doc.innerHTML = d.h;
    doc.querySelectorAll('img[data-i]').forEach((i) => { i.dataset.i = cles[i.dataset.i] || ''; });
    hydrater(doc);
    page = { ...PAGE0(), ...d.page };
    nommer(d.nom || '');
    soigner(); miseEnPage(); dessinerRegle();
  };

  document.execCommand('defaultParagraphSeparator', false, 'p');
  document.execCommand('styleWithCSS', false, true);
  onglet('accueil'); barres();
  zoom = Math.min(vue.clientWidth >= 1700 ? 1.2 : 1, Math.max(0.3, zoomLargeur()));
  $('zoomtxt').textContent = Math.round(zoom * 100) + ' %';
  miseEnPage(); dessinerRegle();
  doc.focus({ preventScroll: true });
  curseur(paras()[0], 0);
  document.fonts?.ready.then(miseEnPage);
  document.fonts?.addEventListener('loadingdone', () => { faits = new WeakMap(); bientot(); });
  addEventListener('resize', () => { if (largeurMax() * zoom > vue.clientWidth && innerWidth < 900) regler(Math.max(0.3, zoomLargeur())); });

  return { preparer, sections, placeDe, placeDans, cote, doc, STYLES, PUCES, NUMEROS, IMAGES, CM, PT, ZW, PAGE0, dims, pile, allure, hexa, vide, grille, creerEq, formeSvg, taille, nouvelleImage, preparerImage, nomPolice, marque, separateur, get page() { return page; }, get nom() { return nomFichier; } };
})();
