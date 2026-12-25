'use strict';
const assert=require('assert');const G=require('../geometry.js');
const a={x:0,y:0,z:0,w:4,d:4,h:3},b={x:2,y:0,z:0,w:4,d:4,h:3};
// Union : volume total sans double comptage
const union=G.boxUnion(a,b);
const vol=union.reduce((s,p)=>s+G.boxVolume(p.w,p.d,p.h),0);
assert(Math.abs(vol-(48+48-24))<1e-9);
// Intersection et collision
assert.strictEqual(G.boxesCollide(a,b),true);
assert.strictEqual(G.boxesCollide(a,{x:10,y:10,z:0,w:1,d:1,h:1}),false);
assert.strictEqual(G.boxSurface(2,3,4),52);
// Validation
assert.strictEqual(G.validateSolid({type:'solid',x:0,y:0,w:2,d:2,h:2}).valid,true);
assert.strictEqual(G.validateSolid({type:'solid',x:0,y:0,w:-1,d:2,h:2}).valid,false);
// Performance : 5000 objets, intersections et surfaces
const start=Date.now();let total=0;
for(let i=0;i<5000;i++){const e={x:i%50,y:Math.floor(i/50),z:0,w:1,d:1,h:1};
  total+=G.boxVolume(e.w,e.d,e.h);G.boxIntersect(e,a);}
assert.strictEqual(total,5000);
assert(Date.now()-start<5000,'trop lent');
console.log('Tests bêta VECTORA (union, mesures, performance 5000 objets) : OK');
