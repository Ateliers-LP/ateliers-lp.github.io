const $ = (id) => document.getElementById(id);
const nombre = (texte) => Number(texte.replace(/[\s€]/g, '').replace(',', '.') || NaN);
const REMISE = 36, PRIX = 204;

function effacer() {
  $('m1').textContent = $('m2').textContent = $('message').textContent = '';
  $('part-remise').textContent = '?';
  $('part-prix').textContent = 'prix après remise';
}
function avis(champ, juste) {
  return juste ? '✓ Juste' : champ.value.trim() === '' ? 'À compléter' : '✗ À revoir';
}
$('remise').addEventListener('input', effacer);
$('remise').addEventListener('submit', (e) => {
  e.preventDefault();
  const juste1 = nombre($('r1').value) === REMISE, juste2 = nombre($('r2').value) === PRIX;
  $('m1').textContent = avis($('r1'), juste1);
  $('m2').textContent = avis($('r2'), juste2);
  if (juste1) $('part-remise').textContent = '36,00 €';
  if (juste1 && juste2) $('part-prix').textContent = '204,00 €';
  $('message').textContent = !juste1 ? 'Pour prendre 15 % de 240, calculer 240 × 15 ÷ 100.'
    : !juste2 ? 'La remise est juste. L’enlever maintenant du prix de départ.'
    : 'Bravo : 240 × 0,15 = 36,00 €, puis 240,00 − 36,00 = 204,00 €.';
});
