# VECTORA CAD — Architecture et sécurité

## Modules
- `geometry.js` : moteur géométrique central (fonctions pures testées),
  DXF, solides, booléens boîtes, compréhension des demandes IA locales.
- `app.js` : interface, outils, commandes, calques, cotations, blocs,
  espace papier, rendu 3D, assistant IA local.
- `index.html` / `style.css` : structure et présentation.
- `tests/` : tests automatisés exécutés avec `npm test`.
- `src-tauri/` : application de bureau Tauri (Windows, Linux, macOS),
  réutilisant exactement la même interface et le même moteur.
- `manifest.webmanifest` + `sw.js` : installation depuis Chrome et
  fonctionnement hors ligne des fonctions CAD principales.

## Sécurité
- Aucune clé API dans le code client.
- L'assistant IA actuel est local : il comprend les dimensions et les
  pièces en français et génère une géométrie structurée, sans réseau.
- Le CAD fonctionne sans IA et sans connexion ; les dessins restent
  sauvegardés localement.
- Un futur service IA distant devra passer par un serveur qui garde les
  clés secrètes, avec gestion des erreurs réseau sans bloquer le CAD.

## Construire l'application de bureau
1. Installer Rust et les dépendances Tauri de son système.
2. `npm install`
3. `npm run tauri build`
Les installeurs sont générés pour le système courant (NSIS/MSI sous
Windows, DEB/AppImage sous Linux, DMG sous macOS). L'installation
Windows doit être testée sur une vraie machine Windows.
