'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'style.css'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
// Version 3.6.0 partout
assert(app.includes("const VERSION='3.6.0'"));
assert(html.includes('VECTORA CAD 3.6.0'));
// Ruban complet : chaque outil de la palette est dans un groupe du ruban,
// donc accessible par un onglet clair, rien de caché sans moyen d'y accéder
const tools=[...html.matchAll(/data-tool="([^"]+)"/g)].map(m=>m[1]);
const ribbon=app.slice(app.indexOf('const groups=['),app.indexOf('const ribbonTabs'));
for(const t of tools)
  assert(ribbon.includes("['"+t+"',"),'outil absent du ruban: '+t);
for(const g of ['Dessin','Modification','Architecture','Annotation','3D'])
  assert(ribbon.includes("['"+g+"',"),'groupe manquant: '+g);
assert(!/[\u{1F300}-\u{1FAFF}]/u.test(ribbon),'emoji dans le ruban');
// Ancien filtre de catégories qui masquait des outils : neutralisé
assert(app.includes("catBar.style.display='none'"));
assert(app.includes("b.style.display=''"));
assert(css.includes('#catBar{display:none !important}'));
// Palette gauche toujours visible, verticale, défilable, titres de sections
assert(css.includes('#tools{display:flex !important;flex:none;flex-direction:column'));
assert(css.includes('overflow-y:auto;overflow-x:hidden'));
assert(app.includes('toolGroupLabel'));
// Dessin central grand, aucun chevauchement : navigation basse dans le flux
assert(css.includes('#canvasWrap{flex:1;min-width:0;min-height:0 !important}'));
assert(css.includes('#mobileNav{display:flex !important;position:static'));
assert(css.includes('padding-bottom:0 !important'));
// Panneau Propriétés en tiroir avec bouton Fermer réel
assert(app.includes("close.id='btnClosePanel'"));
assert(app.includes("panel.classList.remove('open')"));
assert(css.includes('#panel.open{transform:translateX(0)}'));
// Libellés de navigation clairs
for(const n of ["tools:'Outils'","archi:'Architecture'","panel:'Propriétés'","draw:'Dessiner'"])
  assert(app.includes(n),n);
// Ruban défilable par groupes, onglets visibles
assert(css.includes('scroll-snap-type:x proximity'));
assert(css.includes('#ribbonTabs{flex:none'));
console.log('Tests interface visible et arrangée 3.6.0 VECTORA : OK ('+tools.length+' outils dans le ruban)');
