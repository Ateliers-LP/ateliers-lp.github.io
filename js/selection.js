// Tableurs : sélectionner plusieurs zones séparées, avec Ctrl (Windows, Chromebook) ou Cmd (Mac).
// Complète le tableur en remplaçant quelques-unes de ses fonctions ; à charger juste après lui.
// Un graphique tracé sur des zones séparées garde sa plage sous la forme « A6:A9;D6:D9 ».
{
  let zones = []; // zones déjà sélectionnées, en plus de la sélection courante du tableur
  let ancre = ''; // sélection courante à laquelle ces zones sont attachées
  const position = () => `${ai} ${ak()}`;
  const memes = (a, b) => a.c1 === b.c1 && a.c2 === b.c2 && a.r1 === b.r1 && a.r2 === b.r2;
  const dire = (t) => { $('st').textContent = t; };
  const originales = { decorate, each, border, mergeSel, sumFn, doCopy, fill, sortSel, insDel, insertChart, chartData, region };

  // ───────── Souris
  let avant = null;
  grid.addEventListener('mousedown', () => { avant = { sel, R: rect(), objet: selObj, zones }; }, true);
  grid.addEventListener('mousedown', (e) => { // après le tableur, qui vient de changer sa sélection
    if (e.button !== 0 || !avant || sel === avant.sel) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !avant.objet) {
      zones = [...avant.zones, avant.R];
      if (drag) drag.wasActive = false; // un deuxième clic ne doit pas ouvrir la cellule
    } else zones = [];
    ancre = position();
    window.decorate();
  });

  // ───────── Affichage
  window.decorate = () => {
    if (zones.length && ancre !== position()) zones = []; // clavier, autre feuille…
    originales.decorate();
    if (!zones.length || selObj) return;
    const a = ak();
    let somme = 0, n = 0;
    window.each(rect(), (k) => { const v = num(k); if (v !== null && (S.raw[k] || '') !== '') { somme += v; n++; } });
    if (n && !editing) dire(`Moyenne : ${show2(somme / n)}   Nb : ${n}   Somme : ${show2(somme)}`);
    for (const R of zones) {
      originales.each(R, (k) => { if (k !== a) td(k)?.classList.add('rng'); });
      for (let c = R.c1; c <= R.c2; c++) $('ch' + c)?.classList.add('on');
      for (let r = R.r1; r <= R.r2; r++) $('rh' + r)?.classList.add('on');
    }
    $('fh').style.display = 'none';
  };

  // ───────── Actions sur toutes les zones
  // Mise en forme, format des nombres, effacement… : le tableur parcourt sa sélection avec each().
  window.each = (R, fn) => {
    if (!zones.length || !memes(R, rect())) return originales.each(R, fn);
    const vues = new Set();
    for (const Z of [...zones, R]) originales.each(Z, (k, c, r) => { if (!vues.has(k)) { vues.add(k); fn(k, c, r); } });
  };
  // Bordures, fusion et somme : zone par zone, en une seule étape pour Annuler.
  for (const nom of ['border', 'mergeSel', 'sumFn']) {
    window[nom] = (...args) => {
      if (!zones.length) return originales[nom](...args);
      const garde = zones, selection = sel, etapes = undoS.length;
      zones = [];
      for (const R of [...garde, rect()]) { sel = { a: { c: R.c1, r: R.r1 }, f: { c: R.c2, r: R.r2 } }; originales[nom](...args); }
      if (undoS.length > etapes + 1) undoS.splice(etapes + 1);
      zones = garde;
      sel = selection;
      window.decorate();
    };
  }
  // Copier : les colonnes choisies se recollent côte à côte.
  window.doCopy = (couper) => {
    if (!zones.length) return originales.doCopy(couper);
    const Z = [...zones, rect()].sort((a, b) => a.c1 - b.c1);
    if (couper || Z.some((R) => R.r1 !== Z[0].r1 || R.r2 !== Z[0].r2)) return dire(couper ? 'Pour couper, sélectionner une seule zone.' : 'Pour copier plusieurs zones, sélectionner les mêmes lignes dans chaque colonne.');
    const cols = [...new Set(Z.flatMap((R) => Array.from({ length: R.c2 - R.c1 + 1 }, (_, i) => R.c1 + i)))], { r1, r2 } = Z[0], cells = [];
    for (let r = r1; r <= r2; r++) cells.push(cols.map((c, j) => {
      const k = K(c, r), raw = S.raw[k];
      return { raw: raw?.[0] === '=' ? translate(raw, cols[0] + j - c, 0) : raw, sty: S.sty[k] && { ...S.sty[k] }, fmt: S.fmt[k] && { ...S.fmt[k] } };
    }));
    clip = { c1: cols[0], r1, w: cols.length, h: r2 - r1 + 1, cells, cut: false };
    navigator.clipboard?.writeText(cells.map((_, i) => cols.map((c) => show(K(c, r1 + i)).t).join('\t')).join('\n')).catch(() => {});
    window.decorate();
    $('grid').querySelectorAll('td.cp').forEach((t) => t.classList.remove('cp'));
    for (const R of Z) originales.each(R, (k) => td(k)?.classList.add('cp'));
  };
  for (const nom of ['fill', 'sortSel', 'insDel']) {
    window[nom] = (...args) => (zones.length ? dire('Pour cette action, sélectionner une seule zone.') : originales[nom](...args));
  }

  // ───────── Graphiques
  // « A6:A9;D6:D9 » → { cols: [0, 3], r1: 6, r2: 9 } (une plage simple marche aussi)
  window.colonnesPlage = (plage) => {
    const Z = plage.split(';').map(parseRange);
    if (Z.some((R) => !R || R.r1 !== Z[0].r1 || R.r2 !== Z[0].r2)) return null;
    return { cols: Z.flatMap((R) => Array.from({ length: R.c2 - R.c1 + 1 }, (_, i) => R.c1 + i)), r1: Z[0].r1, r2: Z[0].r2 };
  };
  window.chartData = (o) => {
    if (!o.range.includes(';')) return originales.chartData(o);
    const P = window.colonnesPlage(o.range);
    if (!P) return null;
    const { cols, r1, r2 } = P, plein = (k) => (S.raw[k] || '') !== '', texte = (k) => plein(k) && num(k) === null;
    const entete = r2 > r1 && cols.some((c) => texte(K(c, r1))) && !cols.some((c) => plein(K(c, r1)) && num(K(c, r1)) !== null);
    const lignes = [];
    for (let r = entete ? r1 + 1 : r1; r <= r2; r++) lignes.push(r);
    // La première colonne nomme les barres si elle contient du texte ou une suite régulière (1, 2, 3… ou 2024, 2025…).
    const v = lignes.map((r) => num(K(cols[0], r))), pas = v[1] - v[0];
    const suite = lignes.length > 1 && lignes.every((r) => plein(K(cols[0], r))) && v.every((x) => x !== null) && pas > 0 && v.every((x, i) => !i || Math.abs(x - v[i - 1] - pas) < 1e-9);
    const cat = cols.length > 1 && (o.ct === 'scatter' || suite || lignes.every((r) => texte(K(cols[0], r))));
    return {
      cats: lignes.map((r, i) => (!cat ? String(i + 1) : o.ct === 'scatter' ? num(K(cols[0], r)) ?? 0 : show(K(cols[0], r)).t)),
      series: cols.slice(cat ? 1 : 0).map((c, i) => ({ name: entete ? show(K(c, r1)).t : 'Série' + (i + 1), vals: lignes.map((r) => num(K(c, r)) ?? 0) })),
    };
  };
  // Le bouton du ruban vérifie que la sélection n'est pas vide en regardant le début de region().
  window.region = () => {
    if (zones.length) for (const R of [...zones, rect()]) for (let r = R.r1; r <= R.r2; r++) if ((S.raw[K(R.c1, r)] || '') !== '') return { c1: R.c1, c2: R.c1, r1: r, r2: r };
    return originales.region();
  };
  window.insertChart = (type) => {
    if (!zones.length) return originales.insertChart(type);
    const Z = [...zones, rect()];
    if (Z.some((R) => R.r1 !== Z[0].r1 || R.r2 !== Z[0].r2)) return dire('Pour un graphique, sélectionner les mêmes lignes dans chaque colonne, par exemple A6:A9 puis D6:D9.');
    const cols = [...new Set(Z.flatMap((R) => Array.from({ length: R.c2 - R.c1 + 1 }, (_, i) => R.c1 + i)))].sort((a, b) => a - b);
    // Colonnes entières : s'arrêter à la dernière ligne remplie.
    let { r1, r2 } = Z[0];
    const vide = (r) => cols.every((c) => (S.raw[K(c, r)] || '') === '');
    while (r2 > r1 && vide(r2)) r2--;
    while (r1 < r2 && vide(r1)) r1++;
    if (vide(r1)) return dire('Sélectionner d’abord les données du graphique.');
    const t = td(K(Math.min(NC - 1, cols[cols.length - 1] + 1), r1)) || td(ak());
    addObj({ type: 'chart', ct: type, range: cols.map((c) => `${K(c, r1)}:${K(c, r2)}`).join(';'), x: t.offsetLeft + 20, y: t.offsetTop + (r2 - r1 + 2) * 20 + 10, w: 420, h: 260 });
  };
}
