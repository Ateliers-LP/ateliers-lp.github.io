// Correction étape par étape sur la page : chaque appui sur le bouton montre l'étape suivante, puis le bouton cache tout.
// Pour l'avoir : un bloc class="pas", un bouton class="pas-bouton" data-titre="Correction", et data-e="1", data-e="2"… sur ce qui apparaît.
document.querySelectorAll('.pas').forEach((bloc) => {
  const bouton = bloc.querySelector('.pas-bouton');
  const elements = [...bloc.querySelectorAll('[data-e]')];
  const max = Math.max(...elements.map((el) => +el.dataset.e));
  let etape = 0;
  const montrer = () => {
    elements.forEach((el) => el.classList.toggle('ok', +el.dataset.e <= etape));
    const titre = bouton.dataset.titre;
    bouton.textContent = etape === max ? 'Tout cacher' : etape === 0 ? titre : `${titre} ${titre === 'Correction' ? ': suite ' : ''}(${etape} / ${max})`;
  };
  bouton.addEventListener('click', () => { etape = etape === max ? 0 : etape + 1; montrer(); });
  montrer();
});
