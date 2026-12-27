// Onglets de l'atelier « Lumière et couleurs ». L'adresse lumiere-couleurs.html#synthese ouvre directement une partie.
{
  const onglets = [...document.querySelectorAll('.parties button')];
  const nom = (onglet) => onglet.id.slice(2);
  const cadres = [...document.querySelectorAll('.partie iframe')];

  // Le cadre prend la hauteur de la page affichée dedans : un seul ascenseur, celui du site.
  cadres.forEach((cadre) => cadre.addEventListener('load', () => {
    const corps = cadre.contentDocument.body;
    const ajuster = () => { if (corps.offsetHeight) cadre.style.height = Math.ceil(corps.offsetHeight) + 'px'; };
    new cadre.contentWindow.ResizeObserver(ajuster).observe(corps);
    ajuster();
    donnerHauteur();
  }));
  // Hauteur de la fenêtre, pour que les simulations n'y soient pas plus hautes que l'écran.
  function donnerHauteur() {
    cadres.forEach((c) => c.contentDocument?.documentElement?.style.setProperty('--vue', innerHeight + 'px'));
  }
  addEventListener('resize', donnerHauteur);

  function ouvrir(partie) {
    const actif = onglets.find((o) => nom(o) === partie) || onglets[0];
    onglets.forEach((o) => {
      const choisi = o === actif;
      const section = document.getElementById(o.getAttribute('aria-controls'));
      o.setAttribute('aria-selected', choisi);
      o.tabIndex = choisi ? 0 : -1;
      section.hidden = !choisi;
      const cadre = section.querySelector('iframe');
      if (choisi && !cadre.src) cadre.src = cadre.dataset.src; // chargée à la première ouverture, puis gardée
    });
  }
  const aller = (partie) => { ouvrir(partie); history.replaceState(null, '', '#' + partie); };

  onglets.forEach((o, i) => {
    o.addEventListener('click', () => aller(nom(o)));
    o.addEventListener('keydown', (e) => {
      const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!pas) return;
      e.preventDefault();
      const suivant = onglets[(i + pas + onglets.length) % onglets.length];
      aller(nom(suivant));
      suivant.focus();
    });
  });
  document.querySelectorAll('[data-vers]').forEach((b) => b.addEventListener('click', () => { aller(b.dataset.vers); scrollTo(0, 0); }));
  addEventListener('hashchange', () => ouvrir(location.hash.slice(1)));
  ouvrir(location.hash.slice(1));

  const remonter = document.querySelector('.remonter');
  addEventListener('scroll', () => { remonter.hidden = scrollY < 400; }, { passive: true });
  remonter.addEventListener('click', () => scrollTo(0, 0));
}
