// Annoter un PDF : outil du professeur (outils/annoter-pdf.html, sans lien dans les menus des élèves).
// Rien n'est envoyé ni gardé : le PDF et les annotations restent en mémoire, jusqu'à la fermeture de la page.
// pdf.js affiche les pages, pdf-lib écrit les annotations dans une copie du PDF, perfect-freehand arrondit les traits.
// Une annotation est un objet jamais modifié (on le remplace), en points de la page affichée, origine en haut à gauche :
//   { type:'trait', outil, couleur, taille, points:[[x, y, pression]] }  ou  { type:'texte', x, y, couleur, taille, texte }
import * as pdfjs from './pdf/pdf.min.mjs';
import { getStroke } from './pdf/perfect-freehand.mjs';

const dossier = new URL('./pdf/', import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = dossier + 'pdf.worker.min.mjs';
const OPTIONS = { cMapUrl: dossier + 'cmaps/', cMapPacked: true, standardFontDataUrl: dossier + 'standard_fonts/', wasmUrl: dossier + 'wasm/', iccUrl: dossier + 'iccs/' };

const $ = (id) => document.getElementById(id);
const zone = $('zone');
const iPad = /iPad|iPhone/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const PIXELS_MAX = 12e6; // au-delà, l'iPad refuse de dessiner
const INTERLIGNE = 1.35;

const REGLAGES = {
  stylo: { couleurs: [['noir', '#111111'], ['bleu', '#1546c0'], ['rouge', '#c00000'], ['vert', '#2b7a1f']], tailles: [1.5, 2.6, 5] },
  surligneur: { couleurs: [['jaune', '#ffe600'], ['vert', '#7dee6b'], ['rose', '#ff9ed2'], ['bleu', '#8fd6ff']], tailles: [9, 15, 24] },
  texte: { couleurs: [['noir', '#111111'], ['bleu', '#1546c0'], ['rouge', '#c00000'], ['vert', '#2b7a1f']], tailles: [11, 15, 20, 28] },
};
const choix = { stylo: { couleur: '#1546c0', taille: 2.6 }, surligneur: { couleur: '#ffe600', taille: 15 }, texte: { couleur: '#1546c0', taille: 15 } };

let outil = 'stylo';
let octets = null;      // le PDF d'origine
let doc = null;
let pages = [];         // { page, l, h, div, fond, calque, notes, rendu }
let echelle = 1;
let mode = 'largeur';   // largeur, page ou libre
let faits = [], defaits = [];
let version = 0, versionGardee = 0;
let saisie = null;
let doigtEcrit = false;

/* ---------- Messages ---------- */
let minuterie;
function dire(texte, duree = 5000) {
  $('message').textContent = texte;
  clearTimeout(minuterie);
  if (texte && duree) minuterie = setTimeout(() => { $('message').textContent = ''; }, duree);
}

/* ---------- Ouvrir ---------- */
async function ouvrir(fichier) {
  if (!fichier) return;
  valider();
  if (version !== versionGardee && !(await confirmer())) return;
  dire('Ouverture du PDF…', 0);
  try {
    const lus = new Uint8Array(await fichier.arrayBuffer());
    const nouveau = await pdfjs.getDocument({ data: lus.slice(), ...OPTIONS }).promise;
    const liste = [];
    for (let i = 1; i <= nouveau.numPages; i++) {
      const page = await nouveau.getPage(i);
      const vue = page.getViewport({ scale: 1 });
      liste.push({ page, vue, l: vue.width, h: vue.height, notes: [], rendu: 0 });
    }
    doc?.loadingTask.destroy();
    doc = nouveau; octets = lus; pages = liste;
  } catch (e) {
    dire(e.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe : impossible de l’ouvrir ici.' : 'Impossible d’ouvrir ce fichier. Vérifier que c’est bien un PDF.', 8000);
    return;
  }
  faits = []; defaits = []; version = versionGardee = 0; mode = 'largeur';
  const bloc = document.createElement('div');
  bloc.id = 'pages';
  for (const p of pages) {
    p.div = document.createElement('div');
    p.div.className = 'page';
    bloc.append(p.div);
  }
  zone.replaceChildren(bloc);
  $('accueil').hidden = true; zone.hidden = false;
  if ($('deplier').hidden) $('barre').hidden = false;
  zone.scrollTo(0, 0);
  ajuster();
  actualiser();
  dire('');
}
function confirmer() {
  return new Promise((fin) => {
    const d = $('d-perdre');
    d.returnValue = 'non';
    d.addEventListener('close', () => fin(d.returnValue === 'oui'), { once: true });
    d.showModal();
  });
}

/* ---------- Affichage des pages ---------- */
function ajuster() {
  if (!pages.length) return;
  const large = zone.clientWidth - 24, haut = zone.clientHeight - 24;
  const l = Math.max(...pages.map((p) => p.l));
  if (mode === 'largeur') zoomer(large / l);
  else if (mode === 'page') zoomer(Math.min(large / l, haut / Math.max(...pages.map((p) => p.h))));
  else zoomer(echelle);
}
// Change l'échelle en gardant immobile le point (cx, cy) de l'écran.
function zoomer(e, cx, cy) {
  const cadre = zone.getBoundingClientRect();
  cx ??= cadre.left + cadre.width / 2; cy ??= cadre.top;
  const repere = pageA(cx, cy);
  const avant = repere?.div.getBoundingClientRect();
  const fx = avant?.width ? (cx - avant.left) / avant.width : 0, fy = avant?.height ? (cy - avant.top) / avant.height : 0;
  echelle = Math.min(8, Math.max(0.15, e));
  for (const p of pages) { p.div.style.width = p.l * echelle + 'px'; p.div.style.height = p.h * echelle + 'px'; }
  if (avant?.width) {
    const apres = repere.div.getBoundingClientRect();
    zone.scrollLeft += apres.left + fx * apres.width - cx;
    zone.scrollTop += apres.top + fy * apres.height - cy;
  }
  saisie?.placer();
  $('zoom').textContent = Math.round(echelle * 75) + ' %'; // 100 % = taille réelle (96 pixels pour 72 points)
  $('mode').textContent = { largeur: 'Largeur', page: 'Page entière', libre: 'Ajuster' }[mode];
  dessinerBientot();
}
// La page sous un point de l'écran, ou la plus proche en hauteur.
function pageA(x, y) {
  let mieux = null, ecart = Infinity;
  for (const p of pages) {
    const r = p.div.getBoundingClientRect();
    const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    if (d < ecart) { ecart = d; mieux = p; }
  }
  return mieux;
}
function pageCourante() {
  const r = zone.getBoundingClientRect();
  return Math.max(0, pages.indexOf(pageA(0, r.top + r.height * 0.4)));
}
function allerA(i) {
  const p = pages[Math.max(0, Math.min(pages.length - 1, i))];
  if (p) zone.scrollTop += p.div.getBoundingClientRect().top - zone.getBoundingClientRect().top - 12;
}

let attente;
function dessinerBientot() { clearTimeout(attente); attente = setTimeout(dessinerVisibles, 120); }
function dessinerVisibles() {
  if (!pages.length) return;
  $('numero').textContent = pageCourante() + 1 + ' / ' + pages.length;
  const z = zone.getBoundingClientRect(), marge = z.height * 0.6;
  for (const p of pages) {
    const r = p.div.getBoundingClientRect();
    if (r.bottom > z.top - marge && r.top < z.bottom + marge) dessinerPage(p);
    else if (p.fond && !(saisie?.p === p)) { // libérer la mémoire des pages éloignées
      p.tache?.cancel();
      for (const c of [p.fond, p.calque, p.fluo]) if (c) { c.width = c.height = 0; c.remove(); }
      p.fond = p.calque = p.fluo = null; p.rendu = 0;
    }
  }
}
function densite(p) {
  const voulu = echelle * Math.min(3, devicePixelRatio || 1);
  return Math.min(voulu, Math.sqrt(PIXELS_MAX / (p.l * p.h)));
}
async function dessinerPage(p) {
  const d = densite(p);
  if (p.rendu === d) return;
  p.rendu = d;
  p.tache?.cancel();
  const neuf = toile(p, d);
  if (!p.fond) { p.fond = neuf; p.calque = toile(p, d); p.div.prepend(p.fond, p.calque); }
  peindreNotes(p);
  const tache = p.page.render({ canvas: neuf, viewport: p.page.getViewport({ scale: d }) });
  p.tache = tache;
  try {
    await tache.promise;
    if (p.tache !== tache || !p.fond) return;
    if (p.fond !== neuf) { const vieux = p.fond; vieux.replaceWith(neuf); vieux.width = vieux.height = 0; p.fond = neuf; }
  } catch (e) {
    if (e.name !== 'RenderingCancelledException') { console.error(e); dire('Une page du PDF ne s’affiche pas correctement.'); }
  }
}
function toile(p, d) {
  const c = document.createElement('canvas');
  c.width = Math.round(p.l * d); c.height = Math.round(p.h * d);
  return c;
}

/* ---------- Dessin des annotations ---------- */
const contours = new WeakMap();
// Contour du trait : liste de points reliés par des courbes, le même à l'écran et dans le PDF.
function contour(n) {
  let c = contours.get(n);
  if (!c) {
    c = getStroke(n.points, { size: n.taille * 1.25, thinning: n.stylet ? 0.55 : 0, smoothing: 0.5, streamline: 0.35, simulatePressure: false, last: true });
    contours.set(n, c);
  }
  return c;
}
function tracer(ctx, n) {
  if (n.type === 'texte') {
    ctx.fillStyle = n.couleur;
    ctx.font = n.taille + 'px Andika';
    ctx.textBaseline = 'alphabetic';
    n.lignes.forEach((l, i) => ctx.fillText(l, n.x, n.y + n.taille * (INTERLIGNE * i + 1.05)));
    return;
  }
  if (n.outil === 'surligneur') {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = n.couleur; ctx.lineWidth = n.taille; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    n.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (n.points.length === 1) ctx.lineTo(n.points[0][0] + 0.01, n.points[0][1]);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const c = contour(n);
  if (!c.length) return;
  ctx.fillStyle = n.couleur;
  ctx.beginPath();
  milieux(c, (x, y) => ctx.moveTo(x, y), (a, b, x, y) => ctx.quadraticCurveTo(a, b, x, y));
  ctx.closePath();
  ctx.fill();
}
function milieux(c, depart, courbe) {
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  depart(...m(c[c.length - 1], c[0]));
  c.forEach((q, i) => courbe(q[0], q[1], ...m(q, c[(i + 1) % c.length])));
}
// Le surligneur se mélange à la page (l'imprimé reste lisible) : il a son propre calque, sous les traits et les textes.
const fluo = (n) => n.outil === 'surligneur';
const ordre = (notes) => [...notes.filter(fluo), ...notes.filter((n) => !fluo(n))];
function peindreNotes(p) {
  if (!p.calque) return;
  if (!p.fluo && p.notes.some(fluo)) {
    p.fluo = document.createElement('canvas');
    p.fluo.className = 'fluo';
    p.calque.before(p.fluo);
  }
  for (const c of [p.fluo, p.calque]) {
    if (!c) continue;
    const l = Math.round(p.l * p.rendu), h = Math.round(p.h * p.rendu);
    if (c.width !== l || c.height !== h) { c.width = l; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, l, h);
    ctx.setTransform(p.rendu, 0, 0, p.rendu, 0, 0);
    for (const n of p.notes) if (n !== saisie?.ancien && fluo(n) === (c === p.fluo)) tracer(ctx, n);
  }
}

const mesure = document.createElement('canvas').getContext('2d');
function couper(texte, taille, largeur) {
  mesure.font = taille + 'px Andika';
  const trop = (t) => mesure.measureText(t).width > largeur;
  const lignes = [];
  for (const par of texte.split('\n')) {
    let ligne = '';
    for (const mot of par.split(/(?<= )/)) {
      if (ligne && trop((ligne + mot).trimEnd())) { lignes.push(ligne.trimEnd()); ligne = ''; }
      ligne += mot;
      while (ligne.length > 1 && trop(ligne.trimEnd())) { // mot plus long que la ligne
        let k = ligne.length - 1;
        while (k > 1 && trop(ligne.slice(0, k))) k--;
        lignes.push(ligne.slice(0, k)); ligne = ligne.slice(k);
      }
    }
    lignes.push(ligne.trimEnd());
  }
  return lignes;
}
function largeurTexte(n) {
  mesure.font = n.taille + 'px Andika';
  return Math.max(n.taille, ...n.lignes.map((l) => mesure.measureText(l).width));
}

/* ---------- Annuler, rétablir ---------- */
function changer(p, notes) {
  faits.push({ p, avant: p.notes, apres: notes });
  defaits = [];
  p.notes = notes; version++;
  peindreNotes(p); actualiser();
}
function remonter(de, vers, cle) {
  valider();
  const c = de.pop();
  if (!c) return;
  vers.push(c);
  c.p.notes = c[cle]; version++;
  peindreNotes(c.p); actualiser();
  const r = c.p.div.getBoundingClientRect(), z = zone.getBoundingClientRect();
  if (r.bottom < z.top || r.top > z.bottom) allerA(pages.indexOf(c.p));
}
const annuler = () => remonter(faits, defaits, 'avant');
const retablir = () => remonter(defaits, faits, 'apres');

/* ---------- Écrire au clavier ---------- */
function ecrire(p, x, y, ancien) {
  valider();
  const n = ancien ? { ...ancien } : { type: 'texte', x, y, ...choix.texte, texte: '' };
  if (ancien) Object.assign(choix.texte, { couleur: n.couleur, taille: n.taille });
  const boite = document.createElement('div');
  boite.className = 'saisie';
  boite.innerHTML = '<div><button type="button" class="bouger" title="Déplacer le texte" aria-label="Déplacer le texte">✥</button><button type="button" class="oter" title="Supprimer le texte" aria-label="Supprimer le texte">✕</button></div><textarea rows="1" spellcheck="true" aria-label="Texte à écrire sur la page"></textarea>';
  const t = boite.querySelector('textarea');
  t.value = n.texte;
  const placer = () => {
    n.x = Math.min(Math.max(0, n.x), p.l - n.taille); n.y = Math.min(Math.max(0, n.y), p.h - n.taille);
    boite.style.left = n.x * echelle + 'px'; boite.style.top = n.y * echelle + 'px';
    boite.classList.toggle('bas', n.y * echelle < 52);
    t.style.fontSize = n.taille * echelle + 'px'; t.style.color = n.couleur;
    t.style.width = (p.l - n.x) * echelle + 'px';
    t.style.height = '0'; t.style.height = t.scrollHeight + 'px';
  };
  saisie = { p, n, ancien, boite, t, placer };
  p.div.append(boite);
  placer(); peindreNotes(p); actualiser();
  t.focus({ preventScroll: true });
  montrerSaisie();
  t.addEventListener('input', () => { placer(); montrerSaisie(); });
  t.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); valider(); } });
  boite.querySelector('.oter').addEventListener('click', () => { t.value = ''; valider(); });
  const poignee = boite.querySelector('.bouger');
  poignee.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    poignee.setPointerCapture(e.pointerId);
    const d = { x: e.clientX, y: e.clientY, nx: n.x, ny: n.y };
    const suivre = (f) => { n.x = d.nx + (f.clientX - d.x) / echelle; n.y = d.ny + (f.clientY - d.y) / echelle; placer(); };
    poignee.addEventListener('pointermove', suivre);
    poignee.addEventListener('lostpointercapture', () => { poignee.removeEventListener('pointermove', suivre); t.focus({ preventScroll: true }); }, { once: true });
  });
}
function montrerSaisie() {
  if (!saisie) return;
  const r = saisie.boite.getBoundingClientRect(), z = zone.getBoundingClientRect();
  if (r.bottom > z.bottom - 12) zone.scrollTop += r.bottom - z.bottom + 24;
}
function valider() {
  if (!saisie) return;
  const { p, n, ancien, boite, t } = saisie;
  saisie = null;
  boite.remove();
  n.texte = t.value.trimEnd();
  n.lignes = couper(n.texte, n.taille, p.l - n.x);
  const reste = p.notes.filter((m) => m !== ancien);
  if (!n.texte.trim()) { if (ancien) changer(p, reste); }
  else if (!ancien) changer(p, [...reste, n]);
  else if (['x', 'y', 'taille', 'couleur', 'texte'].some((k) => n[k] !== ancien[k])) changer(p, p.notes.map((m) => (m === ancien ? n : m)));
  peindreNotes(p); actualiser();
}
const texteSous = (p, x, y) => p.notes.findLast((n) => n.type === 'texte' && x > n.x - 5 && x < n.x + largeurTexte(n) + 5 && y > n.y - 3 && y < n.y + n.lignes.length * n.taille * INTERLIGNE + 3);

