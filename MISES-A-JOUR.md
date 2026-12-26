# VECTORA CAD — Mise à jour à distance et publication

## Comment les utilisateurs reçoivent les mises à jour
- **Android** : au démarrage, si le téléphone est en ligne, VECTORA
  vérifie la dernière version publiée sur GitHub Releases. Si une
  version plus récente existe, l'utilisateur voit une demande claire
  et peut télécharger puis installer la nouvelle APK en un toucher.
  Un bouton « Vérifier les mises à jour » est aussi dans le panneau.
- **Windows** : même vérification ; le lien proposé est l'installeur
  `.exe`/`.msi` de la Release. L'étape suivante sera le système de
  mise à jour officiel Tauri avec signature, pour installer sans
  retélécharger manuellement.
- **Web** : automatique dès que le code est poussé, rien à installer.

## Publier une nouvelle version (procédure de Timon)
1. Tristan développe, corrige et teste la fonctionnalité.
2. Timon valide.
3. Choisir les plateformes : lancer seulement le workflow Android,
   seulement Windows, ou les deux, dans l'onglet Actions.
4. Dans GitHub : **Releases → Draft a new release**, numéro de version
   (ex. `v1.1.0`), joindre l'APK et/ou l'installeur téléchargés depuis
   les Artifacts, puis **Publish release**.
5. Les applications installées détectent la nouvelle version toutes
   seules au prochain démarrage en ligne.

## Règles de sécurité
- Seules les versions validées par Timon sont publiées.
- Aucune clé API ni secret dans l'application.
- La mise à jour n'est jamais forcée sans l'accord de l'utilisateur.
- Le numéro de version de l'application (`VERSION` dans `app.js` et
  `version` dans `tauri.conf.json`/`package.json`) doit augmenter à
  chaque publication.
