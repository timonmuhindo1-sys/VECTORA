'use strict';
/* VECTORA — première partie : dessin technique 2D, sauvegarde locale (hors ligne),
   export SVG et DXF. La vue 3D et l'intelligence artificielle viendront ensuite. */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

let entities = [];           // éléments du dessin
let tool = 'select';
let view = { x: 80, y: 80, scale: 40 }; // 1 unité = 40 px au départ
let draft = null;            // élément en cours de dessin
let selected = -1;
let undoStack = [], redoStack = [];
let panning = null;

const layerColors = { 'Murs':'#38bdf8', 'Portes et fenêtres':'#fbbf24', 'Cotations':'#34d399', 'Texte':'#f472b6', 'Mobilier':'#a78bfa' };

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  canvas.width = r.width * devicePixelRatio;
  canvas.height = r.height * devicePixelRatio;
  draw();
}
addEventListener('resize', resize);

const toWorld = (px, py) => ({ x: (px - view.x) / view.scale, y: (py - view.y) / view.scale });
const toScreen = (x, y) => ({ x: x * view.scale + view.x, y: y * view.scale + view.y });
function snap(p) {
  if (!$('snapInput').checked) return p;
  return { x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 };
}
function mousePos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function style() {
  return { layer: $('layerSelect').value, color: $('colorInput').value, width: +$('widthInput').value };
}
function status(msg) { $('status').textContent = msg; }
function pushUndo() {
  undoStack.push(JSON.stringify(entities));
  if (undoStack.length > 100) undoStack.shift();
  redoStack = [];
}
function autosave() {
  try { localStorage.setItem('vectora-drawing', JSON.stringify(entities)); } catch (e) {}
  $('count').textContent = entities.length + (entities.length > 1 ? ' éléments' : ' élément');
}
function commit(ent) {
  pushUndo();
  entities.push(ent);
  draft = null;
  autosave(); draw();
  status('Élément ajouté. Continuez ou changez d\'outil.');
}

/* ---------- Dessin à l'écran ---------- */
function drawEntity(e, highlight) {
  ctx.strokeStyle = highlight ? '#facc15' : e.color;
  ctx.fillStyle = highlight ? '#facc15' : e.color;
  ctx.lineWidth = (e.width || 2) + (highlight ? 1 : 0);
  ctx.beginPath();
  if (e.type === 'line' || e.type === 'dimension') {
    const a = toScreen(e.x1, e.y1), b = toScreen(e.x2, e.y2);
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    if (e.type === 'dimension') {
      const d = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
      for (const p of [a, b]) { ctx.beginPath(); ctx.moveTo(p.x - 5, p.y + 5); ctx.lineTo(p.x + 5, p.y - 5); ctx.stroke(); }
      ctx.font = '13px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(d.toFixed(2) + ' ' + $('unitSelect').value, (a.x + b.x) / 2, (a.y + b.y) / 2 - 8);
    }
  } else if (e.type === 'rect') {
    const a = toScreen(e.x1, e.y1), b = toScreen(e.x2, e.y2);
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  } else if (e.type === 'circle') {
    const c = toScreen(e.cx, e.cy);
    ctx.arc(c.x, c.y, Math.abs(e.r) * view.scale, 0, Math.PI * 2); ctx.stroke();
  } else if (e.type === 'arc') {
    const c = toScreen(e.cx, e.cy);
    ctx.arc(c.x, c.y, Math.abs(e.r) * view.scale, e.a1, e.a2); ctx.stroke();
  } else if (e.type === 'polyline') {
    e.points.forEach((p, i) => { const s = toScreen(p.x, p.y); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); });
    ctx.stroke();
  } else if (e.type === 'text') {
    const s = toScreen(e.x, e.y);
    ctx.font = '16px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(e.text, s.x, s.y);
  }
}
function draw() {
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  const w = canvas.width / devicePixelRatio, h = canvas.height / devicePixelRatio;
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, w, h);
  if ($('gridInput').checked) {
    const step = view.scale;
    if (step > 6) {
      ctx.strokeStyle = 'rgba(56,189,248,.13)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = view.x % step; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = view.y % step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
    }
  }
  // axes
  ctx.strokeStyle = 'rgba(148,163,184,.5)'; ctx.beginPath();
  ctx.moveTo(0, view.y); ctx.lineTo(w, view.y); ctx.moveTo(view.x, 0); ctx.lineTo(view.x, h); ctx.stroke();
  entities.forEach((e, i) => drawEntity(e, i === selected));
  if (draft) drawEntity(draft, false);
}

