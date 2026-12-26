// Lien de retour des outils (tableurs, TP des ions).
// Le lien ramène à la classe choisie sur l'accueil. Si un travail est commencé, le navigateur
// demande une confirmation avant de quitter la page, car rien n'est enregistré.
{
  const lien = document.querySelector('.retour a');
  let classe = null;
  try { classe = sessionStorage.getItem('classe'); } catch (e) {}
  if (classe && lien.pathname.endsWith('/index.html')) lien.hash = classe;

  // Chaque page décrit son travail dans window.travail(), sous forme de texte comparé à celui du départ.
  const depart = window.travail();
  addEventListener('beforeunload', (e) => {
    if (window.travail() !== depart) e.preventDefault();
  });
}
