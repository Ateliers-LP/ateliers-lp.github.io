// Atelier « Les tableaux d’amortissement » : six exercices à la main, quatre avec des formules.
// La progression reste dans le navigateur (localStorage), rien n'est envoyé.
// Une valeur juste mais mal arrondie est acceptée avec un avertissement (voir ecartArrondi).
(function () {
  'use strict';

  var STORE_KEY = 'atelier-amortissement-v1';

  /* ---------- Formats ---------- */
  var NB = ' ', NN = ' ';
  function grp(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NN); }
  function fmt(c) {
    var neg = c < 0; c = Math.abs(c);
    return (neg ? '−' : '') + grp(Math.floor(c / 100)) + ',' + String(c % 100).padStart(2, '0') + NB + '€';
  }
  function money(c) { return c % 100 === 0 ? grp(c / 100) + NB + '€' : fmt(c); }
  function dec(x) { return String(+x.toFixed(4)).replace('.', ','); }
  function pct(x) { return dec(x * 100); }
  function numText(c) { return String(c / 100).replace('.', ','); }

  /* ---------- Données des exercices (montants en centimes) ---------- */
  var HAND = [
    { id: 'h1', name: 'Renault 5 électrique', kind: 'annuite', unit: 'an', n: 3, rate: 0.036, price: 3100000, apport: 500000, pay: 929802,
      buy: 'Vous souhaitez acheter une Renault 5 électrique toute équipée', prop: 'Le Crédit Agricole vous propose' },
    { id: 'h2', name: 'Moto', kind: 'amort', unit: 'an', n: 3, rate: 0.04, price: 840000, apport: 120000,
      buy: 'Vous souhaitez acheter une moto neuve', prop: 'La Banque Populaire vous propose' },
    { id: 'h3', name: 'Utilitaire de livraison', kind: 'annuite', unit: 'an', n: 3, rate: 0.045, price: 2400000, apport: 400000, pay: 727547,
      buy: 'Vous achetez un utilitaire de livraison pour votre activité', prop: 'La Société Générale vous propose' },
    { id: 'h4', name: 'Appartement à Vincennes', kind: 'amort', unit: 'an', n: 3, rate: 0.024, price: 15000000, apport: 3000000,
      buy: 'Vous achetez un appartement à Vincennes', prop: 'Le Crédit Mutuel vous propose' },
    { id: 'h5', name: 'Vélo électrique', kind: 'mens', unit: 'mois', n: 6, rate: 0.005, price: 240000, apport: 40000, pay: 33919,
      buy: 'Vous achetez un vélo électrique', prop: 'Le LCL vous propose' },
    { id: 'h6', name: 'Mobilier d’un magasin à Noisy-le-Grand', kind: 'mens', unit: 'mois', n: 12, rate: 0.004, price: 560000, apport: 140000, pay: 35917,
      buy: 'Vous équipez votre magasin de Noisy-le-Grand avec du mobilier', prop: 'La Caisse d’Épargne vous propose' }
  ];
  var EXCEL = [
    { id: 'x1', name: 'Four de boulangerie', kind: 'annuite', unit: 'an', n: 3, rate: 0.025, P: 1500000, pay: 525206,
      story: 'Une boulangerie emprunte 15 000 € pour acheter un four professionnel' },
    { id: 'x2', name: 'Ordinateurs d’une agence', kind: 'amort', unit: 'an', n: 3, rate: 0.03, P: 1200000,
      story: 'Une agence immobilière emprunte 12 000 € pour renouveler ses ordinateurs' },
    { id: 'x3', name: 'Camion frigorifique', kind: 'annuite', unit: 'an', n: 3, rate: 0.042, P: 1800000, pay: 651091,
      story: 'Un traiteur emprunte 18 000 € pour acheter un camion frigorifique' },
    { id: 'x4', name: 'Voiture de service', kind: 'amort', unit: 'an', n: 3, rate: 0.035, P: 2100000,
      story: 'Une entreprise de nettoyage emprunte 21 000 € pour acheter une voiture de service' }
  ];
  var M_ANN = { id: 'mA', name: 'Renault 5 électrique', kind: 'annuite', unit: 'an', n: 3, rate: 0.036, P: 2600000, pay: 929802 };
  var M_AMO = { id: 'mB', name: 'Moto', kind: 'amort', unit: 'an', n: 3, rate: 0.04, P: 900000 };

  /* ---------- Calcul du tableau (au centime) ---------- */
  function build(ex) {
    var P = ex.P != null ? ex.P : ex.price - ex.apport;
    ex.P = P;
    var rows = [], B = P, tI = 0, tD = 0, tE = 0, v = {}, k, r;
    for (k = 1; k <= ex.n; k++) {
      var I = Math.round(B * ex.rate + 1e-9), D, E;
      if (ex.kind === 'amort') { D = (k === ex.n) ? B : Math.round(P / ex.n); E = I + D; }
      else if (k === ex.n) { D = B; E = I + D; }
      else { E = ex.pay; D = E - I; }
      rows.push({ B: B, I: I, D: D, E: E });
      r = k + 1;
      v['B' + r] = B; v['C' + r] = I; v['D' + r] = D; v['E' + r] = E;
      tI += I; tD += D; tE += E; B -= D;
    }
    var tr = ex.n + 2;
    v['C' + tr] = tI; v['D' + tr] = tD; v['E' + tr] = tE;
    v.LOAN = P; v.COST = tE - P;
    ex.rows = rows; ex.v = v; ex.tr = tr;
    return ex;
  }
  [HAND, EXCEL, [M_ANN, M_AMO]].forEach(function (list) { list.forEach(build); });

  function statement(ex, series) {
    var dur = ex.unit === 'an' ? ex.n + ' ans' : ex.n + ' mois';
    var taux = ex.unit === 'an' ? 'annuel' : 'mensuel';
    var s;
    if (series === 'hand') {
      s = ex.buy + ' pour ' + money(ex.price) + '. Vous disposez d’un apport personnel de ' + money(ex.apport) + '. ' +
        ex.prop + ' un emprunt sur ' + dur + ' au taux ' + taux + ' de ' + pct(ex.rate) + ' %.';
    } else {
      s = ex.story + '. Le remboursement se fait sur ' + dur + ' au taux annuel de ' + pct(ex.rate) + ' %.';
    }
    if (ex.kind === 'annuite') s += ' L’annuité est de ' + fmt(ex.pay) + '.';
    else if (ex.kind === 'mens') s += ' La mensualité est de ' + fmt(ex.pay) + '.';
    else s += ' Le remboursement se fait par amortissement constant.';
    return s;
  }
  function kindLabel(ex) {
    return ex.kind === 'annuite' ? 'annuité constante' : ex.kind === 'mens' ? 'mensualité constante' : 'amortissement constant';
  }
  function titles(ex) {
    var an = ex.unit === 'an';
    return {
      A: an ? 'Année' : 'Mois',
      B: 'Capital restant dû en début ' + (an ? 'd’année' : 'de mois'),
      C: 'Intérêt',
      D: ex.kind === 'amort' ? 'Amortissement constant' : 'Amortissement',
      E: ex.kind === 'annuite' ? 'Annuité constante' : ex.kind === 'mens' ? 'Mensualité constante' : 'Annuité'
    };
  }

  /* ---------- Description de chaque case : saisie attendue et aides ---------- */
  function info(ex, series, ref) {
    var per = ex.unit === 'an' ? 'année' : 'mois';
    var dr = dec(ex.rate);
    var Ename = ex.kind === 'mens' ? 'mensualité' : 'annuité';
    var val = ex.v[ref], o;
    if (ref === 'LOAN') return { type: 'num', val: val, txt: numText(val), help: ['Le prix d’achat n’est pas entièrement financé par la banque.', 'Montant à emprunter = prix d’achat − apport personnel.'] };
    if (ref === 'COST') return { type: 'num', val: val, txt: numText(val), help: ['Comparer ce que vous versez au total et ce que vous avez emprunté.', 'Coût du crédit = total des versements − capital emprunté.'] };
    var col = ref.charAt(0), r = +ref.slice(1), n = ex.n, tr = n + 2, k = r - 1, last = (k === n);
    o = { type: 'num', val: val, txt: numText(val), f: null, help: ['', ''], note: '' };
    if (r === tr) {
      if (series === 'excel') { o.type = 'formula'; o.f = '=SOMME(' + col + '2:' + col + (n + 1) + ')'; o.help = ['Utiliser la fonction SOMME sur la colonne.', 'Total = SOMME des lignes 2 à ' + (n + 1) + ' de la colonne.']; }
      else o.help = ['Additionner toutes les cases de la colonne.', 'Total = somme de la colonne, de ' + per + ' 1 à ' + per + ' ' + n + '.'];
      return o;
    }
    if (series === 'hand') {
      if (col === 'B') o.help = ['Reprendre la ligne précédente.', 'Capital restant dû = capital de la ligne précédente − amortissement de la ligne précédente.'];
      if (col === 'C') o.help = ['Les intérêts se calculent sur le capital restant dû en début de ' + per + '.', 'Intérêt = capital restant dû × taux (' + dr + ').'];
      if (col === 'D') o.help = ex.kind === 'amort'
        ? ['L’amortissement est identique à chaque ' + per + '.', 'Amortissement = capital emprunté ÷ ' + n + '.']
        : ['Le versement se partage entre intérêt et amortissement.', 'Amortissement = ' + Ename + ' − intérêt.'];
      if (col === 'E') o.help = ex.kind === 'amort'
        ? ['L’annuité regroupe deux colonnes.', 'Annuité = intérêt + amortissement.']
        : ['Le montant du versement est donné dans l’énoncé.', Ename.charAt(0).toUpperCase() + Ename.slice(1) + ' = montant donné dans l’énoncé (constante).'];
      return o;
    }
    /* série Excel */
    if (col === 'B') {
      if (r === 2) o.help = ['Le capital initial est le montant emprunté.', 'B2 = montant emprunté, saisi directement comme un nombre.'];
      else { o.type = 'formula'; o.f = '=B' + (r - 1) + '-D' + (r - 1); o.help = ['Reprendre la ligne précédente.', 'Capital restant dû = capital précédent − amortissement précédent.']; }
    } else if (col === 'C') {
      o.type = 'formula'; o.f = '=B' + r + '*' + dr;
      o.help = ['Les intérêts se calculent sur le capital restant dû de la ligne.', 'Intérêt = capital restant dû × taux (' + dr + ').'];
    } else if (col === 'D') {
      if (ex.kind === 'amort') {
        if (r === 2) { o.type = 'formula'; o.f = '=B2/' + n; o.help = ['Même amortissement chaque année.', 'Amortissement = capital initial ÷ nombre d’années (' + n + ').']; }
        else { o.type = 'copy'; o.f = '=D' + (r - 1); o.help = ['Même amortissement que la ligne précédente.', 'D' + r + ' reprend D' + (r - 1) + ' (amortissement constant).']; }
      } else if (last) {
        o.type = 'formula'; o.f = '=B' + r; o.help = ['Dernière ligne : tout le capital restant doit être remboursé.', 'Amortissement = capital restant dû.'];
        o.note = 'Dernière ligne : l’amortissement reprend le capital restant dû, pour rembourser exactement l’emprunt.';
      } else {
        o.type = 'formula'; o.f = '=E' + r + '-C' + r; o.help = ['Penser à la relation entre annuité, intérêt et amortissement.', 'Amortissement = annuité − intérêt.'];
      }
    } else if (col === 'E') {
      if (ex.kind === 'amort') { o.type = 'formula'; o.f = '=C' + r + '+D' + r; o.help = ['L’annuité regroupe deux colonnes.', 'Annuité = intérêt + amortissement.']; }
      else if (r === 2) o.help = ['L’annuité est donnée dans l’énoncé.', 'E2 = annuité de l’énoncé, saisie directement comme un nombre.'];
      else if (last) { o.type = 'formula'; o.f = '=C' + r + '+D' + r; o.help = ['Dernière ligne : l’annuité regroupe deux colonnes.', 'Annuité = intérêt + amortissement.']; o.note = 'Dernière ligne : l’annuité est ajustée de quelques centimes (intérêt + amortissement).'; }
      else { o.type = 'copy'; o.f = '=E' + (r - 1); o.help = ['L’annuité est constante.', 'E' + r + ' reprend E' + (r - 1) + '.']; }
    }
    return o;
  }
  function entryText(inf) { return inf.f ? inf.f : inf.txt; }

  /* ---------- Lecture d’une saisie ---------- */
  function parseNumber(s) {
    var t = String(s).replace(/[\s  €]/g, '').replace(',', '.');
    if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
    return parseFloat(t);
  }
  function evalFormula(src, vals) {
    var s = src.replace(/^=/, '').replace(/[\s  $]/g, '').toUpperCase(), i = 0, used = false;
    function fail() { throw new Error('x'); }
    function num() {
      var m = /^\d+(?:[.,]\d+)?/.exec(s.slice(i)); if (!m) fail();
      i += m[0].length; var v = parseFloat(m[0].replace(',', '.'));
      if (s.charAt(i) === '%') { i++; v /= 100; }
      return v;
    }
    function ref() {
      var m = /^([A-E])(\d{1,2})/.exec(s.slice(i)); if (!m) return null;
      i += m[0].length; return m[1] + m[2];
    }
    function valOf(rf) { used = true; var v = vals[rf]; if (v == null) fail(); return v; }
    function range(a, b) {
      var c1 = a.charAt(0), c2 = b.charAt(0), r1 = +a.slice(1), r2 = +b.slice(1), out = [], c, r;
      if (r1 > r2) { r = r1; r1 = r2; r2 = r; }
      if (c1 > c2) { c = c1; c1 = c2; c2 = c; }
      for (c = c1.charCodeAt(0); c <= c2.charCodeAt(0); c++) for (r = r1; r <= r2; r++) out.push(valOf(String.fromCharCode(c) + r));
      return out;
    }
    function arg() {
      var save = i, a = ref();
      if (a && s.charAt(i) === ':') { i++; var b = ref(); if (!b) fail(); return range(a, b); }
      i = save; return [expr()];
    }
    function factor() {
      var ch = s.charAt(i), v;
      if (ch === '-') { i++; return -factor(); }
      if (ch === '+') { i++; return factor(); }
      if (ch === '(') { i++; v = expr(); if (s.charAt(i) !== ')') fail(); i++; return v; }
      if (/\d/.test(ch)) return num();
      var fm = /^(SOMME|SUM)\(/.exec(s.slice(i));
      if (fm) {
        i += fm[0].length; var tot = 0, parts;
        for (;;) {
          parts = arg(); tot += parts.reduce(function (a, b) { return a + b; }, 0);
          if (s.charAt(i) === ';' || (s.charAt(i) === ',' && /[A-E]/.test(s.charAt(i + 1)))) { i++; continue; }
          break;
        }
        if (s.charAt(i) !== ')') fail(); i++; return tot;
      }
      var am = /^(?:ARRONDI|ROUND)\(/.exec(s.slice(i));
      if (am) {
        i += am[0].length; v = expr();
        if (s.charAt(i) !== ';') fail();
        i++; var d = expr(), p10 = Math.pow(10, d);
        if (s.charAt(i) !== ')' || d % 1) fail();
        i++; return Math.round(v * p10 + 1e-9) / p10;
      }
      var rf = ref(); if (!rf) fail();
      return valOf(rf);
    }
    function term() {
      var v = factor();
      for (;;) {
        var c = s.charAt(i);
        if (c === '*') { i++; v *= factor(); } else if (c === '/') { i++; var d = factor(); if (d === 0) fail(); v /= d; } else break;
      }
      return v;
    }
    function expr() {
      var v = term();
      for (;;) {
        var c = s.charAt(i);
        if (c === '+') { i++; v += term(); } else if (c === '-') { i++; v -= term(); } else break;
      }
      return v;
    }
    try {
      var res = expr();
      if (i !== s.length || !isFinite(res)) return null;
      return { v: res, used: used };
    } catch (e) { return null; }
  }
  function euroMap(ex) {
    var m = {}, k;
    for (k in ex.v) if (k !== 'LOAN' && k !== 'COST') m[k] = ex.v[k] / 100;
    return m;
  }
  /* ---------- Arrondis ---------- */
  // Calcul d'une case à partir des autres ; g(case) donne la valeur utilisée, en euros.
  function calcul(ex, ref, g) {
    var col = ref.charAt(0), r = +ref.slice(1), k, s = 0;
    if (ref === 'COST') return g('E' + ex.tr) - ex.P / 100;
    if (r === ex.tr) { for (k = 2; k < ex.tr; k++) s += g(col + k); return s; }
    if (col === 'B') return r === 2 ? ex.P / 100 : g('B' + (r - 1)) - g('D' + (r - 1));
    if (col === 'C') return g('B' + r) * ex.rate;
    if (col === 'D') return ex.kind === 'amort' ? ex.P / 100 / ex.n : g('E' + r) - g('C' + r);
    return ex.kind === 'amort' ? g('C' + r) + g('D' + r) : ex.pay / 100;
  }
  // x est-il le bon résultat, mais mal arrondi ? Vrai si x est une des valeurs possibles, coupée ou arrondie
  // à l'unité, au dixième ou au centime, ou gardée avec trop de chiffres. Les valeurs possibles tiennent compte
  // de l'écart qui se reporte : calcul sans aucun arrondi, ou fait avec les valeurs saisies avant par l'élève.
  function ecartArrondi(ex, ref, x, saisies) {
    if (ref === 'LOAN') return false;
    function officiel(q) { return ex.v[q] / 100; }
    function sansArrondi(q) { return calcul(ex, q, sansArrondi); }
    var saisie = function (q) {
      var y = saisies ? parseNumber(saisies[q] || '') : null;
      return y != null && (Math.round(y * 100) === ex.v[q] || ecartArrondi(ex, q, y, saisies)) ? y : officiel(q);
    };
    var possibles = [officiel(ref), calcul(ex, ref, officiel), sansArrondi(ref), calcul(ex, ref, saisie)];
    if (ex.kind !== 'amort' && (ref === 'E' + ex.tr || ref === 'COST' || ref === 'C' + ex.tr)) { // n versements identiques, sans ajuster le dernier
      possibles.push(ex.n * ex.pay / 100 - (ref.charAt(0) === 'E' ? 0 : ex.P / 100));
    }
    return possibles.some(function (v) {
      if (Math.abs(x - v) < 0.0101) return true;
      return [1, 10].some(function (p) {
        return [Math.floor(v * p + 1e-6), Math.round(v * p), Math.ceil(v * p - 1e-6)].some(function (a) { return Math.abs(x - a / p) < 1e-6; });
      });
    });
  }
  function avisArrondi(ex, ref) {
    return { ok: true, arrondi: true, msg: 'attention à l’arrondi. Le calcul est bon, la valeur au centime est ' + fmt(ex.v[ref]) + ' (deux chiffres après la virgule).' };
  }
  function judge(ex, series, ref, text, saisies) {
    var inf = info(ex, series, ref), t = String(text).trim(), exp = inf.val;
    function nombre(x) {
      if (Math.abs(x * 100 - exp) < 1e-6) return { ok: true };
      if (ecartArrondi(ex, ref, x, saisies)) return avisArrondi(ex, ref);
      return { ok: false, msg: 'Réponse incorrecte. Réessayer ou demander de l’aide.' };
    }
    if (series === 'hand' || ref === 'LOAN' || ref === 'COST') {
      var x = parseNumber(t);
      if (x == null) return { ok: false, msg: 'Saisir un nombre, par exemple 1 234,56.' };
      return nombre(x);
    }
    if (t.charAt(0) === '=') {
      var r = evalFormula(t, euroMap(ex));
      if (!r) return { ok: false, msg: 'Formule incorrecte. Vérifier l’écriture et les cases utilisées.' };
      if (!r.used && inf.type !== 'num') return { ok: false, msg: 'Utiliser les cases du tableau dans la formule.' };
      if (Math.abs(r.v * 100 - exp) < 0.5) return { ok: true };
      if (ecartArrondi(ex, ref, r.v, null)) return avisArrondi(ex, ref);
      return { ok: false, msg: 'Résultat incorrect. Réessayer ou demander de l’aide.' };
    }
    var n = parseNumber(t);
    if (n == null) return { ok: false, msg: 'Saisir un nombre, ou une formule qui commence par =.' };
    if (inf.type === 'formula') return { ok: false, msg: 'Une formule est attendue ici : commencer par =.' };
    return nombre(n);
  }

  /* ---------- État ---------- */
  var S = { hand: {}, excel: {} };
  try { var raw = localStorage.getItem(STORE_KEY); if (raw) { var p = JSON.parse(raw); if (p && p.hand && p.excel) S = p; } } catch (e) { /* stockage indisponible */ }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* ignoré */ } }
  var V = { tab: 'hand', idx: { hand: 0, excel: 0 }, lastFocus: null };
  var dom = null;

  function list(series) { return series === 'hand' ? HAND : EXCEL; }
  function stOf(series, ex) {
    if (!S[series][ex.id]) S[series][ex.id] = { cells: {}, rev: [], done: false, msg: '', last: null };
    return S[series][ex.id];
  }
  function cellOf(stt, ref) { return stt.cells[ref] || (stt.cells[ref] = { t: '', s: '', h: 0 }); }
  function resolved(c) { return c.s === 'ok' || c.s === 'rev'; }
  function isValid(stt) { return stt.done && stt.rev.length < 3; }
  function count(series) {
    var c = 0;
    list(series).forEach(function (ex) { var s = S[series][ex.id]; if (s && isValid(s)) c++; });
    return c;
  }
  function groups(series, ex) {
    var tr = ex.n + 2, g = [];
    if (series === 'hand') g.push({ id: 'loan', refs: ['LOAN'], per: true });
    g.push({ id: 'p1', refs: series === 'hand' ? ['C2', 'D2', 'E2'] : ['B2', 'C2', 'D2', 'E2'], per: true });
    g.push({ id: 'p2', refs: ['B3', 'C3', 'D3', 'E3'], per: false });
    g.push({ id: 'tot', refs: ['C' + tr, 'D' + tr, 'E' + tr], per: false });
    if (series === 'hand') g.push({ id: 'cost', refs: ['COST'], per: true });
    return g;
  }
  function groupDone(stt, g) { return g.refs.every(function (r) { return resolved(cellOf(stt, r)); }); }
  function activeGroup(series, ex, stt) {
    var gs = groups(series, ex);
    for (var i = 0; i < gs.length; i++) if (!groupDone(stt, gs[i])) return gs[i];
    return null;
  }
  function cur() {
    var series = V.tab, ex = list(series)[V.idx[series]];
    return { series: series, ex: ex, stt: stOf(series, ex) };
  }
  function refLabel(ref) { return ref === 'LOAN' ? 'montant à emprunter' : ref === 'COST' ? 'coût du crédit' : ref; }

  /* ---------- Outils DOM ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function h(tag, props) {
    var e = document.createElement(tag), k, kids = Array.prototype.slice.call(arguments, 2);
    if (props) for (k in props) {
      var v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
    (function add(list) {
      list.forEach(function (c) {
        if (c == null || c === false) return;
        if (Array.isArray(c)) return add(c);
        e.append(c.nodeType ? c : document.createTextNode(c));
      });
    })(kids);
    return e;
  }

  /* ---------- Compteurs, onglets, pastilles ---------- */
  function renderCounters() {
    var box = $('#counters'); box.textContent = '';
    [['hand', 'Calculs à la main'], ['excel', 'Formules Excel']].forEach(function (a) {
      var c = Math.min(count(a[0]), 4), goal = count(a[0]) >= 4;
      box.append(h('div', { class: 'counter' + (goal ? ' goal' : ''), id: 'cnt-' + a[0] },
        h('span', { class: 'lbl' }, a[1]),
        h('span', { class: 'num' }, c + '/4'),
        goal ? h('p', { class: 'sub' }, 'Objectif atteint') : null));
    });
  }
  function renderTabs() {
    ['hand', 'excel'].forEach(function (s) { $('#tab-' + s).setAttribute('aria-selected', V.tab === s ? 'true' : 'false'); });
  }
  function renderChips() {
    var nav = $('#chips'); nav.textContent = '';
    list(V.tab).forEach(function (ex, i) {
      var s = S[V.tab][ex.id], cls = 'chip';
      if (s && s.done) cls += isValid(s) ? ' valid' : ' invalid';
      nav.append(h('button', {
        class: cls, type: 'button', 'aria-current': V.idx[V.tab] === i ? 'true' : 'false',
        'aria-label': 'Exercice ' + (i + 1) + (s && s.done ? (isValid(s) ? ', validé' : ', terminé non validé') : ''),
        onclick: function () { V.idx[V.tab] = i; renderAll(); }
      }, String(i + 1)));
    });
  }

  /* ---------- Feuille de calcul de l’exercice ---------- */
  function colGroup() {
    return h('colgroup', null, h('col', { style: 'width:34px' }), h('col', { style: 'width:15%' }), h('col', { style: 'width:25%' }),
      h('col', { style: 'width:19%' }), h('col', { style: 'width:21%' }), h('col', { style: 'width:20%' }));
  }
  function headRow() {
    var tr = h('tr', null, h('th', { class: 'rn', 'aria-hidden': 'true' }, ''));
    ['A', 'B', 'C', 'D', 'E'].forEach(function (L) { tr.append(h('th', { scope: 'col' }, L)); });
    return h('thead', null, tr);
  }
  function titleRow(ex) {
    var t = titles(ex);
    var tr = h('tr', null, h('th', { class: 'rn', scope: 'row' }, '1'));
    ['A', 'B', 'C', 'D', 'E'].forEach(function (L) { tr.append(h('td', { class: 'ttl' }, t[L])); });
    return tr;
  }

  function renderExercise() {
    var c = cur(), series = c.series, ex = c.ex, stt = c.stt, n = ex.n, tr = n + 2, idx = V.idx[series];
    var el = $('#exo'); el.textContent = '';
    dom = { key: series + ':' + ex.id, cells: {}, series: series, ex: ex };
    var t = titles(ex);
    el.setAttribute('aria-labelledby', 'tab-' + series);

    el.append(h('h2', null, 'Exercice ' + (idx + 1) + ' sur ' + list(series).length + ' · ' + ex.name,
      h('small', null, series === 'hand' ? 'Calcul à la main · ' + kindLabel(ex) : 'Formules Excel · ' + kindLabel(ex))));

    if (series === 'excel') el.append(renderModel(ex.kind === 'annuite' ? M_ANN : M_AMO));

    var stmt = h('div', null,
      h('p', { class: 'statement' }, statement(ex, series)),
      h('p', { class: 'rate-note' }, (ex.unit === 'an' ? 'Taux annuel' : 'Taux mensuel') + ' en décimal : ', h('b', null, dec(ex.rate)),
        series === 'excel' ? [' · Capital à saisir en B2 : ', h('b', null, numText(ex.P))] : null));
    el.append(stmt);

    /* Montant à emprunter (série à la main) */
    if (series === 'hand') {
      var loanInput = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', id: 'in-LOAN', 'aria-label': 'Montant à emprunter en euros', enterkeyhint: 'done' });
      var loanField = h('span', { class: 'field' }, loanInput, h('span', { class: 'eur' }, '€'));
      el.append(h('div', { class: 'step' }, h('span', { class: 'q' }, '1. Calculer le montant à emprunter.'), loanField,
        h('button', { class: 'btn', type: 'button', id: 'btnLoan', onclick: function () { checkCell('LOAN'); } }, 'Valider')));
      dom.cells.LOAN = { input: loanInput, wrap: loanField, kind: 'field' };
    }

    /* Barre d’action */
    var now = h('p', { class: 'now', id: 'nowText' });
    var btnVerify = h('button', { class: 'btn', type: 'button', id: 'btnVerify', onclick: verify }, 'Vérifier la ligne');
    var btnHelp = h('button', { class: 'btn ghost', type: 'button', id: 'btnHelp', onclick: helpClick }, 'Aide');
    var helpBox = h('div', { class: 'helpbox', id: 'helpBox', hidden: true, 'aria-live': 'polite' });
    var msg = h('p', { class: 'msg', id: 'msg', role: 'status' });
    el.append(h('div', { class: 'bar' }, now, h('div', { class: 'btns' }, btnVerify, btnHelp), helpBox, msg));
    var warn = h('p', { class: 'warn', id: 'warn', hidden: true }, 'Vous avez dévoilé 3 réponses. Vous pouvez terminer cet exercice, mais il ne comptera pas parmi les 4 exercices à valider dans cette série.');
    el.append(warn);

    /* Tableau */
    var fx = null;
    if (series === 'excel') {
      fx = h('div', { class: 'fxrow' }, h('span', { class: 'fxl' }, 'fx'), h('span', { class: 'fxv', id: 'fxv' }, ' '));
    }
    var tbody = h('tbody');
    tbody.append(titleRow(ex));
    for (var k = 1; k <= n; k++) {
      (function (k) {
        var r = k + 1, row = h('tr', null, h('th', { class: 'rn', scope: 'row' }, String(r)), h('td', { class: 'lab' }, t.A + ' ' + k));
        ['B', 'C', 'D', 'E'].forEach(function (L) {
          var ref = L + r, kind = 'input';
          if (r >= 4) kind = 'auto';
          else if (series === 'hand' && ref === 'B2') kind = 'pre';
          var inp = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Case ' + ref, 'data-ref': ref,
            inputmode: series === 'hand' ? 'decimal' : 'text', enterkeyhint: 'next' });
          var td = h('td', { class: 'c' }, inp);
          dom.cells[ref] = { input: inp, wrap: td, kind: kind };
          row.append(td);
        });
        tbody.append(row);
      })(k);
    }
    var trow = h('tr', { class: 'tot' }, h('th', { class: 'rn', scope: 'row' }, String(tr)), h('td', { class: 'lab' }, 'Total'));
    ['B', 'C', 'D', 'E'].forEach(function (L) {
      var ref = L + tr;
      if (L === 'B') { trow.append(h('td', { class: 'c na', 'aria-hidden': 'true' })); return; }
      var inp = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Case ' + ref + ' (total)', 'data-ref': ref,
        inputmode: series === 'hand' ? 'decimal' : 'text', enterkeyhint: 'next' });
      var td = h('td', { class: 'c' }, inp);
      dom.cells[ref] = { input: inp, wrap: td, kind: 'input' };
      trow.append(td);
    });
    tbody.append(trow);
    var table = h('table', { class: 'sheet', 'aria-label': 'Tableau d’amortissement à compléter' }, colGroup(), headRow(), tbody);
    var box = h('div', { class: 'sheetbox' }, table);
    el.append(h('div', null, fx, box,
      h('p', { class: 'sheetnote' }, 'Montants arrondis au centime à chaque ligne. ' + (ex.kind === 'amort' ? '' : 'Dernière ligne : l’amortissement reprend le capital restant dû pour rembourser exactement l’emprunt.'))));

    /* Coût du crédit */
    if (series === 'hand') {
      var costInput = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', id: 'in-COST', 'aria-label': 'Coût total du crédit en euros', enterkeyhint: 'done' });
      var costField = h('span', { class: 'field' }, costInput, h('span', { class: 'eur' }, '€'));
      el.append(h('div', { class: 'step' }, h('span', { class: 'q' }, 'Calculer le coût total du crédit.'), costField,
        h('button', { class: 'btn', type: 'button', id: 'btnCost', onclick: function () { checkCell('COST'); } }, 'Valider')));
      dom.cells.COST = { input: costInput, wrap: costField, kind: 'field' };
    }

    el.append(h('div', { id: 'endBox' }));
    el.append(h('div', { class: 'nextrow' }, h('button', { class: 'btn', type: 'button', id: 'btnNext', onclick: nextExercise }, 'Exercice suivant')));

    /* Événements des cases */
    Object.keys(dom.cells).forEach(function (ref) {
      var o = dom.cells[ref], inp = o.input;
      inp.addEventListener('input', function () {
        if (dom.key !== V.tab + ':' + list(V.tab)[V.idx[V.tab]].id) return;
        var cc = cellOf(cur().stt, ref);
        if (resolved(cc)) return;
        cc.t = inp.value; if (cc.s === 'bad') { cc.s = ''; cc.m = ''; }
        updateFx(ref); refresh(true);
      });
      inp.addEventListener('focus', function () { V.lastFocus = ref; updateFx(ref); });
      inp.addEventListener('blur', function () {
        if (dom.key !== cur().series + ':' + cur().ex.id) return;
        var g = activeGroup(cur().series, cur().ex, cur().stt);
        if (g && g.per && g.refs.indexOf(ref) >= 0 && !resolved(cellOf(cur().stt, ref)) && inp.value.trim()) checkCell(ref);
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var c2 = cur(), g = activeGroup(c2.series, c2.ex, c2.stt);
        if (!g) return;
        if (g.per && g.refs.length === 1) { checkCell(ref); return; }
        if (g.per) checkCell(ref);
        var rest = g.refs.filter(function (r) { return !resolved(cellOf(c2.stt, r)) && r !== ref; });
        var after = rest.filter(function (r) { return g.refs.indexOf(r) > g.refs.indexOf(ref); })[0] || rest[0];
        if (after && dom.cells[after]) dom.cells[after].input.focus();
        else if (!g.per) verify();
      });
    });
    refresh(false);
  }

  function updateFx(ref) {
    var fx = $('#fxv'); if (!fx || !dom) return;
    var c = cur(), stt = c.stt, cc = stt.cells[ref], o = dom.cells[ref], inf, text = '';
    if (!o) return;
    if (o.kind === 'auto') { if (ref !== 'LOAN') { inf = info(c.ex, c.series, ref); text = entryText(inf); } }
    else if (o.kind === 'pre' || !cc) text = cc ? cc.t : '';
    else if (cc.s === 'rev') { text = entryText(info(c.ex, c.series, ref)); }
    else text = cc.t;
    fx.textContent = text || ' ';
  }

  /* ---------- Rafraîchissement de l’affichage ---------- */
  function refresh(keepMsg) {
    if (!dom) return;
    var c = cur(), series = c.series, ex = c.ex, stt = c.stt;
    var gs = groups(series, ex), ag = activeGroup(series, ex, stt);
    var active = {}; if (ag) ag.refs.forEach(function (r) { active[r] = true; });
    var loanDone = series === 'hand' ? resolved(cellOf(stt, 'LOAN')) : true;
    var p2 = gs.filter(function (g) { return g.id === 'p2'; })[0], p2done = groupDone(stt, p2);

    Object.keys(dom.cells).forEach(function (ref) {
      var o = dom.cells[ref], inp = o.input, cc = stt.cells[ref] || { t: '', s: '' };
      var cls = '', val = '', ro = true;
      if (o.kind === 'auto') { if (p2done) { cls = 'auto'; val = fmt(ex.v[ref]); } else cls = 'blank'; }
      else if (o.kind === 'pre') { if (loanDone) { cls = 'pre'; val = fmt(ex.v[ref]); } else cls = 'blank'; }
      else if (cc.s === 'ok') { cls = cc.a ? 'arr' : 'ok'; val = fmt(ex.v[ref]); }
      else if (cc.s === 'rev') { cls = 'rev'; val = fmt(ex.v[ref]); }
      else if (active[ref]) { cls = cc.s === 'bad' ? 'bad' : 'active'; val = cc.t; ro = false; }
      else { cls = 'locked'; val = ''; }
      if (o.kind === 'field') {
        if (val && (cc.s === 'ok' || cc.s === 'rev')) val = numText(ex.v[ref]).replace(/\B(?=(\d{3})+(?!\d))/g, NN);
        o.wrap.className = 'field ' + cls;
        if (cls === 'locked') val = '';
      } else {
        o.wrap.className = 'c ' + cls;
      }
      if (inp.value !== val && !(document.activeElement === inp && !ro)) inp.value = val;
      inp.readOnly = ro;
      inp.tabIndex = ro ? -1 : 0;
      inp.setAttribute('aria-invalid', cc.s === 'bad' ? 'true' : 'false');
    });

    /* boutons de l’étape */
    var loanBtn = $('#btnLoan'), costBtn = $('#btnCost');
    if (loanBtn) loanBtn.disabled = !(ag && ag.id === 'loan');
    if (costBtn) costBtn.disabled = !(ag && ag.id === 'cost');

    /* texte d’étape */
    var texts = {
      loan: 'Étape 1 : calculer le montant à emprunter.',
      p1: series === 'hand' ? 'Compléter la première ligne, case par case.' : 'Compléter la ligne 2, case par case (nombre ou formule).',
      p2: series === 'hand' ? 'Compléter la deuxième ligne, puis vérifier la ligne.' : 'Compléter la ligne 3, puis vérifier la ligne.',
      tot: 'Compléter la ligne Total.',
      cost: 'Calculer le coût total du crédit.'
    };
    $('#nowText').textContent = ag ? texts[ag.id] : (isValid(stt) ? 'Exercice terminé.' : 'Exercice terminé.');
    var vb = $('#btnVerify');
    vb.textContent = ag && (ag.id === 'loan' || ag.id === 'cost') ? 'Vérifier' : 'Vérifier la ligne';
    vb.disabled = !ag;
    var tg = pickTarget();
    var hb = $('#btnHelp'); hb.disabled = !tg;
    hb.textContent = 'Aide';
    if (tg) { var lv = cellOf(stt, tg).h; hb.append(h('span', { class: 'lvl' }, '· ' + refLabel(tg) + ' (' + Math.min(lv + 1, 3) + '/3)')); }

    /* aide affichée */
    var hbx = $('#helpBox'); hbx.textContent = '';
    if (stt.last) {
      var inf = info(ex, series, stt.last.ref), lvl = stt.last.level;
      hbx.hidden = false;
      hbx.append(h('p', null, h('b', null, 'Aide · case ' + refLabel(stt.last.ref))));
      if (lvl >= 1) hbx.append(h('p', null, 'Indice : ' + inf.help[0]));
      if (lvl >= 2) hbx.append(h('p', null, 'Relation : ' + inf.help[1]));
      if (lvl >= 3) {
        var rv = h('p', { class: 'rv' });
        if (series === 'excel' && stt.last.ref !== 'LOAN' && stt.last.ref !== 'COST') rv.append('Correction · saisir ', h('code', null, entryText(inf)), ' → résultat ' + fmt(inf.val));
        else rv.append('Correction : ' + fmt(inf.val));
        hbx.append(rv);
        if (inf.note) hbx.append(h('p', null, inf.note));
      }
    } else hbx.hidden = true;

    if (!keepMsg) direMsg(stt);
    $('#warn').hidden = stt.rev.length < 3;

    /* fin d’exercice */
    var end = $('#endBox'); end.textContent = '';
    if (stt.done) {
      if (isValid(stt)) end.append(h('div', { class: 'banner good', role: 'status' }, 'Exercice validé ✓'));
      else end.append(h('div', { class: 'banner neutral', role: 'status' }, 'Exercice terminé, non validé',
        h('button', { class: 'btn ghost', type: 'button', onclick: redo }, 'Refaire cet exercice')));
    }
  }

  /* ---------- Actions ---------- */
  function pickTarget() {
    var c = cur(), ag = activeGroup(c.series, c.ex, c.stt);
    if (!ag) return null;
    var un = ag.refs.filter(function (r) { return !resolved(cellOf(c.stt, r)); });
    if (!un.length) return null;
    var bad = un.filter(function (r) { return cellOf(c.stt, r).s === 'bad'; })[0];
    if (bad) return bad;
    if (V.lastFocus && un.indexOf(V.lastFocus) >= 0) return V.lastFocus;
    return un[0];
  }
  function afterChange() {
    var c = cur(), stt = c.stt;
    if (!stt.done && !activeGroup(c.series, c.ex, stt)) stt.done = true;
    save(); refresh(true); renderCounters(); renderChips();
    direMsg(stt);
  }
  function direMsg(stt) {
    $('#msg').textContent = stt.msg || '';
    $('#msg').className = 'msg' + (stt.msg && stt.arr ? ' arrondi' : '');
  }
  // Textes saisis par l'élève, pour suivre un écart d'arrondi d'une case à l'autre
  function saisiesDe(stt) {
    var m = {};
    Object.keys(stt.cells).forEach(function (q) { if (stt.cells[q].s !== 'rev') m[q] = stt.cells[q].t; });
    return m;
  }
  function noter(cc, j) {
    cc.s = j.ok ? 'ok' : 'bad'; cc.a = j.arrondi ? 1 : 0; cc.m = j.msg || '';
    return j.msg ? j.msg : '';
  }
  function checkCell(ref) {
    var c = cur(), cc = cellOf(c.stt, ref);
    if (resolved(cc) || !cc.t.trim()) return;
    var j = judge(c.ex, c.series, ref, cc.t, saisiesDe(c.stt)), m = noter(cc, j);
    c.stt.msg = m ? 'Case ' + refLabel(ref) + ' : ' + m : ''; c.stt.arr = !!j.arrondi;
    afterChange();
  }
  function verify() {
    var c = cur(), ag = activeGroup(c.series, c.ex, c.stt);
    if (!ag) return;
    var empty = 0, firstBad = null, avis = [], saisies = saisiesDe(c.stt);
    ag.refs.forEach(function (ref) {
      var cc = cellOf(c.stt, ref);
      if (resolved(cc)) return;
      if (!cc.t.trim()) { empty++; return; }
      var j = judge(c.ex, c.series, ref, cc.t, saisies), m = noter(cc, j);
      if (!j.ok && !firstBad) firstBad = 'Case ' + refLabel(ref) + ' : ' + m;
      if (j.arrondi) avis.push(ref);
    });
    if (firstBad) c.stt.msg = firstBad;
    else if (avis.length) {
      c.stt.msg = 'Attention à l’arrondi (' + avis.map(function (q) { return refLabel(q) + ' : ' + fmt(c.ex.v[q]); }).join(', ') + '). Les calculs sont bons. Arrondir au centime, deux chiffres après la virgule.';
      if (empty) c.stt.msg += ' Compléter les autres cases de la ligne.';
    }
    else if (empty) c.stt.msg = 'Compléter toutes les cases de la ligne, puis vérifier.';
    else c.stt.msg = '';
    c.stt.arr = !firstBad && avis.length > 0;
    afterChange();
  }
  function helpClick() {
    var ref = pickTarget(); if (!ref) return;
    var c = cur(), cc = cellOf(c.stt, ref);
    if (cc.h < 3) cc.h++;
    c.stt.last = { ref: ref, level: cc.h };
    if (cc.h >= 3) {
      cc.s = 'rev'; cc.m = '';
      cc.t = entryText(info(c.ex, c.series, ref));
      if (c.stt.rev.indexOf(ref) < 0) c.stt.rev.push(ref);
      c.stt.msg = ''; c.stt.arr = false;
    }
    afterChange();
  }
  function nextExercise() {
    var s = V.tab, len = list(s).length;
    V.idx[s] = (V.idx[s] + 1) % len; V.lastFocus = null;
    renderAll(); window.scrollTo(0, 0);
  }
  function redo() {
    var c = cur(); delete S[c.series][c.ex.id]; V.lastFocus = null;
    save(); renderAll();
  }

  /* ---------- Modèle corrigé cliquable (série Excel) ---------- */
  function renderModel(m) {
    var t = titles(m), n = m.n, tr = n + 2;
    var infoBox = h('p', { class: 'modelinfo', 'aria-live': 'polite' }, 'Toucher un montant du modèle pour voir ce qu’il faut saisir.');
    var fxv = h('span', { class: 'fxv' }, ' ');
    var buttons = [];
    var tbody = h('tbody');
    tbody.append(titleRow(m));
    function mkBtn(ref) {
      var inf = info(m, 'excel', ref);
      var b = h('button', { class: 'mc', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Case ' + ref + ' : ' + fmt(inf.val) }, fmt(inf.val));
      b.addEventListener('click', function () {
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        var entry = entryText(inf);
        fxv.textContent = entry;
        infoBox.textContent = '';
        infoBox.append('Case ' + ref + ' · Saisir : ', h('code', null, entry),
          inf.f ? ' · Résultat affiché : ' + fmt(inf.val) : ' (un nombre) · Affiché : ' + fmt(inf.val));
        if (inf.note) infoBox.append(h('br'), inf.note);
      });
      buttons.push(b);
      return b;
    }
    for (var k = 1; k <= n; k++) {
      var r = k + 1, row = h('tr', null, h('th', { class: 'rn', scope: 'row' }, String(r)), h('td', { class: 'lab' }, t.A + ' ' + k));
      ['B', 'C', 'D', 'E'].forEach(function (L) { row.append(h('td', { class: 'c' }, mkBtn(L + r))); });
      tbody.append(row);
    }
    var trow = h('tr', { class: 'tot' }, h('th', { class: 'rn', scope: 'row' }, String(tr)), h('td', { class: 'lab' }, 'Total'), h('td', { class: 'c na', 'aria-hidden': 'true' }));
    ['C', 'D', 'E'].forEach(function (L) { trow.append(h('td', { class: 'c' }, mkBtn(L + tr))); });
    tbody.append(trow);
    var table = h('table', { class: 'sheet', 'aria-label': 'Modèle corrigé' }, colGroup(), headRow(), tbody);
    return h('div', { class: 'model' },
      h('h3', null, 'Modèle corrigé · ' + m.name + ' (' + kindLabel(m) + ')'),
      h('p', { class: 'hint' }, 'Modèle à consulter librement. Mêmes colonnes que l’exercice : reproduire la démarche avec les nouvelles données.'),
      h('div', null, h('div', { class: 'fxrow' }, h('span', { class: 'fxl' }, 'fx'), fxv), h('div', { class: 'sheetbox' }, table)),
      infoBox);
  }

  /* ---------- Assemblage ---------- */
  function renderAll() {
    renderCounters(); renderTabs();
    renderChips(); renderExercise();
  }

  document.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () { V.tab = b.getAttribute('data-series'); V.lastFocus = null; renderAll(); });
  });
  $('#btnReset').addEventListener('click', function () { $('#resetBox').hidden = false; });
  $('#resetNo').addEventListener('click', function () { $('#resetBox').hidden = true; });
  $('#resetYes').addEventListener('click', function () {
    S = { hand: {}, excel: {} }; V.idx = { hand: 0, excel: 0 }; V.lastFocus = null; save();
    $('#resetBox').hidden = true; renderAll();
  });

  renderAll();
})();
