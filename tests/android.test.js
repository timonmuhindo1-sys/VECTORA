'use strict';
const assert=require('assert');const G=require('../geometry.js');
assert.strictEqual(G.snapToGrid(1.24,0.5),1);
assert.strictEqual(G.snapToGrid(1.26,0.5),1.5);
assert.strictEqual(G.snapToGrid(3.7,0),3.7);
assert(G.touchTolerance(10)>G.touchTolerance(100));
assert(G.touchTolerance(1000)>=0.05);
console.log('Tests améliorations Android VECTORA : OK');
