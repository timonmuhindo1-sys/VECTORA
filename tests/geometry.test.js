'use strict';
const assert = require('assert');
const G = require('../geometry.js');
const near = (a,b)=>Math.abs(a-b)<1e-9;
// distance, milieu, angle
assert(near(G.dist({x:0,y:0},{x:3,y:4}),5));
assert.deepStrictEqual(G.midpoint({x:0,y:0},{x:4,y:2}),{x:2,y:1});
// intersection de deux lignes
const q=G.lineIntersect({x:0,y:0},{x:10,y:10},{x:0,y:10},{x:10,y:0});
assert(near(q.x,5)&&near(q.y,5));
assert.strictEqual(G.lineIntersect({x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}),null);
// surface et périmètre
const sq=[{x:0,y:0},{x:4,y:0},{x:4,y:3},{x:0,y:3}];
assert(near(G.polygonArea(sq),12));
assert(near(G.polygonPerimeter(sq,true),14));
// rotation et miroir
const r=G.rotatePoint({x:1,y:0},{x:0,y:0},Math.PI/2);
assert(near(r.x,0)&&near(r.y,1));
const mi=G.mirrorPoint({x:2,y:3},{x:0,y:0},{x:0,y:10});
assert(near(mi.x,-2)&&near(mi.y,3));
// coordonnées absolues, relatives, polaires
assert.deepStrictEqual(G.parseCoordinate('3,4'),{x:3,y:4});
assert.deepStrictEqual(G.parseCoordinate('@1,2',{x:3,y:4}),{x:4,y:6});
const pol=G.parseCoordinate('10<90');
assert(near(pol.x,0)&&near(pol.y,10));
const polr=G.parseCoordinate('@10<0',{x:5,y:5});
assert(near(polr.x,15)&&near(polr.y,5));
assert.strictEqual(G.parseCoordinate('bonjour'),null);
// identifiants uniques
assert(G.newId()!==G.newId());
console.log('Tous les tests du moteur géométrique VECTORA passent.');
