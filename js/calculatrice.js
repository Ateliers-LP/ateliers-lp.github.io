// Onglet « Calculatrice » à droite de l'écran : un clic l'ouvre, un autre la ferme.
// Pour l'avoir sur une page : <script src="../js/calculatrice.js"></script>
{
  const adresse = new URL('../outils/calculatrice.html#seule', document.currentScript.src).href;
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'calc-onglet';
  bouton.textContent = 'Calculatrice';
  bouton.setAttribute('aria-expanded', 'false');
  bouton.setAttribute('aria-controls', 'calc-volet');
  const volet = document.createElement('iframe');
  volet.id = 'calc-volet';
  volet.className = 'calc-volet';
  volet.title = 'Calculatrice';
  volet.hidden = true;
  document.body.append(bouton, volet);

  bouton.addEventListener('click', () => {
    const ouvrir = volet.hidden;
    if (!volet.src) volet.src = adresse; // chargée au premier clic, puis gardée : les calculs ne sont pas perdus
    volet.hidden = !ouvrir;
    document.body.classList.toggle('calc-ouverte', ouvrir);
    bouton.setAttribute('aria-expanded', ouvrir);
  });
}
