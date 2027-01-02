// Cases à remplir et à vérifier. Dans un bloc class="verif" :
//   <input class="case" data-ok="-3" aria-label="b">   nombre attendu ; data-tol : écart accepté (0,1 au départ)
//   <select class="case" data-ok="haut">…</select>     choix attendu
//   <div class="solution">…</div>                       affichée si tout est juste, ou à la demande après deux essais
// Le bouton « Correction » met ✓ ou ✗ à côté de chaque case, et signale une erreur de signe.
{
  const lire = (t) => {
    t = t.trim().replace(/\s/g, '').replace(/[−–—]/g, '-').replace(',', '.');
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  };
  const ecrire = (n) => String(n).replace('.', ',').replace('-', '−');
  const juger = (el) => {
    const v = el.value, ok = el.dataset.ok;
    if (!v.trim()) return ['vide', 'à compléter'];
    if (el.tagName === 'SELECT') return v === ok ? ['juste', ''] : ['faux', ''];
    const n = lire(v), attendu = Number(ok), tol = el.dataset.tol === undefined ? 0.1 : Number(el.dataset.tol);
    if (Number.isNaN(n)) return ['faux', 'écrire un nombre'];
    if (Math.abs(n - attendu) < 1e-9) return ['juste', ''];
    if (Math.abs(n - attendu) <= tol + 1e-9) return ['juste', `valeur exacte : ${ecrire(attendu)}`];
    if (attendu && Math.abs(n + attendu) <= tol + 1e-9) return ['signe', 'Le nombre est bon, mais attention au signe !'];
    return ['faux', ''];
  };
  document.querySelectorAll('.verif').forEach((bloc) => {
    const cases = [...bloc.querySelectorAll('.case')], solution = bloc.querySelector('.solution');
    let essais = 0;
    const avis = cases.map((el) => {
      const s = document.createElement('span');
      s.className = 'avis';
      el.after(s);
      const effacer = () => { s.textContent = ''; s.className = 'avis'; el.removeAttribute('aria-invalid'); };
      el.addEventListener('input', effacer);
      if (el.tagName === 'INPUT') {
        el.type = 'text'; el.inputMode = 'text'; el.autocomplete = 'off';
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter') corriger(); });
      }
      return s;
    });
    const bas = document.createElement('div');
    bas.className = 'verif-bas';
    bas.innerHTML = '<button type="button" class="corriger">Correction</button><span class="bilan-verif" role="status"></span><button type="button" class="voir" hidden>Voir la solution</button>';
    if (solution) { solution.before(bas); solution.hidden = true; } else bloc.append(bas);
    const [bouton, voir] = bas.querySelectorAll('button'), bilan = bas.querySelector('.bilan-verif');
    const montrer = () => { solution.hidden = false; voir.hidden = true; };
    function corriger() {
      const r = cases.map(juger);
      r.forEach(([etat, texte], k) => {
        avis[k].className = 'avis ' + etat;
        avis[k].textContent = (etat === 'juste' ? '✓' : etat === 'vide' ? '' : '✗') + (texte ? ' ' + texte : '');
        cases[k].setAttribute('aria-invalid', etat !== 'juste');
      });
      const justes = r.filter(([e]) => e === 'juste').length;
      if (justes === cases.length) {
        bilan.textContent = 'Tout est juste. Recopier sur la feuille.';
        if (solution) montrer();
        return;
      }
      if (r.every(([e]) => e !== 'vide')) essais++;
      bilan.textContent = `${justes} juste${justes > 1 ? 's' : ''} sur ${cases.length}. Corriger, puis recommencer.`;
      if (essais >= 2 && solution && solution.hidden) voir.hidden = false;
    }
    bouton.addEventListener('click', corriger);
    voir.addEventListener('click', montrer);
  });
}