/* ---------- Outils ---------- */
document.querySelectorAll('#tools .tool').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('#tools .tool').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    tool = btn.dataset.tool;
    draft = null; selected = -1; draw();
    const hints = { select:'Cliquez sur un élément pour le sélectionner.', line:'Cliquez le premier point, puis le deuxième point.',
      rect:'Cliquez un coin, puis le coin opposé.', circle:'Cliquez le centre, puis un point du bord.',
      polyline:'Cliquez chaque point. Double-cliquez pour terminer.', arc:'Cliquez le centre, le début, puis la fin de l\'arc.',
      text:'Cliquez à l\'endroit du texte.', dimension:'Cliquez les deux points à mesurer.', pan:'Glissez pour déplacer la vue.' };
    $('hint').textContent = hints[tool] || '';
    status('Outil : ' + btn.textContent.trim());
  };
});
$('layerSelect').onchange = e => { $('colorInput').value = layerColors[e.target.value] || '#38bdf8'; };
$('gridInput').onchange = draw;

function hitTest(p) {
  const tol = 8 / view.scale;
  for (let i = entities.length - 1; i >= 0; i--) {
    const e = entities[i];
    if (e.type === 'line' || e.type === 'dimension') {
      const d = distToSegment(p, e); if (d < tol) return i;
    } else if (e.type === 'rect') {
      const x1 = Math.min(e.x1, e.x2), x2 = Math.max(e.x1, e.x2), y1 = Math.min(e.y1, e.y2), y2 = Math.max(e.y1, e.y2);
      if (p.x > x1 - tol && p.x < x2 + tol && p.y > y1 - tol && p.y < y2 + tol) return i;
    } else if (e.type === 'circle' || e.type === 'arc') {
      if (Math.abs(Math.hypot(p.x - e.cx, p.y - e.cy) - Math.abs(e.r)) < tol) return i;
    } else if (e.type === 'polyline') {
      for (let j = 0; j + 1 < e.points.length; j++)
        if (distToSegment(p, { x1: e.points[j].x, y1: e.points[j].y, x2: e.points[j+1].x, y2: e.points[j+1].y }) < tol) return i;
    } else if (e.type === 'text') {
      if (Math.abs(p.x - e.x) < 2 && Math.abs(p.y - e.y) < 0.6) return i;
    }
  }
  return -1;
}
function distToSegment(p, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (s.x1 + t * dx), p.y - (s.y1 + t * dy));
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  const m = mousePos(e);
  if (e.button === 2 || e.button === 1 || tool === 'pan') { panning = m; return; }
  const p = snap(toWorld(m.x, m.y));
  const st = style();
  if (tool === 'select') { selected = hitTest(toWorld(m.x, m.y)); draw(); status(selected >= 0 ? 'Élément sélectionné. Suppr pour effacer.' : 'Prêt'); return; }
  if (tool === 'text') {
    const t = prompt('Texte à écrire :');
    if (t) commit({ type: 'text', x: p.x, y: p.y, text: t, ...st });
    return;
  }
  if (!draft) {
    if (tool === 'line' || tool === 'dimension') draft = { type: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, ...st };
    else if (tool === 'rect') draft = { type: 'rect', x1: p.x, y1: p.y, x2: p.x, y2: p.y, ...st };
    else if (tool === 'circle') draft = { type: 'circle', cx: p.x, cy: p.y, r: 0, ...st };
    else if (tool === 'arc') draft = { type: 'arc', cx: p.x, cy: p.y, r: 0, a1: 0, a2: 0, step: 1, ...st };
    else if (tool === 'polyline') draft = { type: 'polyline', points: [p], ...st };
    status('Premier point posé. Cliquez le point suivant.');
  } else if (tool === 'polyline') {
    draft.points.push(p); draw();
  } else if (tool === 'arc' && draft.step === 1) {
    draft.r = Math.hypot(p.x - draft.cx, p.y - draft.cy);
    draft.a1 = Math.atan2(p.y - draft.cy, p.x - draft.cx);
    draft.a2 = draft.a1; draft.step = 2; draw();
    status('Cliquez la fin de l\'arc.');
  } else {
    updateDraft(p);
    const done = draft; delete done.step;
    commit(done);
  }
});
canvas.addEventListener('dblclick', () => {
  if (tool === 'polyline' && draft && draft.points.length > 1) commit(draft);
});
function updateDraft(p) {
  if (!draft) return;
  if (draft.type === 'line' || draft.type === 'dimension' || draft.type === 'rect') { draft.x2 = p.x; draft.y2 = p.y; }
  else if (draft.type === 'circle') draft.r = Math.hypot(p.x - draft.cx, p.y - draft.cy);
  else if (draft.type === 'arc') {
    if (draft.step === 1) { draft.r = Math.hypot(p.x - draft.cx, p.y - draft.cy); draft.a1 = draft.a2 = Math.atan2(p.y - draft.cy, p.x - draft.cx); }
    else draft.a2 = Math.atan2(p.y - draft.cy, p.x - draft.cx);
  }
  else if (draft.type === 'polyline') { /* aperçu simple */ }
}
canvas.addEventListener('pointermove', e => {
  const m = mousePos(e);
  if (panning) { view.x += m.x - panning.x; view.y += m.y - panning.y; panning = m; draw(); return; }
  const p = snap(toWorld(m.x, m.y));
  $('coords').textContent = 'X : ' + p.x.toFixed(2) + ' · Y : ' + p.y.toFixed(2) + ' ' + $('unitSelect').value;
  if (draft) { updateDraft(p); draw(); }
});
addEventListener('pointerup', () => panning = null);
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const m = mousePos(e), before = toWorld(m.x, m.y);
  view.scale = Math.max(4, Math.min(400, view.scale * (e.deltaY < 0 ? 1.12 : 0.89)));
  const after = toScreen(before.x, before.y);
  view.x += m.x - after.x; view.y += m.y - after.y;
  draw();
}, { passive: false });

