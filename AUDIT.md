# VECTORA CAD — Audit fonctionnel complet, version 1.4.0

Date : 2026-12-26. Aucune compilation APK lancée pendant cet audit.
Règle : un bouton seul ne compte pas comme outil opérationnel.
Testé visuellement sur téléphone réel : uniquement par les captures de
Timon (application installée, notification de module distant reçue).
Tristan n'a pas accès au téléphone de Timon.

## Tableau des fonctionnalités
Légende : D demandée, C présente dans le code, I accessible dans
l'interface, F fonctionnelle, T testée automatiquement,
V testée visuellement, État complet/limité.

| Fonctionnalité | D | C | I | F | T | V | État |
|---|---|---|---|---|---|---|---|
| Dessin 2D (ligne, polyligne, rectangle, cercle, arc, ellipse, polygone, spline, point, anneau, nuage, texte) | oui | oui | oui | oui | oui | partiel | complet |
| Modification (déplacer, copier, rotation, miroir, décaler, ajuster, prolonger, chanfrein, raccord, couper, joindre, étirer, échelle, réseau, décomposer, diviser, longueur, aligner) | oui | oui | oui | oui | oui | non | complet |
| Précision OSNAP/ORTHO/POLAR/tracking/coordonnées | oui | oui | oui | oui | oui | oui | complet |
| Commandes textuelles avec étapes/options/alias | oui | oui | oui | oui | oui | oui | limité : certains paramètres par fenêtre |
| Calques professionnels et verrouillage réel | oui | oui | oui | oui | oui | non | complet |
| Palette de propriétés modifiable | oui | oui | oui | oui | oui | non | complet |
| Cotations associatives linéaire/alignée/angulaire/rayon/diamètre/repère | oui | oui | oui | oui | oui | non | complet |
| Cotations continue/cumulée/ordonnée | oui | oui | oui | oui | oui | non | complet depuis 1.4.0 |
| Hachures formes fermées complexes | oui | oui | oui | oui | oui | non | limité : balayage horizontal |
| Blocs nommés et bibliothèque de symboles | oui | oui | oui | oui | oui | non | limité : non paramétriques |
| Architecture (murs, porte sur mur, fenêtre, escalier, toiture, colonne, poutre, dalle, pièce) | oui | oui | oui | oui | oui | partiel | complet |
| Assistant IA local de plans + ameublement | oui | oui | oui | oui | oui | non | limité : règles locales, plans non certifiés |
| 3D solides, vues, orbite, STL, maquette | oui | oui | oui | oui | oui | non | limité : pas révolution/balayage/loft |
| Booléens union/intersection/soustraction | oui | oui | oui | oui | oui | non | limité : exact entre boîtes, englobant pour courbes |
| Extrusion 3D | oui | oui | oui | oui | oui | non | complet depuis 1.4.0 |
| Contraintes horizontale/verticale | oui | oui | oui | oui | oui | non | limité : pas de solveur complet |
| Fichiers JSON, autosauvegarde, récupération | oui | oui | oui | oui | oui | non | complet |
| Import/export DXF, export SVG, PDF/espace papier | oui | oui | oui | oui | oui | non | limité : pas DWG, PDF navigateur |
| Interface Android tactile et navigation par menus | oui | oui | oui | oui | oui | partiel | limité : refonte 1.3.1 pas encore vue sur téléphone |
| Modules distants, notification, cache, retour arrière | oui | oui | oui | oui | oui | oui | complet, prouvé par capture de Timon |
| Compilation Android GitHub Actions | oui | oui | oui | oui | oui | oui | complet, APK installée |
| Windows installable | plus tard | préparé | non | non | non | non | absent, en attente de l'ordinateur de Timon |
| Release officielle GitHub | oui | non | non | non | non | non | absent, à publier par Timon |
| Synchronisation cloud des dessins | oui | non | non | non | non | non | absent |
| APK signée Play Store | oui | non | non | non | non | non | absent |

## Tests réellement exécutés le 2026-12-26
13 suites automatiques, toutes réussies : géométrie, dessin,
commandes/POLAR, calques/cotations/blocs, DXF/3D, booléens/IA,
bêta/performance 5000 objets, croisé Android-Windows, mise à jour,
Android tactile, modules distants, développement avancé.
Vérifications de code : 64 outils dans l'interface, 8 outils avancés
dans le panneau, moteur de modules présent dans app.js.
Aucun test sur téléphone réel par Tristan ; seules les captures de
Timon font foi pour le visuel Android.

## Corrections effectuées pendant les audits récents
- Fonction de distance absente corrigée dans les cotations en chaîne.
- Sélection corrigée dans les outils avancés.
- Chevauchements d'interface mobile corrigés d'après capture réelle.
- Menus et ruban masqués sur téléphone, navigation mobile toujours visible.

## Priorités restantes
1. Compiler la 1.4.0 regroupée et valider visuellement sur téléphone.
2. Publier la Release officielle avec l'APK.
3. Solveur de contraintes, booléens courbes exacts, révolution 3D.
4. Synchronisation cloud, signature Play Store, Windows plus tard.

Version finale de cet audit : 1.4.0.

## Vérification finale avant compilation
Tests fonctionnels ajoutés : créer, modifier, sélectionner, supprimer,
exporter DXF, réimporter, sauvegarder et rouvrir, cotations en chaîne,
hachures, extrusion avec volume vérifié. Workflow Android vérifié dans
le dépôt : déclenchement manuel, checkout du code de la branche main,
compilation Tauri Android, artifact VECTORA-CAD-Android-APK. Le workflow
compile donc le dernier commit de main au moment du lancement.

## Correction 1.4.1 — carrés et outils invisibles sur Android
Cause identifiée : les icônes emoji (outils, architecture, paramètres,
corbeille, main) s'affichent en carrés dans la WebView Android qui n'a
pas la police emoji ; en plus, la refonte mobile masquait le ruban et
la barre d'outils, donc les outils CAD n'étaient plus visibles.
Corrections : toutes les icônes emoji remplacées par du texte clair
(Outils, Archi, Plus, Dessiner, Annuler, Refaire, Suppr., Main, Tout) ;
ruban et barre d'outils toujours visibles et défilants sur téléphone ;
panneau propriétés/calques en tiroir à droite ouvert par « Plus ».
Aucune compilation lancée avant validation visuelle par Timon.
