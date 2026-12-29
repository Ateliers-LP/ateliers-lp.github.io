// Affiche les trois dernières activités et les chapitres de la classe choisie. L'adresse index.html#2mtne ouvre directement une classe.
const boutons = [...document.querySelectorAll('[data-classe]')];
function afficherDernieres(liste) {
  const recentes = [...liste.querySelectorAll('details a')].reverse(); // les annexes n'en font pas partie
  recentes.sort((a, b) => (b.dataset.date || '').localeCompare(a.dataset.date || ''));
  const enCours = recentes[0]?.closest('details');
  liste.querySelectorAll('details').forEach((d) => { d.open = d === enCours; }); // chapitre en cours déjà déplié
  document.getElementById('dernieres').replaceChildren(...recentes.slice(0, 3).map((lien) => {
    const carte = document.createElement('div');
    const texte = document.createElement('p');
    const titre = document.createElement('b');
    const ouvrir = document.createElement('a');
    carte.className = 'derniere';
    titre.textContent = lien.textContent;
    texte.append(titre, lien.dataset.matiere + ' – ' + lien.closest('details').querySelector('summary').textContent);
    if (lien.dataset.date) {
      const date = document.createElement('time');
      date.dateTime = lien.dataset.date;
      const moisSeul = lien.dataset.date.length === 7; // 2026-09 : séance faite en classe ce mois-là
      date.textContent = moisSeul ? 'Vu en ' + new Date(lien.dataset.date + '-01T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
        : 'En ligne le ' + new Date(lien.dataset.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }).replace(/^1 /, '1er ');
      texte.append(date);
    }
    ouvrir.className = 'bouton';
    ouvrir.href = lien.getAttribute('href');
    ouvrir.textContent = 'Ouvrir';
    ouvrir.setAttribute('aria-label', 'Ouvrir : ' + lien.textContent);
    carte.append(texte, ouvrir);
    return carte;
  }));
}
function choisir(classe) {
  const actif = boutons.find((b) => b.dataset.classe === classe);
  if (!actif) return;
  boutons.forEach((b) => b.setAttribute('aria-pressed', b === actif));
  document.querySelectorAll('[data-liste]').forEach((l) => { l.hidden = l.dataset.liste !== classe; });
  afficherDernieres(document.querySelector(`[data-liste="${classe}"]`));
  document.getElementById('nom-classe').textContent = classe.toUpperCase();
  document.body.className = 'accueil c-' + classe;
  // Physique-chimie seulement chez les 2MTNE ; les autres classes ont « Mathématiques » tout court.
  document.querySelector('.marque .lie').hidden = classe !== '2mtne';
  document.title = classe === '2mtne' ? 'Mathématiques Physique-Chimie' : 'Mathématiques';
  try { sessionStorage.setItem('classe', classe); } catch (e) {} // pour le lien de retour des outils
}
boutons.forEach((b) => b.addEventListener('click', () => {
  choisir(b.dataset.classe);
  history.replaceState(null, '', '#' + b.dataset.classe);
}));
addEventListener('hashchange', () => choisir(location.hash.slice(1)));
choisir('1mcva');
choisir(location.hash.slice(1));
