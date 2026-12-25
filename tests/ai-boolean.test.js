'use strict';
const assert=require('assert');const G=require('../geometry.js');
// Booléens boîtes
const a={x:0,y:0,z:0,w:4,d:4,h:3},b={x:2,y:0,z:0,w:4,d:4,h:3};
const inter=G.boxIntersect(a,b);
assert.strictEqual(inter.w,2);
const pieces=G.boxSubtract(a,b);
const vol=pieces.reduce((s,p)=>s+G.boxVolume(p.w,p.d,p.h),0);
assert(Math.abs(vol-(48-24))<1e-9); // 4*4*3 - intersection 2*4*3
assert.strictEqual(G.boxIntersect(a,{x:10,y:10,z:0,w:1,d:1,h:1}),null);
// IA : comprendre une demande de maison
const r=G.parseHouseRequest('Dessine une maison de 10 mètres sur 12 mètres, avec trois chambres, un salon, une cuisine, une salle de bain et une véranda.');
assert.strictEqual(r.width,10);assert.strictEqual(r.depth,12);
assert.strictEqual(r.bedrooms,3);assert.strictEqual(r.living,1);
assert.strictEqual(r.kitchen,1);assert.strictEqual(r.bathrooms,1);assert.strictEqual(r.veranda,1);
const r2=G.parseHouseRequest("J'ai une parcelle de 12 m sur 15 m, deux chambres et un garage, propose trois plans");
assert.strictEqual(r2.parcel,true);assert.strictEqual(r2.bedrooms,2);assert.strictEqual(r2.garage,1);assert.strictEqual(r2.variants,3);
console.log('Tests booléens et IA VECTORA : OK');
