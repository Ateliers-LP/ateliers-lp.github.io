// Tableau périodique des 2MTNE : un onglet l'ouvre par-dessus la page, un autre clic le ferme, comme la calculatrice.
// Chargé tout seul par js/calculatrice.js sur les pages des 2MTNE : ne pas l'ajouter dans les pages.
// Pour un bouton en plus dans une séance : <button type="button" class="bouton" data-classification>Ouvrir la classification périodique</button>
// Une ligne par élément, dans l'ordre de Z : symbole, nom, A (isotope le plus abondant, ou le plus stable), masse molaire M en g/mol.
(function () {
  const ELEMENTS = `H Hydrogène 1 1,0|He Hélium 4 4,0|Li Lithium 7 6,9|Be Béryllium 9 9,0|B Bore 11 10,8|C Carbone 12 12,0|N Azote 14 14,0|O Oxygène 16 16,0|F Fluor 19 19,0|Ne Néon 20 20,2
Na Sodium 23 23,0|Mg Magnésium 24 24,3|Al Aluminium 27 27,0|Si Silicium 28 28,1|P Phosphore 31 31,0|S Soufre 32 32,1|Cl Chlore 35 35,5|Ar Argon 40 39,9|K Potassium 39 39,1|Ca Calcium 40 40,1
Sc Scandium 45 45,0|Ti Titane 48 47,9|V Vanadium 51 50,9|Cr Chrome 52 52,0|Mn Manganèse 55 54,9|Fe Fer 56 55,8|Co Cobalt 59 58,9|Ni Nickel 58 58,7|Cu Cuivre 63 63,5|Zn Zinc 64 65,4
Ga Gallium 69 69,7|Ge Germanium 74 72,6|As Arsenic 75 74,9|Se Sélénium 80 79,0|Br Brome 79 79,9|Kr Krypton 84 83,8|Rb Rubidium 85 85,5|Sr Strontium 88 87,6|Y Yttrium 89 88,9|Zr Zirconium 90 91,2
Nb Niobium 93 92,9|Mo Molybdène 98 95,9|Tc Technétium 98 98|Ru Ruthénium 102 101,1|Rh Rhodium 103 102,9|Pd Palladium 106 106,4|Ag Argent 107 107,9|Cd Cadmium 114 112,4|In Indium 115 114,8|Sn Étain 120 118,7
Sb Antimoine 121 121,8|Te Tellure 130 127,6|I Iode 127 126,9|Xe Xénon 132 131,3|Cs Césium 133 132,9|Ba Baryum 138 137,3|La Lanthane 139 138,9|Ce Cérium 140 140,1|Pr Praséodyme 141 140,9|Nd Néodyme 142 144,2
Pm Prométhium 145 145|Sm Samarium 152 150,4|Eu Europium 153 152,0|Gd Gadolinium 158 157,3|Tb Terbium 159 158,9|Dy Dysprosium 164 162,5|Ho Holmium 165 164,9|Er Erbium 166 167,3|Tm Thulium 169 168,9|Yb Ytterbium 174 173,0
Lu Lutétium 175 175,0|Hf Hafnium 180 178,5|Ta Tantale 181 180,9|W Tungstène 184 183,8|Re Rhénium 187 186,2|Os Osmium 192 190,2|Ir Iridium 193 192,2|Pt Platine 195 195,1|Au Or 197 197,0|Hg Mercure 202 200,6
Tl Thallium 205 204,4|Pb Plomb 208 207,2|Bi Bismuth 209 209,0|Po Polonium 209 209|At Astate 210 210|Rn Radon 222 222|Fr Francium 223 223|Ra Radium 226 226|Ac Actinium 227 227|Th Thorium 232 232,0
Pa Protactinium 231 231,0|U Uranium 238 238,0|Np Neptunium 237 237|Pu Plutonium 244 244|Am Américium 243 243|Cm Curium 247 247|Bk Berkélium 247 247|Cf Californium 251 251|Es Einsteinium 252 252|Fm Fermium 257 257
Md Mendélévium 258 258|No Nobélium 259 259|Lr Lawrencium 262 262|Rf Rutherfordium 267 267|Db Dubnium 268 268|Sg Seaborgium 269 269|Bh Bohrium 270 270|Hs Hassium 269 269|Mt Meitnerium 278 278|Ds Darmstadtium 281 281
Rg Roentgenium 282 282|Cn Copernicium 285 285|Nh Nihonium 286 286|Fl Flérovium 289 289|Mc Moscovium 290 290|Lv Livermorium 293 293|Ts Tennesse 294 294|Og Oganesson 294 294`
    .split(/[|\n]/).map((t, i) => { const [s, nom, A, M] = t.trim().split(' '); return { Z: i + 1, s, nom, A, M: M.includes(',') ? M : '≈ ' + M }; });
  // Ligne et colonne de chaque élément ; lanthanides et actinides sur les lignes 9 et 10.
  const GAZ = [0, 2, 10, 18, 36, 54, 86, 118];
  function place(Z) {
    if (Z >= 57 && Z <= 71) return [9, Z - 53];
    if (Z >= 89 && Z <= 103) return [10, Z - 85];
    const p = GAZ.findIndex((g) => Z <= g), rang = Z - GAZ[p - 1], reste = GAZ[p] - Z;
    return [p, rang <= 2 && !(Z === 2) ? rang : 18 - reste];
  }
  const courants = (Z) => Z <= 20 || Z === 35 || Z === 36; // cases jaunes, comme sur la feuille
  let fenetre, onglet, origine;
  const feuille = new URL('../css/classification.css?v=2', document.currentScript.src).href;

  function fiche(e) {
    const f = fenetre.querySelector('.cp-fiche');
    f.innerHTML = '<div class="cp-grande"><span class="cp-a">' + e.A + '</span><span class="cp-z">' + e.Z + '</span><b>' + e.s + '</b><span>' + e.nom + '</span><span class="cp-m">' + e.M + '</span></div>' +
      '<ul><li><b>' + e.s + '</b> : symbole</li><li><b>Z = ' + e.Z + '</b> : numéro atomique</li><li><b>A = ' + e.A + '</b> : nombre de masse de l’isotope le plus abondant ou le plus stable</li><li>M : masse molaire atomique (g/mol)</li></ul>';
    fenetre.querySelectorAll('[data-z]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.z === e.Z));
  }
  function creer() {
    fenetre = document.createElement('section');
    fenetre.className = 'cp';
    fenetre.id = 'tableau-periodique';
    fenetre.hidden = true;
    fenetre.setAttribute('aria-label', 'Tableau périodique des éléments');
    fenetre.innerHTML = '<div class="cp-haut"><p class="titre">Classification périodique des éléments</p><button type="button" class="cp-fermer">Fermer</button></div>' +
      '<div class="cp-cadre"><div class="cp-grille"><div class="cp-fiche"></div></div></div>';
    const g = fenetre.querySelector('.cp-grille');
    const ajouter = (balise, classe, l, c, texte) => {
      const x = document.createElement(balise);
      x.className = classe; x.style.gridArea = l + '/' + c; x.innerHTML = texte; g.append(x);
      return x;
    };
    for (let c = 1; c <= 18; c++) ajouter('span', 'cp-tete', 1, c + 1, c);
    for (let l = 1; l <= 7; l++) ajouter('span', 'cp-tete', l + 1, 1, l);
    ajouter('span', 'cp-renvoi', 7, 4, '57 à 71'); ajouter('span', 'cp-renvoi', 8, 4, '89 à 103');
    ajouter('span', 'cp-serie', 10, '1 / 10 / 5', 'Lanthanides'); ajouter('span', 'cp-serie', 11, '1 / 11 / 5', 'Actinides');
    ELEMENTS.forEach((e) => {
      const [l, c] = place(e.Z);
      const b = ajouter('button', 'cp-case' + (courants(e.Z) ? ' courant' : '') + (e.Z > 99 ? ' long' : ''), l + 1, c + 1, '<span class="cp-z">' + e.Z + '</span><b>' + e.s + '</b><small>' + e.nom + '</small>');
      b.type = 'button'; b.dataset.z = e.Z;
      b.addEventListener('click', () => fiche(e));
    });
    fenetre.querySelector('.cp-fermer').addEventListener('click', () => basculer(false));
    document.body.append(fenetre);
    fiche(ELEMENTS[29]); // le zinc, exemple de la séance B
  }
  function basculer(ouvrir, bouton) {
    if (!fenetre) creer(); // construit au premier clic, puis gardé
    if (ouvrir) origine = bouton;
    fenetre.hidden = !ouvrir;
    onglet.setAttribute('aria-expanded', ouvrir);
    if (ouvrir) fenetre.querySelector('.cp-fermer').focus({ preventScroll: true });
    else (origine || onglet).focus({ preventScroll: true });
  }
  function installer() {
    onglet = document.createElement('button');
    onglet.type = 'button';
    onglet.className = 'cp-onglet';
    onglet.textContent = 'Tableau périodique';
    onglet.setAttribute('aria-expanded', 'false');
    onglet.setAttribute('aria-controls', 'tableau-periodique');
    onglet.addEventListener('click', () => basculer(!fenetre || fenetre.hidden, onglet));
    document.body.append(onglet);
    document.querySelectorAll('[data-classification]').forEach((b) => b.addEventListener('click', () => basculer(true, b)));
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && fenetre && !fenetre.hidden) basculer(false); });
  }
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = feuille;
  style.addEventListener('load', installer);
  style.addEventListener('error', installer);
  document.head.append(style);
})();
