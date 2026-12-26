'use strict';
const assert=require('assert');const G=require('../geometry.js');
function line(id,x1,y1,x2,y2){return{id,type:'line',x1,y1,x2,y2};}
let e=[line('a',0,0,4,0),line('b',0,2,3,3)];
G.solveConstraints(e,[{type:'parallel',a:'a',b:'b'}]);
assert(Math.abs(e[1].y2-e[1].y1)<1e-9);
e=[line('a',0,0,4,0),line('b',0,0,3,1)];
G.solveConstraints(e,[{type:'perpendicular',a:'a',b:'b'}]);
assert(Math.abs(e[1].x2-e[1].x1)<1e-9);
e=[line('a',0,0,4,0),line('b',9,9,12,9)];
G.solveConstraints(e,[{type:'coincident',a:'a',b:'b'}]);
assert.strictEqual(e[1].x1,4);
e=[line('a',2,0,5,5),{id:'c',type:'circle',x:0,y:0,r:1}];
G.solveConstraints(e,[{type:'tangent',a:'a',b:'c'}]);
assert(Math.abs(Math.hypot(e[0].x2,e[0].y2)-1)<1e-9);
e=[line('a',0,0,3,0)];
G.solveConstraints(e,[{type:'distance',a:'a',value:7}]);
assert(Math.abs(e[0].x2-7)<1e-9);
e=[line('a',0,0,4,0)];
G.solveConstraints(e,[{type:'angle',a:'a',value:90}]);
assert(Math.abs(e[0].x2)<1e-9);
e=[{id:'c',type:'circle',x:0,y:0,r:1}];
G.solveConstraints(e,[{type:'radius',a:'c',value:3}]);
assert.strictEqual(e[0].r,3);
e=[line('a',0,0,4,1),line('b',0,2,3,3)];
const r=G.solveConstraints(e,[{type:'horizontal',a:'a'},
  {type:'parallel',a:'a',b:'b'},{type:'horizontal',a:'a'}]);
assert(r.redundant.includes('horizontal'));
const saved=JSON.stringify({entities:e,constraints:[{type:'horizontal',a:'a'}]});
const reopened=JSON.parse(saved);
G.solveConstraints(reopened.entities,reopened.constraints);
assert.strictEqual(reopened.entities[0].y2,reopened.entities[0].y1);
console.log('Tests solveur de contraintes VECTORA : OK');
e=[line('a',0,0,2,1),line('b',9,9,10,10)];
G.solveConstraints(e,[{type:'symmetry',a:'a',b:'b',axis:5}]);
assert.strictEqual(e[1].x1,10);
e=[line('a',0,3,4,3),line('b',0,9,4,9)];
G.solveConstraints(e,[{type:'alignment',a:'a',b:'b'}]);
assert.strictEqual(e[1].y1,3);
// Recalcul après déplacement d'une géométrie contrainte
e=[line('a',0,0,4,0),line('b',0,2,3,3)];
const cons=[{type:'parallel',a:'a',b:'b'}];
G.solveConstraints(e,cons);
e[0].y2=4;G.solveConstraints(e,cons);
assert(Math.abs(Math.atan2(e[1].y2-e[1].y1,e[1].x2-e[1].x1)-
  Math.atan2(4,4))<1e-9);
console.log('Tests contraintes avancées 2.0.0 VECTORA : OK');
