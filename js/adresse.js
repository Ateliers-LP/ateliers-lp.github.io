// Bouton « Adresse du site » dans le bandeau : affiche l'adresse en plein écran, pour la projeter aux élèves.
// Un clic, Échap ou le bouton Fermer la fait disparaître.
// Pour l'avoir sur une page : <script src="../js/adresse.js"></script>
{
  const qr = new URL('../images/qr-adresse.svg', document.currentScript.src).href;
  const haut = document.querySelector('.haut');
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'adresse-bouton';
  bouton.textContent = 'Adresse du site';
  const nav = haut.querySelector('nav');
  if (nav) nav.append(bouton);
  else haut.insertBefore(bouton, haut.querySelector(':scope > .titre'));

  const ecran = document.createElement('dialog');
  ecran.className = 'adresse-ecran';
  ecran.setAttribute('aria-label', 'Adresse du site');
  ecran.innerHTML = `<p>Tape cette adresse en haut du navigateur :</p><strong>ateliers-lp.github.io</strong><button type="button">Fermer</button>
    <img src="${qr}" alt="QR code qui ouvre la même adresse">`;
  document.body.append(ecran);

  bouton.addEventListener('click', async () => {
    // Le plein écran se demande sur la page entière : les navigateurs le refusent sur un <dialog>.
    // S'il est refusé, l'adresse remplit quand même toute la fenêtre.
    try { await document.documentElement.requestFullscreen(); } catch (e) {}
    if (!ecran.open) ecran.showModal();
  });
  ecran.addEventListener('click', () => ecran.close());
  ecran.addEventListener('close', () => { if (document.fullscreenElement) document.exitFullscreen(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && ecran.open) ecran.close(); });
}
