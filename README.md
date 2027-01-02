# Mathématiques Physique-Chimie

Site de maths-sciences pour les élèves de bac pro (2MTNE, 1MCVA, 1MCVB, TMCVA, TMCVB ; A = commerce, B = vente). Pages HTML simples, sans installation : ouvrir `index.html`.

- `index.html` : accueil. À l’arrivée, page de présentation (5 compétences en maths, CCF des premières et terminales), sans classe choisie ; une fois la classe choisie (`index.html#1mcva`), ses trois dernières activités et ses chapitres
- `seances/` : une page par séance (rappel, activité, cours, exemple)
- `images/` : illustrations, un dossier par chapitre
- `outils/` : calculatrice, tableur vide (`tableur.html`), le même avec l’exercice (`tableau-amortissement.html`), test des ions
- `outils/geogebra.html` : GeoGebra en pleine page (graphique, géométrie, 3D), travail gardé dans le navigateur
- `outils/traitement-de-texte.html` : traitement de texte, page vierge pour toutes les classes ; `js/texte-editeur.js` (page, ruban, tableaux, images, impression et PDF), `js/texte-docx.js` (écrire et lire les .docx), `js/texte-equations.js` (équations écrites sur une ligne), police `polices/stix-two-math-400.woff2` (extrait de STIX Two Math, même licence OFL). Ne citer aucune marque de logiciel dans la page
- `outils/annoter-pdf.html` : outil du professeur, sans lien dans les menus : ouvrir un PDF, écrire dessus (clavier, stylet, souris), l’enregistrer sous `date_classe_groupe.pdf`. Rien n’est envoyé ni gardé. `js/annoter-pdf.js`, `css/annoter-pdf.css` ; bibliothèques libres dans `js/pdf/` (pdf.js 5.4.624, pdf-lib 1.17.1, perfect-freehand 1.2.3). Ne pas passer pdf.js en 5.6 à 6.1 (faille connue), ni en 6.2 et plus sans vérifier la version des iPad (Safari 18 demandé)
- `js/geogebra.js` : pour mettre une figure GeoGebra dans une séance ; mode d’emploi en haut du fichier. GeoGebra est chargé depuis www.geogebra.org
- `js/atelier-amortissement.js` : atelier « Les tableaux d’amortissement » ; un mauvais arrondi donne un avertissement, sans être compté faux
- `seances/lumiere-couleurs.html` : atelier « Lumière et couleurs » (2MTNE), avec une page par partie dans `seances/lumiere-couleurs/` ; onglets dans `js/lumiere-couleurs.js`
- `seances/securite.html` : chapitre 2 (2MTNE), sécurité en chimie ; association des pictogrammes dans `js/securite.js`, textes pris dans le tableau de la correction. Pictogrammes de `images/securite/` : signalisation normalisée (SGH et ISO 7010), fichiers venant de Wikimedia Commons, fauteuil roulant de Bootstrap Icons (licence MIT), hotte dessinée pour le site
- `js/classification.js` : tableau périodique des 2MTNE, onglet au bord de l’écran, du côté opposé à la calculatrice ; chargé tout seul par `js/calculatrice.js` sur les pages 2MTNE (et l’accueil de cette classe). Bouton en plus dans une séance : `<button type="button" class="bouton" data-classification>`
- `seances/statistiques-*.html` : chapitre 4 (2MTNE), pages et graphiques fabriqués par un script gardé hors du dépôt ; son TP ouvre `outils/tableur-statistiques.html`, tableur vide avec six feuilles nommées (`window.nomsFeuilles`, lu par `js/excel.js`)
- `seances/co-intervention-*.html` : co-intervention des 2MTNE (rubrique à part sur l’accueil), pages et schémas fabriqués par un script gardé hors du dépôt
- `js/retour.js` : bandeau de retour des outils, et enregistrement automatique du travail dans les tableurs
- `js/adresse.js` : bouton « Adresse du site », affichée en plein écran pour la projeter
- `js/calculatrice.js` : calculatrice qui flotte par-dessus la page, à droite ou à gauche
- `js/outils.js` : menu « Outils numériques » du bandeau (tableur, traitement de texte et GeoGebra dans un nouvel onglet ; tableau périodique chez les 2MTNE) ; à inclure après `js/minuteur.js`. Pour ajouter un outil : une ligne en haut du fichier
- Nom affiché dans le bandeau : « Mathématiques Physique-Chimie » chez les 2MTNE, « Mathématiques » pour les autres classes
- `js/minuteur.js` : bouton « Minuteur » : minuteur ou heure dans une fenêtre à déplacer à la souris
- `js/piece.js` : pièce à lancer (pile ou face), avec `<div class="lancer" data-lancers="12"></div>`
- `seances/fonctions-degre-2-*.html` : chapitre 4 (1MCV), pages fabriquées par un script gardé hors du dépôt ; `js/trajectoire.js` et `css/trajectoire.css` (curseurs a, b, c et lancer), `js/verif.js` (cases à remplir, corrigées par ✓ ou ✗, erreur de signe signalée), `js/projection.js` et `css/projection.css` (bouton « Projeter la séance », étape par étape), `js/ballon.js`, `js/pas-a-pas.js` et `css/parabole.css` (séance A : lancer de basket, corrections étape par étape) ; modes d’emploi en haut des fichiers
- `css/style.css` : couleurs et mise en page
- `polices/` : Andika et Barlow Semi Condensed, avec leur licence libre (OFL)

Pour créer une séance, copier une page de `seances/`, changer son contenu, puis ajouter une ligne dans son chapitre, dans `index.html` (le mode d’emploi est écrit au-dessus des listes).

## Écrans à vérifier avant de publier

Ordinateurs des élèves : Unowhy Y13 (13,3 pouces, 1920 × 1080) et Asus Chromebook CM14 (14 pouces, 1920 × 1200). Résolutions à essayer : 1920 × 1200, 1920 × 1080, 1536 × 864, 1366 × 768, 1280 × 720, 768 × 1024 et 390 × 844.

Référence minimale sur ordinateur : 1280 × 720, soit environ 590 pixels de haut une fois les barres du navigateur déduites. Pas de défilement horizontal de la page ; un tableau trop large défile dans son cadre (`<div class="defile">`). Les réglages par taille d’écran sont à la fin de `css/style.css`.
