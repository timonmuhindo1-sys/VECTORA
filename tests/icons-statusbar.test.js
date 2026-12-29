'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'style.css'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
// Version 3.4.0 partout
assert(app.includes("const VERSION='3.4.0'"));
assert(html.includes('VECTORA CAD 3.4.0'));
// Chaque outil de la palette a une icône vectorielle dessinée
const tools=[...html.matchAll(/data-tool="([^"]+)"/g)].map(m=>m[1]);
assert(tools.length>=60,'palette: '+tools.length);
for(const t of tools)
  assert(new RegExp("\\b"+t+":'<").test(app),'icône manquante: '+t);
// Icônes des actions (annuler, supprimer, vue 3D...)
for(const a of ['undo','redo','delete','zoomfit','view3d','title','north','print','overkill'])
  assert(new RegExp("\\b"+a+":'<").test(app),'icône action manquante: '+a);
// SVG réel, aucun emoji dans les icônes (carrés sur Android)
assert(app.includes('class="toolIcon"')&&app.includes('viewBox="0 0 24 24"'));
const icons=app.slice(app.indexOf('const TOOL_ICONS'),app.indexOf('function toolIcon'));
assert(!/[\u{1F300}-\u{1FAFF}]/u.test(icons),'emoji dans les icônes');
// Ruban : icône + libellé, toujours branché sur le vrai outil
assert(app.includes("b.innerHTML=toolIcon(toolName)"));
assert(app.includes("target.click()"));
// Palette : icône injectée dans les boutons existants, actions inchangées
assert(app.includes("toolIcon(b.dataset.tool)"));
// Barre d'état type AutoCAD branchée sur les vraies options
for(const [label,id] of [['GRILLE','gridInput'],['ACCROCHAGE','snapInput'],
    ['ORTHO','orthoInput'],['POLAR','polarInput']]){
  assert(app.includes("'"+label+"'"),label);
  assert(app.includes("'"+id+"'"),id);
}
assert(app.includes("input.checked=!input.checked"));
assert(app.includes("dispatchEvent(new Event('change'"));
assert(css.includes('#statusToggles .statusToggle.on'));
assert(css.includes('#ribbon .ribbonBtn'));
console.log('Tests icônes + barre d\'état AutoCAD 3.4.0 VECTORA : OK ('+tools.length+' outils)');
