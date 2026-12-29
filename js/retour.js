// Bandeau de retour des outils (tableurs, TP des ions).
// Le lien ramène à la classe choisie sur l'accueil.
// window.travail() décrit le travail de l'élève sous forme de texte.
// Si la page a aussi window.donnees() et window.reprendre(), le travail est enregistré tout seul dans le
// navigateur et revient à la prochaine ouverture. Sinon, ou si l'enregistrement échoue, le navigateur
// demande une confirmation avant de quitter la page.
{
  const barre = document.querySelector('.retour');
  const lien = barre.querySelector('a');
  let classe = null;
  try { classe = sessionStorage.getItem('classe'); } catch (e) {}
  if (classe && lien.pathname.endsWith('/index.html')) lien.hash = classe;
  if (classe && classe !== '2mtne') document.title = document.title.replace(' Physique-Chimie', '');

  const depart = window.travail();
  let garde = depart; // dernier état qu'on peut quitter sans rien perdre

  if (window.donnees && window.reprendre) {
    // La clé dépend du contenu de départ : si l'exercice change, l'ancien travail ne vient pas s'y mélanger.
    const texte = (document.querySelector('.enonce')?.textContent || '') + window.contenuDepart();
    let code = 0;
    for (const c of texte) code = (code * 31 + c.codePointAt(0)) | 0;
    const cle = 'travail:' + location.pathname.split('/').pop() + ':' + code;

    const etat = document.createElement('span');
    etat.setAttribute('role', 'status');
    barre.append(etat);
    const dire = (t) => { if (etat.textContent !== t) etat.textContent = t; };

    const enregistrer = () => {
      const actuel = window.travail();
      if (actuel === garde) return;
      try {
        if (actuel === depart) localStorage.removeItem(cle);
        else localStorage.setItem(cle, JSON.stringify(window.donnees()));
        garde = actuel;
        dire(actuel === depart ? '' : '✓ Travail enregistré sur cet ordinateur');
      } catch (e) {
        dire('Travail non enregistré : trop lourd ou bloqué par le navigateur');
      }
    };

    try {
      const ancien = localStorage.getItem(cle);
      if (ancien) {
        window.reprendre(JSON.parse(ancien));
        garde = window.travail();
        dire('✓ Travail de la dernière fois retrouvé');
      }
    } catch (e) {}

    setInterval(enregistrer, 1500);
    addEventListener('visibilitychange', enregistrer);
    // Avant de partir : valider la cellule en cours de saisie, puis enregistrer.
    addEventListener('beforeunload', () => { window.valider?.(); enregistrer(); });
    addEventListener('pagehide', enregistrer);
  }

  addEventListener('beforeunload', (e) => {
    if (window.travail() !== garde) e.preventDefault();
  });
}
