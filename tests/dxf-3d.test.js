'use strict';
const assert=require('assert');const G=require('../geometry.js');
// Export DXF puis réimport : géométrie conservée
const entities=[
 {type:'line',x1:0,y1:0,x2:5,y2:0,layer:'Murs'},
 {type:'circle',cx:2,cy:2,r:1.5,layer:'Murs'},
 {type:'polyline',points:[{x:0,y:0},{x:1,y:0},{x:1,y:1}],layer:'Murs'},
 {type:'text',x:1,y:1,text:'Salon',layer:'Texte'}];
const dxf=G.toDXF(entities);
const back=G.parseDXF(dxf);
assert.strictEqual(back.length,4);
assert.strictEqual(back[0].kind,'LINE');assert.strictEqual(back[0].x2,5);
assert.strictEqual(back[1].kind,'CIRCLE');assert.strictEqual(back[1].r,1.5);
assert.strictEqual(back[2].kind,'LWPOLYLINE');assert.strictEqual(back[2].points.length,3);
assert.strictEqual(back[3].text,'Salon');
// Solides 3D
assert.strictEqual(G.boxVolume(2,3,4),24);
assert.strictEqual(G.solidFaces({x:0,y:0,z:0,w:2,d:3,h:4}).length,6);
console.log('Tests DXF et 3D VECTORA : OK');
