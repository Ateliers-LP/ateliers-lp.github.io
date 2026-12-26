// QCM du rappel : chaque bouton porte son retour dans data-retour.
document.querySelectorAll('.qcm').forEach((qcm) => {
  const boutons = [...qcm.querySelectorAll('button')];
  boutons.forEach((b) => b.addEventListener('click', () => {
    boutons.forEach((x) => x.setAttribute('aria-pressed', x === b));
    qcm.querySelector('[role=status]').textContent = b.dataset.retour;
  }));
});
