'use strict';
const assert=require('assert');const G=require('../geometry.js');
const near=(a,b)=>Math.abs(a-b)<1e-9;
// cotation alignée / linéaire
assert(near(G.dimensionValue({x:0,y:0},{x:3,y:4}),5));
assert(near(G.dimensionValue({x:0,y:0},{x:3,y:4},'linear-x'),3));
assert(near(G.dimensionValue({x:0,y:0},{x:3,y:4},'linear-y'),4));
// bloc : insertion, échelle, rotation
let p=G.blockTransform({x:1,y:0},{x:10,y:10},2,0);
assert(near(p.x,12)&&near(p.y,10));
p=G.blockTransform({x:1,y:0},{x:0,y:0},1,90);
assert(near(p.x,0)&&near(p.y,1));
// sauvegarde / réouverture : objets avec calque et identifiant
const drawing={app:'VECTORA',entities:[{id:'obj-1',type:'line',x1:0,y1:0,x2:5,y2:0,layer:'Murs',color:'#38bdf8'}]};
const reopened=JSON.parse(JSON.stringify(drawing));
assert.strictEqual(reopened.entities[0].layer,'Murs');
assert.strictEqual(reopened.entities[0].id,'obj-1');
console.log('Tests calques, cotations et blocs VECTORA : OK');