/* ---------- Gomme ---------- */
function distance(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
function gommer(p, x, y) {
  const rayon = 7 / Math.max(0.6, echelle);
  const reste = p.notes.filter((n) => {
    if (n.type === 'texte') return n !== texteSous(p, x, y);
    return !n.points.some((q, i) => distance(x, y, n.points[Math.max(0, i - 1)], q) < rayon + n.taille / 2);
  });
  if (reste.length !== p.notes.length) { p.notes = reste; peindreNotes(p); }
}

/* ---------- Stylet, souris, doigts ---------- */
const doigts = new Map();
let geste = null;     // trait ou gomme en cours
let glisse = false;   // le doigt vient de déplacer la page : pas de texte à créer
let elan = null, vitesse = { x: 0, y: 0, t: 0 };
const vif = document.createElement('canvas');
vif.className = 'vif';

const position = (p, e) => {
  const r = p.div.getBoundingClientRect();
  return [(e.clientX - r.left) / echelle, (e.clientY - r.top) / echelle];
};
function commencer(e, o) {
  const p = pages.find((q) => q.div.contains(e.target));
  if (!p) return;
  const [x, y] = position(p, e);
  geste = { id: e.pointerId, p, o, avant: p.notes };
  if (o === 'gomme') return gommer(p, x, y);
  const stylet = e.pointerType === 'pen';
  geste.n = { type: 'trait', outil: o, ...choix[o], stylet, points: [[x, y, stylet ? e.pressure || 0.5 : 0.5]] };
  geste.d = densite(p);
  vif.width = Math.round(p.l * geste.d); vif.height = Math.round(p.h * geste.d);
  vif.style.mixBlendMode = o === 'surligneur' ? 'multiply' : '';
  p.div.append(vif);
  peindreVif();
}
let image = 0;
function peindreVif() {
  image = 0;
  if (!geste?.n) return;
  const ctx = vif.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, vif.width, vif.height);
  ctx.setTransform(geste.d, 0, 0, geste.d, 0, 0);
  contours.delete(geste.n);
  tracer(ctx, geste.n);
}
function poursuivre(e) {
  const liste = e.getCoalescedEvents?.() || [];
  for (const f of liste.length ? liste : [e]) {
    const [x, y] = position(geste.p, f);
    if (geste.o === 'gomme') { gommer(geste.p, x, y); continue; }
    const dernier = geste.n.points.at(-1);
    if (Math.hypot(x - dernier[0], y - dernier[1]) * echelle < 0.7) continue;
    geste.n.points.push([x, y, geste.n.stylet ? f.pressure || 0.5 : 0.5]);
  }
  if (geste.n && !image) image = requestAnimationFrame(peindreVif);
}
function terminer(garder) {
  const g = geste;
  geste = null;
  if (!g) return;
  if (g.o === 'gomme') {
    const apres = g.p.notes;
    g.p.notes = g.avant;
    if (garder && apres !== g.avant) changer(g.p, apres); else peindreNotes(g.p);
    return;
  }
  contours.delete(g.n);
  if (garder) changer(g.p, [...g.p.notes, g.n]);
  vif.remove(); vif.width = vif.height = 0;
}