/* ---------- Actions ---------- */
function undo() { if (!undoStack.length) return; redoStack.push(JSON.stringify(entities)); entities = JSON.parse(undoStack.pop()); selected = -1; autosave(); draw(); }
function redo() { if (!redoStack.length) return; undoStack.push(JSON.stringify(entities)); entities = JSON.parse(redoStack.pop()); selected = -1; autosave(); draw(); }
$('btnUndo').onclick = undo; $('btnRedo').onclick = redo;
$('btnDelete').onclick = () => {
  if (selected < 0) { status('Sélectionnez d\'abord un élément.'); return; }
  pushUndo(); entities.splice(selected, 1); selected = -1; autosave(); draw(); status('Élément supprimé.');
};
$('btnNew').onclick = () => {
  if (entities.length && !confirm('Commencer un nouveau dessin ? Le dessin actuel sera effacé de l\'écran.')) return;
  pushUndo(); entities = []; selected = -1; autosave(); draw(); status('Nouveau dessin.');
};
$('btnZoomFit').onclick = () => { view = { x: 80, y: 80, scale: 40 }; draw(); };
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') undo();
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') redo();
  else if (e.key === 'Delete' || e.key === 'Backspace') $('btnDelete').click();
  else if (e.key === 'Escape') { draft = null; draw(); }
  else {
    const keys = { v:'select', l:'line', r:'rect', c:'circle', p:'polyline', a:'arc', t:'text', d:'dimension', h:'pan' };
    const t = keys[e.key.toLowerCase()];
    if (t) document.querySelector('[data-tool="' + t + '"]').click();
  }
});
function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
$('btnSave').onclick = () => { download('dessin.vectora.json', JSON.stringify({ app: 'VECTORA', version: 1, entities }, null, 2), 'application/json'); status('Travail sauvegardé dans un fichier.'); };
$('btnOpen').onclick = () => $('fileInput').click();
$('fileInput').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(txt => {
    try { const data = JSON.parse(txt); pushUndo(); entities = data.entities || data; autosave(); draw(); status('Dessin ouvert.'); }
    catch (err) { alert('Ce fichier ne peut pas être ouvert par VECTORA.'); }
  });
};

