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

  // Dessin de la fenêtre du navigateur, écrit ici pour garder la police du site.
  const navigateur = `<svg class="navigateur" role="img" aria-label="Fenêtre du navigateur : une flèche montre la barre d’adresse, tout en haut" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 300" fill="none" stroke="#16202e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
<path d="M12 298V28a16 16 0 0 1 16-16H972a16 16 0 0 1 16 16V298" fill="#fff"/>
<path d="M14 64V28a14 14 0 0 1 14-14H972a14 14 0 0 1 14 14V64Z" fill="#d5dae1" stroke="none"/>
<path d="M36 66q14 0 14-14V38a12 12 0 0 1 12-12H278a12 12 0 0 1 12 12V52q0 14 14 14Z" fill="#fff" stroke="none"/>
<path d="M260 40l14 14M274 40l-14 14M330 38V56M321 47H339M850 48H868M904 40H920V55H904ZM950 40l14 14M964 40l-14 14" stroke-width="3.500"/>
<path d="M12 142H988" stroke="#d5dae1" stroke-width="4"/>
<path d="M68 104H42M52 93L41 104L52 115M100 104H126M116 93L127 104L116 115M181 96A14 14 0 1 0 183 109M184 88V98H174" stroke-width="4.500"/>
<rect x="214" y="78" width="700" height="52" rx="26" fill="#fff6d9" stroke="#ffc533" stroke-width="8"/>
<path d="M952 90V90.100M952 104V104.100M952 118V118.100" stroke-width="8"/>
<path d="M500 152L566 212H530V298H470V212H434Z" fill="#ffc533"/>
<g stroke="none" fill="#16202e"><text x="66" y="54" font-size="21">Nouvel onglet</text><text x="246" y="115" font-size="31" font-weight="700">ateliers-lp.github.io</text><text x="592" y="232" font-size="34" font-weight="700">ici, tout en haut</text></g>
</svg>`;
  const ecran = document.createElement('dialog');
  ecran.className = 'adresse-ecran';
  ecran.setAttribute('aria-label', 'Adresse du site');
  ecran.innerHTML = `<p>Taper cette adresse en haut du navigateur :</p>
    ${navigateur}
    <strong>ateliers-lp.github.io</strong><button type="button">Fermer</button>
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
