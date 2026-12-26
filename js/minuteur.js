// Bouton « Minuteur » dans le bandeau : ouvre une petite fenêtre avec un minuteur ou l'heure.
// Elle flotte par-dessus la page et se déplace en la tirant à la souris (ou au doigt, ou avec les flèches du clavier).
// Le temps continue quand on change de page dans le même onglet.
// Pour l'avoir sur une page, après adresse.js : <script src="../js/minuteur.js"></script>
{
  const MAX = 4 * 3600;
  const TAILLES = [40, 60, 88, 124, 170]; // hauteur des chiffres, en pixels
  // fin : heure d'arrivée quand le minuteur tourne ; reste : secondes restantes quand il est arrêté ; x et y : de 0 à 1
  const etat = { ouvert: false, mode: 'minuteur', duree: 600, reste: 600, fin: 0, taille: 1, son: false, x: .92, y: .16 };
  try { Object.assign(etat, JSON.parse(sessionStorage.getItem('minuteur'))); } catch (e) {}
  const garder = () => { try { sessionStorage.setItem('minuteur', JSON.stringify(etat)); } catch (e) {} };

  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'adresse-bouton minuteur-bouton';
  bouton.textContent = 'Minuteur';
  bouton.setAttribute('aria-controls', 'minuteur');
  const voisin = document.querySelector('.haut .adresse-bouton');
  if (voisin) voisin.after(bouton);
  else document.querySelector('.haut').append(bouton);

  const boite = document.createElement('section');
  boite.id = 'minuteur';
  boite.className = 'minuteur';
  boite.tabIndex = 0;
  boite.setAttribute('aria-label', 'Minuteur et heure, à déplacer avec la souris ou les flèches du clavier');
  boite.innerHTML = `<div class="minuteur-haut">
<button type="button" data-mode="minuteur">Minuteur</button><button type="button" data-mode="heure">Heure</button>
<button type="button" data-action="petit" aria-label="Réduire la taille">A−</button><button type="button" data-action="grand" aria-label="Agrandir">A+</button>
<button type="button" data-action="fermer" aria-label="Fermer">×</button></div>
<div class="minuteur-temps" role="timer"></div>
<p class="minuteur-fin" role="status"></p>
<div class="minuteur-ligne" data-pour="minuteur"><button type="button" data-action="moins">− 1 min</button><button type="button" class="principal" data-action="lancer"></button><button type="button" data-action="plus">+ 1 min</button></div>
<div class="minuteur-ligne" data-pour="arret">${[5, 10, 15, 20, 30].map((m) => `<button type="button" data-minutes="${m}">${m} min</button>`).join('')}</div>
<div class="minuteur-ligne" data-pour="arret"><button type="button" data-action="recommencer">Recommencer</button><button type="button" data-action="son"></button></div>`;
  document.body.append(boite);
  const trouver = (s) => boite.querySelector(s);
  const temps = trouver('.minuteur-temps');
  const fini = trouver('.minuteur-fin');

  const reste = () => (etat.fin ? Math.max(0, Math.ceil((etat.fin - Date.now()) / 1000)) : etat.reste);
  const deux = (n) => String(n).padStart(2, '0');
  const ecrire = (s) => (s >= 3600 ? Math.floor(s / 3600) + ':' + deux(Math.floor(s / 60) % 60) : deux(Math.floor(s / 60))) + ':' + deux(s % 60);

  // La position est une fraction de la place libre : la fenêtre reste toujours entière à l'écran.
  const libre = () => [Math.max(0, document.documentElement.clientWidth - boite.offsetWidth), Math.max(0, innerHeight - boite.offsetHeight)];
  const placer = () => {
    const [l, h] = libre();
    boite.style.left = etat.x * l + 'px';
    boite.style.top = etat.y * h + 'px';
  };
  const deplacer = (gauche, haut) => {
    const [l, h] = libre();
    etat.x = l ? Math.min(1, Math.max(0, gauche / l)) : 0;
    etat.y = h ? Math.min(1, Math.max(0, haut / h)) : 0;
    placer();
  };

  let audio;
  const preparerSon = () => {
    if (!etat.son) return;
    try { audio ||= new AudioContext(); audio.resume(); } catch (e) {}
  };
  const sonner = () => {
    if (!etat.son || !audio) return;
    [0, .4, .8].forEach((d) => {
      const note = audio.createOscillator();
      const volume = audio.createGain();
      const t = audio.currentTime + d;
      note.frequency.value = 880;
      volume.gain.setValueAtTime(.25, t);
      volume.gain.exponentialRampToValueAtTime(.001, t + .3);
      note.connect(volume).connect(audio.destination);
      note.start(t);
      note.stop(t + .3);
    });
  };

  const chiffres = () => {
    if (etat.fin && reste() === 0) { // fin du temps, même si l'heure est affichée
      etat.fin = etat.reste = 0;
      sonner();
      garder();
      afficher();
      return;
    }
    const maintenant = new Date();
    const texte = etat.mode === 'heure' ? deux(maintenant.getHours()) + ':' + deux(maintenant.getMinutes()) : ecrire(reste());
    if (temps.textContent !== texte) temps.textContent = texte;
  };
  function afficher() {
    const minuteur = etat.mode === 'minuteur';
    const tourne = etat.fin > 0;
    const ecoule = !tourne && etat.reste === 0;
    boite.hidden = !etat.ouvert;
    bouton.setAttribute('aria-expanded', etat.ouvert);
    boite.style.setProperty('--chiffres', TAILLES[etat.taille] + 'px');
    boite.classList.toggle('ecoule', ecoule);
    fini.textContent = ecoule ? 'Temps écoulé' : '';
    boite.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === etat.mode));
    boite.querySelectorAll('[data-pour]').forEach((l) => { l.hidden = !minuteur || (l.dataset.pour === 'arret' && tourne); });
    boite.querySelectorAll('[data-minutes]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.minutes * 60 === etat.duree));
    trouver('[data-action=petit]').disabled = etat.taille === 0;
    trouver('[data-action=grand]').disabled = etat.taille === TAILLES.length - 1;
    trouver('[data-action=lancer]').textContent = tourne ? 'Pause' : ecoule || etat.reste === etat.duree ? 'Démarrer' : 'Reprendre';
    trouver('[data-action=recommencer]').disabled = etat.reste === etat.duree;
    trouver('[data-action=son]').textContent = etat.son ? 'Son : oui' : 'Son : non';
    trouver('[data-action=son]').setAttribute('aria-pressed', etat.son);
    chiffres();
    placer();
  }

  const ajouter = (s) => {
    if (etat.fin) {
      const r = reste() + s;
      if (r > 0 && r <= MAX) etat.fin += s * 1000;
    } else {
      const neuf = etat.reste === etat.duree;
      etat.reste = Math.min(MAX, Math.max(etat.reste ? 1 : 0, etat.reste + s));
      if (neuf) etat.reste = etat.duree = Math.max(60, etat.reste);
    }
  };
  const actions = {
    fermer() { etat.ouvert = false; bouton.focus(); },
    petit() { etat.taille = Math.max(0, etat.taille - 1); },
    grand() { etat.taille = Math.min(TAILLES.length - 1, etat.taille + 1); },
    moins() { ajouter(-60); },
    plus() { ajouter(60); },
    lancer() {
      if (etat.fin) { etat.reste = reste(); etat.fin = 0; return; }
      etat.reste ||= etat.duree;
      etat.fin = Date.now() + etat.reste * 1000;
      preparerSon();
    },
    recommencer() { etat.reste = etat.duree; },
    son() { etat.son = !etat.son; preparerSon(); sonner(); }, // le son est joué une fois, pour l'entendre
  };
  boite.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mode) etat.mode = b.dataset.mode;
    else if (b.dataset.minutes) etat.duree = etat.reste = b.dataset.minutes * 60;
    else actions[b.dataset.action]();
    afficher();
    garder();
  });
  bouton.addEventListener('click', () => { etat.ouvert = !etat.ouvert; afficher(); garder(); });

  // Déplacement : attraper la fenêtre n'importe où, sauf sur un bouton.
  let prise = null;
  boite.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return;
    prise = [e.clientX - boite.offsetLeft, e.clientY - boite.offsetTop];
    boite.setPointerCapture(e.pointerId); // la souris reste suivie, même au-dessus de la calculatrice
    boite.classList.add('prise');
  });
  boite.addEventListener('pointermove', (e) => { if (prise) deplacer(e.clientX - prise[0], e.clientY - prise[1]); });
  const lacher = () => { if (prise) { prise = null; boite.classList.remove('prise'); garder(); } };
  boite.addEventListener('pointerup', lacher);
  boite.addEventListener('pointercancel', lacher);
  boite.addEventListener('keydown', (e) => {
    const pas = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!pas || e.target !== boite) return;
    e.preventDefault();
    deplacer(boite.offsetLeft + pas[0], boite.offsetTop + pas[1]);
    garder();
  });
  addEventListener('resize', placer);
  document.fonts?.ready.then(placer);

  afficher();
  setInterval(chiffres, 200);
}
