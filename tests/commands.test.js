'use strict';
const assert=require('assert');const G=require('../geometry.js');
assert.strictEqual(G.parseOption('C'),'close');
assert.strictEqual(G.parseOption('fermer'),'close');
assert.strictEqual(G.parseOption('Rayon'),'radius');
assert.strictEqual(G.parseOption('D'),'diameter');
assert.strictEqual(G.parseOption('annuler'),'undo');
assert.strictEqual(G.parseOption('xyz'),null);
// POLAR : angle accroché à 15 degrés, longueur conservée
const p=G.polarSnap({x:0,y:0},{x:10,y:1},15);
assert(Math.abs(Math.hypot(p.x,p.y)-Math.hypot(10,1))<1e-9);
assert(Math.abs(Math.atan2(p.y,p.x))<1e-9); // ramené à 0 degré
const p2=G.polarSnap({x:0,y:0},{x:1,y:10},15);
assert(Math.abs(Math.atan2(p2.y,p2.x)*180/Math.PI-90)<1e-9);
console.log('Tests commandes et POLAR VECTORA : OK');
