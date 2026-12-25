# VECTORA CAD — Android et Windows, un seul moteur

## Architecture choisie : Tauri 2 pour les deux plateformes
Après examen du code actuel (moteur `geometry.js`, interface
`index.html`/`app.js`/`style.css`, aucun code séparé par plateforme),
**Tauri 2 convient aux deux plateformes** : il construit l'application
Windows (installeur NSIS/MSI) et l'application Android (APK/AAB) à
partir du même code, du même moteur CAD et du même format de dessin.
Aucun deuxième projet n'est créé.

- Même moteur géométrique, mêmes outils, mêmes calques, cotations,
  blocs et fonctions architecturales sur les deux plateformes.
- Seule l'interface s'adapte : souris/clavier et écran large sur
  Windows ; tactile, gros boutons, pincement pour zoomer, boutons
  zoom/déplacement/tout voir sur Android (voir `style.css` et les
  contrôles tactiles dans `app.js`).
- Dessins compatibles : fichier VECTORA JSON et DXF identiques.
- Hors connexion : les fonctions CAD principales ne demandent pas
  Internet ; la synchronisation cloud reste facultative et future.

## Utilisable dès maintenant sur Android (sans APK)
VECTORA est une **PWA** : ouvrir le lien dans Chrome sur le téléphone,
menu ⋮ → « Installer l'application ». L'icône VECTORA apparaît sur
l'écran d'accueil, l'application s'ouvre en plein écran et fonctionne
hors ligne. C'est la même application, en attendant l'APK.

## Construire l'APK Android (Tauri)
Prérequis sur la machine de construction : Rust, Android Studio
(SDK + NDK), Java 17.
```bash
npm install
npm run tauri android init
npm run tauri android build   # génère l'APK/AAB signé à configurer
```

## Construire l'installeur Windows (Tauri)
Prérequis : Rust et les outils de build Windows (MSVC).
```bash
npm install
npm run tauri build           # génère l'installeur NSIS/MSI
```

## État honnête
L'environnement de développement actuel ne contient ni Java/Android
SDK ni Rust : **l'APK et l'installeur Windows ne sont pas encore
construits ni testés**. Le code, la configuration Tauri et l'interface
tactile sont prêts ; la construction doit se faire sur une machine
équipée (ou un service de build), puis être testée sur un vrai
téléphone Android et un vrai Windows avant toute annonce.

## Compilation cloud automatique (GitHub Actions)
Deux workflows sont dans `.github/workflows/` :
- `build-android.yml` : construit l'APK Android sur un serveur Ubuntu
  avec Java 17, le SDK/NDK Android et Rust, après les tests.
- `build-windows.yml` : construit l'installeur Windows (NSIS/MSI) sur
  un serveur Windows, après les tests.

Pour lancer une compilation :
1. Ouvrir le dépôt GitHub → onglet **Actions**.
2. Choisir « VECTORA CAD Android » ou « VECTORA CAD Windows ».
3. Cliquer **Run workflow**.
4. À la fin, télécharger le fichier dans **Artifacts** :
   `VECTORA-CAD-Android-APK` ou `VECTORA-CAD-Windows`.

Installation : sur Android, ouvrir l'APK téléchargé et autoriser
l'installation ; sur Windows, lancer l'installeur `.exe`/`.msi`.
L'APK généré est une version de test (debug) ; une version signée
pour le Play Store demandera une clé de signature personnelle.
