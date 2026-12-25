'use strict';
/* Test croisé Android <-> Windows : même format de fichier.
   Simule : plan créé sur Android, enregistré, ouvert sur Windows,
   modifié, enregistré, rouvert sur Android. */
const assert=require('assert');
// 1. Plan créé sur Android
const android={
  app:'VECTORA',version:2,
  entities:[
    {id:'a1',type:'wall',x1:0,y1:0,x2:10,y2:0,layer:'Murs',color:'#38bdf8',width:3,thickness:0.2},
    {id:'a2',type:'door',x:4.5,y:0,size:0.9,angle:0,layer:'Portes et fenêtres',color:'#fb923c',width:3},
    {id:'a3',type:'dimension',x1:0,y1:-1,x2:10,y2:-1,layer:'Cotations',color:'#34d399',width:2},
    {id:'a4',type:'block',name:'Table',x:2,y:2,scale:1,rotation:0,layer:'Mobilier',color:'#f472b6',width:2}
  ],
  layers:[{name:'Murs',color:'#38bdf8'}],
  blocks:{Table:[{type:'rect',x1:-0.6,y1:-0.4,x2:0.6,y2:0.4}]},
  dimStyle:{precision:2,textHeight:0.35}
};
// 2-3. Enregistré puis ouvert sur Windows
const fileFromAndroid=JSON.stringify(android);
const windows=JSON.parse(fileFromAndroid);
assert.strictEqual(windows.entities.length,4);
assert.strictEqual(windows.entities[2].layer,'Cotations');
// 4. Modifié sur Windows : fenêtre ajoutée, porte déplacée
windows.entities.push({id:'w1',type:'window',x1:7,y1:0,x2:8.5,y2:0,thickness:0.15,
  layer:'Portes et fenêtres',color:'#38bdf8',width:2});
windows.entities[1].x=5;
// 5-6. Enregistré puis rouvert sur Android
const backOnAndroid=JSON.parse(JSON.stringify(windows));
// 7. Vérifications : calques, cotations, blocs, dimensions, géométrie
assert.strictEqual(backOnAndroid.entities.length,5);
assert.strictEqual(backOnAndroid.entities[1].x,5);
assert.strictEqual(backOnAndroid.entities[4].type,'window');
assert.strictEqual(backOnAndroid.blocks.Table.length,1);
assert.strictEqual(backOnAndroid.dimStyle.precision,2);
assert.strictEqual(backOnAndroid.layers[0].name,'Murs');
console.log('Test croisé Android <-> Windows VECTORA : OK');