zone.addEventListener('pointerdown', (e) => {
  if (saisie?.boite.contains(e.target)) return;
  elan = null;
  if (e.pointerType === 'touch') {
    if (geste && geste.type !== 'touch') return; // la paume pendant l'écriture au stylet
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size === 1) { glisse = false; vitesse = { x: 0, y: 0, t: e.timeStamp }; }
    if (doigtEcrit && !['main', 'texte'].includes(outil)) {
      if (doigts.size === 1) { valider(); commencer(e, outil); if (geste) geste.type = 'touch'; } else terminer(false);
    }
    return;
  }
  if (e.button === 1 || (e.button === 0 && outil === 'main')) { // souris ou stylet qui déplace la page
    e.preventDefault();
    doigts.clear(); doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    zone.setPointerCapture(e.pointerId);
    return;
  }
  const boutGomme = e.pointerType === 'pen' && (e.button === 5 || e.buttons & 32);
  if (e.button !== 0 && !boutGomme) return;
  if (e.pointerType === 'pen') { doigts.clear(); if (geste) terminer(false); }
  glisse = false;
  if (outil === 'texte' && !boutGomme) return; // voir « click »
  if (e.offsetX > zone.clientWidth && e.target === zone) return; // barre de défilement
  e.preventDefault();
  valider();
  commencer(e, boutGomme ? 'gomme' : outil);
  if (geste) zone.setPointerCapture(e.pointerId);
});
zone.addEventListener('pointermove', (e) => {
  if (geste?.id === e.pointerId) return poursuivre(e);
  const d = doigts.get(e.pointerId);
  if (!d) return;
  const autre = [...doigts.entries()].find(([id]) => id !== e.pointerId)?.[1];
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!autre && !glisse && Math.hypot(dx, dy) < 6) return;
  if (autre) {
    const a = Math.hypot(d.x - autre.x, d.y - autre.y), b = Math.hypot(e.clientX - autre.x, e.clientY - autre.y);
    if (a > 20 && b > 20) { mode = 'libre'; zoomer(echelle * b / a, (e.clientX + autre.x) / 2, (e.clientY + autre.y) / 2); }
    zone.scrollLeft -= dx / 2; zone.scrollTop -= dy / 2;
  } else {
    zone.scrollLeft -= dx; zone.scrollTop -= dy;
    const dt = Math.max(1, e.timeStamp - vitesse.t);
    vitesse = { x: vitesse.x * 0.6 + 0.4 * dx / dt, y: vitesse.y * 0.6 + 0.4 * dy / dt, t: e.timeStamp };
  }
  glisse = true;
  d.x = e.clientX; d.y = e.clientY;
});
function lever(e) {
  if (geste?.id === e.pointerId) terminer(e.type === 'pointerup' || !!geste.n?.stylet);
  if (!doigts.delete(e.pointerId) || doigts.size || !glisse) return;
  if (e.type !== 'pointerup' || e.timeStamp - vitesse.t > 60) return;
  let avant = performance.now();
  const moi = (elan = {}); // la page continue un peu sur sa lancée
  const glisser = (t) => {
    if (elan !== moi) return;
    const dt = Math.min(40, Math.max(0, t - avant)); avant = t;
    zone.scrollLeft -= vitesse.x * dt; zone.scrollTop -= vitesse.y * dt;
    vitesse.x *= 0.995 ** dt; vitesse.y *= 0.995 ** dt;
    if (Math.hypot(vitesse.x, vitesse.y) > 0.03) requestAnimationFrame(glisser);
  };
  requestAnimationFrame(glisser);
}
zone.addEventListener('pointerup', lever);
zone.addEventListener('pointercancel', lever);
// iPad : sans cela, « Griffonner » retarde ou avale les traits courts du stylet.
for (const type of ['touchstart', 'touchmove']) {
  zone.addEventListener(type, (e) => {
    if (saisie?.boite.contains(e.target)) return;
    if (!['main', 'texte'].includes(outil) && e.cancelable) e.preventDefault();
  }, { passive: false });
}
// Le texte se crée au « click » : c'est ce qui permet à la tablette d'ouvrir son clavier.
zone.addEventListener('click', (e) => {
  if (outil !== 'texte' || glisse || saisie?.boite.contains(e.target)) return;
  const p = pages.find((q) => q.div.contains(e.target));
  if (!p) return valider();
  const [x, y] = position(p, e);
  valider();
  const n = texteSous(p, x, y);
  if (n) ecrire(p, n.x, n.y, n); else ecrire(p, x, y - choix.texte.taille * 0.7);
});
zone.addEventListener('contextmenu', (e) => { if (!saisie?.boite.contains(e.target)) e.preventDefault(); });
zone.addEventListener('scroll', dessinerBientot, { passive: true });
zone.addEventListener('wheel', (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  mode = 'libre';
  zoomer(echelle * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006), e.clientX, e.clientY);
}, { passive: false });
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, (e) => e.preventDefault());

