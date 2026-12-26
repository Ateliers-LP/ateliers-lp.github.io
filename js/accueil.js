// Affiche les activités de la classe choisie. L'adresse index.html#2mtne ouvre directement une classe.
const boutons = [...document.querySelectorAll('[data-classe]')];
function choisir(classe) {
  const actif = boutons.find((b) => b.dataset.classe === classe);
  if (!actif) return;
  boutons.forEach((b) => b.setAttribute('aria-pressed', b === actif));
  document.querySelectorAll('[data-liste]').forEach((l) => { l.hidden = l.dataset.liste !== classe; });
  document.getElementById('nom-classe').textContent = classe.toUpperCase();
  document.body.className = 'accueil c-' + classe;
}
boutons.forEach((b) => b.addEventListener('click', () => {
  choisir(b.dataset.classe);
  history.replaceState(null, '', '#' + b.dataset.classe);
}));
addEventListener('hashchange', () => choisir(location.hash.slice(1)));
choisir(location.hash.slice(1));
