'use strict';
const assert=require('assert');const G=require('../geometry.js');
assert.strictEqual(G.shouldUpdateModule(null,'1.0.0'),true);
assert.strictEqual(G.shouldUpdateModule('1.0.0','1.1.0'),true);
assert.strictEqual(G.shouldUpdateModule('1.1.0','1.1.0'),false);
assert.strictEqual(G.shouldUpdateModule('2.0.0','1.0.0'),false);
console.log('Tests modules distants VECTORA : OK');
