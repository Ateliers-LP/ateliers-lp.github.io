// Pièce à lancer : <div class="lancer" data-lancers="12"></div>
// La pièce part du pouce, tourne sur elle-même, retombe et montre PILE ou FACE (une chance sur deux).
document.querySelectorAll('.lancer').forEach((boite) => {
  const TOTAL = Number(boite.dataset.lancers);
  const images = new URL('../images/probabilites/', document.querySelector('script[src$="piece.js"]').src).href;
  boite.innerHTML = `
<div class="scene quadrille">
<svg viewBox="0 0 340 150" aria-hidden="true"><g fill="#fff" stroke="#16202e" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
<path d="M345 74L262 62Q236 52 206 56L140 60Q112 64 112 92V128Q114 152 146 152H345Z"/>
<rect x="98" y="58" width="80" height="27" rx="13.5"/><rect x="92" y="82" width="82" height="26" rx="13"/><rect x="96" y="105" width="76" height="25" rx="12.5"/><rect x="104" y="127" width="64" height="24" rx="12"/>
<g class="pouce"><path d="M262 78Q236 84 214 66L156 58Q138 54 140 41Q143 28 160 30L222 36Q250 40 268 58"/><path d="M144 38Q152 32 168 35L166 44Q152 46 144 38Z" stroke-width="2.5"/></g>
</g></svg>
<div class="jeton">${[-5, -3, -1, 1, 3, 5].map((z) => `<i style="transform:translateZ(${z}px)"></i>`).join('')}<img src="${images}piece-pile.webp" alt=""><img src="${images}piece-face.webp" alt=""></div>
</div>
<div class="suivi">
<p class="resultat titre" role="status"></p>
<p><button type="button" class="bouton">Lancer la pièce</button> <button type="button" class="bouton recommencer" hidden>Recommencer</button></p>
<div class="cases-lancers" role="img"></div>
<p class="comptes"></p>
</div>`;
  const $ = (s) => boite.querySelector(s);
  const jeton = $('.jeton'), pouce = $('.pouce');
  const [lancer, recommencer] = boite.querySelectorAll('button');
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const DEPART = { x: 158, y: 268, taille: 0.46, angle: -76 };
  const ARRIVEE = { x: 170, y: 172 }, SOMMET = 48, DUREE = 1500, TOURS = 6;
  let resultats = [];

  function placer(x, y, taille, angle, biais = 0) {
    jeton.style.transform = `translate(${x}px,${y}px) scale(${taille}) rotateZ(${biais}deg) rotateX(${angle}deg)`;
  }
  function poser() { placer(DEPART.x, DEPART.y, DEPART.taille, DEPART.angle); }
  function afficher(message) {
    const piles = resultats.filter((r) => r === 'P').length;
    $('.resultat').textContent = message;
    $('.cases-lancers').innerHTML = Array.from({ length: TOTAL }, (_, i) => `<span>${resultats[i] || ''}</span>`).join('');
    $('.cases-lancers').setAttribute('aria-label', resultats.length ? 'Résultats : ' + resultats.join(' ') : 'Aucun lancer pour l’instant');
    $('.comptes').innerHTML = `<b>${resultats.length}</b> sur ${TOTAL} lancers. PILE\u00a0: <b>${piles}</b>, FACE\u00a0: <b>${resultats.length - piles}</b>`;
    recommencer.hidden = !resultats.length;
    lancer.hidden = resultats.length === TOTAL;
  }
  function finir(cote) {
    resultats.push(cote);
    lancer.disabled = recommencer.disabled = false;
    const avaitFocus = document.activeElement === lancer;
    afficher(cote === 'P' ? 'PILE' : 'FACE');
    if (lancer.hidden && avaitFocus) recommencer.focus();
  }
  lancer.addEventListener('click', () => {
    if (lancer.disabled) return;
    const cote = crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? 'P' : 'F';
    const angleFinal = -(360 * TOURS + (cote === 'F' ? 180 : 0));
    lancer.disabled = recommencer.disabled = true;
    $('.resultat').textContent = '';
    if (calme.matches) { placer(ARRIVEE.x, ARRIVEE.y, 1, angleFinal); finir(cote); return; }
    poser();
    let debut;
    const PRET = 350; // la pièce reste un instant sur le pouce
    requestAnimationFrame(function image(maintenant) {
      debut ??= maintenant;
      const ecoule = maintenant - debut - PRET;
      // le pouce descend un peu, puis se détend d'un coup
      const p = ecoule < 0 ? -7 * (1 + ecoule / PRET) : ecoule < 90 ? -7 + 45 * ecoule / 90 : Math.max(0, 38 * (1 - (ecoule - 90) / 350));
      pouce.style.transform = `rotate(${p}deg)`;
      if (ecoule < 0) { placer(DEPART.x, DEPART.y + 8 * (1 + ecoule / PRET), DEPART.taille, DEPART.angle); requestAnimationFrame(image); return; }
      const t = Math.min(1, ecoule / DUREE), h = (2 * t - 1) ** 2;
      const y = SOMMET + h * ((t < 0.5 ? DEPART.y + 8 : ARRIVEE.y) - SOMMET);
      const taille = t < 0.5 ? DEPART.taille : DEPART.taille + (1 - DEPART.taille) * (2 * t - 1) ** 1.5;
      placer(DEPART.x + (ARRIVEE.x - DEPART.x) * t, y, taille, DEPART.angle + (angleFinal - DEPART.angle) * (1 - (1 - t) ** 1.25), 14 * Math.sin(Math.PI * t));
      if (t < 1) requestAnimationFrame(image);
      else { pouce.style.transform = ''; finir(cote); }
    });
  });
  recommencer.addEventListener('click', () => {
    resultats = [];
    poser();
    afficher('');
    lancer.focus();
  });
  poser();
  afficher('');
});
