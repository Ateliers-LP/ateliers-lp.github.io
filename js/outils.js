// Menu « Outils numériques » dans le bandeau, sur l'accueil et les séances.
// Pour ajouter un outil : une ligne dans OUTILS. page : fichier du dossier outils/, ouvert dans un nouvel onglet ;
// onglet : bouton déjà présent au bord de l'écran, que la ligne du menu ouvre sans quitter la page ;
// classe : outil réservé à une classe.
// Pour l'avoir sur une page, après adresse.js et minuteur.js : <script src="../js/outils.js?v=2"></script>
{
  const OUTILS = [
    { nom: 'Calculatrice', onglet: '.calc-onglet' },
    { nom: 'Tableau périodique', onglet: '.cp-onglet', classe: '2mtne' },
    { nom: 'Tableur', page: 'tableur.html' },
    { nom: 'Traitement de texte', page: 'traitement-de-texte.html' },
    { nom: 'GeoGebra', page: 'geogebra.html' },
  ];
  const dossier = new URL('../outils/', document.currentScript.src).href;
  const classeAffichee = () => (document.body.className.match(/\bc-(\w+)/) || [])[1];

  const menu = document.createElement('div');
  menu.className = 'menu-outils';
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'adresse-bouton';
  bouton.textContent = 'Outils numériques';
  bouton.setAttribute('aria-expanded', 'false');
  bouton.setAttribute('aria-controls', 'liste-outils');
  const liste = document.createElement('ul');
  liste.id = 'liste-outils';
  liste.hidden = true;

  const basculer = (ouvrir) => {
    liste.hidden = !ouvrir;
    bouton.setAttribute('aria-expanded', ouvrir);
  };
  OUTILS.forEach((outil) => {
    const ligne = document.createElement('li');
    if (outil.classe) ligne.className = 'pour-' + outil.classe;
    let choix;
    if (outil.page) {
      choix = document.createElement('a');
      choix.href = dossier + outil.page;
      choix.target = '_blank';
      choix.rel = 'opener'; // le nouvel onglet connaît ainsi la classe, pour son lien de retour
      choix.innerHTML = '<span></span><small>nouvel onglet</small>';
      choix.firstChild.textContent = outil.nom;
      choix.addEventListener('click', () => {
        const classe = classeAffichee(); // aucune sur la page de présentation
        try { if (classe) sessionStorage.setItem('classe', classe); else sessionStorage.removeItem('classe'); } catch (e) {}
      });
    } else {
      choix = document.createElement('button');
      choix.type = 'button';
      choix.textContent = outil.nom;
      choix.addEventListener('click', () => {
        const onglet = document.querySelector(outil.onglet);
        if (onglet && onglet.getAttribute('aria-expanded') !== 'true') onglet.click();
      });
    }
    choix.addEventListener('click', () => basculer(false));
    ligne.append(choix);
    liste.append(ligne);
  });
  menu.append(bouton, liste);
  // Ordre des boutons, de gauche à droite : Minuteur, Outils numériques, Adresse du site dans le coin.
  const haut = document.querySelector('.haut');
  const adresse = haut.querySelector('.adresse-bouton:not(.minuteur-bouton)');
  const minuteur = haut.querySelector('.minuteur-bouton');
  const boutons = document.createElement('div');
  boutons.className = 'boutons-haut';
  boutons.append(...[minuteur, menu, adresse].filter(Boolean));
  haut.append(boutons);

  bouton.addEventListener('click', () => basculer(liste.hidden));
  addEventListener('click', (e) => { if (!menu.contains(e.target)) basculer(false); });
  menu.addEventListener('focusout', (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) basculer(false); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !liste.hidden) { basculer(false); bouton.focus(); }
  });
}
