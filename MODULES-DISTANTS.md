# VECTORA CAD — Fonctionnalités à distance (Android)

## Le principe, en simple
L'interface de VECTORA est du code web embarqué dans l'application.
Les nouvelles fonctionnalités de ce type peuvent donc être publiées
dans le dépôt GitHub de Timon et récupérées automatiquement par
l'application déjà installée, **sans nouvelle APK**.

Ce qui peut arriver à distance : nouveaux outils d'interface, panneaux,
bibliothèques de symboles, assistants, textes, configurations.
Ce qui exige toujours une nouvelle APK : le code natif Android
(permissions du téléphone, moteur Tauri, icône, nom de l'application).

## Comment ça marche
1. `modules.json` dans le dépôt liste les modules publiés, avec leur
   version et leur adresse.
2. Au démarrage, si le téléphone est en ligne, l'application lit ce
   manifeste, compare les versions et télécharge seulement les
   nouveautés.
3. Sécurité : seuls les modules du dépôt officiel
   `timonmuhindo1-sys/VECTORA` sont acceptés ; un module en erreur est
   ignoré sans casser l'application.
4. Les modules sont gardés en cache : ils fonctionnent ensuite hors
   ligne.
5. Une notification dans l'application annonce les nouveautés ajoutées.
6. Bouton « Revenir à la version précédente des modules » en cas de
   problème.

## Publier une nouveauté depuis le téléphone (administrateur)
1. Tristan développe et teste le module, Timon valide.
2. Le module est poussé dans `modules/` et sa version augmentée dans
   `modules.json`.
3. Les utilisateurs reçoivent la nouveauté au prochain démarrage en
   ligne, ou immédiatement avec le bouton « Récupérer les nouveautés ».

Aucune APK à reconstruire pour ces nouveautés. Une nouvelle APK reste
nécessaire seulement pour le code natif, et alors le système de
version GitHub Releases prend le relais (voir MISES-A-JOUR.md).
