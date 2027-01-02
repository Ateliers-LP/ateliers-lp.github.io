// Lancer de basket : le ballon suit la parabole h(x) = −0,25x² + x + 3, puis tombe dans le panier.
// Sur la page : bouton « Lancer le ballon ». En projection : le lancer part à la 1re étape de l'écran.
{
  const X = (x) => 425 + 190 * x; // pixels de la photo : mains à gauche, centre du cercle à droite
  const Y = (x) => 55 + .001264 * (X(x) - 720) ** 2;
  const VOL = 2200, CHUTE = 700; // durées en millisecondes
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const encours = new WeakMap();

  const dessiner = (dessin, t) => { // t : temps écoulé depuis le lancer
    const x = Math.min(4, 4 * t / VOL);
    let y = Y(x);
    if (t > VOL) y += (470 - Y(4)) * Math.min(1, (t - VOL) / CHUTE) ** 2;
    dessin.querySelector('.balle').setAttribute('transform', `translate(${X(x).toFixed(1)} ${y.toFixed(1)}) rotate(${(-x * 200).toFixed(0)})`);
    let d = '';
    if (t > 0) for (let i = 0; i <= x + 1e-9; i += .05) d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(i).toFixed(1);
    dessin.querySelector('.trace').setAttribute('d', d);
  };
  const arreter = (dessin) => cancelAnimationFrame(encours.get(dessin));
  const lancer = (dessin) => {
    arreter(dessin);
    if (calme) { dessiner(dessin, VOL + CHUTE); return; }
    const debut = performance.now();
    const image = (maintenant) => {
      const t = Math.max(0, maintenant - debut);
      dessiner(dessin, t);
      if (t < VOL + CHUTE) encours.set(dessin, requestAnimationFrame(image));
    };
    encours.set(dessin, requestAnimationFrame(image));
  };

  document.querySelectorAll('.lancer-ballon').forEach((bloc) => {
    bloc.querySelector('button').addEventListener('click', () => lancer(bloc.querySelector('.terrain')));
  });
  let avant = 0;
  document.addEventListener('etape', ({ detail: { ecran, etape } }) => {
    const dessin = ecran.querySelector('.terrain');
    if (!dessin) { avant = 0; return; }
    if (etape === 0) { arreter(dessin); dessiner(dessin, 0); }
    else if (etape === 1 && avant === 0) lancer(dessin);
    else if (avant === 0) { arreter(dessin); dessiner(dessin, VOL + CHUTE); } // arrivée directe plus loin : ballon déjà lancé
    avant = etape;
  });
}
