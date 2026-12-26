// GeoGebra dans une page du site. Il est chargé depuis www.geogebra.org (toujours la version à jour) :
// il faut donc une connexion Internet. Usage non commercial, avec la mention « Réalisé avec GeoGebra® ».
//
// Dans une séance :
//   <div class="geogebra" data-commandes="f(x) = x^2 - 3 ; A = (2, 1)" data-fenetre="-5 5 -5 5"></div>
//   <script src="../js/geogebra.js"></script>
// Réglages, tous facultatifs :
//   data-commandes  objets à créer, séparés par « ; », écrits comme dans la barre de saisie de GeoGebra.
//                   Les commandes sont en anglais : Intersect(f, g) et non Intersection(f, g).
//   data-fenetre    xmin xmax ymin ymax
//   data-fichier    figure enregistrée depuis GeoGebra, par exemple ../figures/maree.ggb
//   data-materiel   code d'une figure publiée : les dernières lettres de l'adresse geogebra.org/m/…
//   data-app        graphing (départ), geometry, 3d ou classic
//   data-outils     « oui » : l'élève a la barre d'outils et la zone de saisie
//   data-hauteur    en pixels (460 au départ)
//   data-direct     « oui » : GeoGebra s'ouvre avec la page. Sinon, il attend un clic, pour ne pas ralentir la page.
// La page outils/geogebra.html utilise le même fichier, avec data-plein et window.geogebraPret(applet).
{
  const ADRESSE = 'https://www.geogebra.org/apps/deployggb.js';
  let chargement = null;
  const charger = () => chargement ||= new Promise((oui, non) => {
    const s = document.createElement('script');
    s.src = ADRESSE;
    s.onload = oui;
    s.onerror = () => { s.remove(); chargement = null; non(); };
    document.head.append(s);
  });

  document.querySelectorAll('.geogebra').forEach((bloc, i) => {
    const d = bloc.dataset;
    const plein = 'plein' in d;
    const outils = plein || d.outils === 'oui';
    const cadre = document.createElement('div');
    const info = document.createElement('p');
    const bouton = document.createElement('button');
    cadre.className = 'ggb-cadre';
    if (!plein) cadre.style.height = (Number(d.hauteur) || 460) + 'px';
    cadre.id = 'ggb-cadre-' + i;
    info.setAttribute('role', 'status');
    bouton.type = 'button';
    bouton.className = 'bouton';
    bouton.textContent = 'Ouvrir la figure GeoGebra';
    const attente = document.createElement('div');
    attente.className = 'ggb-attente';
    attente.append(info, bouton);
    cadre.append(attente);
    const mention = document.createElement('p');
    mention.className = 'ggb-mention';
    mention.innerHTML = 'Réalisé avec GeoGebra® – <a href="https://www.geogebra.org" target="_blank" rel="noopener">www.geogebra.org</a>';
    bloc.append(cadre, mention);

    const echec = () => {
      info.textContent = 'GeoGebra ne s’ouvre pas. Vérifier la connexion Internet, puis réessayer.';
      bouton.textContent = 'Réessayer';
      bouton.hidden = false;
    };

    const ouvrir = async () => {
      bouton.hidden = true;
      info.textContent = 'Ouverture de GeoGebra…';
      try { await charger(); } catch (e) { echec(); return; }

      const parametres = {
        id: 'ggbApplet' + i,
        appName: d.app || 'graphing',
        width: cadre.clientWidth,
        height: cadre.clientHeight,
        language: 'fr',
        showToolBar: outils,
        showAlgebraInput: outils,
        showMenuBar: plein,
        showResetIcon: !plein,
        showZoomButtons: true,
        showFullscreenButton: true,
        enableShiftDragZoom: true,
        errorDialogsActive: plein,
        disableAutoScale: true, // la taille est suivie par ResizeObserver, plus bas
        showKeyboardOnFocus: false, // le clavier à l'écran cachait la moitié du graphique ; son bouton reste disponible
        preventFocus: true,
        borderRadius: 0,
        appletOnLoad(applet) {
          attente.remove();
          let pret = false;
          new ResizeObserver(() => { // le premier appel est immédiat : la taille est déjà bonne
            if (pret && cadre.clientWidth) applet.setSize(cadre.clientWidth, cadre.clientHeight);
            pret = true;
          }).observe(cadre);
          (d.commandes || '').split(';').map((c) => c.trim()).filter(Boolean).forEach((c) => applet.evalCommand(c));
          const f = (d.fenetre || '').trim().split(/\s+/).map(Number);
          if (f.length === 4 && f.every(Number.isFinite)) applet.setCoordSystem(...f);
          if (plein) window.geogebraPret?.(applet);
        },
      };
      if (plein) parametres.perspective = '1';
      if (d.fichier) parametres.filename = new URL(d.fichier, location.href).href;
      if (d.materiel) parametres.material_id = d.materiel;
      const place = document.createElement('div');
      place.id = 'ggb-' + i;
      cadre.append(place);
      new window.GGBApplet(parametres, true).inject(place.id);
    };

    bouton.addEventListener('click', ouvrir);
    if (plein || d.direct === 'oui') ouvrir();
  });
}
