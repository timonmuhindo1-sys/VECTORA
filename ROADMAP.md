# VECTORA CAD — Analyse et plan professionnel

## Analyse du projet existant
- Architecture : application web légère (index.html, style.css, app.js),
  sans dépendance, utilisable hors ligne dans le navigateur.
- Moteur graphique : Canvas 2D, coordonnées monde (unités du dessin)
  indépendantes du zoom, grille, accrochage.
- Objets : entités modifiables (ligne, rectangle, cercle, arc, polyligne,
  ellipse, polygone, spline, mur, porte, fenêtre, escalier, toiture,
  mobilier, symboles, cotations, textes, hachures…).
- Calques : calques nommés avec couleurs, visibilité, verrouillage, gel.
- Import/export : sauvegarde JSON, ouverture DXF, export SVG et DXF.
- Limitations actuelles : pas encore de vrai moteur 3D (aperçu isométrique),
  pas de DWG natif, cotations non associatives, blocs simples.

## Déjà réalisé
1. Dessin 2D complet, modification (déplacer, copier, rotation, miroir,
   décaler, ajuster, prolonger, chanfrein, raccord, couper, joindre,
   étirer, échelle, réseau, décomposer, diviser, longueur, aligner,
   propriétés, doublons).
2. Architecture : murs, portes intelligentes sur mur, fenêtres, escalier,
   toiture, colonne, mobilier, électricité (prise, lampe, interrupteur),
   plomberie (robinet, sanitaire).
3. Précision : OSNAP extrémités, milieux, centres, quadrants,
   intersections ; mode orthogonal ; grille ; unités m/cm/mm.
4. Interface CAO : ruban, ligne de commande (français et anglais :
   LINE, CIRCLE, MOVE, TRIM…), onglets Modèle/Présentation, cartouche,
   flèche du Nord, impression/PDF, palette de propriétés,
   gestionnaire de calques.
5. Aperçu 3D isométrique des murs.

## Prochaines phases
- Phase A : cotations associatives, styles de cotation, blocs nommés
  réutilisables et bibliothèque de symboles complète.
- Phase B : vrai moteur 3D (solides : boîte, sphère, cylindre, cône,
  extrusion, révolution, union/soustraction, orbites et vues).
- Phase C : espace papier professionnel, mises en page, échelles
  d'impression, export PDF vectoriel.
- Phase D : logiciel installable sur ordinateur (Tauri), hors ligne.
- Phase E : intelligence artificielle avec API — génération automatique
  de plans, toiture à partir du plan, aménagement de la parcelle.