/* ---------- Export SVG ---------- */
$('btnSVG').onclick = () => {
  let body = '';
  for (const e of entities) {
    const s = 'stroke="' + e.color + '" fill="none" stroke-width="' + (e.width / 20) + '"';
    if (e.type === 'line' || e.type === 'dimension') body += '<line x1="' + e.x1 + '" y1="' + e.y1 + '" x2="' + e.x2 + '" y2="' + e.y2 + '" ' + s + '/>';
    else if (e.type === 'rect') body += '<rect x="' + Math.min(e.x1, e.x2) + '" y="' + Math.min(e.y1, e.y2) + '" width="' + Math.abs(e.x2 - e.x1) + '" height="' + Math.abs(e.y2 - e.y1) + '" ' + s + '/>';
    else if (e.type === 'circle') body += '<circle cx="' + e.cx + '" cy="' + e.cy + '" r="' + Math.abs(e.r) + '" ' + s + '/>';
    else if (e.type === 'polyline') body += '<polyline points="' + e.points.map(p => p.x + ',' + p.y).join(' ') + '" ' + s + '/>';
    else if (['wall','door','window','hatch'].includes(e.type)) for (const sg of entitySegments(e)) body += '<line x1="'+sg[0]+'" y1="'+sg[1]+'" x2="'+sg[2]+'" y2="'+sg[3]+'" '+s+'/>';
    else if (e.type === 'text') body += '<text x="' + e.x + '" y="' + e.y + '" fill="' + e.color + '" font-size="0.5">' + e.text.replace(/[<>&]/g, '') + '</text>';
  }
  download('dessin.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 60 45">' + body + '</svg>', 'image/svg+xml');
  status('Fichier SVG exporté.');
};

/* ---------- Export DXF (compatible AutoCAD) ---------- */
$('btnDXF').onclick = () => {
  const layers = [...new Set(entities.map(e => e.layer || '0'))];
  let dxf = '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n0\nENDSEC\n';
  dxf += '0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n' + layers.length + '\n';
  for (const name of layers) dxf += '0\nLAYER\n2\n' + name + '\n70\n0\n62\n7\n6\nContinuous\n';
  dxf += '0\nENDTAB\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n';
  const line = (x1, y1, x2, y2, layer) => '0\nLINE\n8\n' + layer + '\n10\n' + x1 + '\n20\n' + (-y1) + '\n30\n0\n11\n' + x2 + '\n21\n' + (-y2) + '\n31\n0\n';
  for (const e of entities) {
    const layer = e.layer || '0';
    if (e.type === 'line' || e.type === 'dimension') dxf += line(e.x1, e.y1, e.x2, e.y2, layer);
    else if (e.type === 'rect') {
      dxf += line(e.x1, e.y1, e.x2, e.y1, layer) + line(e.x2, e.y1, e.x2, e.y2, layer)
           + line(e.x2, e.y2, e.x1, e.y2, layer) + line(e.x1, e.y2, e.x1, e.y1, layer);
    } else if (e.type === 'circle') {
      dxf += '0\nCIRCLE\n8\n' + layer + '\n10\n' + e.cx + '\n20\n' + (-e.cy) + '\n30\n0\n40\n' + Math.abs(e.r) + '\n';
    } else if (e.type === 'arc') {
      const deg = a => ((-a * 180 / Math.PI) % 360 + 360) % 360;
      dxf += '0\nARC\n8\n' + layer + '\n10\n' + e.cx + '\n20\n' + (-e.cy) + '\n30\n0\n40\n' + Math.abs(e.r)
           + '\n50\n' + deg(e.a2) + '\n51\n' + deg(e.a1) + '\n';
    } else if (e.type === 'polyline') {
      for (let j = 0; j + 1 < e.points.length; j++)
        dxf += line(e.points[j].x, e.points[j].y, e.points[j+1].x, e.points[j+1].y, layer);
    } else if (['wall','door','window','hatch'].includes(e.type)) {
      for (const sg of entitySegments(e)) dxf += line(sg[0],sg[1],sg[2],sg[3],layer);
    } else if (e.type === 'text') {
      dxf += '0\nTEXT\n8\n' + layer + '\n10\n' + e.x + '\n20\n' + (-e.y) + '\n30\n0\n40\n0.5\n1\n' + e.text + '\n';
    }
  }
  dxf += '0\nENDSEC\n0\nEOF\n';
  download('dessin.dxf', dxf, 'application/dxf');
  status('Fichier DXF exporté. Il peut s\'ouvrir dans AutoCAD.');
};

