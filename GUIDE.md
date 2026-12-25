# VECTORA CAD — Guide utilisateur (Bêta 1.0)

## Ouvrir VECTORA
- Web : ouvrir `index.html` dans Chrome, ou le lien de test du dépôt.
- Installer : dans Chrome, menu ⋮ → « Installer l'application » (PWA),
  fonctionne ensuite hors ligne pour les fonctions CAD principales.
- Bureau : voir `ARCHITECTURE.md` pour construire l'application Tauri
  (Windows, Linux, macOS).

## Dessiner
- Outils à gauche et ruban en haut : ligne, rectangle, cercle, arc,
  polyligne, spline, mur, porte, fenêtre, escalier, toiture, pièce.
- Ligne de commande en bas : `LINE`, `CIRCLE`, `MUR`, `PORTE`, `TRIM`…
- Coordonnées : `3,4` absolu, `@1,2` relatif, `5<45` distance et angle.
- Entrée termine, Échap annule, clic droit termine ou relance.
- F8 = ORTHO, F10 = POLAR, flèche haut = historique des commandes.

## Assistant IA
Dans le panneau de droite, écrire par exemple :
« Dessine une maison de 10 mètres sur 12 mètres, avec trois chambres,
un salon, une cuisine, une salle de bain et une véranda. »
Le plan généré est un vrai dessin modifiable : murs, portes, fenêtres,
surfaces et cotations. À faire contrôler par un professionnel.

## 3D
Boîte, cylindre, sphère, cône, poutre, dalle ; vue 3D, orbite à la
souris, union / intersection / soustraction de boîtes, maquette 3D
depuis le plan, export STL.

## Fichiers
Sauvegarde complète JSON, import/export DXF, export SVG, présentation
A0–A4 avec échelles et PDF par impression.

## Limitations connues de la bêta
- Booléens complets seulement entre boîtes.
- Pas de DWG natif (DXF à la place).
- IA locale par règles, pas un grand modèle de langage.
- Installeur Windows à construire et tester sur machine Windows.
