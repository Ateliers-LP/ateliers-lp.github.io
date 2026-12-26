// Séance commune à plusieurs classes : pourcentages.html#1mcvb affiche le bandeau de la 1MCVB.
function afficherClasse() {
  const classe = location.hash.slice(1);
  if (!document.body.dataset.classes.split(' ').includes(classe)) return;
  document.body.className = 'c-' + classe;
  document.getElementById('nom-classe').textContent = classe.toUpperCase();
  document.querySelector('.marque').href = '../index.html#' + classe;
  document.querySelectorAll('.seances a').forEach((a) => { a.hash = classe; }); // les autres séances gardent la même classe
}
addEventListener('hashchange', afficherClasse);
afficherClasse();
