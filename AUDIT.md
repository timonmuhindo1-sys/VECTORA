# VECTORA CAD — Audit honnête des exigences

Dernière vérification : 2026-12-26. Version 1.3.1.
Règle : rien n'est déclaré terminé sans implémentation et test.

## Réalisé et testé automatiquement (11 suites de tests)
- Moteur géométrique : distances, intersections, surfaces, périmètres,
  rotations, miroirs, coordonnées absolues/relatives/polaires.
- Dessin 2D : ligne en chaîne, polyligne, rectangle, cercle, arc,
  ellipse, polygone, spline, point, droite de construction, anneau,
  nuage de révision, texte, multitexte, hachures, remplissage.
- Modification : déplacer, copier, rotation, miroir, décaler, ajuster,
  prolonger, chanfrein, raccord, couper, joindre, étirer, échelle,
  réseau, décomposer, diviser, longueur, aligner, MATCHPROP,
  suppression des doublons, poignées de modification.
- Précision : OSNAP (extrémités, milieux, centres, quadrants,
  intersections), ORTHO F8, POLAR F10, tracking, saisie numérique.
- Commandes textuelles avec étapes, options, alias, historique,
  Entrée/Échap/clic droit.
- Calques professionnels : créer, renommer, supprimer, filtrer,
  couleur, type de ligne, épaisseur, transparence, visibilité, gel,
  verrouillage réel, calque courant, déplacement d'objets.
- Propriétés : palette détaillée, modification directe des coordonnées
  et du rayon.
- Cotations associatives : linéaire, alignée, angulaire, rayon,
  diamètre, repère ; suivent la géométrie modifiée ; style sauvegardé.
- Blocs nommés créés depuis la sélection, insertion échelle/rotation,
  bibliothèque de symboles architecture/électricité/plomberie.
- Architecture : murs, porte intelligente sur mur, fenêtre, escalier,
  toiture, colonne, poutre, dalle, outil Pièce avec surface, tableau
  des surfaces, légende et nomenclature.
- Fichiers : sauvegarde complète JSON, autosauvegarde, récupération,
  détection des modifications, import/export DXF testé en aller-retour,
  export SVG, impression/PDF, espace papier A0-A4 avec échelles.
- 3D : boîte, cylindre, sphère, cône, vues, orbite, styles, export STL,
  union/intersection/soustraction réelles entre boîtes, mesures,
  collisions, maquette 3D depuis le plan.
- Assistant IA local : plan de maison modifiable depuis une demande en
  français, parcelle, variantes, surfaces, cotations, toiture.
- Android : interface tactile, navigation par menus, boutons d'édition,
  double toucher zoom, pincement, coordonnées visibles.
- Mise à jour à distance : modules web récupérés depuis GitHub avec
  notification, cache hors ligne, retour arrière, sécurité dépôt
  officiel. Prouvé sur le téléphone de Timon le 2026-12-26
  (notification reçue dans l'application installée).
- Compilation Android GitHub Actions réussie, APK installée.

## Partiellement réalisé (fonctionne, limites connues)
- Hachures : rectangles et formes simples, pas toutes les formes
  fermées complexes.
- Cotations : DIMCONTINUE, DIMBASELINE, DIMORDINATE pas encore des
  outils séparés ; tolérances et flèches complètes à développer.
- Booléens 3D : complets entre boîtes seulement, pas entre cylindres
  ou sphères.
- DXF : entités principales préservées ; DIMENSION/HATCH DXF et
  styles fidèles à renforcer. Pas de DWG natif.
- Espace papier : aperçu et PDF par impression navigateur, pas de
  fenêtres de présentation multiples vectorielles.
- Blocs : pas encore paramétriques ni édition avancée de définition.
- Commandes : certains paramètres demandés par petite fenêtre plutôt
  que dans la ligne de commande.
- IA : moteur local à règles, pas un grand modèle de langage ; plans
  à faire contrôler par un professionnel, non certifiés.
- Mise à jour Windows : vérification présente, signature Tauri à venir.

## Absent ou à faire
- Compilation Windows jamais lancée (Timon n'a pas encore d'ordinateur).
- Release officielle GitHub v1.2.0/v1.3.x pas encore publiée.
- Contraintes géométriques et dimensionnelles complètes.
- Extrusion/révolution/balayage/loft 3D, sélection de faces/arêtes.
- APK signée pour le Play Store (actuelle : version de test debug).
- Synchronisation cloud des dessins entre appareils.

## Prochaines priorités proposées
1. Compiler et installer la 1.3.1 Android, valider l'interface refondue.
2. Publier la Release officielle avec l'APK.
3. Cotations continue/cumulée/ordonnée.
4. Hachures sur toutes les formes fermées.
5. Booléens 3D étendus et extrusion.
