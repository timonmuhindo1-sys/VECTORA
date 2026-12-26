# VECTORA CAD — Plan de développement professionnel

## Diagnostic technique (2026-12-26, version 1.5.0)
- Moteur : Canvas 2D, entités modifiables, coordonnées monde, calques,
  cotations associatives, solides paramétriques, booléens entre boîtes.
- Limites réelles : booléens courbes par volume englobant, contraintes
  sans solveur complet, DXF sans DWG, IA locale à règles, interface
  mobile en cours de validation visuelle par Timon.

## Étapes
1. Interface : catégories mobiles (fait 1.5.0), ruban ordinateur,
   propriétés à droite, validation visuelle Android par Timon.
2. Dessin 2D avancé et précision : OSNAP/ORTHO/POLAR présents,
   contraintes à étendre, hachures à motifs.
3. Architecture : jonctions de murs propres, plans complets modifiables.
4. 3D : extrusion (fait), révolution/balayage/loft (base géométrique
   ajoutée et testée), booléens courbes exacts à développer.
5. Projet : calques, blocs, historique, sauvegarde, DXF/SVG/PDF présents.
6. Qualité : tests fonctionnels à chaque étape, aucune fonction
   déclarée sans implémentation et test, compilations regroupées.
