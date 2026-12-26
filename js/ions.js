const $ = (id) => document.getElementById(id);
const FLACONS = [
  { ion: 'Ion cuivre II', couleur: '#1f5fd0', nom: 'bleu' },
  { ion: 'Ion fer III', couleur: '#b4501c', nom: 'rouille' },
  { ion: 'Ion fer II', couleur: '#6d9450', nom: 'vert' },
];
const flacons = [...document.querySelectorAll('[data-flacon]')];
const ions = [...$('ions').children];
let numero = 0, soude = false, reponse = '';

function afficher() {
  const f = FLACONS[numero];
  flacons.forEach((b, i) => b.setAttribute('aria-pressed', i === numero));
  ions.forEach((b) => b.setAttribute('aria-pressed', b.textContent === reponse));
  $('precipite').setAttribute('visibility', soude ? 'visible' : 'hidden');
  $('precipite').setAttribute('fill', f.couleur);
  $('t0').textContent = 'solution ' + (numero + 1);
  $('t1').textContent = soude ? 'précipité' : 'pas de soude';
  $('t2').textContent = soude ? f.nom : 'pour l’instant';
  $('tube').setAttribute('aria-label', 'Tube avec la solution ' + (numero + 1) + (soude ? ', précipité ' + f.nom : ', sans soude'));
  $('message').textContent = !reponse ? '' : !soude ? 'Ajouter d’abord la soude et observer.'
    : reponse === f.ion ? '✓ Juste' : '✗ À revoir : comparer la couleur avec le cours.';
}
flacons.forEach((b, i) => b.addEventListener('click', () => { numero = i; soude = false; reponse = ''; afficher(); }));
$('soude').addEventListener('click', () => { soude = true; afficher(); });
ions.forEach((b) => b.addEventListener('click', () => { reponse = b.textContent; afficher(); }));
afficher();
