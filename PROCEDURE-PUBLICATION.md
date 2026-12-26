# VECTORA CAD Android — Procédure définitive de publication à distance

## La règle simple
- **Une dernière APK** installe le moteur de modules distants.
- Ensuite, **chaque nouvelle fonctionnalité web** est publiée sur
  GitHub et arrive automatiquement chez les utilisateurs, avec
  notification, sans nouvelle APK.
- Une nouvelle APK ne redevient nécessaire que pour le code natif
  Android (permissions, capacités du téléphone, icône, moteur Tauri).

## Procédure complète, depuis le téléphone de Timon
1. **Demander** : Timon décrit la fonctionnalité à Tristan, ici même.
2. **Développer et tester** : Tristan écrit le module, lance les tests
   automatisés et corrige les erreurs avant de proposer.
3. **Valider** : Timon approuve la nouveauté.
4. **Publier** : Tristan pousse le module dans `modules/` et augmente
   sa version dans `modules.json`, dans le dépôt officiel.
5. **Recevoir** : au prochain démarrage en ligne, chaque application
   installée détecte la nouveauté, la télécharge, l'installe,
   l'exécute et affiche la notification « ✨ Nouvelle fonctionnalité
   ajoutée automatiquement ». Le bouton « Récupérer les nouveautés »
   force la vérification immédiatement.
6. **Revenir en arrière** : si un problème survient, l'utilisateur
   touche « Revenir à la version précédente des modules », ou Tristan
   republie l'ancienne version du module.

## Sécurité
- Seuls les modules du dépôt officiel
  `timonmuhindo1-sys/VECTORA` sont acceptés ; toute autre adresse est
  refusée par l'application.
- Un module en erreur est ignoré sans casser l'application.
- Les modules sont gardés en cache et fonctionnent hors ligne.
- Aucune clé API ni secret dans les modules.

## Test final concret
Le module « Nouveautés » version 1.1.0 est déjà publié sur GitHub.
Après l'installation de la dernière APK et la première ouverture en
ligne, le panneau « Nouveautés ✨ » doit apparaître tout seul avec le
message de test réussi. C'est la preuve que le système fonctionne.
Ensuite, chaque nouveauté suit exactement la même procédure.
