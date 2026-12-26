'use strict';
const assert=require('assert');const G=require('../geometry.js');
assert.strictEqual(G.compareVersions('1.0.0','1.0.0'),0);
assert.strictEqual(G.compareVersions('1.1.0','1.0.0'),1);
assert.strictEqual(G.compareVersions('v2.0.0','1.9.9'),1);
assert.strictEqual(G.compareVersions('1.0.0','1.0.1'),-1);
console.log('Tests mise à jour VECTORA : OK');