/* ---------- Démarrage : retrouver le travail sauvegardé ---------- */
try {
  const saved = localStorage.getItem('vectora-drawing');
  if (saved) entities = JSON.parse(saved);
} catch (e) {}
autosave();
resize();
if (entities.length) status('Votre dernier travail a été retrouvé.');

/* ================= Deuxième partie : plus d'outils ================= */
let mode3D = false;
let pending = null; // {action, index, base}
const hiddenLayers = new Set();

/* Accrochage aux extrémités existantes */
const _snap = snap;
snap = function (p) {
  let best = null, bd = 0.35;
  const pts = [];
  for (const e of entities) {
    if (e.x1 !== undefined) pts.push({x:e.x1,y:e.y1},{x:e.x2,y:e.y2});
    if (e.cx !== undefined) pts.push({x:e.cx,y:e.cy});
    if (e.points) pts.push(...e.points);
  }
  for (const q of pts) { const d = Math.hypot(p.x-q.x, p.y-q.y); if (d < bd) { bd = d; best = q; } }
  return best ? {x:best.x, y:best.y} : _snap(p);
};

/* Segments simples d'un élément (pour murs, portes, fenêtres, hachures, exports, 3D) */
function entitySegments(e) {
  const seg = [];
  if (e.type === 'line' || e.type === 'dimension') seg.push([e.x1,e.y1,e.x2,e.y2]);
  else if (e.type === 'rect') seg.push([e.x1,e.y1,e.x2,e.y1],[e.x2,e.y1,e.x2,e.y2],[e.x2,e.y2,e.x1,e.y2],[e.x1,e.y2,e.x1,e.y1]);
  else if (e.type === 'polyline') for (let j=0;j+1<e.points.length;j++) seg.push([e.points[j].x,e.points[j].y,e.points[j+1].x,e.points[j+1].y]);
  else if (e.type === 'wall' || e.type === 'window') {
    const dx=e.x2-e.x1, dy=e.y2-e.y1, len=Math.hypot(dx,dy)||1, t=(e.thickness||0.2)/2;
    const nx=-dy/len*t, ny=dx/len*t;
    seg.push([e.x1+nx,e.y1+ny,e.x2+nx,e.y2+ny],[e.x1-nx,e.y1-ny,e.x2-nx,e.y2-ny],
             [e.x1+nx,e.y1+ny,e.x1-nx,e.y1-ny],[e.x2+nx,e.y2+ny,e.x2-nx,e.y2-ny]);
    if (e.type==='window') seg.push([e.x1,e.y1,e.x2,e.y2]);
  } else if (e.type === 'door') {
    seg.push([e.x,e.y,e.x+e.size,e.y]);
    let prev=null;
    for (let i=0;i<=16;i++){ const a=i/16*Math.PI/2, q=[e.x+Math.cos(a)*e.size, e.y-Math.sin(a)*e.size];
      if(prev) seg.push([prev[0],prev[1],q[0],q[1]]); prev=q; }
  } else if (e.type === 'hatch') {
    const x1=Math.min(e.x1,e.x2),x2=Math.max(e.x1,e.x2),y1=Math.min(e.y1,e.y2),y2=Math.max(e.y1,e.y2);
    for (let d=-(y2-y1); d<(x2-x1); d+=0.35) {
      const pts=[];
      // ligne à 45° : y = x - d, intersectée avec le rectangle
      let xa=Math.max(x1, y1+d), xb=Math.min(x2, y2+d);
      if (xb>xa) seg.push([xa, xa-d, xb, xb-d]);
    }
    seg.push([x1,y1,x2,y1],[x2,y1,x2,y2],[x2,y2,x1,y2],[x1,y2,x1,y1]);
  }
  return seg;
}
const _drawEntity = drawEntity;
drawEntity = function (e, highlight) {
  if (['wall','door','window','hatch'].includes(e.type)) {
    ctx.strokeStyle = highlight ? '#facc15' : e.color;
    ctx.lineWidth = (e.width||2) + (highlight?1:0);
    ctx.beginPath();
    for (const s of entitySegments(e)) { const a=toScreen(s[0],s[1]), b=toScreen(s[2],s[3]); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); }
    ctx.stroke();
  } else _drawEntity(e, highlight);
};
const _draw = draw;
draw = function () {
  if (mode3D) return draw3D();
  const all = entities;
  entities = all.filter(e => !hiddenLayers.has(e.layer));
  _draw();
  entities = all;
};
/* Aperçu 3D simple : les murs et rectangles montent en hauteur */
function draw3D() {
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  const w=canvas.width/devicePixelRatio, h=canvas.height/devicePixelRatio;
  ctx.fillStyle='#0b1220'; ctx.fillRect(0,0,w,h);
  const H=3, iso=(x,y,z)=>({x: view.x + (x-y)*0.866*view.scale*0.7, y: view.y + ((x+y)*0.5 - z)*view.scale*0.7});
  const segs=[];
  for (const e of entities) if (!hiddenLayers.has(e.layer)) segs.push(...entitySegments(e).map(s=>({s,color:e.color})));
  ctx.lineWidth=1.6;
  for (const {s,color} of segs) {
    ctx.strokeStyle=color; ctx.beginPath();
    let a=iso(s[0],s[1],0), b=iso(s[2],s[3],0); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y);
    a=iso(s[0],s[1],H); b=iso(s[2],s[3],H); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y);
    a=iso(s[0],s[1],0); b=iso(s[0],s[1],H); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y);
    a=iso(s[2],s[3],0); b=iso(s[2],s[3],H); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y);
    ctx.stroke();
  }
  ctx.fillStyle='#7dd3fc'; ctx.font='14px system-ui'; ctx.textAlign='left';
  ctx.fillText('Vue 3D — hauteur des murs : 3 ' + $('unitSelect').value + ' · cliquez Vue 3D pour revenir en 2D', 14, 24);
}
$('btn3D').onclick = () => { mode3D = !mode3D; $('btn3D').classList.toggle('active', mode3D); draw(); status(mode3D ? 'Vue 3D' : 'Vue 2D'); };

