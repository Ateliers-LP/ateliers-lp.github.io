// Bouton « Calculatrice » au bord de l'écran : un clic l'ouvre par-dessus la page, un autre la ferme.
// Un second bouton la fait passer à gauche ou à droite de l'écran.
// Pour l'avoir sur une page : <script src="../js/calculatrice.js?v=2"></script>
// Après une modification de ce fichier, augmenter ce numéro dans toutes les pages : sinon le navigateur garde l'ancien pendant dix minutes.
{
  const adresse = new URL('../outils/calculatrice.html#seule', document.currentScript.src).href;
  const tableau = new URL('classification.js?v=2', document.currentScript.src).href;
  const creer = (balise, classe) => Object.assign(document.createElement(balise), { className: classe });

  const boite = creer('div', 'calc-flottante');
  const boutons = creer('div', 'calc-boutons');
  const bouton = creer('button', 'calc-onglet');
  bouton.type = 'button';
  bouton.textContent = 'Calculatrice';
  bouton.setAttribute('aria-expanded', 'false');
  bouton.setAttribute('aria-controls', 'calc-volet');
  const cote = creer('button', 'calc-cote');
  cote.type = 'button';
  cote.hidden = true;
  const volet = creer('iframe', 'calc-volet');
  volet.id = 'calc-volet';
  volet.title = 'Calculatrice';
  volet.hidden = true;
  boutons.append(bouton, cote);
  boite.append(boutons, volet);
  document.body.append(boite);

  // Le côté choisi est retenu sur l'ordinateur de l'élève.
  let gauche = false;
  try { gauche = localStorage.getItem('calc-cote') === 'gauche'; } catch (e) {}
  const placer = () => {
    boite.classList.toggle('a-gauche', gauche);
    document.documentElement.classList.toggle('calc-a-gauche', gauche); // pour le tableau périodique
    cote.textContent = gauche ? 'Vers la droite' : 'Vers la gauche';
  };
  placer();

  bouton.addEventListener('click', () => {
    const ouvrir = volet.hidden;
    if (!volet.src) volet.src = adresse; // chargée au premier clic, puis gardée : les calculs ne sont pas perdus
    volet.hidden = cote.hidden = !ouvrir;
    bouton.setAttribute('aria-expanded', ouvrir);
    document.documentElement.classList.toggle('calc-ouverte', ouvrir);
  });
  cote.addEventListener('click', () => {
    gauche = !gauche;
    try { localStorage.setItem('calc-cote', gauche ? 'gauche' : 'droite'); } catch (e) {}
    placer();
  });

  // Les 2MTNE ont aussi le tableau périodique (sur l'accueil, il apparaît quand leur classe est choisie).
  const page = document.body;
  if (page.matches('.c-2mtne, .accueil') || (page.dataset.classes || '').includes('2mtne')) {
    page.append(Object.assign(document.createElement('script'), { src: tableau }));
  }
}
