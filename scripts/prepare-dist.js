/* Prépare le dossier dist/ que Tauri embarque dans l'application.
   Copie uniquement les fichiers de l'interface VECTORA. */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist');
fs.mkdirSync(dist,{recursive:true});
for(const f of ['index.html','style.css','app.js','geometry.js','manifest.webmanifest','sw.js'])
  fs.copyFileSync(path.join(root,f),path.join(dist,f));
console.log('dist/ prêt : interface VECTORA copiée.');
