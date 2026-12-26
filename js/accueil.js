// Affiche la dernière activité et les chapitres de la classe choisie. L'adresse index.html#2mtne ouvre directement une classe.
const boutons = [...document.querySelectorAll('[data-classe]')];
function afficherDerniere(liste) {
  const lien = liste.querySelector('a[data-derniere]') || [...liste.querySelectorAll('a')].pop();
  const chapitre = lien.closest('details');
  liste.querySelectorAll('details').forEach((d) => { d.open = d === chapitre; }); // chapitre en cours déjà déplié
  document.getElementById('derniere-chapitre').textContent = lien.dataset.matiere + ' – ' + chapitre.querySelector('summary').textContent;
  document.getElementById('derniere-titre').textContent = lien.textContent;
  document.getElementById('derniere-lien').href = lien.getAttribute('href');
}
function choisir(classe) {
  const actif = boutons.find((b) => b.dataset.classe === classe);
  if (!actif) return;
  boutons.forEach((b) => b.setAttribute('aria-pressed', b === actif));
  document.querySelectorAll('[data-liste]').forEach((l) => { l.hidden = l.dataset.liste !== classe; });
  afficherDerniere(document.querySelector(`[data-liste="${classe}"]`));
  document.getElementById('nom-classe').textContent = classe.toUpperCase();
  document.body.className = 'accueil c-' + classe;
}
boutons.forEach((b) => b.addEventListener('click', () => {
  choisir(b.dataset.classe);
  history.replaceState(null, '', '#' + b.dataset.classe);
}));
addEventListener('hashchange', () => choisir(location.hash.slice(1)));
choisir('1mcva');
choisir(location.hash.slice(1));