/* Calques visibles */
(function buildLayerVisibility(){
  const box = $('layerVisibility');
  for (const name of Object.keys(layerColors)) {
    const lab=document.createElement('label');
    lab.innerHTML = '<input type="checkbox" checked> ' + name;
    lab.querySelector('input').onchange = ev => { ev.target.checked ? hiddenLayers.delete(name) : hiddenLayers.add(name); draw(); };
    box.appendChild(lab);
  }
})();

/* Transformations */
function entityCenter(e){
  if (e.cx!==undefined) return {x:e.cx,y:e.cy};
  if (e.points) return {x:e.points.reduce((a,p)=>a+p.x,0)/e.points.length, y:e.points.reduce((a,p)=>a+p.y,0)/e.points.length};
  if (e.x!==undefined) return {x:e.x,y:e.y};
  return {x:(e.x1+e.x2)/2, y:(e.y1+e.y2)/2};
}
function transformEntity(e, fn){
  const c=JSON.parse(JSON.stringify(e));
  const map=(x,y)=>fn(x,y);
  if (c.x1!==undefined){ let a=map(c.x1,c.y1),b=map(c.x2,c.y2); c.x1=a.x;c.y1=a.y;c.x2=b.x;c.y2=b.y; }
  if (c.cx!==undefined){ let a=map(c.cx,c.cy); c.cx=a.x;c.cy=a.y; }
  if (c.points) c.points=c.points.map(p=>map(p.x,p.y));
  if (c.x!==undefined && c.type!=='rect'){ let a=map(c.x,c.y); c.x=a.x;c.y=a.y; }
  return c;
}
const extraTools=['wall','door','window','move','copy','rotate','mirror','offset','hatch','measure','area'];
canvas.addEventListener('pointerdown', e => {
  if (!extraTools.includes(tool) || e.button!==0) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const m=mousePos(e), raw=toWorld(m.x,m.y), p=snap(raw), st=style();
  const ortho = q => ($('orthoInput').checked && draft) ? (Math.abs(q.x-draft.x1)>Math.abs(q.y-draft.y1) ? {x:q.x,y:draft.y1} : {x:draft.x1,y:q.y}) : q;
  if (tool==='door') { commit({type:'door',x:p.x,y:p.y,size:0.9,...st,layer:'Portes et fenêtres',color:layerColors['Portes et fenêtres']}); return; }
  if (tool==='area') {
    const i=hitTest(raw); if(i<0){status('Cliquez un rectangle ou un cercle.');return;}
    const en=entities[i]; let a=null;
    if(en.type==='rect'||en.type==='hatch') a=Math.abs(en.x2-en.x1)*Math.abs(en.y2-en.y1);
    else if(en.type==='circle') a=Math.PI*en.r*en.r;
    status(a===null?'Surface : choisissez un rectangle ou un cercle.':'Surface : '+a.toFixed(2)+' '+$('unitSelect').value+'²');
    selected=i; draw(); return;
  }
  if (tool==='hatch') {
    const i=hitTest(raw);
    if(i<0||entities[i].type!=='rect'){status('Cliquez d\'abord un rectangle à hachurer.');return;}
    const r=entities[i]; commit({type:'hatch',x1:r.x1,y1:r.y1,x2:r.x2,y2:r.y2,...st}); return;
  }
  if (tool==='offset') {
    const i=hitTest(raw); if(i<0){status('Cliquez une ligne, un rectangle ou un cercle.');return;}
    const d=parseFloat(prompt('Distance du décalage (en '+$('unitSelect').value+') :','0.5'));
    if(!d) return;
    const en=JSON.parse(JSON.stringify(entities[i]));
    if(en.type==='circle') en.r=Math.abs(en.r)+d;
    else if(en.type==='rect'){ const sx=en.x2>en.x1?1:-1, sy=en.y2>en.y1?1:-1; en.x1-=d*sx;en.y1-=d*sy;en.x2+=d*sx;en.y2+=d*sy; }
    else if(en.type==='line'||en.type==='wall'||en.type==='window'){
      const dx=en.x2-en.x1,dy=en.y2-en.y1,len=Math.hypot(dx,dy)||1,nx=-dy/len*d,ny=dx/len*d;
      en.x1+=nx;en.y1+=ny;en.x2+=nx;en.y2+=ny;
    } else { status('Décaler marche sur ligne, rectangle, cercle, mur, fenêtre.'); return; }
    commit(en); return;
  }
  if (['move','copy','rotate','mirror'].includes(tool)) {
    if (!pending) {
      const i=hitTest(raw); if(i<0){status('Cliquez d\'abord l\'élément.');return;}
      pending={action:tool,index:i,base:p}; selected=i; draw();
      status(tool==='mirror'?'Cliquez la ligne du miroir (verticale).':tool==='rotate'?'Cliquez le point de rotation autour du centre.':'Cliquez la nouvelle place.');
      return;
    }
    const en=entities[pending.index], center=entityCenter(en); let out;
    if (pending.action==='move'||pending.action==='copy') {
      const dx=p.x-pending.base.x, dy=p.y-pending.base.y;
      out=transformEntity(en,(x,y)=>({x:x+dx,y:y+dy}));
    } else if (pending.action==='rotate') {
      const ang=Math.atan2(p.y-center.y,p.x-center.x), cos=Math.cos(ang), sin=Math.sin(ang);
      out=transformEntity(en,(x,y)=>{const dx=x-center.x,dy=y-center.y;return{x:center.x+dx*cos-dy*sin,y:center.y+dx*sin+dy*cos};});
      if(out.type==='rect') out={type:'polyline',points:[{x:out.x1,y:out.y1},{x:out.x2,y:out.y1},{x:out.x2,y:out.y2},{x:out.x1,y:out.y2},{x:out.x1,y:out.y1}],layer:en.layer,color:en.color,width:en.width};
    } else { // mirror vertical
      out=transformEntity(en,(x,y)=>({x:2*p.x-x,y}));
    }
    pushUndo();
    if (pending.action==='copy') entities.push(out); else entities[pending.index]=out;
    pending=null; autosave(); draw(); status('Fait.');
    return;
  }
  // wall, window, measure : deux clics
  if (!draft) {
    draft={type:tool==='measure'?'dimension':tool,x1:p.x,y1:p.y,x2:p.x,y2:p.y,thickness:tool==='wall'?0.2:0.15,...st};
    if(tool==='wall'){draft.layer='Murs';}
    if(tool==='window'){draft.layer='Portes et fenêtres';draft.color=layerColors['Portes et fenêtres'];}
    status('Premier point posé. Cliquez le deuxième point.');
  } else {
    const q=ortho(p); draft.x2=q.x; draft.y2=q.y;
    if (tool==='measure') {
      const d=Math.hypot(draft.x2-draft.x1,draft.y2-draft.y1);
      status('Distance mesurée : '+d.toFixed(2)+' '+$('unitSelect').value);
      draft=null; draw();
    } else commit(draft);
  }
}, true);
/* Aperçu des murs/fenêtres pendant le dessin */
const _updateDraft = updateDraft;
updateDraft = function(p){
  if (draft && (draft.type==='wall'||draft.type==='window')) {
    let q=p;
    if ($('orthoInput').checked) q = Math.abs(p.x-draft.x1)>Math.abs(p.y-draft.y1) ? {x:p.x,y:draft.y1} : {x:draft.x1,y:p.y};
    draft.x2=q.x; draft.y2=q.y; return;
  }
  _updateDraft(p);
};
/* Hints des nouveaux outils */
document.querySelectorAll('#tools .tool').forEach(btn=>{
  btn.addEventListener('click',()=>{
    pending=null;
    const hints={wall:'Cliquez le début du mur, puis la fin.',door:'Cliquez l\'endroit de la porte.',
      window:'Cliquez le début de la fenêtre, puis la fin.',move:'Cliquez l\'élément, puis sa nouvelle place.',
      copy:'Cliquez l\'élément, puis la place de la copie.',rotate:'Cliquez l\'élément, puis le point de rotation.',
      mirror:'Cliquez l\'élément, puis la ligne du miroir.',offset:'Cliquez une ligne, un rectangle ou un cercle.',
      hatch:'Cliquez un rectangle pour le hachurer.',measure:'Cliquez les deux points à mesurer.',area:'Cliquez un rectangle ou un cercle.'};
    if(hints[btn.dataset.tool]) $('hint').textContent=hints[btn.dataset.tool];
  });
});
draw();
/* Sélection aussi pour murs, portes, fenêtres, hachures */
const _hitTest = hitTest;
hitTest = function (p) {
  const tol = 8 / view.scale;
  for (let i = entities.length - 1; i >= 0; i--) {
    const e = entities[i];
    if (['wall','door','window','hatch'].includes(e.type)) {
      for (const s of entitySegments(e))
        if (distToSegment(p, {x1:s[0],y1:s[1],x2:s[2],y2:s[3]}) < tol) return i;
    }
  }
  return _hitTest(p);
};
