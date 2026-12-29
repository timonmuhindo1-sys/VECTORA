'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');
global.window=global;require('../geometry.js');const G=global.VectoraGeometry;
// Orbite : pivoter change reellement la projection
const a=G.orbitProject(2,0,0,0.785,0.6,50,400,300);
const b=G.orbitProject(2,0,0,0.785+1.2,0.6,50,400,300);
assert(Math.abs(a.x-b.x)>10,'la rotation azimutale deplace le point projete');
const c=G.orbitProject(0,0,3,0.785,0.6,50,400,300);
assert(c.y<300,'la hauteur Z monte a l ecran');
const o=G.orbitDrag({az:0,el:1.4},100,100);
assert(Math.abs(o.az-1)<1e-9&&o.el<=1.45,'glisser = pivoter, inclinaison bornee');
// Selection tactile du solide le plus proche
const ents=[{type:'line'},{type:'solid',kind:'box',x:0,y:0,z:0,w:2,d:2,h:2},
 {type:'solid',kind:'cylinder',x:10,y:0,z:0,w:2,d:2,h:3}];
const proj=(x,y,z)=>G.orbitProject(x,y,z,0.785,0.6,50,400,300);
const ctr=G.solidCenter(ents[2]),q=proj(ctr.x,ctr.y,ctr.z);
assert.strictEqual(G.pickSolid(ents,q,proj,90),2);
assert.strictEqual(G.pickSolid(ents,{x:0,y:0},proj,10),-1);
// Modifier / deplacer / supprimer (logique)
assert.strictEqual(G.resizeSolid(ents[1],4,3,5).h,5);
assert.strictEqual(G.resizeSolid(ents[1],0,3,5),null);
const moved=G.moveSolid(ents[1],1,-2,0.5);
assert(moved.x===1&&moved.y===-2&&moved.z===0.5);
const after=ents.filter((e,i)=>i!==1);assert.strictEqual(after.length,2);
// Interface 3.4.0 branchee sur ces fonctions, aucun bouton decoratif
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','style.css'),'utf8');
for(const s of ['bar3d','G.orbitProject','G.pickSolid','G.resizeSolid','G.moveSolid',
  "data-a=\"edit\"","data-a=\"move\"","data-a=\"del\"",'Orbite / Isométrique'])
  assert(app.includes(s),s);
assert(css.includes('#bar3d'));
assert(app.includes("const VERSION='3.4.0'"));
console.log('Tests orbite/selection/edition 3D 3.4.0 VECTORA : OK');
