// Associer chaque pictogramme de danger à sa signification, puis à ses mesures de protection.
// Les textes viennent du tableau de la correction : pour les changer, modifier seulement ce tableau (seances/securite.html).
(function () {
  const zone = document.getElementById('association');
  const lignes = [...document.querySelectorAll('#tableau-dangers tbody tr')].map((tr) => ({
    id: tr.dataset.id, img: tr.cells[0].querySelector('img'), textes: [tr.cells[1].innerHTML, tr.cells[2].innerHTML],
  }));
  const ETAPES = [
    { titre: 'Étape 1 : la signification', consigne: 'Choisir un pictogramme, puis cliquer sur sa signification (ou le faire glisser dessus).' },
    { titre: 'Étape 2 : les mesures de protection', consigne: 'Choisir un pictogramme, puis cliquer sur ses mesures de protection (ou le faire glisser dessus).' },
  ];
  const melanger = (t) => {
    const m = [...t];
    for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; }
    return m;
  };
  let etape, choisi, places, verifie, pictos, cartes, message;

  function commencer(n) {
    etape = n; choisi = null; places = {}; verifie = false; message = '';
    pictos = melanger(lignes); cartes = melanger(lignes);
    dessiner();
  }
  function image(ligne, avecNom) {
    const i = ligne.img.cloneNode();
    if (!avecNom) i.alt = '';
    i.draggable = false;
    return i;
  }
  function poser(idPicto, idCarte) {
    if (verifie && places[idCarte] === idCarte) return; // déjà vérifiée et juste
    if (!idPicto) {
      if (places[idCarte]) { choisi = places[idCarte]; delete places[idCarte]; message = ''; } // reprendre le pictogramme
      else message = 'Choisir d’abord un pictogramme.';
    } else {
      for (const c in places) if (places[c] === idPicto) delete places[c];
      places[idCarte] = idPicto; choisi = null; message = '';
    }
    verifie = false;
    justes();
    dessiner('[data-carte="' + idCarte + '"]');
  }
  // Une carte déjà reconnue juste reste en place.
  const fixes = new Set();
  function justes() { for (const c of fixes) places[c] = c; }

  function verifier() {
    verifie = true;
    lignes.forEach((l) => { if (places[l.id] === l.id) fixes.add(l.id); });
    const n = fixes.size, vides = lignes.filter((l) => !places[l.id]).length;
    message = n === lignes.length ? (etape === 0 ? 'Bravo, tout est juste. Passer à l’étape 2.' : 'Bravo, les neuf pictogrammes sont reconnus. Recopier ou coller le tableau.')
      : n + ' sur 9 : ' + (vides ? 'compléter les cartes vides et ' : '') + 'corriger les cartes « À revoir ».';
    if (n < lignes.length && Object.keys(places).length === n) message = n + ' sur 9 : compléter les cartes vides.';
    dessiner('.asso-verifier');
  }
  function dessiner(focus) {
    const E = ETAPES[etape], fini = fixes.size === lignes.length;
    zone.innerHTML = '<h3>' + E.titre + '</h3><p>' + E.consigne + '</p><div class="asso-pictos"></div><div class="asso-cartes' + (etape ? ' textes' : '') + '"></div>' +
      '<div class="asso-actions"><button type="button" class="bouton asso-verifier">Vérifier</button><button type="button" class="bouton second asso-recommencer">Recommencer</button><p role="status"></p></div>';
    const barre = zone.querySelector('.asso-pictos'), grille = zone.querySelector('.asso-cartes');
    pictos.forEach((l) => {
      const b = document.createElement('button'), place = Object.values(places).includes(l.id);
      b.type = 'button'; b.dataset.picto = l.id; b.draggable = !fixes.has(l.id); b.disabled = fixes.has(l.id);
      b.classList.toggle('place', place);
      b.setAttribute('aria-pressed', choisi === l.id);
      b.append(image(l, true));
      b.addEventListener('click', () => { choisi = choisi === l.id ? null : l.id; message = ''; dessiner('[data-picto="' + l.id + '"]'); });
      b.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move'; });
      barre.append(b);
    });
    cartes.forEach((l) => {
      const b = document.createElement('button'), boite = document.createElement('span'), texte = document.createElement('span');
      const pose = lignes.find((x) => x.id === places[l.id]), juste = fixes.has(l.id);
      b.type = 'button'; b.dataset.carte = l.id; b.disabled = juste;
      b.classList.toggle('juste', juste);
      boite.className = 'asso-case';
      if (pose) boite.append(image(pose, true)); else boite.textContent = '?';
      if (juste) boite.append('✓ Juste'); else if (verifie && pose) boite.append('✗ À revoir');
      texte.innerHTML = l.textes[etape];
      b.append(boite, texte);
      b.addEventListener('click', () => poser(choisi, l.id));
      b.addEventListener('dragover', (e) => { e.preventDefault(); b.classList.add('survol'); });
      b.addEventListener('dragleave', () => b.classList.remove('survol'));
      b.addEventListener('drop', (e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (lignes.some((x) => x.id === id)) poser(id, l.id); });
      grille.append(b);
    });
    const bouton = zone.querySelector('.asso-verifier');
    if (fini) {
      bouton.textContent = etape === 0 ? 'Étape 2' : 'Voir le tableau complet';
      bouton.addEventListener('click', () => {
        if (etape === 0) { fixes.clear(); commencer(1); zone.scrollIntoView(); return; }
        const d = document.getElementById('tableau-dangers').closest('details');
        d.open = true; d.scrollIntoView();
      });
    } else bouton.addEventListener('click', verifier);
    zone.querySelector('.asso-recommencer').addEventListener('click', () => { fixes.clear(); commencer(0); });
    zone.querySelector('[role=status]').textContent = message;
    if (focus) zone.querySelector(focus)?.focus({ preventScroll: true });
  }
  commencer(0);
})();
