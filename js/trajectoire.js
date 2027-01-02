// Chapitre 4, séance B : animations sur f(x) = ax² + bx + c.
// <div data-anim="lancer" data-niveau="1"></div>   : régler a, b et c pour toucher les quatre cochons
// <div data-anim="explorer" data-libre="c" data-a="0.5" data-b="-2" data-c="0"></div> : un seul curseur bouge
// Dessins originaux. Aucune bibliothèque extérieure.
{
  const COURBE = '#1f5fa8', ENCRE = '#16202e';
  const NIVEAUX = {
    1: { cibles: [[2, 6], [4, 9], [8, 9], [10, 6]], butte: true },
    2: { cibles: [[1, 5.5], [4, 10], [6, 8], [8, 2]], decor: 'desert', solution: [-0.5, 4, 2], depart: { a: -0.1, b: 1, c: 5 } },
    3: { cibles: [[2, 5], [4, 2], [8, 2], [10, 5]], decor: 'neige', solution: [0.25, -3, 10], depart: { a: -0.1, b: 0, c: 6 } },
  };
  const ECART = 0.35; // écart toléré, en mètres, entre la trajectoire et le centre d'une cible

  const nombre = (n) => String(Math.round(n * 100) / 100).replace('.', ',').replace('-', '−');
  const i = (t) => `<i class="maths">${t}</i>`;
  // f(x) = −0,25x² + 3x + 1, sans « 1x² », sans « + 0x », sans « + −3 »
  function expression(a, b, c) {
    let s = '';
    const terme = (v, lettre) => {
      if (!v) return;
      const v1 = Math.abs(v), coef = lettre && v1 === 1 ? '' : nombre(v1);
      s += (s ? (v < 0 ? ' − ' : ' + ') : (v < 0 ? '−' : '')) + coef + lettre;
    };
    terme(a, i('x') + '²'); terme(b, i('x')); terme(c, '');
    return `${i('f')}(${i('x')}) = ${s || '0'}`;
  }
  // Dessins originaux : un cochon vert et un oiseau rouge
  const cochon = `<g class="corps-cochon"><path d="M-12-11-13-19-5-15zM12-11 13-19 5-15z" fill="#6fae2e"/><ellipse rx="17" ry="15.5" fill="#8fd044"/><circle cx="-8" cy="-4" r="4" fill="#fff"/><circle cx="8" cy="-4" r="4" fill="#fff"/><circle cx="-7" cy="-4" r="1.6" fill="${ENCRE}" stroke="none"/><circle cx="7" cy="-4" r="1.6" fill="${ENCRE}" stroke="none"/><ellipse cy="4" rx="6.5" ry="5" fill="#b9e57c"/><circle cx="-2.4" cy="4" r="1.4" fill="${ENCRE}" stroke="none"/><circle cx="2.4" cy="4" r="1.4" fill="${ENCRE}" stroke="none"/></g>`;
  const oiseau = `<g stroke="${ENCRE}" stroke-width="2" stroke-linejoin="round"><path d="M-11-1-20-6-18 0-21 4-11 5z" fill="#7d1016"/><path d="M-3-12-5-20 1-16 5-20 4-11z" fill="#d3202a"/><circle r="13" fill="#d3202a"/><path d="M-8 9.500Q1 3 9.500 8.500 1 16-8 9.500z" fill="#f2dcc0" stroke="none"/><circle cx="1" cy="-2" r="3.600" fill="#fff" stroke-width="1"/><circle cx="8.500" cy="-2" r="3.600" fill="#fff" stroke-width="1"/><circle cx="2.200" cy="-1.500" r="1.400" fill="${ENCRE}" stroke="none"/><circle cx="7.600" cy="-1.500" r="1.400" fill="${ENCRE}" stroke="none"/><path d="M-4-8 5-4.500 13-8" fill="none" stroke-width="3.500"/><path d="M4 1 15 4 5 7.500z" fill="#ffb31a"/></g>`;

  // Repère : renvoie le fond quadrillé et les fonctions de conversion
  function repere(v, avecNoms) {
    const X = (x) => (x - v.x0) * v.ux, Y = (y) => (v.y1 - y) * v.uy;
    const L = (v.x1 - v.x0) * v.ux, H = (v.y1 - v.y0) * v.uy;
    let g = '';
    for (let x = Math.ceil(v.x0); x <= v.x1; x++) g += `<path d="M${X(x)} 0V${H}" class="grille"/>`;
    for (let y = Math.ceil(v.y0); y <= v.y1; y++) g += `<path d="M0 ${Y(y)}H${L}" class="grille"/>`;
    g += `<path d="M0 ${Y(0)}H${L - 3}m-9-6 9 6-9 6M${X(0)} ${H}V3m-6 9 6-9 6 9" fill="none" stroke="${ENCRE}" stroke-width="2.5"/>`;
    const pas = v.pas || 1;
    for (let x = Math.floor(v.x0) + 1; x < v.x1; x++) if (x && x % pas === 0) g += `<text x="${X(x)}" y="${Y(0) + 18}" text-anchor="middle">${nombre(x)}</text>`;
    for (let y = Math.floor(v.y0) + 1; y < v.y1; y++) if (y && y % pas === 0) g += `<text x="${X(0) - (v.marge || 13)}" y="${Y(y) + 5}" text-anchor="end">${nombre(y)}</text>`;
    g += `<text x="${X(0) - 7}" y="${Y(0) + 18}" text-anchor="end">0</text>`;
    if (avecNoms) g += `<text x="${L - 8}" y="${Y(0) - 10}" text-anchor="end" class="nom">x</text><text x="${X(0) + 12}" y="18" class="nom">y</text>`;
    return { X, Y, L, H, g };
  }
  function courbe(r, f, debut, fin) {
    let d = '';
    for (let k = 0; k <= 160; k++) {
      const x = debut + (fin - debut) * k / 160;
      d += (k ? 'L' : 'M') + r.X(x).toFixed(1) + ' ' + Math.max(-4000, Math.min(4000, r.Y(f(x)))).toFixed(1);
    }
    return d;
  }

  // Décors des stages 2 et 3
  const DECORS = {
    desert({ X, Y, L, H }) {
      const cactus = (x, k) => `<g transform="translate(${X(x)} ${Y(0)}) scale(${k})" fill="none" stroke="#5f9a4a" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0V-72M0-26H-22V-48M0-36H22V-60"/></g>`;
      return `<rect width="${L}" height="${H}" fill="#fdeccb"/><circle cx="${X(11.3)}" cy="${Y(9.6)}" r="42" fill="#ffd064"/>`
        + `<path d="M0 ${Y(0)}V${Y(3.4)}H${X(0.6)}L${X(1.2)} ${Y(1.4)}H${X(3)}L${X(3.4)} ${Y(4.2)}H${X(5.4)}L${X(5.9)} ${Y(1.2)}H${X(9)}L${X(9.5)} ${Y(3.6)}H${X(12)}L${X(12.5)} ${Y(1.6)}H${L}V${Y(0)}z" fill="#efbf92"/>`
        + `<rect y="${Y(0)}" width="${L}" height="${H - Y(0)}" fill="#dfae62"/>${cactus(2.6, 1)}${cactus(10.3, 1.25)}${cactus(11.9, 0.8)}`;
    },
    neige({ X, Y, L, H }) {
      const mont = (x, h, l) => `<path d="M${X(x - l)} ${Y(0)}L${X(x)} ${Y(h)}L${X(x + l)} ${Y(0)}z" fill="#b3c6e0"/><path d="M${X(x - l * 0.3)} ${Y(h * 0.7)}L${X(x)} ${Y(h)}L${X(x + l * 0.3)} ${Y(h * 0.7)}L${X(x + l * 0.1)} ${Y(h * 0.78)}L${X(x - l * 0.08)} ${Y(h * 0.68)}z" fill="#fff"/>`;
      const sapin = (x, k) => `<g transform="translate(${X(x)} ${Y(0)}) scale(${k})"><path d="M-5 0V-14H5V0z" fill="#7a5230"/><path d="M-28-12 0-50 28-12zM-22-34 0-68 22-34zM-15-54 0-84 15-54z" fill="#4d8570"/></g>`;
      let flocons = '';
      for (let k = 0; k < 34; k++) flocons += `<circle cx="${(k * 97) % L}" cy="${(k * 61) % (Y(0) - 20)}" r="${2 + k % 3}" fill="#fff"/>`;
      return `<rect width="${L}" height="${H}" fill="#d5e2f3"/>${mont(2.6, 6.4, 3.4)}${mont(10.6, 7.4, 3.6)}${mont(6.4, 4.6, 3)}${flocons}<rect y="${Y(0)}" width="${L}" height="${H - Y(0)}" fill="#f7fafd"/>${sapin(6, 0.9)}${sapin(11.7, 1.2)}${sapin(0.9, 0.8)}`;
    },
  };
  const toucher = (hote) => { hote.premier = hote.premier || Date.now(); }; // départ du chronomètre de la correction

  let numero = 0;
  // Curseur : − glissière + valeur
  function curseur(lettre, r, valeur, changer, bloque) {
    const id = 'curseur-' + (++numero);
    const div = document.createElement('div');
    div.className = 'reglage' + (bloque ? ' bloque' : '');
    div.innerHTML = `<label for="${id}">${i(lettre)} = <output for="${id}"></output></label>` + (bloque ? '<small>ne bouge pas</small>'
      : `<div><button type="button" aria-label="Diminuer ${lettre}">−</button><input type="range" id="${id}" min="${r[0]}" max="${r[1]}" step="${r[2]}"><button type="button" aria-label="Augmenter ${lettre}">+</button></div>`);
    const sortie = div.querySelector('output');
    const api = { div, valeur, fixer(v) {
      api.valeur = Math.round(v * 100) / 100;
      sortie.textContent = nombre(api.valeur);
      if (glissiere) { glissiere.value = api.valeur; glissiere.setAttribute('aria-valuetext', nombre(api.valeur)); }
    } };
    const glissiere = div.querySelector('input');
    if (glissiere) {
      glissiere.addEventListener('input', () => { api.fixer(+glissiere.value); changer(); });
      const [moins, plus] = div.querySelectorAll('button');
      const pas = (s) => () => { api.fixer(Math.min(r[1], Math.max(r[0], api.valeur + s * r[2]))); changer(); };
      moins.addEventListener('click', pas(-1));
      plus.addEventListener('click', pas(1));
    }
    api.fixer(valeur);
    return api;
  }
  function poser(hote, r, dessin, titre) {
    hote.classList.add('anim');
    hote.innerHTML = `<div class="anim-vue"><svg viewBox="0 0 ${r.L} ${r.H}" role="img" aria-label="${titre}">${dessin}</svg></div><div class="anim-reglages"><p class="anim-formule" aria-live="polite"></p></div>`;
    return { svg: hote.querySelector('svg'), cote: hote.querySelector('.anim-reglages'), formule: hote.querySelector('.anim-formule') };
  }

  /* ---------- Un seul paramètre à la fois ---------- */
  function explorer(hote) {
    const d = hote.dataset, libre = d.libre;
    const depart = { a: +d.a, b: +d.b, c: +d.c };
    const r = repere({ x0: -6, x1: 6, y0: -5, y1: 7, ux: 38, uy: 38 }, true);
    const { svg, cote, formule } = poser(hote, r, r.g + `<path class="trace" fill="none" stroke="${COURBE}" stroke-width="4"/><path class="aide" fill="none" stroke="${ENCRE}" stroke-width="2" stroke-dasharray="6 5"/><circle class="repere-point" r="7" fill="#ffc533" stroke="${ENCRE}" stroke-width="3"/>`, 'Courbe de f dans un repère');
    const trace = svg.querySelector('.trace'), aide = svg.querySelector('.aide'), point = svg.querySelector('.repere-point');
    const bornes = { a: [-2, 2, 0.5], b: [-4, 4, 2], c: [-3, 5, 1] };
    const reglages = {};
    const maj = () => {
      const a = reglages.a.valeur, b = reglages.b.valeur, c = reglages.c.valeur;
      const f = (x) => a * x * x + b * x + c;
      formule.innerHTML = expression(a, b, c);
      trace.setAttribute('d', courbe(r, f, -6, 6));
      let p = null;
      if (libre === 'c') p = [0, c];
      if (libre === 'b') { p = [-b / (2 * a), f(-b / (2 * a))]; aide.setAttribute('d', `M${r.X(p[0])} ${r.Y(p[1])}V${r.Y(0)}`); }
      point.style.display = p ? '' : 'none';
      if (p) { point.setAttribute('cx', r.X(p[0])); point.setAttribute('cy', r.Y(p[1])); }
    };
    for (const l of 'abc') { reglages[l] = curseur(l, bornes[l], depart[l], () => { toucher(hote); maj(); }, l !== libre); cote.append(reglages[l].div); }
    const legende = { a: '', b: 'Point jaune : le sommet de la courbe.', c: 'Point jaune : là où la courbe coupe l’axe vertical.' }[libre];
    if (legende) { const p = document.createElement('p'); p.className = 'anim-legende'; p.textContent = legende; cote.append(p); }
    maj();
    hote.etat = () => ({ a: reglages.a.valeur, b: reglages.b.valeur, c: reglages.c.valeur });
    hote.regler = (v) => { for (const l in v) reglages[l].fixer(v[l]); maj(); }; // pour le mode projection
  }

  /* ---------- Le lancer ---------- */
  function lancer(hote) {
    const n = NIVEAUX[hote.dataset.niveau];
    const r = repere({ x0: -1, x1: 13, y0: -0.8, y1: 11.4, ux: 54, uy: 38, marge: 20 }, true);
    const { X, Y, L, H } = r;
    const poly = (pts) => pts.map(([x, y]) => X(x) + ',' + Y(y)).join(' ');
    let decor = `<rect width="${L}" height="${H}" fill="#e3f1f8"/><path d="M0 ${Y(0)}V${Y(2.2)}Q${X(1.5)} ${Y(4.4)} ${X(4)} ${Y(2.4)}T${X(9)} ${Y(2.6)}T${L} ${Y(3)}V${Y(0)}z" fill="#c9e0d2"/><rect y="${Y(0)}" width="${L}" height="${H - Y(0)}" fill="#9cc27a"/>`;
    if (n.decor) decor = DECORS[n.decor](r);
    const pied = 16 / 38; // du centre du cochon à ses pieds
    if (n.butte) decor += `<polygon points="${poly([[1.2, 0], [1.84, 6 - pied], [2.5, 6 - pied], [3.72, 9 - pied], [8.28, 9 - pied], [9.5, 6 - pied], [10.16, 6 - pied], [10.8, 0]])}" fill="#b98a5c" stroke="${ENCRE}" stroke-width="2.5" stroke-linejoin="round"/>`;
    else n.cibles.forEach(([x, y]) => { decor += `<rect x="${X(x) - 5}" y="${Y(y - pied)}" width="10" height="${Y(0) - Y(y - pied)}" fill="#b98a5c" stroke="${ENCRE}" stroke-width="2"/>`; });
    const cibles = n.cibles.map(([x, y]) => `<g class="cible" transform="translate(${X(x)} ${Y(y)})" stroke="${ENCRE}" stroke-width="2"><circle class="halo" r="24" fill="#ffd83d"/>${cochon}</g>`).join('');
    const engin = `<path class="poteau" stroke="#7a5230" stroke-width="9"/><path d="M-13-16Q-13 0 0 2Q13 0 13-16" fill="none" stroke="#7a5230" stroke-width="8" stroke-linecap="round"/>`;
    const { svg, cote, formule } = poser(hote, r, decor + r.g
      + `<path class="trace" fill="none" stroke="${COURBE}" stroke-width="4" stroke-dasharray="10 7"/>${cibles}<path class="a-suivre" fill="none" stroke="#c00000" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 13"/><g class="engin" fill="none">${engin}</g>${n.solution ? `<circle cx="${X(0)}" cy="${Y(n.solution[2])}" r="11" fill="#ffc533" stroke="${ENCRE}" stroke-width="3"/>` : ''}<g class="projectile">${oiseau}</g>`,
    'Un oiseau rouge dans un lance-pierre, quatre cochons verts à toucher.');
    const trace = svg.querySelector('.trace'), projectile = svg.querySelector('.projectile'), lanceur = svg.querySelector('.engin'), poteau = svg.querySelector('.poteau');
    const groupes = [...svg.querySelectorAll('.cible')];
    const reglages = {};
    const bouton = document.createElement('button');
    bouton.type = 'button'; bouton.className = 'bouton'; bouton.textContent = 'Lancer l’oiseau';
    const message = document.createElement('p');
    message.className = 'anim-message'; message.setAttribute('role', 'status');
    let image = 0, essais = 0, record = 0;
    const maxi = +hote.dataset.essais || 0; // étape 1 : trois essais seulement

    const calcul = () => {
      const a = reglages.a.valeur, b = reglages.b.valeur, c = reglages.c.valeur;
      const f = (x) => a * x * x + b * x + c;
      let fin = 13;
      for (let x = 0.02; x <= 13; x += 0.02) if (f(x) < 0) { fin = x; break; }
      const touches = n.cibles.map(([x, y]) => x <= fin && Math.abs(f(x) - y) <= ECART);
      return { a, b, c, f, fin, touches };
    };
    const tomber = (k) => groupes[k].classList.add('tombe');
    n.cibles.forEach(([, y], k) => groupes[k].style.setProperty('--chute', (Y(0) - Y(y) - 8) + 'px'));
    const placer = (x, y) => projectile.setAttribute('transform', `translate(${X(x)} ${Y(y)})`);
    const maj = () => {
      cancelAnimationFrame(image); bouton.disabled = maxi > 0 && essais >= maxi;
      const e = calcul();
      formule.innerHTML = expression(e.a, e.b, e.c);
      trace.setAttribute('d', courbe(r, e.f, 0, e.fin));
      lanceur.setAttribute('transform', `translate(${X(0)} ${Y(e.c)})`);
      if (poteau) poteau.setAttribute('d', `M0 2V${Math.max(2, Y(0) - Y(e.c))}`);
      placer(0, e.c);
      groupes.forEach((g, k) => { g.classList.toggle('touche', e.touches[k]); g.classList.remove('tombe'); });
      const total = e.touches.filter(Boolean).length;
      message.className = 'anim-message';
      message.innerHTML = `Cochons sur la trajectoire : <b>${total} / 4</b>`;
    };
    bouton.addEventListener('click', () => {
      maj();
      const e = calcul(), total = e.touches.filter(Boolean).length;
      toucher(hote);
      essais++; record = Math.max(record, total);
      if (total === 4 || (maxi && essais >= maxi)) hote.fini = true;
      const finir = () => {
        bouton.disabled = false;
        if (maxi) {
          bouton.disabled = essais >= maxi;
          message.innerHTML = `<b>Essai ${essais} sur ${maxi} : ${total} ${total > 1 ? 'cochons touchés' : 'cochon touché'}.</b><br>`
            + (essais >= maxi ? `Meilleur essai : ${record} sur 4. L’écrire sur la feuille.` : 'Changer les curseurs, puis recommencer.');
          return;
        }
        message.classList.toggle('gagne', total === 4);
        message.innerHTML = total === 4 ? '<b>Bravo, 4 cochons touchés !</b><br>Noter ' + `${i('a')}, ${i('b')} et ${i('c')} sur la feuille.`
          : `<b>${total} ${total > 1 ? 'cochons touchés' : 'cochon touché'} sur 4.</b><br>Changer un curseur, puis recommencer.`;
      };
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { placer(e.fin, e.f(e.fin)); e.touches.forEach((t, k) => t && tomber(k)); finir(); return; }
      groupes.forEach((g) => g.classList.remove('touche'));
      bouton.disabled = true; message.innerHTML = '&nbsp;';
      const debut = performance.now(), duree = 1900;
      const avancer = (t) => {
        const x = e.fin * Math.min(1, Math.max(0, t - debut) / duree);
        placer(x, e.f(x));
        groupes.forEach((g, k) => { if (e.touches[k] && x >= n.cibles[k][0]) tomber(k); });
        if (x < e.fin) image = requestAnimationFrame(avancer); else finir();
      };
      image = requestAnimationFrame(avancer);
    });
    const bornes = { a: [-1, 1, 0.05], b: [-5, 5, 0.5], c: [0, 11, 0.5] };
    const depart = n.depart || { a: -0.1, b: 1, c: 3 };
    for (const l of 'abc') { reglages[l] = curseur(l, bornes[l], depart[l], () => { toucher(hote); maj(); }); cote.append(reglages[l].div); }
    cote.append(bouton, message);
    maj();
    hote.etat = () => ({ a: reglages.a.valeur, b: reglages.b.valeur, c: reglages.c.valeur });
    // Trajectoire à atteindre, en pointillés rouges. Renvoie la valeur de a.
    if (n.solution) hote.montrer = (oui) => {
      const [a, b, c] = n.solution, f = (x) => a * x * x + b * x + c;
      let fin = 13;
      for (let x = 0; x <= 13; x += 0.02) if (f(x) < 0) { fin = x; break; }
      svg.querySelector('.a-suivre').setAttribute('d', oui ? courbe(r, f, 0, fin) : '');
      return nombre(a);
    };
    hote.regler = (v) => { for (const l in v) reglages[l].fixer(v[l]); maj(); };
    hote.lancer = () => bouton.click();
  }

  /* ---------- Image de l'exercice 1 : la hauteur maximale, sans aucune valeur lisible ---------- */
  function hauteur(hote) {
    const r = repere({ x0: -1, x1: 13, y0: -0.8, y1: 11.4, ux: 54, uy: 38 }), { X, Y, L, H } = r, f = (x) => -0.25 * x * x + 3 * x + 1;
    hote.innerHTML = `<svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Trajectoire de l’oiseau, avec une flèche entre le sol et le point le plus haut"><rect width="${L}" height="${H}" fill="#e3f1f8"/><path d="M0 ${Y(0)}V${Y(2.2)}Q${X(1.5)} ${Y(4.4)} ${X(4)} ${Y(2.4)}T${X(9)} ${Y(2.6)}T${L} ${Y(3)}V${Y(0)}z" fill="#c9e0d2"/><rect y="${Y(0)}" width="${L}" height="${H - Y(0)}" fill="#9cc27a"/><path d="${courbe(r, f, 0, 12.32)}" fill="none" stroke="${COURBE}" stroke-width="4" stroke-dasharray="10 7"/><path d="M${X(6)} ${Y(0)}V${Y(10) + 16}m-8 12 8-12 8 12M${X(6) - 8} ${Y(0) - 12}l8 12 8-12" fill="none" stroke="#c00000" stroke-width="4"/><text x="${X(6) + 16}" y="${Y(5)}" style="font-size:26px;fill:#c00000">hauteur maximale ?</text><g transform="translate(${X(0)} ${Y(1)})" fill="none"><path d="M0 2V${Y(0) - Y(1)}" stroke="#7a5230" stroke-width="9"/><path d="M-13-16Q-13 0 0 2Q13 0 13-16" stroke="#7a5230" stroke-width="8" stroke-linecap="round"/></g><g transform="translate(${X(6)} ${Y(10)})">${oiseau}</g></svg>`;
  }

  document.querySelectorAll('[data-anim=hauteur]').forEach(hauteur);
  document.querySelectorAll('[data-anim=explorer]').forEach(explorer);
  document.querySelectorAll('[data-anim=lancer]').forEach(lancer);

  /* ---------- Bouton « Ouvrir la calculatrice » : même calculatrice que l'onglet au bord de l'écran ---------- */
  document.querySelectorAll('[data-calculatrice]').forEach((b) => b.addEventListener('click', () => {
    const onglet = document.querySelector('.calc-onglet');
    if (onglet && onglet.getAttribute('aria-expanded') === 'false') onglet.click();
  }));

  /* ---------- Correction avec chronomètre ----------
     Une minute de recherche à partir du premier réglage. Ensuite : la correction,
     ou, pour un lancer, la trajectoire en pointillés et la valeur de a seulement.
     La correction complète du lancer s'ouvre quand les quatre cochons sont touchés. */
  const ATTENTE = 60000;
  document.querySelectorAll('.chrono').forEach((bloc) => {
    const hote = bloc.closest('.etape').querySelector('.anim');
    const bouton = bloc.querySelector('button'), avis = bloc.querySelector('p'), solution = bloc.querySelector('.solution');
    let horloge = 0;
    const attendre = () => {
      const reste = Math.ceil((hote.premier + ATTENTE - Date.now()) / 1000);
      if (reste > 0 && !hote.fini) { avis.querySelector('span').textContent = reste + ' s'; return; }
      clearInterval(horloge);
      avis.innerHTML = 'La correction est prête : cliquer sur « Correction ».';
    };
    bouton.addEventListener('click', () => {
      clearInterval(horloge);
      if (!hote.premier) { avis.innerHTML = `<b>Commencer par chercher :</b> bouger ${hote.montrer || hote.dataset.anim === 'lancer' ? `${i('a')}, ${i('b')} ou ${i('c')}` : `le curseur ${i(hote.dataset.libre)}`}.`; return; }
      if (!hote.fini && Date.now() - hote.premier < ATTENTE) {
        avis.innerHTML = '<b>À toi de chercher !</b> Correction dans <span aria-live="off"></span>';
        attendre(); horloge = setInterval(attendre, 500); return;
      }
      if (hote.montrer && !hote.fini) {
        avis.innerHTML = `<b>Aide : <span class="formule-l">${i('a')} = ${hote.montrer(true)}</span>.</b> La trajectoire à suivre est en pointillés rouges. À toi de trouver ${i('b')} et ${i('c')}, puis de lancer l’oiseau.`;
        hote.scrollIntoView({ block: 'nearest' }); return;
      }
      avis.innerHTML = ''; solution.hidden = false; bouton.hidden = true;
    });
  });

  /* ---------- Mode projection : chaque étape règle l'animation de son écran ----------
     <i hidden data-e="2" data-regler='{"c":1}'></i> ; "lancer":1 fait aussi partir le ballon. */
  document.querySelectorAll('.projection .ecran').forEach((ecran) => {
    const hote = ecran.querySelector('.anim');
    if (!hote) return;
    hote.addEventListener('click', (e) => e.stopPropagation()); // un clic sur un curseur ne fait pas avancer
    const ordres = [...ecran.querySelectorAll('[data-regler]')];
    const debut = hote.etat();
    let fait = -1;
    new MutationObserver(() => {
      if (!ecran.classList.contains('vu')) return;
      const n = ordres.filter((o) => o.classList.contains('ok')).length;
      if (n === fait) return;
      if (n || fait > 0) {
        const { lancer: tir, cible, ...v } = n ? JSON.parse(ordres[n - 1].dataset.regler) : debut;
        hote.regler(v);
        if (hote.montrer) hote.montrer(!!cible);
        if (tir && n > fait) hote.lancer();
      }
      fait = n;
    }).observe(ecran, { attributes: true, subtree: true, attributeFilter: ['class'] });
  });
}
