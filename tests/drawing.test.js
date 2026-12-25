'use strict';
const assert=require('assert');const G=require('../geometry.js');
const near=(a,b)=>Math.abs(a-b)<1e-9;
// LINE en chaîne : 3 points = 2 segments
assert.strictEqual(G.chainSegments([{x:0,y:0},{x:1,y:0},{x:1,y:1}]).length,2);
// RECTANGLE : 4 coins, surface
const c=G.rectCorners({x:0,y:0},{x:4,y:3});
assert.strictEqual(c.length,4);assert(near(G.polygonArea(c),12));
// POLYGON : 6 côtés, points sur le cercle
const hex=G.polygonPoints({x:0,y:0},2,6);
assert.strictEqual(hex.length,6);
hex.forEach(p=>assert(near(Math.hypot(p.x,p.y),2)));
// CIRCLE : point au rayon demandé
const cp=G.circlePoint({x:1,y:1},5,90);
assert(near(cp.x,1)&&near(cp.y,6));
// ARC : début et fin exacts
const arc=G.arcPoints({x:0,y:0},3,0,Math.PI/2);
assert(near(arc[0].x,3)&&near(arc[0].y,0));
assert(near(arc[arc.length-1].x,0)&&near(arc[arc.length-1].y,3));
// longueur et angle dynamiques
const la=G.lengthAngle({x:0,y:0},{x:0,y:4});
assert(near(la.length,4)&&near(la.angleDeg,90));
console.log('Tests dessin 2D VECTORA : OK');
