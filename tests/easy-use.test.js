'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'style.css'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(app.includes("const VERSION='3.6.0'"));
assert(html.includes('VECTORA CAD 3.6.0'));
// Aide de démarrage simple, fermable, réouvrable, branchée sur le vrai outil Ligne
for(const s of ["help.id='startHelp'","Commencer facilement","btnStartLine",
  "btnCloseHelp","btnHelp360","vectora-aide-360",
  "document.querySelector('[data-tool=\"line\"]')"])
  assert(app.includes(s),s);
// Consigne claire pour chaque outil + aide des onglets du ruban
assert(app.includes("Outil '+name+' : touchez le dessin"));
assert(app.includes('tabHelp'));
assert(app.includes("setAttribute('aria-label'"));
// Gros boutons tactiles lisibles sur téléphone
for(const s of ['#ribbon .ribbonBtn{min-width:66px;min-height:66px;',
  '#tools button{min-height:62px;','#mobileNav button{min-height:56px',
  '#commandInput{min-height:48px;','#startHelp{position:absolute'])
  assert(css.includes(s),s);
// Aucun emoji dans l'aide ajoutée
const block=app.slice(app.indexOf('function easy360'));
assert(!/[\u{1F300}-\u{1FAFF}]/u.test(block),'emoji dans aide 3.6.0');
console.log('Tests facilité d\'utilisation 3.6.0 VECTORA : OK');
