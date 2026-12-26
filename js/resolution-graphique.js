// Atelier « Résolution graphique » : cours, entraînement (équations, inéquations) et évaluation notée sur 10.
// Tout reste dans l'onglet (sessionStorage) : rien n'est envoyé, et la copie s'efface à la fermeture de l'onglet,
// pour que l'élève suivant sur le même ordinateur ne la retrouve pas.
{
  const $ = (s) => document.querySelector(s);
  const moins = (n) => String(n).replace('-', '−').replace('.', ',');
  const BLEU = '#205cad', ORANGE = '#b44909', BRUN = '#745127', ENCRE = '#16202e';
  const ligne = (x1, y1, x2, y2, couleur, largeur = 1, plus = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${couleur}" stroke-width="${largeur}" ${plus}/>`;
  // La couleur passe par style : la feuille du site impose sinon l'encre à tous les textes des dessins.
  const texte = (x, y, t, taille = 14, couleur = ENCRE, plus = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${taille}" style="fill:${couleur}" ${plus}>${t}</text>`;
  const HALO = 'stroke="#fff" stroke-width="3" paint-order="stroke" font-weight="bold"';
  const nomCourbe = (k) => `C<tspan dy="4" font-size="12">${k}</tspan>`;
  const croix = (x, y, couleur) => ligne(x - 9, y, x + 9, y, couleur, 2.6) + ligne(x, y - 9, x, y + 9, couleur, 2.6);
  const position = (svg, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());

  /* ---------- Travail de l'élève ---------- */
  const CLE = 'resolution-graphique';
  const sujets = [
    { f: [[-3, -1], [2, 4]], g: [[-3, 4], [2, -1]], racines: [[-0.5, 1.5]], bornes: '[−3 ; 2]', bareme: [1, 0.5, 0.5, 1] },
    { f: [[-4, 3], [0, -1], [4, 3]], g: [[-4, 1], [4, 1]], racines: [[-2, 1], [2, 1]], bornes: '[−4 ; 4]', bareme: [1, 0.5, 0.5, 1] },
    { f: [[-4, -1], [-2, 3], [0, -1], [2, 3], [4, 2]], g: [[-4, 1], [4, 1]], racines: [[-3, 1], [-1, 1], [1, 1]], bornes: '[−4 ; 4]', bareme: [1, 1, 1, 1] },
  ];
  const vide = () => ({ f: [], g: [], traceF: false, traceG: false, marques: [], pointilles: [], cercles: [], reponses: ['', '', ''] });
  const neuf = () => ({ copies: sujets.map(vide), fin: 0, prenom: '', classe: '', reussis: [], rendue: null });
  let travail = neuf();
  try { travail = JSON.parse(sessionStorage.getItem(CLE)) || travail; } catch (e) {}
  const enregistrer = () => { try { sessionStorage.setItem(CLE, JSON.stringify(travail)); } catch (e) {} };
  let imprimee = false;
  addEventListener('afterprint', () => { imprimee = !!travail.rendue; });
  addEventListener('beforeunload', (e) => {
    const commence = JSON.stringify(travail.copies) !== JSON.stringify(sujets.map(vide));
    if (commence && !imprimee) e.preventDefault();
  });

  /* ---------- Navigation, minuteur, objectif ---------- */
  let vue = 'cours';
  function aller(v, defiler = true) {
    vue = v;
    if (v === 'equations' && !travail.fin) { travail.fin = Date.now() + 20 * 60000; enregistrer(); }
    document.querySelectorAll('.atelier').forEach((s) => { s.hidden = s.id !== v; });
    document.querySelectorAll('.etapes [data-vue]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vue === v));
    if (v === 'cours') lecon();
    if (v === 'evaluation') evaluer();
    objectif();
    minuteur();
    if (defiler) $('.etapes').scrollIntoView();
  }
  function objectif() {
    const n = travail.reussis.length;
    const zone = $('#objectif');
    zone.hidden = vue !== 'equations';
    zone.innerHTML = `<b>Objectif : ${Math.min(n, 5)} / 5</b> ` + [1, 2, 3, 4, 5].map((i) => `<span class="pastille${i <= n ? ' fait' : ''}">${i <= n ? '✓' : i}</span>`).join('') + (n >= 5 ? ' <b>Objectif atteint : passer à l’évaluation.</b>' : '');
  }
  function minuteur() {
    const reste = Math.max(0, Math.ceil((travail.fin - Date.now()) / 1000));
    const visible = travail.fin && (vue === 'equations' || vue === 'cours');
    const t = visible ? `Entraînement : ${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}` : '';
    if ($('#compte').textContent !== t) $('#compte').textContent = t;
    $('#fin-temps').hidden = !travail.fin || reste > 0;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.vue) aller(b.dataset.vue);
    if (b && 'imprimer' in b.dataset) print();
  });

  /* ---------- Construction dans un repère (cours et évaluation) ---------- */
  function construction(r) {
    const X = (x) => 240 + 42 * x, Y = (y) => 240 - 42 * y;
    let s = '';
    for (let j = -5; j <= 5; j += 0.5) {
      const c = Number.isInteger(j) ? '#c2c8d0' : '#e7eaee';
      s += ligne(X(j), Y(-5), X(j), Y(5), c) + ligne(X(-5), Y(j), X(5), Y(j), c);
    }
    s += ligne(X(-5), Y(0), X(5), Y(0), ENCRE, 2) + ligne(X(0), Y(-5), X(0), Y(5), ENCRE, 2);
    for (let j = -5; j <= 5; j++) {
      s += texte(X(j - 0.05), Y(-0.36), moins(j), 13);
      if (j) s += texte(X(-0.31), Y(j - 0.1), moins(j), 13);
    }
    s += texte(X(5.3), Y(-0.25), 'x') + texte(X(0.3), Y(5.1), 'y');
    for (const [k, trace, couleur] of [['f', r.traceF, BLEU], ['g', r.traceG, ORANGE]]) {
      const pts = r[k].slice().sort((a, b) => a[0] - b[0]);
      if (trace && pts.length > 1) {
        // Courbe lisse, horizontale à chaque point du tableau.
        const d = pts.slice(1).reduce((c, [x, y], i) => {
          const [u, v] = pts[i], pas = (x - u) / 3;
          return `${c} C ${X(u + pas)} ${Y(v)} ${X(x - pas)} ${Y(y)} ${X(x)} ${Y(y)}`;
        }, `M ${X(pts[0][0])} ${Y(pts[0][1])}`);
        s += `<path d="${d}" stroke="${couleur}" stroke-width="3" fill="none" ${k === 'g' ? 'stroke-dasharray="8 5"' : ''}/>`;
        const p = k === 'f' ? pts[0] : pts.at(-1);
        s += texte(X(p[0]), Y(p[1] + 0.28), nomCourbe(k), 16, couleur, HALO);
      }
      for (const [x, y] of pts) s += `<circle cx="${X(x)}" cy="${Y(y)}" r="3.5" fill="${couleur}"/>`;
    }
    for (const [x, y] of r.pointilles) s += ligne(X(x), Y(y), X(x), Y(0), BRUN, 2, 'stroke-dasharray="3 4"');
    for (const x of r.cercles) s += `<ellipse cx="${X(x)}" cy="${Y(-0.33)}" rx="18" ry="10" fill="#fff" stroke="${BRUN}" stroke-width="2"/>` + texte(X(x), Y(-0.43), moins(x), 13);
    for (const { p: [x, y], n } of r.marques) s += croix(X(x), Y(y), ENCRE) + texte(X(x + 0.36), Y(y + 0.3), n, 26, ENCRE, HALO);
    return `<svg class="carre" viewBox="0 0 480 480" role="img" aria-label="Construction dans un repère orthonormé">${s}</svg>`;
  }
  const attendue = (t) => ({ ...vide(), f: t.f, g: t.g, traceF: true, traceG: true, marques: t.racines.map((p, j) => ({ p, n: 'ABC'[j] })), pointilles: t.racines, cercles: t.racines.map((p) => p[0]) });

  /* ---------- Cours : équations ---------- */
  let pas = 0;
  function lecon() {
    const r = attendue(sujets[1]);
    if (pas < 4) r.cercles = [];
    if (pas < 3) r.pointilles = [];
    if (pas < 2) r.marques.forEach((m) => { m.n = ''; });
    if (pas < 1) r.marques = [];
    const etapes = [
      ['Méthode', 'Les solutions sont les abscisses des points communs aux deux courbes sur l’intervalle étudié.'],
      ['Repérer', 'Placer un signe + à chaque intersection.'],
      ['Nommer', 'Nommer les deux points A et B.'],
      ['Projeter', 'Tracer les pointillés verticaux jusqu’à l’axe des abscisses.'],
      ['Lire', 'Entourer les abscisses lues sur cet axe.'],
      ['Répondre', 'Les solutions de l’équation sont x₁ = −2 et x₂ = 2.'],
    ];
    $('#cours .corps').innerHTML = `<div class="grille"><div><p>Exemple sur [−4 ; 4]. Étape ${pas + 1} sur 6</p><h3>${etapes[pas][0]}</h3><p>${etapes[pas][1]}</p>
      <div class="rang"><button type="button" id="co-avant" ${pas ? '' : 'disabled'}>Précédent</button><button type="button" id="co-apres">${pas === 5 ? 'Revoir' : 'Étape suivante'}</button></div>
      <div class="rang"><button type="button" class="principal" data-vue="equations">Commencer l’entraînement</button></div></div><div class="plan">${construction(r)}</div></div>`;
    $('#co-avant').onclick = () => { pas--; lecon(); };
    $('#co-apres').onclick = () => { pas = (pas + 1) % 6; lecon(); };
  }

  /* ---------- Entraînement : équations ---------- */
  {
    // Courbe lisse qui passe par les points du tableau.
    const lisse = (pts) => (x) => {
      const fin = pts.findIndex((p, k) => k > 0 && x <= p[0]);
      const i = fin < 0 ? pts.length - 1 : fin;
      const [a, u] = pts[i - 1], [c, v] = pts[i], t = (x - a) / (c - a);
      return u + (v - u) * t * t * (3 - 2 * t);
    };
    const entiers = [-3, -2, -1, 0, 1, 2, 3];
    // f, g (textes), f, g (fonctions), solutions, abscisses du tableau de f
    const exercices = [
      ['0,5x² − 2', '0,5x + 1', (x) => x * x / 2 - 2, (x) => x / 2 + 1, [-2, 3], entiers],
      ['2 − 0,5x²', '0,5x − 1', (x) => 2 - x * x / 2, (x) => x / 2 - 1, [-3, 2], entiers],
      ['0,5x + 1', '−0,5x + 2', (x) => x / 2 + 1, (x) => 2 - x / 2, [1], [-4, 4]],
      ['0,5x − 1', '0,5x + 2', (x) => x / 2 - 1, (x) => x / 2 + 2, [], [-4, 4]],
      [null, '1', lisse([[-4, -1], [-2, 3], [0, -1], [2, 3], [4, 2]]), () => 1, [-3, -1, 1], [-4, -2, 0, 2, 4]],
      ['0,5x² + 1', '1', (x) => x * x / 2 + 1, () => 1, [0], [-2, -1, 0, 1, 2]],
      ['|x| − 1', '1,5', (x) => Math.abs(x) - 1, () => 1.5, [-2.5, 2.5], [-4, 0, 4]],
      ['2 − |x|', '3', (x) => 2 - Math.abs(x), () => 3, [], [-4, 0, 4]],
      [null, '−1', lisse([[-4, -4], [-3, -2], [0, 0], [1, -2], [4, 0]]), () => -1, [-1.5, 0.5, 2.5], [-4, -3, 0, 1, 4]],
      ['−0,5x + 2', '0,5x − 0,5', (x) => 2 - x / 2, (x) => x / 2 - 0.5, [2.5], [-4, 4]],
    ];
    const titres = ['Tracer la courbe de f', 'Tracer la courbe de g', 'Identifier les intersections', 'Lire les abscisses', 'Écrire les solutions', 'Exercice terminé'];
    const consignes = [
      'Placer les points du tableau, puis tracer la courbe sur l’intervalle étudié.',
      'Placer les deux points du tableau, puis tracer la courbe de g.',
      'Placer un signe + à chaque intersection repérée, puis nommer le point. Valider la recherche, même si les courbes ne se rencontrent pas.',
      'Pour chaque point indiqué, cliquer sur l’axe des abscisses à sa verticale.',
      'Écrire une valeur par solution. Laisser les cases inutilisées vides.',
      'Relire la construction puis conserver le graphique si nécessaire.',
    ];
    const plan = $('#eq-plan'), choix = $('#eq-choix');
    let n = 0, etape = 0, places = [[], []], nommes = [], attente = null, projetes = 0, essais = 0;
    const f = (x) => exercices[n][2](x), g = (x) => exercices[n][3](x), racines = () => exercices[n][4];
    const X = (x) => 260 + 45 * x, Y = (y) => 260 - 45 * y;
    const premiere = () => (n < 4 ? 2 : 0); // exercices A à D : courbes déjà tracées
    const cible = () => (etape === 0 ? exercices[n][5] : [-4, 4]);
    const avis = (t) => { $('#eq-avis').textContent = t; };

    function recommencer() {
      essais = 0; etape = premiere(); places = [[], []]; nommes = []; attente = null; projetes = 0;
      $('#eq-bilan').textContent = '';
      avis('');
      afficher();
    }
    function dessiner() {
      let s = '<defs><clipPath id="eq-clip"><rect x="35" y="35" width="450" height="450"/></clipPath></defs>';
      for (let j = -5; j <= 5; j += 0.5) {
        const c = Number.isInteger(j) ? '#c2c8d0' : '#e7eaee';
        s += ligne(X(j), 35, X(j), 485, c) + ligne(35, Y(j), 485, Y(j), c);
      }
      s += ligne(30, 260, 494, 260, ENCRE, 2) + ligne(260, 491, 260, 27, ENCRE, 2) + `<path d="M488 256l7 4-7 4M256 33l4-7 4 7" fill="none" stroke="${ENCRE}" stroke-width="2"/>`;
      for (let j = -5; j <= 5; j++) {
        s += texte(X(j) - (j ? 0 : 10), 279, moins(j)) + ligne(X(j), 257, X(j), 264, ENCRE);
        if (j) s += texte(244, Y(j) + 5, moins(j)) + ligne(257, Y(j), 263, Y(j), ENCRE);
      }
      s += texte(502, 254, 'x') + texte(273, 24, 'y');
      if (etape >= 1) {
        let d = '';
        for (let j = -400; j <= 400; j += 2) d += `${j === -400 ? 'M' : 'L'}${X(j / 100)} ${Y(f(j / 100))} `;
        s += `<path clip-path="url(#eq-clip)" d="${d}" stroke="${BLEU}" stroke-width="3" fill="none"/>`;
      }
      if (etape >= 2) s += ligne(X(-4), Y(g(-4)), X(4), Y(g(4)), ORANGE, 3, 'stroke-dasharray="8 5"');
      places.forEach((v, k) => v.forEach((x) => { s += `<circle cx="${X(x)}" cy="${Y(k ? g(x) : f(x))}" r="4" fill="${k ? ORANGE : BLEU}"/>`; }));
      nommes.forEach((p, k) => {
        const x = X(p.x), y = Y(g(p.x));
        if (k < projetes) s += ligne(x, y, x, 260, BRUN, 2.4, 'stroke-dasharray="3 4"') + `<ellipse cx="${x}" cy="275" rx="19" ry="11" fill="#fff" stroke="${BRUN}" stroke-width="2"/>` + texte(x, 280, moins(p.x));
        // Le nom passe sous la croix quand l'axe est juste au-dessus.
        s += croix(x, y, ENCRE) + texte(x + 19, y + (g(p.x) < 0 && g(p.x) > -1.6 ? 34 : -15), p.nom, 34, ENCRE, HALO);
      });
      for (const [seuil, h, k, couleur] of [[1, f, 'f', BLEU], [2, g, 'g', ORANGE]]) {
        if (etape < seuil) continue;
        const places = (k === 'f' ? [-3.65, -3.3, -2.7, -2.2, -1.7] : [3.65, 3.3, 2.7, 2.2, 1.7]).filter((x) => Math.abs(h(x)) < 4.6);
        if (!places.length) continue;
        const note = (x) => Math.min(Math.abs(f(x) - g(x)), 2) + Math.min(Math.abs(h(x)), 1) * 0.45;
        const x = places.reduce((a, b) => (note(b) > note(a) ? b : a));
        s += texte(X(x), Y(h(x)) - 9, nomCourbe(k), 18, couleur, HALO);
      }
      if (attente !== null) s += croix(X(attente), Y(g(attente)), BRUN);
      plan.innerHTML = s;
    }
    function phrase(cases) {
      const t = cases.flatMap((v, i) => (v === '' ? [] : [`x<sub>${i + 1}</sub> = ${moins(Number(v))}`]));
      if (!t.length) return 'L’équation n’a aucune solution sur l’intervalle [−4 ; 4].';
      if (t.length === 1) return `La solution de l’équation est ${t[0]}.`;
      return `Les solutions de l’équation sont ${t.slice(0, -1).join(', ')} et ${t.at(-1)}.`;
    }
    function repondre(e) {
      e.preventDefault();
      const cases = [...document.querySelectorAll('#eq-reponse input')].map((el) => el.value.trim().replace('−', '-').replace(',', '.'));
      const valeurs = cases.filter((v) => v !== '');
      const juste = valeurs.length === racines().length && valeurs.every((v) => /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)) && racines().every((x) => valeurs.some((v) => Number(v) === x));
      if (!juste) {
        essais++;
        avis(essais === 1 ? 'Presque ! Vérifier le nombre d’intersections et leurs abscisses.' : 'Reprendre la méthode. Lire les abscisses à la verticale des signes +.');
        if (essais > 1 && !$('#eq-revoir')) $('#eq-action').insertAdjacentHTML('beforeend', '<div class="rang"><button type="button" id="eq-revoir" data-vue="cours">Revoir la méthode</button></div>');
        return;
      }
      etape = 5;
      avis('Félicitations, exercice réussi !');
      $('#eq-bilan').innerHTML = phrase(cases);
      if (!travail.reussis.includes(n)) travail.reussis.push(n);
      enregistrer();
      objectif();
      afficher();
    }
    function afficher() {
      const [texteF, texteG] = exercices[n];
      $('#eq-formule').innerHTML = `${texteF ? 'f(x) = ' + texteF : 'Courbe de f donnée par le tableau'}<br>g(x) = ${texteG}`;
      $('#eq-etape').textContent = etape === 5 ? 'Bilan' : `Étape ${etape - premiere() + 1} sur ${5 - premiere()}`;
      $('#eq-titre').textContent = titres[etape];
      $('#eq-consigne').textContent = consignes[etape];
      let h = '';
      if (etape < 2) {
        const k = etape ? 'g' : 'f', xs = cible(), fn = etape ? g : f;
        h = `<div class="defile"><table><tr><th scope="row">x</th>${xs.map((x) => `<th>${moins(x)}</th>`).join('')}</tr><tr><th scope="row">${k}(x)</th>${xs.map((x) => `<td class="${places[etape].includes(x) ? 'fait' : ''}">${moins(fn(x))}</td>`).join('')}</tr></table></div><button type="button" class="principal" id="eq-tracer" ${xs.length === places[etape].length ? '' : 'disabled'}>Tracer C<sub>${k}</sub></button>`;
      }
      if (etape === 2 && attente === null) h = '<button type="button" id="eq-valider" class="principal">Valider ma recherche</button>';
      if (etape === 2 && attente !== null) h = '<form id="eq-nommer" class="rang"><label>Nom du point <input id="eq-lettre" maxlength="1" autocomplete="off" aria-label="Nom du point : une lettre"></label><button class="principal">Nommer</button></form>';
      if (etape === 3) h = `<p><b>Point à projeter : ${nommes[projetes].nom}</b></p>`;
      if (etape === 4) h = '<form id="eq-reponse"><p>Les solutions de l’équation sont</p><div class="rang">' + [1, 2, 3].map((i) => `<label>x<sub>${i}</sub> = <input autocomplete="off" aria-label="Valeur de x ${i}"></label>`).join('') + '</div><div class="rang"><button class="principal">Valider ma réponse</button></div></form>';
      if (etape === 5 && n < exercices.length - 1) h = '<button type="button" id="eq-suivant" class="principal">Exercice suivant</button>';
      $('#eq-action').innerHTML = h;
      dessiner();
      if ($('#eq-suivant')) $('#eq-suivant').onclick = () => { choix.value = ++n; recommencer(); };
      if ($('#eq-valider')) $('#eq-valider').onclick = () => {
        if (nommes.length !== racines().length) return avis('Observer de nouveau les deux courbes sur tout l’intervalle.');
        etape = nommes.length ? 3 : 4;
        avis('');
        afficher();
      };
      if ($('#eq-tracer')) $('#eq-tracer').onclick = () => { etape++; avis(''); afficher(); };
      if ($('#eq-nommer')) {
        $('#eq-lettre').focus({ preventScroll: true });
        $('#eq-nommer').onsubmit = (e) => {
          e.preventDefault();
          const nom = $('#eq-lettre').value.trim().toUpperCase();
          if (!/^[A-Z]$/.test(nom) || nommes.some((p) => p.nom === nom)) return avis('Choisir une lettre différente pour chaque point.');
          nommes.push({ x: attente, nom });
          attente = null;
          avis('');
          afficher();
        };
      }
      if ($('#eq-reponse')) $('#eq-reponse').onsubmit = repondre;
    }
    plan.addEventListener('click', (e) => {
      if (etape > 3) return;
      const p = position(plan, e), x = (p.x - 260) / 45, y = (260 - p.y) / 45;
      if (etape < 2) {
        const fn = etape ? g : f, t = cible().find((u) => Math.hypot(x - u, y - fn(u)) < 0.32);
        if (t === undefined) return avis('Vérifier l’abscisse et l’ordonnée dans le tableau.');
        if (!places[etape].includes(t)) places[etape].push(t);
        avis(`${places[etape].length} point(s) placé(s) sur ${cible().length}.`);
      } else if (etape === 2) {
        const t = racines().find((u) => Math.hypot(x - u, y - g(u)) < 0.34);
        if (t === undefined || nommes.some((q) => q.x === t)) return avis('Choisir une intersection qui reste à nommer.');
        attente = t;
        avis('');
      } else {
        if (Math.abs(y) > 0.35 || Math.abs(x - nommes[projetes].x) > 0.32) return avis('Descendre ou remonter verticalement jusqu’à l’axe horizontal.');
        projetes++;
        if (projetes === nommes.length) etape++;
        avis('');
      }
      afficher();
    });
    choix.innerHTML = exercices.map((_, i) => `<option value="${i}">${String.fromCharCode(65 + i)}</option>`).join('');
    choix.value = 0;
    choix.onchange = () => { n = Number(choix.value); recommencer(); };
    $('#eq-reset').onclick = () => { if (confirm('Effacer la construction et recommencer ?')) recommencer(); };
    recommencer();
    window.viderEquations = () => { n = 0; choix.value = 0; recommencer(); };
  }

  /* ---------- Inéquations : cours et exercices ---------- */
  {
    // fin de l'intervalle, abscisses des intersections, signe. Chaque graphique sert deux fois : ≥ puis >.
    const graphiques = [[6, [1, 3, 5], 1], [6, [2, 4], -1], [8, [1, 3, 5, 7], -1], [5, [-4, -3, -1, 1, 2, 4], -1], [5, [-2, 2], 1]];
    const etapes = [
      ['Lire le signe demandé.', '≥ signifie « supérieur ou égal à ». > signifie « strictement supérieur à ».', ''],
      ['Placer un + à chaque intersection et nommer les points.', 'Les points communs ont la même ordonnée sur les deux courbes.', 'Toucher chaque intersection.'],
      ['Tracer les pointillés verticaux jusqu’à l’axe des abscisses.', 'Chaque pointillé donne une borne sur l’axe horizontal.', 'Toucher l’axe à la verticale de chaque point.'],
      ['Colorier sur cet axe les portions où la courbe bleue est au-dessus de la courbe orange.', 'Le trait vert couvre toutes les abscisses qui conviennent.', 'Toucher chaque portion à colorier. La toucher à nouveau pour l’effacer.'],
      ['Placer les crochets et écrire les intervalles solutions.', 'Aux intersections, tourner les crochets vers la zone coloriée avec ≥ et vers l’extérieur avec >.', 'Choisir un crochet puis toucher sa borne sur l’axe.'],
    ];
    const plan = $('#in-plan'), choix = $('#in-choix');
    let cours = true, n = 0, etape = 0, noms, projetes, colories, crochets, reponses, fini;
    const donnees = () => graphiques[Math.floor(n / 2)], strict = () => n % 2 === 1;
    const avis = (t) => { $('#in-avis').textContent = t; };

    function figure() {
      const [fin, racines, signe] = donnees(), centre = n >= 6, debut = centre ? -5 : 0, bornes = [debut, ...racines, fin];
      const g = (x) => (centre ? 0.4 * x : 1.9 + 0.08 * x);
      const ecart = (x) => signe * racines.reduce((a, r) => a * (x - r), 1);
      const f = (x) => g(x) + 1.4 * Math.tanh(ecart(x) / Math.max(1, Math.abs(ecart((racines[0] + racines[1]) / 2))));
      const solutions = bornes.slice(1).map((b, i) => [bornes[i], b]).filter(([a, b]) => ecart((a + b) / 2) > 0);
      return { debut, fin, centre, racines, bornes, g, f, solutions, X: (x) => (centre ? 320 + 54 * x : 46 + 545 * x / fin), Y: (y) => (centre ? 310 - 54 * y : 270 - 54 * y) };
    }
    // Une extrémité du domaine est comprise ; une intersection l'est seulement avec ≥.
    // Avec >, le professeur accepte aussi un crochet ouvert à une extrémité du domaine : ]5 ; 6] ou ]5 ; 6[.
    const libre = (x) => strict() && !donnees()[1].includes(x);
    const accepte = (c, x, gauche) => (libre(x) ? c === '[' || c === ']' : c === crochet(x, gauche));
    // Lit les intervalles écrits, dans n'importe quel ordre, une case par intervalle ou tous dans la même.
    function lire(t) {
      const net = t.replace(/\s/g, '').replace(/[−–]/g, '-'), trouves = [];
      const reste = net.replace(/([[\]])(-?\d+)[;,](-?\d+)([[\]])/g, (_, c, a, b, d) => { trouves.push([c, Number(a), Number(b), d]); return ''; });
      return /^(et|ou|∪|U|;|,)*$/i.test(reste) ? trouves : null;
    }
    function remarque() {
      const bouts = figure().solutions.flat().filter(libre).map(moins);
      if (!bouts.length) return '';
      return bouts.length === 1 ? `<p>${bouts[0]} est une extrémité du domaine, pas une intersection : avec >, le crochet ouvert et le crochet fermé sont acceptés.</p>`
        : `<p>${bouts.join(' et ')} sont les extrémités du domaine, pas des intersections : avec >, le crochet ouvert et le crochet fermé sont acceptés.</p>`;
    }
    function crochet(x, gauche) {
      const compris = !strict() || !donnees()[1].includes(x);
      return gauche === compris ? '[' : ']';
    }
    const intervalle = (a, b) => `${crochet(a, true)}${moins(a)} ; ${moins(b)}${crochet(b, false)}`;
    function recommencer() {
      etape = 0; noms = new Map(); projetes = new Set(); colories = new Set(); crochets = new Map(); reponses = ['']; fini = false;
      afficher();
    }
    function dessiner() {
      const { debut, fin, centre, racines, bornes, g, f, solutions, X, Y } = figure();
      const axe = Y(0), bas = centre ? -5 : 0, haut = centre ? 5 : 4;
      let s = '';
      plan.setAttribute('viewBox', centre ? '0 0 640 620' : '0 0 640 330');
      for (let x = debut; x <= fin; x++) s += ligne(X(x), Y(haut) - 5, X(x), Y(bas) + 5, '#c2c8d0') + texte(X(x), axe + 25, moins(x), 15);
      for (let y = bas; y <= haut; y++) {
        s += ligne(X(debut), Y(y), X(fin), Y(y), '#dde1e6');
        if (y || !centre) s += texte(X(0) - 20, Y(y) + 5, moins(y), 15);
      }
      s += ligne(X(debut) - 8, axe, X(fin) + 14, axe, ENCRE, 2) + ligne(X(0), Y(bas) + 8, X(0), Y(haut) - 12, ENCRE, 2) + texte(X(fin) + 23, axe + 5, 'x', 15) + texte(X(0) + 10, Y(haut) - 12, 'y', 15);
      for (const [h, couleur, k] of [[f, BLEU, 'f'], [g, ORANGE, 'g']]) {
        let d = '';
        for (let j = 0; j <= 400; j++) {
          const x = debut + (fin - debut) * j / 400;
          d += `${j ? 'L' : 'M'}${X(x)} ${Y(h(x))} `;
        }
        s += `<path d="${d}" stroke="${couleur}" stroke-width="3" fill="none" ${k === 'g' ? 'stroke-dasharray="8 5"' : ''}/>` + texte(609, Y(h(fin)) - 5, nomCourbe(k), 17, couleur, HALO);
      }
      racines.forEach((r, i) => {
        const x = X(r), y = Y(g(r));
        if (cours ? etape >= 2 : projetes.has(r)) s += ligne(x, y, x, axe, BRUN, 2, 'stroke-dasharray="4 4"');
        if (cours ? etape >= 1 : noms.has(r)) s += croix(x, y, ENCRE) + texte(x + 16, y + (g(r) < 0 ? 32 : -14), cours ? 'ABCDEF'[i] : noms.get(r), 30, ENCRE, HALO);
      });
      bornes.slice(0, -1).forEach((a, i) => {
        if (cours ? etape >= 3 && solutions.some((v) => v[0] === a) : colories.has(a)) s += ligne(X(a), axe, X(bornes[i + 1]), axe, '#22794c', 7);
      });
      for (const [a, b] of solutions) for (const [v, gauche] of [[a, true], [b, false]]) {
        const c = cours ? (etape >= 4 ? crochet(v, gauche) : '') : crochets.get(v);
        if (!c) continue;
        const x = X(v), u = x + (c === '[' ? 9 : -9);
        s += `<path d="M${u} ${axe - 11}H${x}V${axe + 11}H${u}" fill="none" stroke="#0f4a2b" stroke-width="3.5"/>`;
      }
      plan.innerHTML = s;
    }
    function afficher() {
      const { debut, fin, solutions } = figure();
      choix.hidden = cours;
      $('#in-bandeau').textContent = cours ? 'Cours – Résoudre graphiquement une inéquation' : 'Entraînement – Résoudre graphiquement une inéquation';
      $('#inequations').classList.toggle('cours', cours);
      $('#inequations').classList.toggle('activite', !cours);
      $('#in-cadre').classList.toggle('cliquable', !cours);
      $('#in-cours').setAttribute('aria-pressed', cours);
      $('#in-exos').setAttribute('aria-pressed', !cours);
      $('#in-etape').textContent = `${cours ? 'Cours' : 'Exercice ' + (n + 1)}, étape ${etape + 1} sur 5`;
      $('#in-question').textContent = `Résoudre f(x) ${strict() ? '>' : '≥'} g(x) sur [${moins(debut)} ; ${fin}].`;
      $('#in-consigne').textContent = etapes[etape][0];
      avis('');
      let h = '';
      if (cours) {
        h = `<p>${etapes[etape][1]}</p>`;
        if (etape === 4) h += `<p><b>Les solutions sont dans les intervalles ${solutions.map((v) => intervalle(...v)).join(' et ')}.</b></p>${remarque()}`;
        h += `<div class="rang"><button type="button" id="in-comparer">Comparer avec ${strict() ? '≥' : '>'}</button></div><div class="rang"><button type="button" id="in-avant" ${etape ? '' : 'disabled'}>Précédent</button><button type="button" class="principal" id="in-apres">${etape === 4 ? 'Commencer les exercices' : 'Étape suivante'}</button></div>`;
      } else if (fini) {
        h = `<p class="formule">Exercice réussi.</p><p>Solutions : ${solutions.map((v) => intervalle(...v)).join(' et ')}</p>${remarque()}<button type="button" class="principal" id="in-suivant">${n === 9 ? 'Recommencer la série' : 'Exercice suivant'}</button>`;
      } else if (etape === 0) {
        h = '<div class="rang"><button type="button" data-signe="0">Supérieur ou égal à</button><button type="button" data-signe="1">Strictement supérieur à</button></div>';
      } else if (etape === 4) {
        h = `<p class="rang"><label>${etapes[4][2]} <select id="in-crochet" aria-label="Crochet"><option>[</option><option>]</option></select></label></p>
          <p>Les solutions sont dans ${reponses.length === 1 ? 'l’intervalle' : 'les intervalles'}</p>
          <div class="rang">${reponses.map((_, i) => `<input class="long" autocomplete="off" aria-label="Intervalle ${i + 1}" data-reponse="${i}" placeholder="[a ; b]">`).join(' et ')}</div>
          <div class="rang"><button type="button" id="in-plus">Ajouter un intervalle</button>${reponses.length > 1 ? '<button type="button" id="in-moins">Retirer le dernier</button>' : ''}<button type="button" class="principal" id="in-valider">Valider</button></div>`;
      } else {
        h = `<p>${etapes[etape][2]}</p><button type="button" class="principal" id="in-valider">Valider cette étape</button>`;
      }
      $('#in-action').innerHTML = h;
      document.querySelectorAll('[data-reponse]').forEach((el, i) => { el.value = reponses[i]; el.oninput = () => { reponses[i] = el.value; }; });
      dessiner();
    }
    plan.addEventListener('click', (e) => {
      if (cours || fini || !etape) return;
      const { racines, bornes, solutions, X, Y, g } = figure(), p = position(plan, e);
      if (etape === 1) {
        const r = racines.find((x) => Math.hypot(X(x) - p.x, Y(g(x)) - p.y) < 17);
        if (r === undefined) return avis('Chercher où les courbes se rencontrent.');
        const saisie = prompt('Nommer le point par une lettre.', noms.get(r) || '');
        if (saisie === null) return;
        const nom = saisie.trim().toUpperCase();
        if (!/^[A-Z]$/.test(nom) || [...noms].some(([k, v]) => k !== r && v === nom)) return avis('Choisir une lettre différente pour chaque point.');
        noms.set(r, nom);
      } else {
        if (Math.abs(p.y - Y(0)) > 24) return avis('Toucher directement l’axe des abscisses.');
        if (etape === 2) {
          const r = racines.find((x) => Math.abs(X(x) - p.x) < 14);
          if (r === undefined) return avis('Aligner le pointillé avec une intersection.');
          projetes.add(r);
        }
        if (etape === 3) {
          const i = bornes.findIndex((a, k) => k < bornes.length - 1 && X(a) <= p.x && p.x < X(bornes[k + 1]));
          if (i < 0) return;
          if (!colories.delete(bornes[i])) colories.add(bornes[i]);
        }
        if (etape === 4) {
          const x = solutions.flat().find((v) => Math.abs(X(v) - p.x) < 15);
          if (x === undefined) return avis('Choisir une borne de la zone coloriée.');
          crochets.set(x, $('#in-crochet').value);
        }
      }
      dessiner();
      avis('');
    });
    function valider() {
      const { racines, solutions } = figure();
      if (etape === 1 && noms.size !== racines.length) return avis('Il reste des intersections à nommer.');
      if (etape === 2 && projetes.size !== racines.length) return avis('Projeter chaque point nommé sur l’axe.');
      if (etape === 3 && (colories.size !== solutions.length || solutions.some(([a]) => !colories.has(a)))) return avis('Vérifier chaque portion : la courbe bleue doit être au-dessus de l’orange.');
      if (etape === 4) {
        if (solutions.some(([a, b]) => !accepte(crochets.get(a), a, true) || !accepte(crochets.get(b), b, false))) return avis('Vérifier les crochets sur l’axe : cette borne fait-elle partie des solutions ?');
        const lus = lire(reponses.join(' '));
        if (!lus) return avis('Écrire chaque intervalle avec deux crochets et un point-virgule, par exemple [1 ; 3].');
        const juste = lus.length === solutions.length && solutions.every(([a, b]) => lus.some(([c, u, v, d]) => u === a && v === b && accepte(c, a, true) && accepte(d, b, false)));
        if (!juste) return avis('Relire les bornes et les crochets dans la réponse.');
        fini = true;
      } else etape++;
      afficher();
    }
    $('#in-action').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.signe !== undefined) {
        if (Number(b.dataset.signe) !== Number(strict())) return avis('Relire le signe de l’énoncé.');
        etape++;
      } else if (b.id === 'in-valider') return valider();
      else if (b.id === 'in-apres') { if (etape === 4) return exercices(0); etape++; }
      else if (b.id === 'in-avant') etape--;
      else if (b.id === 'in-comparer') n = 1 - n;
      else if (b.id === 'in-suivant') return exercices((n + 1) % 10);
      else if (b.id === 'in-plus') { if (reponses.length < 6) reponses.push(''); }
      else if (b.id === 'in-moins') reponses.pop();
      afficher();
    });
    function exercices(i) { cours = false; n = i; choix.value = i; recommencer(); }
    choix.innerHTML = Array.from({ length: 10 }, (_, i) => `<option value="${i}">Exercice ${i + 1}</option>`).join('');
    choix.onchange = () => exercices(Number(choix.value));
    $('#in-exos').onclick = () => exercices(0);
    $('#in-cours').onclick = () => { cours = true; n = 0; recommencer(); };
    recommencer();
    window.viderInequations = $('#in-cours').onclick;
  }

  /* ---------- Évaluation ---------- */
  let exo = 0, outil = 'f';
  const propre = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const nombre = (v) => moins(Number(v.toFixed(2)));
  const outils = [['f', 'Points de C<sub>f</sub>'], ['g', 'Points de C<sub>g</sub>'], ['marques', 'Signe + et nom'], ['pointilles', 'Pointillé vertical'], ['cercles', 'Entourer une abscisse'], ['gomme', 'Gommer']];
  const tableau = (pts, k) => `<table><caption class="c${k}">Courbe C<sub>${k}</sub></caption><tr><th scope="row">x</th>${pts.map((p) => `<td>${moins(p[0])}</td>`).join('')}</tr><tr><th scope="row">${k}(x)</th>${pts.map((p) => `<td>${moins(p[1])}</td>`).join('')}</tr></table>`;

  function evaluer() {
    const zone = $('#evaluation .corps');
    if (travail.rendue) { zone.innerHTML = copie(travail.rendue); $('#ev-neuf').onclick = nouveau; return; }
    const t = sujets[exo], r = travail.copies[exo];
    zone.innerHTML = `<div class="rang">${sujets.map((_, j) => `<button type="button" data-exo="${j}" aria-pressed="${exo === j}">Exercice ${j + 1}</button>`).join('')}</div>
      <div class="grille"><div><h3>Résoudre f(x) = g(x) sur ${t.bornes}.</h3><p>Tracer les courbes C<sub>f</sub> et C<sub>g</sub> à partir des points des tableaux.</p>${tableau(t.f, 'f')}${tableau(t.g, 'g')}
      <p>Choisir un outil, puis cliquer sur le repère. Pour un pointillé, cliquer sur son origine. La gomme enlève un élément au clic.</p>
      <div class="rang">${outils.map(([k, nom]) => `<button type="button" data-outil="${k}" aria-pressed="${outil === k}">${nom}</button>`).join('')}</div>
      <div class="rang"><button type="button" id="ev-F">Tracer C<sub>f</sub></button><button type="button" id="ev-G">Tracer C<sub>g</sub></button></div>
      <p>Les solutions de l’équation sont</p><div class="rang">${r.reponses.map((v, j) => `<label>x<sub>${j + 1}</sub> = <input maxlength="20" autocomplete="off" value="${propre(v)}" data-x="${j}"></label>`).join('')}</div></div>
      <div class="plan cliquable" id="ev-plan">${construction(r)}</div></div>
      <div class="rang"><button type="button" id="ev-rendre" class="principal">Rendre ma copie</button></div><div id="ev-fin"></div>`;
    const maj = () => { enregistrer(); $('#ev-plan').innerHTML = construction(r); };
    for (const k of ['F', 'G']) $('#ev-' + k).onclick = () => {
      if (r[k.toLowerCase()].length < 2) return alert('Placer au moins deux points pour cette courbe.');
      r['trace' + k] = true;
      maj();
    };
    zone.querySelectorAll('[data-exo]').forEach((b) => { b.onclick = () => { exo = Number(b.dataset.exo); evaluer(); }; });
    zone.querySelectorAll('[data-outil]').forEach((b) => {
      b.onclick = () => {
        outil = b.dataset.outil;
        zone.querySelectorAll('[data-outil]').forEach((c) => c.setAttribute('aria-pressed', c === b));
      };
    });
    zone.querySelectorAll('[data-x]').forEach((el) => { el.oninput = () => { r.reponses[Number(el.dataset.x)] = el.value; enregistrer(); }; });
    $('#ev-plan').onclick = (e) => {
      const p = position($('#ev-plan svg'), e);
      const x = Math.round((p.x - 240) / 21) / 2 || 0, y = Math.round((240 - p.y) / 21) / 2 || 0; // « || 0 » évite −0
      if (Math.abs(x) > 5 || Math.abs(y) > 5) return;
      const ici = (a) => a[0] === x && a[1] === y;
      const sauf = (liste, test) => liste.filter((v) => !test(v));
      if (outil === 'f' || outil === 'g') { r[outil] = sauf(r[outil], (a) => a[0] === x); r[outil].push([x, y]); }
      if (outil === 'marques') {
        const saisie = prompt('Nommer le point par une lettre.', r.marques.find((m) => ici(m.p))?.n || '');
        if (saisie === null) return;
        const n = saisie.trim().toUpperCase();
        if (n !== '' && !/^[A-Z]$/.test(n)) return alert('Saisir une seule lettre.');
        r.marques = sauf(r.marques, (m) => ici(m.p));
        r.marques.push({ p: [x, y], n });
      }
      if (outil === 'pointilles' && !r.pointilles.some(ici)) r.pointilles.push([x, y]);
      if (outil === 'cercles' && Math.abs(y) <= 0.5 && !r.cercles.includes(x)) r.cercles.push(x);
      if (outil === 'gomme') {
        if (Math.abs(y) <= 0.5 && r.cercles.includes(x)) r.cercles = sauf(r.cercles, (a) => a === x);
        else if (r.pointilles.some(ici)) r.pointilles = sauf(r.pointilles, ici);
        else if (r.marques.some((m) => ici(m.p))) r.marques = sauf(r.marques, (m) => ici(m.p));
        else if (r.g.some(ici)) r.g = sauf(r.g, ici);
        else r.f = sauf(r.f, ici);
      }
      maj();
    };
    $('#ev-rendre').onclick = () => {
      $('#ev-fin').innerHTML = `<form id="ev-envoi"><p>Vérifier les trois exercices avant la correction : la copie ne pourra plus être modifiée.</p><div class="rang"><label>Prénom <input class="nom" id="ev-prenom" maxlength="60" autocomplete="off" required></label><label>Classe <input class="nom" id="ev-classe" maxlength="40" autocomplete="off" required></label><button class="principal">Corriger ma copie</button></div></form>`;
      $('#ev-prenom').value = travail.prenom;
      $('#ev-classe').value = travail.classe;
      $('#ev-prenom').focus();
      $('#ev-envoi').onsubmit = rendre;
    };
  }
  // Part des éléments attendus, moins les éléments en trop.
  function part(donnes, attendus, egal) {
    const pris = new Set();
    for (const d of donnes) {
      const j = attendus.findIndex((v, i) => !pris.has(i) && egal(d, v));
      if (j >= 0) pris.add(j);
    }
    return Math.max(0, 2 * pris.size - donnes.length) / attendus.length;
  }
  function noter(r, t) {
    const egal = (a, b) => a[0] === b[0] && a[1] === b[1];
    const marque = (m, v) => egal(m.p, v), abscisse = (x, v) => x === v[0];
    const bienNommes = r.marques.filter((m) => m.n && r.marques.filter((v) => v.n === m.n).length === 1);
    const valeurs = r.reponses.map((v) => v.trim()).filter(Boolean).map((v) => Number(v.replace('−', '-').replace(',', '.')));
    return [
      ((r.traceF ? part(r.f, t.f, egal) : 0) + (r.traceG ? part(r.g, t.g, egal) : 0)) / 2,
      (part(r.marques, t.racines, marque) + part(bienNommes, t.racines, marque)) / 2,
      (part(r.pointilles, t.racines, egal) + part(r.cercles, t.racines, abscisse)) / 2,
      part(valeurs, t.racines, abscisse),
    ].map((v, j) => v * t.bareme[j]);
  }
  function rendre(e) {
    e.preventDefault();
    travail.rendue = { prenom: $('#ev-prenom').value.trim(), classe: $('#ev-classe').value.trim(), date: new Date().toISOString(), points: travail.copies.map((r, i) => noter(r, sujets[i])) };
    enregistrer();
    evaluer();
    $('.etapes').scrollIntoView();
  }
  function copie(c) {
    const total = c.points.flat().reduce((a, b) => a + b, 0);
    const criteres = ['Courbes', 'Intersections', 'Projections et abscisses', 'Phrase de réponse'];
    return `<div class="copie"><p><b>${propre(c.prenom)}, ${propre(c.classe)}</b>, le ${new Date(c.date).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</p>
      <h3>Note : ${nombre(total)} / 10</h3>
      <div class="sans-impression"><p>Imprimer la copie ou l’enregistrer en PDF : elle reste sur cet ordinateur seulement et s’efface à la fermeture de l’onglet.</p><div class="rang"><button type="button" class="principal" data-imprimer>Imprimer ou enregistrer en PDF</button><button type="button" id="ev-neuf">Effacer et commencer un nouvel essai</button></div></div>
      ${sujets.map((t, i) => {
        const r = travail.copies[i];
        return `<article><h3>Exercice ${i + 1}</h3><div class="grille"><div class="plan"><p><b>Construction rendue</b></p>${construction(r)}</div><div class="plan"><p><b>Construction attendue</b></p>${construction(attendue(t))}</div></div>
          <p>Réponse rendue : ${r.reponses.map((v, j) => (v ? `x<sub>${j + 1}</sub> = ${propre(v)}` : '')).filter(Boolean).join(' ; ') || 'aucune valeur saisie'}<br>Solutions attendues : ${t.racines.map((p) => moins(p[0])).join(' ; ')}</p>
          <table>${criteres.map((s, j) => `<tr><th scope="row">${s}</th><td>${nombre(c.points[i][j])} / ${nombre(t.bareme[j])}</td></tr>`).join('')}</table></article>`;
      }).join('')}</div>`;
  }
  function nouveau() {
    if (!confirm('Commencer un nouvel essai ? La copie et la note seront effacées.')) return;
    travail = neuf();
    enregistrer();
    imprimee = false;
    exo = 0; outil = 'f'; pas = 0;
    window.viderEquations();
    window.viderInequations();
    aller('cours');
  }

  setInterval(minuteur, 1000);
  aller('cours', false);
}