/* ---------- Barre d'outils ---------- */
function actualiser() {
  document.body.dataset.outil = outil;
  for (const b of $('outils').children) b.setAttribute('aria-pressed', b.dataset.o === outil);
  const r = REGLAGES[outil], c = choix[outil];
  $('couleurs').hidden = $('tailles').hidden = !r;
  if (r) {
    $('couleurs').replaceChildren(...r.couleurs.map(([nom, code]) => bouton(nom, c.couleur === code, `<i style="background:${code}"></i>`, () => regler({ couleur: code }))));
    $('tailles').replaceChildren(...r.tailles.map((t, i) => bouton('Taille ' + (i + 1), c.taille === t, outil === 'texte' ? `<em style="font-size:${13 + i * 5}px">A</em>` : `<i style="height:${outil === 'stylo' ? [2, 4, 8][i] : [8, 13, 20][i]}px"></i>`, () => regler({ taille: t }))));
  }
  $('annuler').disabled = !faits.length && !saisie; $('retablir').disabled = !defaits.length;
}
function bouton(nom, actif, dedans, action) {
  const b = document.createElement('button');
  b.type = 'button'; b.title = nom; b.setAttribute('aria-label', nom); b.setAttribute('aria-pressed', actif);
  b.innerHTML = dedans;
  b.addEventListener('click', action);
  return b;
}
function regler(r) {
  Object.assign(choix[outil], r);
  if (saisie) { Object.assign(saisie.n, r); saisie.placer(); saisie.t.focus({ preventScroll: true }); }
  actualiser();
}
function prendre(o) { valider(); outil = o; actualiser(); }
$('outils').addEventListener('click', (e) => { const o = e.target.closest('button')?.dataset.o; if (o) prendre(o); });
$('barre').addEventListener('mousedown', (e) => { if (saisie) e.preventDefault(); }); // garder le curseur dans le texte
$('annuler').onclick = annuler;
$('retablir').onclick = retablir;
$('plus').onclick = () => { mode = 'libre'; zoomer(echelle * 1.25); };
$('moins').onclick = () => { mode = 'libre'; zoomer(echelle / 1.25); };
$('ajuster').onclick = () => { const i = pageCourante(); mode = mode === 'largeur' ? 'page' : 'largeur'; ajuster(); if (mode === 'page') allerA(i); };
$('avant').onclick = () => allerA(pageCourante() - 1);
$('apres').onclick = () => allerA(pageCourante() + 1);
$('doigt').hidden = !navigator.maxTouchPoints;
$('doigt').onclick = () => {
  doigtEcrit = !doigtEcrit;
  $('doigt').setAttribute('aria-pressed', doigtEcrit);
  dire(doigtEcrit ? 'Un doigt écrit, deux doigts déplacent la page.' : 'Le doigt déplace la page.');
};
const replier = (oui) => { $('barre').hidden = oui; $('deplier').hidden = !oui; };
$('replier').onclick = () => { valider(); replier(true); };
$('deplier').onclick = () => replier(false);

