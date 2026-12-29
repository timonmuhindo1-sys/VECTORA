'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'style.css'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
// Version 3.3.0 partout
assert(app.includes("const VERSION='3.3.0'"));
assert(html.includes('VECTORA CAD 3.3.0'));
// Ruban a onglets type AutoCAD, groupes reels relies aux outils existants
for(const t of ['Début','Architecture','Annoter','3D','Tout'])assert(app.includes("'"+t+"'"),t);
for(const g of ['Dessin','Modification','Annotation'])assert(app.includes("'"+g+"'"),g);
assert(app.includes("ribbonTabs.id='ribbonTabs'"));
assert(app.includes('data-ribbonTool')||app.includes('dataset.ribbonTool'));
// Aucun emoji dans les libelles du ruban (carres sur Android)
const ribbon=app.slice(app.indexOf('const groups=['),app.indexOf('const ribbonTabs'));
assert(!/[\u{1F300}-\u{1FAFF}]/u.test(ribbon),'emoji dans le ruban');
// Menus ciblables par le CSS et navigation mobile sur le vrai id #tools
assert(app.includes("menuBar.id='menus'"));
assert(app.includes("getElementById('tools')"));
assert(!app.includes("getElementById('toolbar')"));
// Ruban + menus visibles sur mobile, ligne de commande et onglets Modèle/Présentation
assert(css.includes('#ribbon{display:flex !important'));
assert(css.includes('#menus{display:flex !important'));
assert(app.includes('Modèle')&&app.includes('Présentation')&&app.includes('commandInput'));
// Aucun outil supprime : les outils de base restent dans index.html
for(const tool of ['line','circle','wall','door','dimension','box3d','room'])
  assert(html.includes('data-tool="'+tool+'"'),tool);
console.log('Tests interface type AutoCAD 3.3.0 VECTORA : OK');
