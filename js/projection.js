// Mode projection : le bouton « Projeter la séance » affiche les écrans un par un, étape par étape.
// Avancer : →, ↓, Page suivante, Espace, Entrée ou clic. Reculer : ←, ↑, Page précédente.
// Écran noir : B ou point (touche des télécommandes de présentation). Quitter : Échap.
// Un élément avec data-e="2" apparaît à la 2e étape de son écran. Rouge (classe r) : à écrire sur la feuille.
// Pour l'avoir sur une page : css/projection.css, un bloc id="projection" et un bouton id="projeter".
{
  const boite = document.getElementById('projection');
  const scene = boite.querySelector('.scene-p');
  const noir = boite.querySelector('.noir');
  const bouton = document.getElementById('projeter');
  const pas = []; // toutes les étapes de la séance : [écran, étape]
  const ecrans = [...boite.querySelectorAll('.ecran')];
  ecrans.forEach((ecran, i) => {
    const max = Math.max(0, ...[...ecran.querySelectorAll('[data-e]')].map((el) => +el.dataset.e));
    for (let e = 0; e <= max; e++) pas.push([i, e]);
  });
  const cle = 'projection ' + location.pathname;
  let ici = 0;
  try { ici = Math.min(pas.length - 1, +sessionStorage.getItem(cle) || 0); } catch (e) {} // reprend où on s'est arrêté

  const montrer = (n) => {
    ici = Math.max(0, Math.min(pas.length - 1, n));
    const [i, etape] = pas[ici];
    ecrans.forEach((ecran, j) => ecran.classList.toggle('vu', j === i));
    ecrans[i].querySelectorAll('[data-e]').forEach((el) => el.classList.toggle('ok', +el.dataset.e <= etape));
    document.getElementById('ou').textContent = (i + 1) + ' / ' + ecrans.length;
    try { sessionStorage.setItem(cle, ici); } catch (e) {}
    document.dispatchEvent(new CustomEvent('etape', { detail: { ecran: ecrans[i], etape } })); // pour les animations (js/ballon.js)
  };
  const ajuster = () => {
    const z = Math.min(innerWidth / 1280, innerHeight / 720);
    scene.style.transform = `scale(${z}) translate(-50%,-50%)`;
  };
  const avancer = (d) => { if (noir.hidden) montrer(ici + d); else noir.hidden = true; };
  const quitter = () => {
    if (boite.hidden) return;
    boite.hidden = noir.hidden = true;
    document.body.style.overflow = '';
    if (document.fullscreenElement) document.exitFullscreen();
    bouton.focus();
  };
  bouton.addEventListener('click', async () => {
    if (ici === pas.length - 1) ici = 0; // séance finie : on repart du début
    boite.hidden = false;
    document.body.style.overflow = 'hidden';
    montrer(ici);
    ajuster();
    boite.focus();
    try { await document.documentElement.requestFullscreen(); } catch (e) {} // refusé : la séance remplit la fenêtre
  });
  boite.addEventListener('click', () => avancer(1));
  addEventListener('resize', ajuster);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) quitter(); });
  addEventListener('keydown', (e) => {
    if (boite.hidden || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('.minuteur')) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) avancer(1);
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) avancer(-1);
    else if (['b', 'B', '.'].includes(e.key)) noir.hidden = !noir.hidden;
    else if (e.key === 'Escape') quitter();
    else return;
    e.preventDefault();
  });
}