// Plein écran. Sur iPad, celui de Safari se ferme dès qu'on trace vers le bas : la page occupe seulement toute la fenêtre.
// Posée sur l'écran d'accueil de l'iPad, la page s'ouvre sans les barres de Safari.
const natif = !iPad && document.documentElement.requestFullscreen;
function plein(oui) {
  document.body.classList.toggle('plein', oui);
  $('plein').setAttribute('aria-pressed', oui);
  if (!oui) replier(false);
}
$('plein').onclick = async () => {
  if (natif) {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); return; } catch (e) {}
  }
  const oui = !document.body.classList.contains('plein');
  plein(oui);
  if (oui && iPad && !navigator.standalone && !matchMedia('(display-mode:standalone)').matches) dire('Pour enlever aussi les barres du navigateur : Partager, puis « Sur l’écran d’accueil », et ouvrir l’outil depuis son icône.', 9000);
};
document.addEventListener('fullscreenchange', () => plein(!!document.fullscreenElement));

let largeurAvant = 0;
new ResizeObserver(() => {
  if (zone.hidden) return;
  if (zone.clientWidth !== largeurAvant || (mode === 'page' && !saisie)) { largeurAvant = zone.clientWidth; ajuster(); } else dessinerBientot();
  montrerSaisie();
}).observe(zone);
// Clavier de la tablette : la page se réduit à ce qui reste visible au-dessus.
window.visualViewport?.addEventListener('resize', () => {
  document.documentElement.style.setProperty('--haut', visualViewport.height + 'px');
  scrollTo(0, 0);
});

addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    if (k === 's' && doc) { e.preventDefault(); demanderNom(); }
    else if (k === 'o') { e.preventDefault(); choisir(); }
    else if (!saisie && (k === 'z' || k === 'y')) { e.preventDefault(); (k === 'y' || e.shiftKey) ? retablir() : annuler(); }
    else if (doc && ['+', '=', '-', '0'].includes(k)) { e.preventDefault(); $(k === '-' ? 'moins' : k === '0' ? 'ajuster' : 'plus').click(); }
    return;
  }
  if (saisie || !doc) return;
  if (k === 'pagedown' || k === 'arrowright') { e.preventDefault(); allerA(pageCourante() + 1); }
  else if (k === 'pageup' || k === 'arrowleft') { e.preventDefault(); allerA(pageCourante() - 1); }
  else if (k === 'arrowdown') { e.preventDefault(); zone.scrollTop += 80; }
  else if (k === 'arrowup') { e.preventDefault(); zone.scrollTop -= 80; }
});

const choisir = () => { $('fichier').value = ''; $('fichier').click(); };
$('choisir').onclick = $('ouvrir').onclick = choisir;
$('fichier').onchange = (e) => ouvrir(e.target.files[0]);
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('survol'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('survol'); });
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('survol'); ouvrir(e.dataTransfer.files[0]); });
addEventListener('beforeunload', (e) => { if (version !== versionGardee || saisie?.t.value.trim()) e.preventDefault(); });

/* ---------- Enregistrer en PDF ---------- */
let pret = null; // { fichier, version } : sur iPad, le partage peut demander un second appui
const propre = (t) => t.trim().replace(/[\\/:*?"<>|\s]+/g, '-');
const nomFichier = () => [$('n-date').value, propre($('n-classe').value), propre($('n-groupe').value)].filter(Boolean).join('_') + '.pdf';
function majNom() {
  $('n-nom').textContent = nomFichier();
  for (const g of document.querySelectorAll('.puces')) for (const b of g.children) b.setAttribute('aria-pressed', b.textContent === $(g.dataset.pour).value);
  pret = null; $('n-ok').textContent = 'Enregistrer'; $('n-etat').textContent = '';
}
function demanderNom() {
  valider();
  if (!$('n-date').value) { const d = new Date(); $('n-date').value = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, '0')).join('-'); }
  majNom();
  $('d-enregistrer').showModal();
}
$('enregistrer').onclick = demanderNom;
$('d-enregistrer').addEventListener('input', majNom);
for (const g of document.querySelectorAll('.puces')) g.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const champ = $(g.dataset.pour);
  champ.value = champ.value === b.textContent ? '' : b.textContent;
  majNom();
});
document.querySelector('.annule').onclick = () => $('d-enregistrer').close();
$('d-enregistrer').querySelector('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ok = $('n-ok');
  try {
    if (!pret) {
      ok.disabled = true;
      $('n-etat').textContent = 'Préparation du PDF…';
      const v = version, nom = nomFichier();
      const sortie = await fabriquer();
      pret = { fichier: new File([sortie], nom, { type: 'application/pdf' }), version: v };
    }
    if (iPad && navigator.canShare?.({ files: [pret.fichier] })) await navigator.share({ files: [pret.fichier] });
    else telecharger(pret.fichier);
    versionGardee = pret.version;
    $('d-enregistrer').close();
    dire('PDF enregistré : ' + pret.fichier.name);
  } catch (err) {
    if (err.name === 'AbortError') $('n-etat').textContent = 'Le PDF n’a pas été enregistré.';
    else if (err.name === 'NotAllowedError') { $('n-etat').textContent = 'Le PDF est prêt. Toucher « Choisir où l’enregistrer », puis « Enregistrer dans Fichiers ».'; ok.textContent = 'Choisir où l’enregistrer'; }
    else { console.error(err); $('n-etat').textContent = 'Le PDF n’a pas pu être fabriqué. Les annotations sont toujours sur la page.'; }
  } finally { ok.disabled = false; }
});
function telecharger(fichier) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(fichier); a.download = fichier.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function fabriquer() {
  await document.fonts.load('20px Andika', 'é√');
  if (!pages.some((p) => p.notes.length)) return octets;
  try { return await completer(); } catch (e) {
    console.warn('PDF repris page par page en images', e); // PDF verrouillé ou abîmé
    return enImages();
  }
}
// Cas normal : la copie du PDF garde ses textes et ses images, les annotations s'ajoutent par-dessus.
async function completer() {
  const { PDFDocument, PDFName, PDFOperator, PDFNumber } = window.PDFLib;
  let copie = await PDFDocument.load(octets, { updateMetadata: false });
  // PDF déjà modifié après coup (objets renumérotés) : pdf-lib l'écrirait de travers, on recopie ses pages dans un PDF neuf.
  if (copie.context.enumerateIndirectObjects().some(([ref]) => ref.generationNumber)) {
    const neuf = await PDFDocument.create();
    for (const page of await neuf.copyPages(copie, copie.getPageIndices())) neuf.addPage(page);
    copie = neuf;
  }
  const op = (nom, ...v) => PDFOperator.of(nom, v.map((x) => (typeof x === 'number' ? PDFNumber.of(+x.toFixed(3)) : x)));
  const rvb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const feuilles = copie.getPages();
  if (feuilles.length !== pages.length) throw new Error('nombre de pages');
  for (const [i, p] of pages.entries()) {
    if (!p.notes.length) continue;
    const f = feuilles[i];
    const v = (x, y) => p.vue.convertToPdfPoint(x, y); // tient compte de la rotation et du cadre de la page
    const unite = Math.hypot(v(1, 0)[0] - v(0, 0)[0], v(1, 0)[1] - v(0, 0)[1]);
    let melange;
    for (const n of ordre(p.notes)) {
      if (n.type === 'texte') {
        const { url, l, h, dx, dy } = imageTexte(n, p);
        const img = await copie.embedPng(url);
        const cle = f.node.newXObject('Note', img.ref);
        const o = v(n.x - dx, n.y - dy + h), a = v(n.x - dx + l, n.y - dy + h), b = v(n.x - dx, n.y - dy);
        f.pushOperators(op('q'), op('cm', a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]), op('Do', cle), op('Q'));
      } else if (n.outil === 'surligneur') {
        melange ??= f.node.newExtGState('Fluo', copie.context.obj({ Type: 'ExtGState', BM: 'Multiply' }));
        const q = n.points.length > 1 ? n.points : [n.points[0], [n.points[0][0] + 0.01, n.points[0][1]]];
        f.pushOperators(op('q'), op('gs', melange), op('RG', ...rvb(n.couleur)), op('w', n.taille * unite), op('J', 1), op('j', 1),
          ...q.map(([x, y], k) => op(k ? 'l' : 'm', ...v(x, y))), op('S'), op('Q'));
      } else {
        const ops = [op('q'), op('rg', ...rvb(n.couleur))];
        let ici;
        milieux(contour(n), (x, y) => { ici = v(x, y); ops.push(op('m', ...ici)); }, (cx, cy, x, y) => {
          const c = v(cx, cy), b = v(x, y);
          ops.push(op('c', ici[0] + (c[0] - ici[0]) * 2 / 3, ici[1] + (c[1] - ici[1]) * 2 / 3, b[0] + (c[0] - b[0]) * 2 / 3, b[1] + (c[1] - b[1]) * 2 / 3, ...b));
          ici = b;
        });
        f.pushOperators(...ops, op('f'), op('Q'));
      }
    }
  }
  return copie.save();
}
// Le texte part en image fine : tous les signes (√, ≤, ², accents) restent identiques à l'écran.
function imageTexte(n, p) {
  const bord = n.taille * 0.4;
  const l = Math.min(largeurTexte(n), p.l) + 2 * bord, h = n.lignes.length * n.taille * INTERLIGNE + 2 * bord;
  const k = Math.min(5, Math.sqrt(8e6 / (l * h)));
  const c = document.createElement('canvas');
  c.width = Math.ceil(l * k); c.height = Math.ceil(h * k);
  const ctx = c.getContext('2d');
  ctx.setTransform(c.width / l, 0, 0, c.height / h, (bord - n.x) * c.width / l, (bord - n.y) * c.height / h);
  tracer(ctx, n);
  return { url: c.toDataURL('image/png'), l, h, dx: bord, dy: bord };
}
async function enImages() {
  const sortie = await window.PDFLib.PDFDocument.create();
  for (const p of pages) {
    const d = Math.min(2.5, Math.sqrt(PIXELS_MAX / (p.l * p.h)));
    const c = toile(p, d);
    await p.page.render({ canvas: c, viewport: p.page.getViewport({ scale: d }) }).promise;
    const ctx = c.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    for (const n of ordre(p.notes)) tracer(ctx, n);
    const img = await sortie.embedJpg(c.toDataURL('image/jpeg', 0.88));
    sortie.addPage([p.l, p.h]).drawImage(img, { x: 0, y: 0, width: p.l, height: p.h });
    c.width = c.height = 0;
  }
  return sortie.save();
}

document.fonts.load('20px Andika', 'é');
document.fonts.load('20px Andika', 'ā');
actualiser();
