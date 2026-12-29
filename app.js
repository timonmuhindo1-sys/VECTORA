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
      ctx.font = ((window.__dimStyle&&window.__dimStyle.textHeight)||13)+'px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(d.toFixed((window.__dimStyle&&window.__dimStyle.precision)??2) + ' ' + $('unitSelect').value, (a.x + b.x) / 2, (a.y + b.y) / 2 - 8);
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
    else if (['wall','door','window','hatch','ellipse','polygon','stairs','roof','block','spline','point','xline','leader','fill','chamfer','fillet','angdim','raddim','donut','revcloud','symbol'].includes(e.type)) for (const sg of entitySegments(e)) body += '<line x1="'+sg[0]+'" y1="'+sg[1]+'" x2="'+sg[2]+'" y2="'+sg[3]+'" '+s+'/>';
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
    } else if (['wall','door','window','hatch','ellipse','polygon','stairs','roof','block','spline','point','xline','leader','fill','chamfer','fillet','angdim','raddim','donut','revcloud','symbol'].includes(e.type)) {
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
  if (['wall','door','window','hatch','ellipse','polygon','stairs','roof','block','spline','point','xline','leader','fill','chamfer','fillet','angdim','raddim','donut','revcloud','symbol'].includes(e.type)) {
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
    if (['wall','door','window','hatch','ellipse','polygon','stairs','roof','block','spline','point','xline','leader','fill','chamfer','fillet','angdim','raddim','donut','revcloud','symbol'].includes(e.type)) {
      for (const s of entitySegments(e))
        if (distToSegment(p, {x1:s[0],y1:s[1],x2:s[2],y2:s[3]}) < tol) return i;
    }
  }
  return _hitTest(p);
};

/* ================= Troisième partie ================= */
const _entitySegments = entitySegments;
entitySegments = function (e) {
  const seg = [];
  if (e.type === 'ellipse' || e.type === 'polygon') {
    const n = e.type === 'polygon' ? e.sides : 48; let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2 - Math.PI / 2;
      const q = [e.cx + Math.cos(a) * e.rx, e.cy + Math.sin(a) * (e.ry ?? e.rx)];
      if (prev) seg.push([prev[0], prev[1], q[0], q[1]]);
      prev = q;
    }
    return seg;
  }
  if (e.type === 'stairs') {
    const steps = Math.max(3, Math.round(Math.abs(e.y2 - e.y1) / 0.28) || 8);
    seg.push([e.x1,e.y1,e.x1,e.y2],[e.x2,e.y1,e.x2,e.y2]);
    for (let i = 0; i <= steps; i++) { const y = e.y1 + (e.y2-e.y1)*i/steps; seg.push([e.x1,y,e.x2,y]); }
    seg.push([(e.x1+e.x2)/2, e.y1, (e.x1+e.x2)/2, e.y2]);
    return seg;
  }
  if (e.type === 'roof') {
    const x1=Math.min(e.x1,e.x2),x2=Math.max(e.x1,e.x2),y1=Math.min(e.y1,e.y2),y2=Math.max(e.y1,e.y2);
    const inset=Math.min(x2-x1,y2-y1)/2, horiz=(x2-x1)>=(y2-y1);
    seg.push([x1,y1,x2,y1],[x2,y1,x2,y2],[x2,y2,x1,y2],[x1,y2,x1,y1]);
    if (horiz) { const ym=(y1+y2)/2; seg.push([x1+inset,ym,x2-inset,ym],[x1,y1,x1+inset,ym],[x1,y2,x1+inset,ym],[x2,y1,x2-inset,ym],[x2,y2,x2-inset,ym]); }
    else { const xm=(x1+x2)/2; seg.push([xm,y1+inset,xm,y2-inset],[x1,y1,xm,y1+inset],[x2,y1,xm,y1+inset],[x1,y2,xm,y2-inset],[x2,y2,xm,y2-inset]); }
    return seg;
  }
  if (e.type === 'block') {
    const x=e.x, y=e.y, w=e.w, h=e.h;
    seg.push([x,y,x+w,y],[x+w,y,x+w,y+h],[x+w,y+h,x,y+h],[x,y+h,x,y]);
    if (e.kind==='bed') seg.push([x,y+h*0.22,x+w,y+h*0.22],[x+w/2,y,x+w/2,y+h*0.22]);
    else if (e.kind==='sofa') seg.push([x,y+h*0.3,x+w,y+h*0.3],[x+w/3,y+h*0.3,x+w/3,y+h],[x+2*w/3,y+h*0.3,x+2*w/3,y+h]);
    else if (e.kind==='wc') { seg.push([x,y,x+w,y+h*0.35],[x+w,y+h*0.35,x,y+h*0.35]);
      let prev=null; for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,q=[x+w/2+Math.cos(a)*w*0.32,y+h*0.68+Math.sin(a)*h*0.26]; if(prev)seg.push([prev[0],prev[1],q[0],q[1]]); prev=q;} }
    else if (e.kind==='table') for (const [cx,cy] of [[x+0.15,y+0.15],[x+w-0.15,y+0.15],[x+w-0.15,y+h-0.15],[x+0.15,y+h-0.15]])
      seg.push([cx-0.08,cy,cx+0.08,cy],[cx,cy-0.08,cx,cy+0.08]);
    return seg;
  }
  return _entitySegments(e);
};
const _drawEntity3 = drawEntity;
drawEntity = function (e, highlight) {
  if (['ellipse','polygon','stairs','roof','block','spline','point','xline','leader','fill','chamfer','fillet','angdim','raddim','donut','revcloud','symbol'].includes(e.type)) {
    ctx.strokeStyle = highlight ? '#facc15' : e.color;
    ctx.lineWidth = (e.width||2) + (highlight?1:0);
    ctx.beginPath();
    for (const s of entitySegments(e)) { const a=toScreen(s[0],s[1]), b=toScreen(s[2],s[3]); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); }
    ctx.stroke();
  } else _drawEntity3(e, highlight);
};
const _hitTest3 = hitTest;
hitTest = function (p) {
  const tol = 8 / view.scale;
  for (let i = entities.length - 1; i >= 0; i--) {
    const e = entities[i];
    if (['ellipse','polygon','stairs','roof','block','spline','point','xline','leader','fill','chamfer','fillet','angdim','raddim','donut','revcloud','symbol'].includes(e.type))
      for (const s of entitySegments(e))
        if (distToSegment(p,{x1:s[0],y1:s[1],x2:s[2],y2:s[3]}) < tol) return i;
  }
  return _hitTest3(p);
};
function lineIntersect(a,b,c,d){
  const den=(a.x-b.x)*(c.y-d.y)-(a.y-b.y)*(c.x-d.x); if(!den) return null;
  const t=((a.x-c.x)*(c.y-d.y)-(a.y-c.y)*(c.x-d.x))/den;
  return {x:a.x+t*(b.x-a.x), y:a.y+t*(b.y-a.y)};
}
let pending3=null;
const extra3=['ellipse','polygon','stairs','roof','table','bed','sofa','wc','scale','array','trim','extend','explode'];
canvas.addEventListener('pointerdown', e => {
  if (!extra3.includes(tool) || e.button!==0) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const m=mousePos(e), raw=toWorld(m.x,m.y), p=snap(raw), st=style();
  const blocks={table:[1.4,0.9],bed:[1.6,2.0],sofa:[2.0,0.9],wc:[0.8,1.2]};
  if (blocks[tool]) { commit({type:'block',kind:tool,x:p.x,y:p.y,w:blocks[tool][0],h:blocks[tool][1],...st,layer:'Mobilier',color:layerColors['Mobilier']}); return; }
  if (tool==='explode') {
    const i=hitTest(raw); if(i<0){status('Cliquez un élément à décomposer.');return;}
    const segs=entitySegments(entities[i]);
    if(!segs.length){status('Cet élément ne peut pas être décomposé.');return;}
    pushUndo();
    const base=entities[i]; entities.splice(i,1);
    for(const s of segs) entities.push({type:'line',x1:s[0],y1:s[1],x2:s[2],y2:s[3],layer:base.layer,color:base.color,width:base.width});
    autosave(); draw(); status('Élément décomposé en '+segs.length+' lignes.'); return;
  }
  if (tool==='scale'||tool==='array') {
    const i=hitTest(raw); if(i<0){status('Cliquez d\'abord l\'élément.');return;}
    const en=entities[i], c=entityCenter(en);
    if(tool==='scale'){
      const f=parseFloat(prompt('Facteur d\'échelle (2 = deux fois plus grand, 0.5 = moitié) :','2')); if(!f) return;
      pushUndo(); entities[i]=transformEntity(en,(x,y)=>({x:c.x+(x-c.x)*f,y:c.y+(y-c.y)*f}));
      if(entities[i].r) entities[i].r*=f; if(entities[i].rx){entities[i].rx*=f;entities[i].ry*=f;}
      if(entities[i].w){entities[i].w*=f;entities[i].h*=f;}
    } else {
      const cols=parseInt(prompt('Nombre de colonnes :','3'))||1, rows=parseInt(prompt('Nombre de rangées :','2'))||1;
      const dx=parseFloat(prompt('Distance entre colonnes :','2'))||2, dy=parseFloat(prompt('Distance entre rangées :','2'))||2;
      pushUndo();
      for(let r=0;r<rows;r++) for(let col=0;col<cols;col++) if(r||col)
        entities.push(transformEntity(en,(x,y)=>({x:x+col*dx,y:y+r*dy})));
    }
    autosave(); draw(); status('Fait.'); return;
  }
  if (tool==='trim'||tool==='extend') {
    if(!pending3){
      const i=hitTest(raw);
      if(i<0||entities[i].type!=='line'){status('Cliquez d\'abord la ligne à '+(tool==='trim'?'ajuster.':'prolonger.'));return;}
      pending3={action:tool,index:i,click:p}; selected=i; draw();
      status('Cliquez maintenant la ligne limite.'); return;
    }
    const j=hitTest(raw);
    if(j<0||entities[j].type!=='line'){status('Cliquez une ligne limite.');return;}
    const a=entities[pending3.index], b=entities[j];
    const inter=lineIntersect({x:a.x1,y:a.y1},{x:a.x2,y:a.y2},{x:b.x1,y:b.y1},{x:b.x2,y:b.y2});
    if(!inter){status('Ces lignes ne se croisent pas.');pending3=null;return;}
    pushUndo();
    if(pending3.action==='trim'){
      // garder le côté cliqué au départ
      const d1=Math.hypot(pending3.click.x-a.x1,pending3.click.y-a.y1);
      const d2=Math.hypot(pending3.click.x-a.x2,pending3.click.y-a.y2);
      if(d1<d2){a.x2=inter.x;a.y2=inter.y;} else {a.x1=inter.x;a.y1=inter.y;}
    } else {
      const d1=Math.hypot(inter.x-a.x1,inter.y-a.y1), d2=Math.hypot(inter.x-a.x2,inter.y-a.y2);
      if(d1>d2){a.x2=inter.x;a.y2=inter.y;} else {a.x1=inter.x;a.y1=inter.y;}
    }
    pending3=null; autosave(); draw(); status('Fait.'); return;
  }
  // ellipse, polygon, stairs, roof : deux clics
  if(!draft){
    if(tool==='ellipse') draft={type:'ellipse',cx:p.x,cy:p.y,rx:0,ry:0,...st};
    else if(tool==='polygon'){
      const sides=parseInt(prompt('Nombre de côtés du polygone :','6'))||6;
      draft={type:'polygon',cx:p.x,cy:p.y,rx:0,ry:0,sides:Math.max(3,sides),...st};
    }
    else draft={type:tool,x1:p.x,y1:p.y,x2:p.x,y2:p.y,...st};
    status('Premier point posé. Cliquez le deuxième point.');
  } else {
    updateDraft3(p); commit(draft);
  }
}, true);
function updateDraft3(p){
  if(!draft) return;
  if(draft.type==='ellipse'){draft.rx=Math.abs(p.x-draft.cx);draft.ry=Math.abs(p.y-draft.cy);}
  else if(draft.type==='polygon'){draft.rx=draft.ry=Math.hypot(p.x-draft.cx,p.y-draft.cy);}
  else if(draft.type==='stairs'||draft.type==='roof'){draft.x2=p.x;draft.y2=p.y;}
}
const _updateDraft3=updateDraft;
updateDraft=function(p){
  if(draft&&['ellipse','polygon','stairs','roof'].includes(draft.type)){updateDraft3(p);return;}
  _updateDraft3(p);
};
document.querySelectorAll('#tools .tool').forEach(btn=>{
  btn.addEventListener('click',()=>{ pending3=null;
    const hints={ellipse:'Cliquez le centre, puis le bord.',polygon:'Cliquez le centre, puis le bord.',
      stairs:'Cliquez un coin de l\'escalier, puis le coin opposé.',roof:'Cliquez un coin du toit, puis le coin opposé.',
      table:'Cliquez l\'endroit de la table.',bed:'Cliquez l\'endroit du lit.',sofa:'Cliquez l\'endroit du canapé.',
      wc:'Cliquez l\'endroit du sanitaire.',scale:'Cliquez l\'élément à agrandir ou réduire.',
      array:'Cliquez l\'élément à copier en rangées.',trim:'Cliquez la ligne à couper, puis la ligne limite.',
      extend:'Cliquez la ligne à prolonger, puis la ligne limite.',explode:'Cliquez l\'élément à décomposer en lignes.'};
    if(hints[btn.dataset.tool]) $('hint').textContent=hints[btn.dataset.tool];
  });
});
/* Cartouche, Nord, impression */
$('btnTitle').onclick=()=>{
  pushUndo();
  const x=0,y=12,w=16,h=2.4,st={layer:'Texte',color:'#e2e8f0',width:2};
  entities.push({type:'rect',x1:x,y1:y,x2:x+w,y2:y+h,...st},
    {type:'line',x1:x,y1:y+h/2,x2:x+w,y2:y+h/2,...st},
    {type:'line',x1:x+w*0.62,y1:y,x2:x+w*0.62,y2:y+h,...st},
    {type:'text',x:x+0.3,y:y+0.75,text:'VECTORA — Plan de dessin technique',...st},
    {type:'text',x:x+0.3,y:y+1.95,text:'Dessiné par : Timon',...st},
    {type:'text',x:x+w*0.65,y:y+0.75,text:'Échelle : 1:50',...st},
    {type:'text',x:x+w*0.65,y:y+1.95,text:'Date : '+new Date().toLocaleDateString('fr-FR'),...st});
  autosave(); draw(); status('Cartouche ajouté sous le dessin.');
};
$('btnNorth').onclick=()=>{
  pushUndo(); const st={layer:'Texte',color:'#facc15',width:3};
  entities.push({type:'circle',cx:18,cy:2,r:1,...st},
    {type:'line',x1:18,y1:2.8,x2:18,y2:1.2,...st},
    {type:'line',x1:17.7,y1:1.6,x2:18,y2:1.2,...st},
    {type:'line',x1:18.3,y1:1.6,x2:18,y2:1.2,...st},
    {type:'text',x:17.85,y:0.75,text:'N',...st});
  autosave(); draw(); status('Flèche du Nord ajoutée.');
};
$('btnPrint').onclick=()=>{
  const win=window.open('','_blank');
  win.document.write('<title>VECTORA — Plan</title><img style="width:100%" src="'+canvas.toDataURL('image/png')+'">');
  win.document.close(); win.focus(); setTimeout(()=>win.print(),400);
};
/* Ouvrir aussi les fichiers DXF (lignes, cercles, arcs, textes) */
const _fileOnchange=$('fileInput').onchange;
$('fileInput').onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  if(!f.name.toLowerCase().endsWith('.dxf')) return _fileOnchange(e);
  f.text().then(txt=>{
    const lines=txt.split(/\r?\n/).map(s=>s.trim());
    const out=[]; let cur=null;
    const num=v=>parseFloat(v)||0;
    for(let i=0;i+1<lines.length;i+=2){
      const code=lines[i], val=lines[i+1];
      if(code==='0'){
        if(cur) out.push(cur);
        cur=['LINE','CIRCLE','ARC','TEXT'].includes(val)?{kind:val,layer:'Murs',color:'#38bdf8',width:2}:null;
      } else if(cur){
        if(code==='8') cur.layer=val;
        else if(code==='10') cur.x1=num(val); else if(code==='20') cur.y1=-num(val);
        else if(code==='11') cur.x2=num(val); else if(code==='21') cur.y2=-num(val);
        else if(code==='40') cur.r=num(val);
        else if(code==='50') cur.a1=num(val)*Math.PI/180;
        else if(code==='51') cur.a2=num(val)*Math.PI/180;
        else if(code==='1') cur.text=val;
      }
    }
    if(cur) out.push(cur);
    pushUndo();
    for(const o of out){
      if(o.kind==='LINE') entities.push({type:'line',x1:o.x1,y1:o.y1,x2:o.x2,y2:o.y2,layer:o.layer,color:o.color,width:2});
      else if(o.kind==='CIRCLE') entities.push({type:'circle',cx:o.x1,cy:o.y1,r:o.r,layer:o.layer,color:o.color,width:2});
      else if(o.kind==='ARC') entities.push({type:'arc',cx:o.x1,cy:o.y1,r:o.r,a1:-(o.a2||0),a2:-(o.a1||0),layer:o.layer,color:o.color,width:2});
      else if(o.kind==='TEXT'&&o.text) entities.push({type:'text',x:o.x1,y:o.y1,text:o.text,layer:o.layer,color:o.color,width:2});
    }
    autosave(); draw(); status('Fichier DXF ouvert : '+out.length+' éléments.');
  });
};
draw();

/* Portes et fenêtres intelligentes : elles se placent sur le mur cliqué,
   dans le sens du mur, en couleur bien visible. */
const _entitySegmentsDoor = entitySegments;
entitySegments = function (e) {
  if (e.type === 'door' && e.angle) {
    const rot = (x,y) => ({x: e.x + x*Math.cos(e.angle) - y*Math.sin(e.angle),
                            y: e.y + x*Math.sin(e.angle) + y*Math.cos(e.angle)});
    const seg = []; const a = rot(0,0), b = rot(e.size,0);
    seg.push([a.x,a.y,b.x,b.y]);
    let prev=null;
    for (let i=0;i<=16;i++){ const t=i/16*Math.PI/2, q=rot(Math.cos(t)*e.size, -Math.sin(t)*e.size);
      if(prev) seg.push([prev.x,prev.y,q.x,q.y]); prev=q; }
    return seg;
  }
  return _entitySegmentsDoor(e);
};
function nearestWall(p){
  let best=null, bd=1.2;
  for (const e of entities) if (e.type==='wall'||e.type==='line') {
    const d=distToSegment(p,e);
    if(d<bd){ bd=d; best=e; }
  }
  return best;
}
canvas.addEventListener('pointerdown', e => {
  if (tool!=='door' || e.button!==0) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const m=mousePos(e), raw=toWorld(m.x,m.y), p=snap(raw);
  const wall=nearestWall(raw);
  let angle=0, x=p.x, y=p.y;
  if (wall) {
    angle=Math.atan2(wall.y2-wall.y1, wall.x2-wall.x1);
    // projeter le clic sur le mur pour poser la porte exactement dessus
    const dx=wall.x2-wall.x1, dy=wall.y2-wall.y1, len2=dx*dx+dy*dy||1;
    let t=((raw.x-wall.x1)*dx+(raw.y-wall.y1)*dy)/len2; t=Math.max(0,Math.min(0.95,t));
    x=wall.x1+t*dx; y=wall.y1+t*dy;
  }
  commit({type:'door',x,y,size:0.9,angle,layer:'Portes et fenêtres',color:'#fb923c',width:3});
  status(wall?'Porte placée sur le mur, en orange.':'Porte placée. Cliquez sur un mur pour la placer dessus.');
}, true);


/* ===== 3.4.0 : icônes vectorielles type AutoCAD (SVG dessiné, aucun emoji,
   compatibles Android) pour le ruban et la palette d'outils ===== */
const TOOL_ICONS={
 select:'<path d="M6 3l12 9-7 1-3 7z"/>',
 line:'<path d="M4 20L20 4"/><circle cx="4" cy="20" r="1.6"/><circle cx="20" cy="4" r="1.6"/>',
 rect:'<rect x="4" y="6" width="16" height="12"/>',
 circle:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1"/>',
 polyline:'<path d="M3 19l6-9 5 5 7-11"/><circle cx="3" cy="19" r="1.4"/><circle cx="9" cy="10" r="1.4"/><circle cx="14" cy="15" r="1.4"/><circle cx="21" cy="4" r="1.4"/>',
 arc:'<path d="M4 19A11 11 0 0 1 20 5"/><path d="M4 19h16M20 5v14" stroke-dasharray="2 2"/>',
 text:'<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
 dimension:'<path d="M3 17h18M3 13v8M21 13v8M3 17l4-2v4zM21 17l-4-2v4z"/>',
 pan:'<path d="M12 3v18M3 12h18M12 3l-3 3m3-3l3 3M12 21l-3-3m3 3l3-3M3 12l3-3m-3 3l3 3M21 12l-3-3m3 3l-3 3"/>',
 wall:'<path d="M3 9h18M3 15h18M3 9v6M21 9v6M8 9v6M16 9v6"/>',
 door:'<path d="M5 21V4h9v17M5 21h14"/><path d="M14 21A9 9 0 0 0 5 12" stroke-dasharray="2 2"/><circle cx="12" cy="13" r="1"/>',
 window:'<rect x="4" y="5" width="16" height="14"/><path d="M4 12h16M12 5v14"/>',
 move:'<path d="M12 3v18M3 12h18"/><path d="M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
 copy:'<rect x="8" y="8" width="12" height="12"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
 rotate:'<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 3v4h-4"/>',
 mirror:'<path d="M12 3v18" stroke-dasharray="3 2"/><path d="M9 7L4 12l5 5zM15 7l5 5-5 5z"/>',
 offset:'<rect x="7" y="7" width="13" height="13"/><rect x="3" y="3" width="13" height="13" stroke-dasharray="3 2"/>',
 hatch:'<rect x="4" y="4" width="16" height="16"/><path d="M4 16L16 4M4 20L20 4M8 20L20 8"/>',
 measure:'<path d="M3 17L17 3l4 4L7 21z"/><path d="M8 16l2 2M11 13l2 2M14 10l2 2"/>',
 area:'<path d="M4 20V8l8-4 8 6v10z"/><path d="M4 20h16" stroke-dasharray="2 2"/>',
 ellipse:'<ellipse cx="12" cy="12" rx="9" ry="5.5"/><path d="M3 12h18" stroke-dasharray="2 2"/>',
 polygon:'<path d="M12 3l8 6-3 10H7L4 9z"/>',
 stairs:'<path d="M3 21h5v-5h5v-5h5V6h3"/>',
 roof:'<path d="M3 13L12 4l9 9M6 11v9h12v-9"/>',
 table:'<path d="M3 8h18M5 8v11M19 8v11M5 14h14"/>',
 bed:'<path d="M3 18V8M3 14h18v4M3 16h18"/><circle cx="7" cy="11" r="2"/>',
 sofa:'<path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v4H3z"/>',
 wc:'<path d="M6 3h7v8H6zM6 11c0 5 3 7 7 7h3v3H9"/><path d="M4 21h16"/>',
 scale:'<rect x="3" y="13" width="8" height="8"/><rect x="9" y="3" width="12" height="12" stroke-dasharray="3 2"/><path d="M11 13l-2 2"/>',
 array:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
 trim:'<path d="M4 20L20 4"/><path d="M4 4l6 6M20 20l-6-6" stroke-dasharray="2 2"/><circle cx="12" cy="12" r="2"/>',
 extend:'<path d="M3 19L15 7"/><path d="M15 7l6-4M21 3v6h-6" stroke-dasharray="2 2"/>',
 explode:'<path d="M12 12L4 5M12 12l8-7M12 12l-8 7M12 12l8 7M12 12V3M12 12v9"/>',
 spline:'<path d="M3 18C7 6 11 20 15 8c1.5-4 4-5 6-5"/><circle cx="3" cy="18" r="1.4"/><circle cx="21" cy="3" r="1.4"/>',
 point:'<circle cx="12" cy="12" r="1.8"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
 xline:'<path d="M2 20L22 4"/><circle cx="12" cy="12" r="1.6"/>',
 fill:'<path d="M5 4h14l-7 9z"/><path d="M12 15c2 2.5 3 4 3 5.5a3 3 0 1 1-6 0C9 19 10 17.5 12 15z"/>',
 chamfer:'<path d="M8 4h12v16H4V8z"/>',
 fillet:'<path d="M20 20H9a5 5 0 0 1-5-5V4"/><path d="M4 20h16" stroke-dasharray="2 2"/>',
 break:'<path d="M3 18h7M14 6h7"/><path d="M10 18l4-12" stroke-dasharray="2 2"/>',
 join:'<path d="M3 18h8M13 6h8"/><path d="M11 18l2-12"/>',
 stretch:'<path d="M4 6v12h7"/><path d="M11 12h9M16 7l5 5-5 5"/>',
 divide:'<path d="M3 19L21 5"/><circle cx="7.5" cy="15.5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="16.5" cy="8.5" r="1.4"/>',
 angdim:'<path d="M4 20L20 20M4 20L17 7"/><path d="M13 20a9 9 0 0 0-2.6-6"/>',
 raddim:'<circle cx="10" cy="14" r="7"/><path d="M10 14L20 4M20 4h-5M20 4v5"/>',
 leader:'<path d="M4 20L14 10h7"/><path d="M4 20l1-5M4 20l5-1"/>',
 donut:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>',
 revcloud:'<path d="M7 18a4 4 0 0 1-.5-8A5 5 0 0 1 16 7a4.5 4.5 0 0 1 1 9z"/>',
 mtext:'<rect x="4" y="4" width="16" height="16"/><path d="M7 9h10M7 13h10M7 17h6"/>',
 column:'<rect x="8" y="4" width="8" height="16"/><path d="M5 4h14M5 20h14M12 4v16" stroke-dasharray="2 2"/>',
 socket:'<circle cx="12" cy="12" r="8"/><path d="M9 10v3M15 10v3M9 16h6"/>',
 lamp:'<circle cx="12" cy="12" r="7"/><path d="M7 7l10 10M17 7L7 17"/>',
 switch:'<rect x="6" y="4" width="12" height="16"/><path d="M12 8v5"/>',
 tap:'<path d="M5 21V9a4 4 0 0 1 4-4h6"/><path d="M12 5h6v4h-3"/><path d="M15 13v2M12 18c1 1.4 1.6 2.2 1.6 3a1.6 1.6 0 1 1-3.2 0c0-.8.6-1.6 1.6-3z"/>',
 lengthen:'<path d="M3 15h13"/><path d="M16 10l5 5-5 5"/><path d="M3 10v10"/>',
 align:'<path d="M4 20L20 4" stroke-dasharray="3 2"/><rect x="5" y="5" width="7" height="7"/><rect x="12" y="12" width="7" height="7"/>',
 matchprop:'<path d="M5 20l7-13 3 3-7 10H5z"/><path d="M14 4l6 6M17 3l4 4-2 2-4-4z"/>',
 box3d:'<path d="M12 3l8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
 cylinder3d:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12a7 3 0 0 0 14 0V6"/>',
 sphere3d:'<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="8.5" ry="3.2"/>',
 cone3d:'<path d="M12 3L19 18H5z"/><ellipse cx="12" cy="18" rx="7" ry="2.6"/>',
 room:'<rect x="4" y="4" width="16" height="16"/><path d="M4 12h8M12 12v8"/><path d="M8 16h.1M16 8h.1"/>',
 beam:'<path d="M4 8h16M4 16h16M12 8v8"/>',
 slab:'<path d="M3 15l9-5 9 5-9 5z"/><path d="M3 15v4l9 5 9-5v-4"/>',
 undo:'<path d="M8 5L4 9l4 4"/><path d="M4 9h9a7 7 0 0 1 0 14h-3"/>',
 redo:'<path d="M16 5l4 4-4 4"/><path d="M20 9h-9a7 7 0 0 0 0 14h3"/>',
 delete:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
 zoomfit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="3"/>',
 view3d:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9"/>',
 title:'<rect x="3" y="5" width="18" height="14"/><path d="M3 15h18M12 15v4M3 10h18"/>',
 north:'<circle cx="12" cy="12" r="9"/><path d="M12 5l2.5 7L12 10l-2.5 2z"/>',
 print:'<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8"/><path d="M7 13h10v8H7z"/>',
 overkill:'<rect x="5" y="5" width="13" height="13"/><rect x="8" y="8" width="13" height="13" stroke-dasharray="3 2"/><path d="M5 21l16-16"/>'
};
function toolIcon(name){
  const p=TOOL_ICONS[name]; if(!p)return '';
  return '<svg class="toolIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    +'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
}

/* ===== Interface comme un logiciel CAO : ruban + ligne de commande ===== */
(function buildRibbon(){
  const ribbon=document.createElement('div'); ribbon.id='ribbon';
  /* 3.2.0 : ruban type AutoCAD, onglets + groupes, texte clair sans emoji
     (les emojis devenaient des carrés sur Android). */
  /* 3.6.0 : ruban complet type AutoCAD — TOUS les outils de la palette sont
     dans le ruban, rangés par groupes, rien n'est caché sans onglet clair. */
  const groups=[
    ['Dessin',[['select','Sélection'],['line','Ligne'],['polyline','Polyligne'],['rect','Rectangle'],['circle','Cercle'],['arc','Arc'],['ellipse','Ellipse'],['polygon','Polygone'],['spline','Spline'],['point','Point'],['xline','Droite'],['donut','Anneau'],['revcloud','Nuage'],['fill','Remplir'],['pan','Déplacer vue']]],
    ['Modification',[['move','Déplacer'],['copy','Copier'],['rotate','Rotation'],['mirror','Miroir'],['offset','Décaler'],['trim','Ajuster'],['extend','Prolonger'],['chamfer','Chanfrein'],['fillet','Raccord'],['break','Couper'],['join','Joindre'],['stretch','Étirer'],['scale','Échelle'],['array','Réseau'],['explode','Décomposer'],['divide','Diviser'],['align','Aligner'],['lengthen','Longueur'],['matchprop','Propriétés']]],
    ['Architecture',[['wall','Mur'],['door','Porte'],['window','Fenêtre'],['room','Pièce'],['stairs','Escalier'],['roof','Toiture'],['column','Colonne'],['beam','Poutre'],['slab','Dalle'],['table','Table'],['bed','Lit'],['sofa','Canapé'],['wc','Sanitaire'],['socket','Prise'],['lamp','Lampe'],['switch','Interrupteur'],['tap','Robinet']]],
    ['Annotation',[['dimension','Cotation'],['angdim','Angle'],['raddim','Rayon'],['leader','Repère'],['text','Texte'],['mtext','Multitexte'],['hatch','Hachures'],['measure','Mesurer'],['area','Surface']]],
    ['3D',[['box3d','Boîte 3D'],['cylinder3d','Cylindre'],['sphere3d','Sphère'],['cone3d','Cône']]],
  ];
  const ribbonTabs=document.createElement('div'); ribbonTabs.id='ribbonTabs';
  const tabDefs=[['Début',['Dessin','Modification']],['Architecture',['Architecture']],
    ['Annoter',['Annotation']],['3D',['3D']],['Tout',null]];
  for(const [tabName,shown] of tabDefs){
    const tb=document.createElement('button'); tb.textContent=tabName;
    tb.dataset.ribbonTab=tabName;
    if(tabName==='Début')tb.classList.add('active');
    tb.onclick=()=>{
      ribbonTabs.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===tb));
      ribbon.querySelectorAll('.ribbon-group').forEach(g=>{
        g.style.display=(!shown||shown.includes(g.dataset.group))?'':'none';
      });
    };
    ribbonTabs.appendChild(tb);
  }
  for(const [label,items] of groups){
    const g=document.createElement('div'); g.className='ribbon-group'; g.dataset.group=label;
    if(label!=='Dessin'&&label!=='Modification')g.style.display='none';
    const row=document.createElement('div'); row.className='row';
    for(const [toolName,text] of items){
      const b=document.createElement('button'); b.className='ribbonBtn'; b.title=text;
      b.innerHTML=toolIcon(toolName)+'<span>'+text+'</span>'; b.dataset.ribbonTool=toolName;
      b.onclick=()=>{ const target=document.querySelector('[data-tool="'+toolName+'"]'); if(target) target.click(); syncRibbon(); };
      row.appendChild(b);
    }
    const lab=document.createElement('div'); lab.className='label'; lab.textContent=label;
    g.append(row,lab); ribbon.appendChild(g);
  }
  const main=document.querySelector('main');
  main.parentNode.insertBefore(ribbon,main);
  ribbon.parentNode.insertBefore(ribbonTabs,ribbon);
  function syncRibbon(){
    document.querySelectorAll('#ribbon button').forEach(b=>b.classList.toggle('active',b.dataset.ribbonTool===tool));
  }
  document.querySelectorAll('#tools .tool').forEach(b=>b.addEventListener('click',syncRibbon));
  syncRibbon();
  /* 3.4.0 : icône devant chaque outil de la palette de gauche (mêmes boutons,
     mêmes actions, aucune fonction changée) */
  document.querySelectorAll('#tools .tool').forEach(b=>{
    if(!b.querySelector('.toolIcon')) b.insertAdjacentHTML('afterbegin',toolIcon(b.dataset.tool));
  });
  for(const [id,icon] of [['btnUndo','undo'],['btnRedo','redo'],['btnDelete','delete'],
      ['btnZoomFit','zoomfit'],['btn3D','view3d'],['btnTitle','title'],
      ['btnNorth','north'],['btnPrint','print'],['btnOverkill','overkill']]){
    const b=document.getElementById(id);
    if(b&&!b.querySelector('.toolIcon')) b.insertAdjacentHTML('afterbegin',toolIcon(icon));
  }

  const tabs=document.createElement('div'); tabs.id='modelTabs';
  tabs.innerHTML='<button class="active">Modèle</button><button id="tabLayout">Présentation</button>';
  const footer=document.querySelector('footer');
  footer.parentNode.insertBefore(tabs,footer);
  tabs.querySelector('#tabLayout').onclick=()=>{
    $('btnTitle').click(); $('btnNorth').click();
    status('Présentation : cartouche et flèche du Nord ajoutés. Utilisez Imprimer pour le PDF.');
  };

  const bar=document.createElement('div'); bar.id='commandBar';
  bar.innerHTML='<span>Commande :</span><input id="commandInput" placeholder="Tapez une commande : LIGNE, MUR, PORTE, CERCLE, COTATION… puis Entrée">';
  footer.parentNode.insertBefore(bar,footer);
  const commands={ligne:'line',l:'line',rectangle:'rect',rect:'rect',cercle:'circle',c:'circle',arc:'arc',
    polyligne:'polyline',ellipse:'ellipse',polygone:'polygon',mur:'wall',porte:'door',fenetre:'window',
    escalier:'stairs',toiture:'roof',deplacer:'move',copier:'copy',rotation:'rotate',miroir:'mirror',
    decaler:'offset',ajuster:'trim',prolonger:'extend',echelle:'scale',reseau:'array',decomposer:'explode',
    cotation:'dimension',texte:'text',hachures:'hatch',mesurer:'measure',surface:'area',selection:'select',line:'line',circle:'circle',rectangle:'rect',pline:'polyline',arc:'arc',move:'move',copy:'copy',rotate:'rotate',scale:'scale',mirror:'mirror',offset:'offset',trim:'trim',extend:'extend',fillet:'fillet',chamfer:'chamfer',array:'array',explode:'explode',dim:'dimension',text:'text',hatch:'hatch',dist:'measure',area:'area',wall:'wall',door:'door',window:'window',spline:'spline',point:'point',ellipse:'ellipse',polygon:'polygon',join:'join',break:'break',stretch:'stretch',divide:'divide',leader:'leader',donut:'donut',revcloud:'revcloud',mtext:'mtext',lengthen:'lengthen',align:'align',matchprop:'matchprop'};
  const input=bar.querySelector('#commandInput');
  input.addEventListener('keydown',e=>{
    if(e.key!=='Enter') return;
    const raw=input.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    input.value='';
    if(raw==='annuler'||raw==='undo'){ undo(); return; }
    if(raw==='redo'){ redo(); return; }
    if(raw==='supprimer'||raw==='erase'){ $('btnDelete').click(); return; }
    if(raw==='zoom'){ $('btnZoomFit').click(); return; }
    if(raw==='save'){ $('btnSave').click(); return; }
    if(raw==='open'){ $('btnOpen').click(); return; }
    if(raw==='export'){ $('btnDXF').click(); return; }
    if(raw==='overkill'){ overkill(); return; }
    if(raw==='layer'||raw==='properties'){ status('Gestionnaire de calques et propriétés : panneau à droite.'); return; }
    if(raw==='units'){ status('Unités : choisissez mètres, centimètres ou millimètres à droite.'); return; }
    if(raw==='block'||raw==='insert'){ status('Blocs : utilisez Table, Lit, Canapé, Sanitaire, Prise, Lampe, Colonne…'); return; }
    if(raw==='3d'){ $('btn3D').click(); return; }
    if(raw==='sauvegarder'){ $('btnSave').click(); return; }
    const t=commands[raw];
    if(t){ document.querySelector('[data-tool="'+t+'"]').click(); status('Commande : '+raw.toUpperCase()); }
    else status('Commande inconnue : '+raw+'. Essayez LIGNE, MUR, PORTE, CERCLE…');
    canvas.focus && canvas.focus();
  });
})();

/* ===== Outils supplémentaires, sans changer les outils déjà en place ===== */
const _segs4=entitySegments;
entitySegments=function(e){
  if(e.type==='spline'){
    const seg=[],pts=e.points;
    for(let i=0;i+1<pts.length;i++){
      const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
      let prev=null;
      for(let j=0;j<=12;j++){const t=j/12,t2=t*t,t3=t2*t;
        const x=0.5*((2*p1.x)+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3);
        const y=0.5*((2*p1.y)+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3);
        if(prev)seg.push([prev[0],prev[1],x,y]); prev=[x,y];}
    }
    return seg;
  }
  if(e.type==='point') return [[e.x-0.15,e.y,e.x+0.15,e.y],[e.x,e.y-0.15,e.x,e.y+0.15]];
  if(e.type==='xline'){const dx=e.x2-e.x1,dy=e.y2-e.y1,len=Math.hypot(dx,dy)||1;
    return [[e.x1-dx/len*100,e.y1-dy/len*100,e.x1+dx/len*100,e.y1+dy/len*100]];}
  if(e.type==='leader') return [[e.x1,e.y1,e.x2,e.y2],[e.x2,e.y2,e.x2+1,e.y2]];
  if(e.type==='angdim'||e.type==='raddim') return [[e.x1,e.y1,e.x2,e.y2]];
  if(e.type==='fill'||e.type==='chamfer'||e.type==='fillet') return _segs4({type:'rect',x1:e.x1,y1:e.y1,x2:e.x2,y2:e.y2});
  return _segs4(e);
};
const _draw4=drawEntity;
drawEntity=function(e,highlight){
  if(['spline','point','xline','leader','angdim','raddim','donut','revcloud','symbol'].includes(e.type)){
    ctx.strokeStyle=highlight?'#facc15':e.color; ctx.fillStyle=ctx.strokeStyle;
    ctx.lineWidth=(e.width||2)+(highlight?1:0); ctx.beginPath();
    for(const s of entitySegments(e)){const a=toScreen(s[0],s[1]),b=toScreen(s[2],s[3]);ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}
    ctx.stroke();
    if(e.label){const s=toScreen(e.x2,e.y2);ctx.font='13px system-ui';ctx.textAlign='left';ctx.fillText(e.label,s.x+6,s.y-6);}
    if(e.type==='leader'&&e.text){const s=toScreen(e.x2+1,e.y2);ctx.font='14px system-ui';ctx.fillText(e.text,s.x+4,s.y+4);}
  } else if(e.type==='fill'){
    const a=toScreen(e.x1,e.y1),b=toScreen(e.x2,e.y2);
    ctx.fillStyle=e.color; ctx.globalAlpha=0.55;
    ctx.fillRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));
    ctx.globalAlpha=1;
  } else if(e.type==='chamfer'||e.type==='fillet'){
    const x1=Math.min(e.x1,e.x2),x2=Math.max(e.x1,e.x2),y1=Math.min(e.y1,e.y2),y2=Math.max(e.y1,e.y2),d=e.d||0.5;
    const pts=e.type==='chamfer'
      ? [[x1+d,y1],[x2-d,y1],[x2,y1+d],[x2,y2-d],[x2-d,y2],[x1+d,y2],[x1,y2-d],[x1,y1+d]]
      : null;
    ctx.strokeStyle=highlight?'#facc15':e.color; ctx.lineWidth=(e.width||2)+(highlight?1:0); ctx.beginPath();
    if(pts){pts.forEach((q,i)=>{const s=toScreen(q[0],q[1]);i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y);});ctx.closePath();}
    else{
      const a=toScreen(x1,y1),b=toScreen(x2,y2),r=d*view.scale;
      if(ctx.roundRect) ctx.roundRect(a.x,a.y,b.x-a.x,b.y-a.y,r); else ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);
    }
    ctx.stroke();
  } else _draw4(e,highlight);
};
const _hit4=hitTest;
hitTest=function(p){
  const tol=8/view.scale;
  for(let i=entities.length-1;i>=0;i--){const e=entities[i];
    if(['spline','point','xline','leader','fill','chamfer','fillet'].includes(e.type))
      for(const s of entitySegments(e)) if(distToSegment(p,{x1:s[0],y1:s[1],x2:s[2],y2:s[3]})<tol) return i;
  }
  return _hit4(p);
};
let pending4=null;
const extra4=['spline','point','xline','fill','chamfer','fillet','break','join','stretch','divide','angdim','raddim','donut','revcloud','symbol','leader'];
canvas.addEventListener('pointerdown',e=>{
  if(!extra4.includes(tool)||e.button!==0) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const m=mousePos(e),raw=toWorld(m.x,m.y),p=snap(raw),st=style();
  if(tool==='point'){commit({type:'point',x:p.x,y:p.y,...st});return;}
  if(tool==='spline'){
    if(!draft){draft={type:'spline',points:[p],...st};status('Cliquez les points de la courbe. Double-cliquez pour terminer.');}
    else{draft.points.push(p);draw();}
    return;
  }
  if(tool==='chamfer'||tool==='fillet'||tool==='fill'){
    const i=hitTest(raw);
    if(i<0||entities[i].type!=='rect'){status('Cliquez d\'abord un rectangle.');return;}
    const r=entities[i];
    if(tool==='fill'){commit({type:'fill',x1:r.x1,y1:r.y1,x2:r.x2,y2:r.y2,...st});return;}
    const d=parseFloat(prompt(tool==='chamfer'?'Distance du chanfrein :':'Rayon du raccord :','0.5')); if(!d)return;
    pushUndo(); entities[i]={type:tool,x1:r.x1,y1:r.y1,x2:r.x2,y2:r.y2,d,layer:r.layer,color:r.color,width:r.width};
    autosave();draw();status('Fait.');return;
  }
  if(tool==='break'){
    const i=hitTest(raw);
    if(i<0||entities[i].type!=='line'){status('Cliquez une ligne à couper.');return;}
    const a=entities[i],dx=a.x2-a.x1,dy=a.y2-a.y1,len2=dx*dx+dy*dy||1;
    let t=((raw.x-a.x1)*dx+(raw.y-a.y1)*dy)/len2;t=Math.max(0.05,Math.min(0.95,t));
    const q={x:a.x1+t*dx,y:a.y1+t*dy};
    pushUndo(); entities.splice(i,1,
      {type:'line',x1:a.x1,y1:a.y1,x2:q.x,y2:q.y,layer:a.layer,color:a.color,width:a.width},
      {type:'line',x1:q.x,y1:q.y,x2:a.x2,y2:a.y2,layer:a.layer,color:a.color,width:a.width});
    autosave();draw();status('Ligne coupée en deux.');return;
  }
  if(tool==='join'){
    const i=hitTest(raw);
    if(i<0||entities[i].type!=='line'){status('Cliquez une ligne.');return;}
    if(!pending4){pending4={index:i};selected=i;draw();status('Cliquez la deuxième ligne à joindre.');return;}
    const a=entities[pending4.index],b=entities[i];
    const ends=[[a.x1,a.y1],[a.x2,a.y2]],endsB=[[b.x1,b.y1],[b.x2,b.y2]];
    let farA=ends[0],farB=endsB[0],best=1e9;
    for(const ea of ends)for(const eb of endsB){const d=Math.hypot(ea[0]-eb[0],ea[1]-eb[1]);
      if(d<best){best=d;farA=ends.find(q=>q!==ea);farB=endsB.find(q=>q!==eb);}}
    pushUndo();
    const joined={type:'line',x1:farA[0],y1:farA[1],x2:farB[0],y2:farB[1],layer:a.layer,color:a.color,width:a.width};
    entities=entities.filter((_,idx)=>idx!==pending4.index&&idx!==i); entities.push(joined);
    pending4=null;autosave();draw();status('Lignes jointes.');return;
  }
  if(tool==='stretch'){
    const i=hitTest(raw); if(i<0){status('Cliquez l\'élément à étirer.');return;}
    const fx=parseFloat(prompt('Étirer en largeur (facteur, 1 = pareil) :','1.5'))||1;
    const fy=parseFloat(prompt('Étirer en hauteur (facteur, 1 = pareil) :','1'))||1;
    const c=entityCenter(entities[i]);
    pushUndo(); entities[i]=transformEntity(entities[i],(x,y)=>({x:c.x+(x-c.x)*fx,y:c.y+(y-c.y)*fy}));
    autosave();draw();status('Fait.');return;
  }
  if(tool==='divide'){
    const i=hitTest(raw);
    if(i<0||entities[i].type!=='line'){status('Cliquez une ligne à diviser.');return;}
    const n=parseInt(prompt('Diviser en combien de parties ?','4'))||4, a=entities[i];
    pushUndo();
    for(let k=1;k<n;k++) entities.push({type:'point',x:a.x1+(a.x2-a.x1)*k/n,y:a.y1+(a.y2-a.y1)*k/n,layer:a.layer,color:'#facc15',width:3});
    autosave();draw();status('Ligne divisée en '+n+' parties.');return;
  }
  if(tool==='raddim'){
    const i=hitTest(raw);
    if(i<0||entities[i].type!=='circle'){status('Cliquez un cercle.');return;}
    const c=entities[i];
    commit({type:'raddim',x1:c.cx,y1:c.cy,x2:c.cx+Math.abs(c.r)*0.707,y2:c.cy-Math.abs(c.r)*0.707,
      label:'R '+Math.abs(c.r).toFixed(2)+' · ⌀ '+(2*Math.abs(c.r)).toFixed(2)+' '+$('unitSelect').value,
      layer:'Cotations',color:layerColors['Cotations'],width:2});
    return;
  }
  if(tool==='angdim'){
    if(!pending4){pending4={pts:[p]};status('Cliquez le sommet de l\'angle.');return;}
    pending4.pts.push(p);
    if(pending4.pts.length<3){status('Cliquez le dernier point de l\'angle.');return;}
    const [a,v,b]=pending4.pts;
    const ang=Math.abs(Math.atan2(b.y-v.y,b.x-v.x)-Math.atan2(a.y-v.y,a.x-v.x))*180/Math.PI;
    const shown=ang>180?360-ang:ang;
    pending4=null;
    commit({type:'angdim',x1:v.x,y1:v.y,x2:v.x+1.2,y2:v.y-0.6,label:shown.toFixed(1)+'°',
      layer:'Cotations',color:layerColors['Cotations'],width:2});
    return;
  }
  // xline, leader : deux clics
  if(!draft){draft={type:tool,x1:p.x,y1:p.y,x2:p.x,y2:p.y,...st};status('Premier point posé. Cliquez le deuxième point.');}
  else{
    draft.x2=p.x;draft.y2=p.y;
    if(tool==='leader'){const t=prompt('Texte du repère :'); if(!t){draft=null;draw();return;} draft.text=t;draft.layer='Texte';}
    commit(draft);
  }
},true);
canvas.addEventListener('dblclick',()=>{
  if(tool==='spline'&&draft&&draft.points.length>1) commit(draft);
});
const _upd4=updateDraft;
updateDraft=function(p){
  if(draft&&(draft.type==='xline'||draft.type==='leader')){draft.x2=p.x;draft.y2=p.y;return;}
  _upd4(p);
};
document.querySelectorAll('#tools .tool').forEach(btn=>{
  btn.addEventListener('click',()=>{pending4=null;
    const hints={spline:'Cliquez les points de la courbe. Double-cliquez pour terminer.',point:'Cliquez l\'endroit du point.',
      xline:'Cliquez deux points de la droite de construction.',fill:'Cliquez un rectangle à remplir.',
      chamfer:'Cliquez un rectangle pour couper ses coins.',fillet:'Cliquez un rectangle pour arrondir ses coins.',
      break:'Cliquez l\'endroit où couper la ligne.',join:'Cliquez la première ligne, puis la deuxième.',
      stretch:'Cliquez l\'élément à étirer.',divide:'Cliquez une ligne à diviser.',
      angdim:'Cliquez un côté, le sommet, puis l\'autre côté.',raddim:'Cliquez un cercle.',
      leader:'Cliquez l\'élément, puis l\'endroit du texte.'};
    if(hints[btn.dataset.tool])$('hint').textContent=hints[btn.dataset.tool];
  });
});
draw();

/* ===== Phase professionnelle : calques, OSNAP, symboles, propriétés ===== */
/* OSNAP : extrémités, milieux, centres, quadrants, intersections */
const _snapPro=snap;
snap=function(p){
  const pts=[];
  for(const e of entities){
    if(e.x1!==undefined){pts.push({x:e.x1,y:e.y1},{x:e.x2,y:e.y2},{x:(e.x1+e.x2)/2,y:(e.y1+e.y2)/2});}
    if(e.cx!==undefined){pts.push({x:e.cx,y:e.cy});
      const r=Math.abs(e.r||e.rx||0); if(r)pts.push({x:e.cx+r,y:e.cy},{x:e.cx-r,y:e.cy},{x:e.cx,y:e.cy+r},{x:e.cx,y:e.cy-r});}
    if(e.points){pts.push(...e.points);
      for(let i=0;i+1<e.points.length;i++)pts.push({x:(e.points[i].x+e.points[i+1].x)/2,y:(e.points[i].y+e.points[i+1].y)/2});}
  }
  const lines=entities.filter(e=>e.type==='line'||e.type==='wall');
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
    const q=lineIntersect({x:lines[i].x1,y:lines[i].y1},{x:lines[i].x2,y:lines[i].y2},
                          {x:lines[j].x1,y:lines[j].y1},{x:lines[j].x2,y:lines[j].y2});
    if(q&&Math.abs(q.x)<200&&Math.abs(q.y)<200)pts.push(q);
  }
  let best=null,bd=0.35;
  for(const q of pts){const d=Math.hypot(p.x-q.x,p.y-q.y);if(d<bd){bd=d;best=q;}}
  return best?{x:best.x,y:best.y}:_snapPro(p);
};
/* Nouveaux objets : anneau, nuage, multitexte, symboles */
const _segs5=entitySegments;
entitySegments=function(e){
  if(e.type==='donut'){
    const seg=[];
    for(const r of [e.r,e.r*0.55]){let prev=null;
      for(let i=0;i<=40;i++){const a=i/40*Math.PI*2,q=[e.cx+Math.cos(a)*r,e.cy+Math.sin(a)*r];
        if(prev)seg.push([prev[0],prev[1],q[0],q[1]]);prev=q;}}
    return seg;
  }
  if(e.type==='revcloud'){
    const seg=[],x1=Math.min(e.x1,e.x2),x2=Math.max(e.x1,e.x2),y1=Math.min(e.y1,e.y2),y2=Math.max(e.y1,e.y2);
    const arc=(ax,ay,bx,by)=>{const mx=(ax+bx)/2,my=(ay+by)/2,dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1;
      seg.push([ax,ay,mx-dy/len*0.18,my+dx/len*0.18],[mx-dy/len*0.18,my+dx/len*0.18,bx,by]);};
    const nx=Math.max(2,Math.round((x2-x1)/0.6)),ny=Math.max(2,Math.round((y2-y1)/0.6));
    for(let i=0;i<nx;i++){arc(x1+(x2-x1)*i/nx,y1,x1+(x2-x1)*(i+1)/nx,y1);arc(x2-(x2-x1)*i/nx,y2,x2-(x2-x1)*(i+1)/nx,y2);}
    for(let i=0;i<ny;i++){arc(x2,y1+(y2-y1)*i/ny,x2,y1+(y2-y1)*(i+1)/ny);arc(x1,y2-(y2-y1)*i/ny,x1,y2-(y2-y1)*(i+1)/ny);}
    return seg;
  }
  if(e.type==='symbol'){
    const x=e.x,y=e.y,seg=[];
    if(e.kind==='column')return _segs5({type:'rect',x1:x-0.2,y1:y-0.2,x2:x+0.2,y2:y+0.2})
      .concat([[x-0.2,y-0.2,x+0.2,y+0.2],[x+0.2,y-0.2,x-0.2,y+0.2]]);
    if(e.kind==='socket'){let prev=null;for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,q=[x+Math.cos(a)*0.22,y+Math.sin(a)*0.22];
      if(prev)seg.push([prev[0],prev[1],q[0],q[1]]);prev=q;}
      seg.push([x-0.1,y-0.08,x-0.1,y+0.08],[x+0.1,y-0.08,x+0.1,y+0.08]);return seg;}
    if(e.kind==='lamp'){let prev=null;for(let i=0;i<=24;i++){const a=i/24*Math.PI*2,q=[x+Math.cos(a)*0.3,y+Math.sin(a)*0.3];
      if(prev)seg.push([prev[0],prev[1],q[0],q[1]]);prev=q;}
      seg.push([x-0.21,y-0.21,x+0.21,y+0.21],[x+0.21,y-0.21,x-0.21,y+0.21]);return seg;}
    if(e.kind==='switch')return [[x,y,x+0.35,y-0.35],[x-0.08,y,x+0.08,y]];
    if(e.kind==='tap')return [[x,y+0.3,x,y],[x,y,x+0.35,y],[x+0.35,y,x+0.35,y+0.18],[x-0.12,y+0.3,x+0.12,y+0.3]];
  }
  return _segs5(e);
};
const _draw5=drawEntity;
drawEntity=function(e,highlight){
  if(['donut','revcloud','symbol'].includes(e.type)){
    ctx.strokeStyle=highlight?'#facc15':e.color;ctx.lineWidth=(e.width||2)+(highlight?1:0);ctx.beginPath();
    for(const s of entitySegments(e)){const a=toScreen(s[0],s[1]),b=toScreen(s[2],s[3]);ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}
    ctx.stroke();
  } else if(e.type==='mtext'){
    const s=toScreen(e.x,e.y);ctx.fillStyle=highlight?'#facc15':e.color;ctx.font='15px system-ui';ctx.textAlign='left';
    e.text.split('\n').forEach((line,i)=>ctx.fillText(line,s.x,s.y+i*19));
  } else _draw5(e,highlight);
};
function overkill(){
  const seen=new Set(),before=entities.length;
  entities=entities.filter(e=>{const k=JSON.stringify(e);if(seen.has(k))return false;seen.add(k);return true;});
  autosave();draw();status('Doublons supprimés : '+(before-entities.length));
}
$('btnOverkill').onclick=()=>{pushUndo();overkill();};
let pending5=null;
const extra5=['donut','revcloud','mtext','column','socket','lamp','switch','tap','lengthen','align','matchprop'];
canvas.addEventListener('pointerdown',e=>{
  if(!extra5.includes(tool)||e.button!==0)return;
  e.stopImmediatePropagation();e.preventDefault();
  const m=mousePos(e),raw=toWorld(m.x,m.y),p=snap(raw),st=style();
  if(['column','socket','lamp','switch','tap'].includes(tool)){
    const layers={column:'Murs',socket:'Portes et fenêtres',lamp:'Portes et fenêtres',switch:'Portes et fenêtres',tap:'Mobilier'};
    commit({type:'symbol',kind:tool,x:p.x,y:p.y,...st,layer:layers[tool]});return;
  }
  if(tool==='mtext'){
    const t=prompt('Texte (utilisez \\n pour aller à la ligne) :');if(!t)return;
    commit({type:'mtext',x:p.x,y:p.y,text:t.replace(/\\n/g,'\n'),...st,layer:'Texte'});return;
  }
  if(tool==='lengthen'){
    const i=hitTest(raw);
    if(i<0||entities[i].type!=='line'){status('Cliquez une ligne.');return;}
    const a=entities[i],cur=Math.hypot(a.x2-a.x1,a.y2-a.y1);
    const nl=parseFloat(prompt('Nouvelle longueur (actuelle : '+cur.toFixed(2)+') :',cur.toFixed(2)));if(!nl)return;
    const dx=(a.x2-a.x1)/cur,dy=(a.y2-a.y1)/cur;
    pushUndo();a.x2=a.x1+dx*nl;a.y2=a.y1+dy*nl;autosave();draw();status('Longueur modifiée.');return;
  }
  if(tool==='align'||tool==='matchprop'){
    const i=hitTest(raw);if(i<0){status('Cliquez un élément.');return;}
    if(!pending5){pending5={index:i};selected=i;draw();
      status(tool==='align'?'Cliquez la ligne sur laquelle aligner.':'Cliquez l\'élément qui reçoit les propriétés.');return;}
    pushUndo();
    if(tool==='matchprop'){
      const src=entities[pending5.index];
      entities[i].layer=src.layer;entities[i].color=src.color;entities[i].width=src.width;
      status('Propriétés copiées : calque, couleur, épaisseur.');
    } else {
      const ref=entities[i];
      if(ref.type!=='line'&&ref.type!=='wall'){status('Cliquez une ligne de référence.');pending5=null;return;}
      const en=entities[pending5.index],c=entityCenter(en);
      const ang=Math.atan2(ref.y2-ref.y1,ref.x2-ref.x1),cos=Math.cos(ang),sin=Math.sin(ang);
      entities[pending5.index]=transformEntity(en,(x,y)=>{const dx=x-c.x,dy=y-c.y;
        return{x:c.x+dx*cos-dy*sin,y:c.y+dx*sin+dy*cos};});
      status('Élément aligné.');
    }
    pending5=null;autosave();draw();return;
  }
  // donut, revcloud : deux clics
  if(!draft){
    draft=tool==='donut'?{type:'donut',cx:p.x,cy:p.y,r:0,...st}:{type:'revcloud',x1:p.x,y1:p.y,x2:p.x,y2:p.y,...st,layer:'Texte',color:'#f472b6'};
    status('Premier point posé. Cliquez le deuxième point.');
  } else {
    if(draft.type==='donut')draft.r=Math.hypot(p.x-draft.cx,p.y-draft.cy);
    else{draft.x2=p.x;draft.y2=p.y;}
    commit(draft);
  }
},true);
const _upd5=updateDraft;
updateDraft=function(p){
  if(draft&&draft.type==='donut'){draft.r=Math.hypot(p.x-draft.cx,p.y-draft.cy);return;}
  if(draft&&draft.type==='revcloud'){draft.x2=p.x;draft.y2=p.y;return;}
  _upd5(p);
};
/* Gestionnaire de calques + palette de propriétés dans le panneau */
(function layerManager(){
  const panel=$('panel');
  const div=document.createElement('div');
  div.innerHTML='<h3>Gestionnaire de calques</h3><div id="layerRows"></div>'+
    '<button id="btnAddLayer" style="width:100%;margin-top:6px">+ Nouveau calque</button>'+
    '<h3>Propriétés de la sélection</h3><div id="props" class="note">Cliquez un élément avec l\'outil Sélection.</div>'+
    '<button id="btnApplyProps" style="width:100%;margin-top:6px">Appliquer calque + couleur à la sélection</button>';
  panel.appendChild(div);
  const locked=new Set(), frozen=new Set();
  window.__vectoraLocked=locked;
  function render(){
    const rows=$('layerRows');rows.innerHTML='';
    for(const name of Object.keys(layerColors)){
      const row=document.createElement('div');
      row.style.cssText='display:flex;align-items:center;gap:5px;font-size:12px;margin:4px 0';
      row.innerHTML='<input type="color" value="'+layerColors[name]+'" style="width:26px;padding:0;border:none;background:none">'+
        '<span style="flex:1">'+name+'</span>'+
        '<button title="Visible / caché">'+(hiddenLayers.has(name)?'🙈':'👁')+'</button>'+
        '<button title="Verrouiller">'+(locked.has(name)?'🔒':'🔓')+'</button>'+
        '<button title="Geler">'+(frozen.has(name)?'❄':'☀')+'</button>';
      const [color,vis,lock,freeze]=[row.children[0],row.children[2],row.children[3],row.children[4]];
      color.onchange=()=>{layerColors[name]=color.value;
        entities.forEach(e=>{if(e.layer===name)e.color=color.value;});autosave();draw();};
      vis.onclick=()=>{hiddenLayers.has(name)?hiddenLayers.delete(name):hiddenLayers.add(name);render();draw();};
      lock.onclick=()=>{locked.has(name)?locked.delete(name):locked.add(name);render();
        status(locked.has(name)?'Calque verrouillé : '+name:'Calque déverrouillé : '+name);};
      freeze.onclick=()=>{if(frozen.has(name)){frozen.delete(name);hiddenLayers.delete(name);}
        else{frozen.add(name);hiddenLayers.add(name);}render();draw();
        status(frozen.has(name)?'Calque gelé : '+name:'Calque dégelé : '+name);};
      rows.appendChild(row);
    }
  }
  render();
  $('btnAddLayer').onclick=()=>{
    const name=prompt('Nom du nouveau calque :');if(!name||layerColors[name])return;
    layerColors[name]='#e2e8f0';
    const opt=document.createElement('option');opt.value=name;opt.textContent=name;
    $('layerSelect').appendChild(opt);$('layerSelect').value=name;
    render();status('Calque créé : '+name);
  };
  $('btnApplyProps').onclick=()=>{
    if(selected<0){status('Sélectionnez d\'abord un élément.');return;}
    pushUndo();entities[selected].layer=$('layerSelect').value;
    entities[selected].color=$('colorInput').value;entities[selected].width=+$('widthInput').value;
    autosave();draw();status('Propriétés appliquées.');
  };
  canvas.addEventListener('pointerup',()=>{
    const box=$('props');if(!box)return;
    if(selected>=0&&entities[selected]){const e=entities[selected];
      box.textContent='Type : '+e.type+' · Calque : '+(e.layer||'-')+' · Couleur : '+e.color+' · Épaisseur : '+(e.width||2);
    } else box.textContent='Cliquez un élément avec l\'outil Sélection.';
  });
})();
draw();

/* ===== Étape 1 Ultimate : identifiants, sélection par fenêtre,
   saisie de coordonnées, marqueur OSNAP ===== */
(function ultimateStep1(){
  const G=window.VectoraGeometry;
  // chaque objet reçoit un identifiant unique et persistant
  const ensureIds=()=>{let changed=false;
    for(const e of entities) if(!e.id){e.id=G.newId();changed=true;}
    return changed;};
  ensureIds();
  const _commit=commit;
  commit=function(ent){ if(!ent.id)ent.id=G.newId(); _commit(ent); };
  const _autosave=autosave;
  autosave=function(){ ensureIds(); _autosave(); };

  // Sélection multiple par fenêtre (gauche→droite) et croisement (droite→gauche)
  window.__vectoraMulti=new Set();
  let dragStart=null, dragNow=null;
  canvas.addEventListener('pointerdown',e=>{
    if(tool!=='select'||e.button!==0)return;
    dragStart=mousePos(e); dragNow=dragStart;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!dragStart)return;
    dragNow=mousePos(e);
    draw();
    const x=Math.min(dragStart.x,dragNow.x),y=Math.min(dragStart.y,dragNow.y);
    const w=Math.abs(dragNow.x-dragStart.x),h=Math.abs(dragNow.y-dragStart.y);
    const crossing=dragNow.x<dragStart.x;
    ctx.save();
    ctx.fillStyle=crossing?'rgba(52,211,153,.15)':'rgba(56,189,248,.15)';
    ctx.strokeStyle=crossing?'#34d399':'#38bdf8';
    ctx.setLineDash(crossing?[6,4]:[]);
    ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);
    ctx.restore();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!dragStart||tool!=='select')return;
    const end=mousePos(e);
    const moved=Math.hypot(end.x-dragStart.x,end.y-dragStart.y);
    const start=dragStart; dragStart=null;
    if(moved<6)return; // simple clic : sélection normale déjà faite
    const a=toWorld(Math.min(start.x,end.x),Math.min(start.y,end.y));
    const b=toWorld(Math.max(start.x,end.x),Math.max(start.y,end.y));
    const crossing=end.x<start.x;
    const inside=p=>p.x>=a.x&&p.x<=b.x&&p.y>=a.y&&p.y<=b.y;
    window.__vectoraMulti.clear();
    entities.forEach((en,i)=>{
      const pts=[];
      if(en.x1!==undefined)pts.push({x:en.x1,y:en.y1},{x:en.x2,y:en.y2});
      if(en.cx!==undefined)pts.push({x:en.cx,y:en.cy});
      if(en.points)pts.push(...en.points);
      if(en.x!==undefined&&en.y!==undefined)pts.push({x:en.x,y:en.y});
      if(!pts.length)return;
      const ok=crossing?pts.some(inside):pts.every(inside);
      if(ok)window.__vectoraMulti.add(i);
    });
    selected=window.__vectoraMulti.size?[...window.__vectoraMulti][0]:-1;
    draw();
    // surligner la sélection multiple
    ctx.save();ctx.strokeStyle='#facc15';ctx.lineWidth=2;
    for(const i of window.__vectoraMulti){
      const c=entityCenter(entities[i]),s=toScreen(c.x,c.y);
      ctx.strokeRect(s.x-7,s.y-7,14,14);
    }
    ctx.restore();
    status(window.__vectoraMulti.size+' objet(s) sélectionné(s) '+(crossing?'(croisement)':'(fenêtre)')+'. Suppr pour effacer.');
  });
  const _delete=$('btnDelete').onclick;
  $('btnDelete').onclick=()=>{
    if(window.__vectoraMulti.size>1){
      pushUndo();
      entities=entities.filter((_,i)=>!window.__vectoraMulti.has(i));
      window.__vectoraMulti.clear();selected=-1;autosave();draw();
      status('Objets sélectionnés supprimés.');return;
    }
    _delete();
  };

  // Saisie de coordonnées dans la ligne de commande : 3,4  @1,2  5<45  @5<45
  setTimeout(()=>{
    const input=document.getElementById('commandInput'); if(!input)return;
    input.addEventListener('keydown',e=>{
      if(e.key!=='Enter')return;
      const raw=input.value.trim();
      if(!/^@?-?[\d.]+\s*[,<]/.test(raw))return;
      e.stopImmediatePropagation();
      let base=null;
      if(draft){
        if(draft.x1!==undefined)base={x:draft.x1,y:draft.y1};
        else if(draft.cx!==undefined)base={x:draft.cx,y:draft.cy};
        else if(draft.points&&draft.points.length)base=draft.points[draft.points.length-1];
      }
      const p=G.parseCoordinate(raw,base);
      input.value='';
      if(!p){status('Coordonnées non comprises. Exemples : 3,4 · @1,2 · 5<45');return;}
      const s=toScreen(p.x,p.y),r=canvas.getBoundingClientRect();
      canvas.dispatchEvent(new PointerEvent('pointerdown',
        {clientX:r.left+s.x,clientY:r.top+s.y,button:0,bubbles:true}));
      status('Point saisi : X '+p.x.toFixed(2)+' · Y '+p.y.toFixed(2));
    },true);
    input.placeholder='Commande (LINE, MUR…) ou coordonnées : 3,4 · @1,2 · 5<45';
  },300);

  // Marqueur OSNAP visible quand le curseur accroche un point géométrique
  canvas.addEventListener('pointermove',e=>{
    if(dragStart)return;
    const m=mousePos(e),raw=toWorld(m.x,m.y),p=snap(raw);
    if(Math.hypot(p.x-raw.x,p.y-raw.y)>0.001&&Math.hypot(p.x-raw.x,p.y-raw.y)<0.4){
      const s=toScreen(p.x,p.y);
      ctx.save();ctx.strokeStyle='#34d399';ctx.lineWidth=2;
      ctx.strokeRect(s.x-7,s.y-7,14,14);
      ctx.beginPath();ctx.moveTo(s.x-11,s.y);ctx.lineTo(s.x+11,s.y);
      ctx.moveTo(s.x,s.y-11);ctx.lineTo(s.x,s.y+11);ctx.stroke();ctx.restore();
    }
  });
  draw();
})();

/* ===== Étape 2 : dessin 2D professionnel + Étape 3 : poignées ===== */
(function step2and3(){
  const G=window.VectoraGeometry;
  // LINE en chaîne : segments continus, Entrée ou Échap pour terminer
  canvas.addEventListener('pointerdown',e=>{
    if(tool!=='line'||e.button!==0)return;
    e.stopImmediatePropagation();e.preventDefault();
    const m=mousePos(e),p=snap(toWorld(m.x,m.y));
    if(!draft){draft={type:'line',x1:p.x,y1:p.y,x2:p.x,y2:p.y,...style()};
      status('LINE : cliquez le point suivant, ou tapez des coordonnées. Entrée pour terminer.');return;}
    draft.x2=p.x;draft.y2=p.y;
    const seg={...draft};delete seg.id;
    const st={layer:seg.layer,color:seg.color,width:seg.width};
    commit(seg);
    draft={type:'line',x1:p.x,y1:p.y,x2:p.x,y2:p.y,...st};
    status('LINE : segment créé. Continuez, ou Entrée pour terminer.');
  },true);
  // Entrée termine LINE / PLINE / SPLINE ; Échap annule
  addEventListener('keydown',e=>{
    if(e.key==='Enter'&&draft){
      if(tool==='line'){draft=null;draw();status('LINE terminé.');}
      else if((tool==='polyline'||tool==='spline')&&draft.points&&draft.points.length>1){
        commit(draft);status('Terminé.');}
    }
    if(e.key==='Escape'){draft=null;draw();status('Commande annulée.');}
  });
  // Aperçu dynamique : longueur et angle près du curseur
  canvas.addEventListener('pointermove',e=>{
    if(!draft)return;
    const m=mousePos(e);
    ctx.save();ctx.fillStyle='rgba(11,18,32,.9)';ctx.strokeStyle='#38bdf8';
    let text='';
    if(draft.type==='line'||draft.type==='dimension'||draft.type==='wall'){
      const la=G.lengthAngle({x:draft.x1,y:draft.y1},{x:draft.x2,y:draft.y2});
      text='Longueur '+la.length.toFixed(2)+' · Angle '+la.angleDeg.toFixed(1)+'°';
    } else if(draft.type==='circle'||draft.type==='donut'){
      text='Rayon '+Math.abs(draft.r).toFixed(2)+' · Diamètre '+(2*Math.abs(draft.r)).toFixed(2);
    } else if(draft.type==='rect'){
      const w=Math.abs(draft.x2-draft.x1),h=Math.abs(draft.y2-draft.y1);
      text=w.toFixed(2)+' × '+h.toFixed(2)+' · Surface '+(w*h).toFixed(2);
    }
    if(text){ctx.font='13px system-ui';const w=ctx.measureText(text).width+16;
      ctx.fillRect(m.x+14,m.y+14,w,24);ctx.strokeRect(m.x+14,m.y+14,w,24);
      ctx.fillStyle='#bae6fd';ctx.textAlign='left';ctx.fillText(text,m.x+22,m.y+30);}
    ctx.restore();
  });
  // Saisie numérique du rayon pendant CIRCLE (nombre seul + Entrée)
  setTimeout(()=>{
    const input=document.getElementById('commandInput');if(!input)return;
    input.addEventListener('keydown',e=>{
      if(e.key!=='Enter')return;
      const raw=input.value.trim();
      if(!/^-?[\d.]+$/.test(raw)||!draft)return;
      e.stopImmediatePropagation();input.value='';
      const v=parseFloat(raw);
      if(draft.type==='circle'||draft.type==='donut'){draft.r=Math.abs(v);commit(draft);status('Cercle créé, rayon '+Math.abs(v));}
      else if(draft.type==='line'){
        const ang=Math.atan2(draft.y2-draft.y1,draft.x2-draft.x1);
        const p={x:draft.x1+Math.cos(ang)*v,y:draft.y1+Math.sin(ang)*v};
        draft.x2=p.x;draft.y2=p.y;const seg={...draft};delete seg.id;
        const st={layer:seg.layer,color:seg.color,width:seg.width};
        commit(seg);draft={type:'line',x1:p.x,y1:p.y,x2:p.x,y2:p.y,...st};
        status('Segment de longueur '+v+' créé.');
      }
    },true);
  },400);

  /* Étape 3 : poignées de modification sur l'objet sélectionné */
  function gripsOf(en){
    const g=[];
    if(en.x1!==undefined)g.push({x:en.x1,y:en.y1,key:'p1'},{x:en.x2,y:en.y2,key:'p2'});
    if(en.cx!==undefined)g.push({x:en.cx,y:en.cy,key:'center'});
    if(en.points)en.points.forEach((p,i)=>g.push({x:p.x,y:p.y,key:'pt'+i}));
    if(en.x!==undefined&&en.y!==undefined&&en.type!=='rect')g.push({x:en.x,y:en.y,key:'pos'});
    return g;
  }
  let gripDrag=null;
  canvas.addEventListener('pointerdown',e=>{
    if(tool!=='select'||e.button!==0||selected<0||!entities[selected])return;
    const m=mousePos(e),raw=toWorld(m.x,m.y);
    for(const g of gripsOf(entities[selected])){
      if(Math.hypot(raw.x-g.x,raw.y-g.y)<10/view.scale){
        e.stopImmediatePropagation();e.preventDefault();
        pushUndo();gripDrag={index:selected,key:g.key};
        status('Poignée : glissez pour modifier l\'objet.');return;
      }
    }
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(selected>=0&&entities[selected]&&tool==='select'){
      ctx.save();ctx.fillStyle='#38bdf8';ctx.strokeStyle='#e0f2fe';
      for(const g of gripsOf(entities[selected])){
        const s=toScreen(g.x,g.y);ctx.fillRect(s.x-5,s.y-5,10,10);ctx.strokeRect(s.x-5,s.y-5,10,10);
      }
      ctx.restore();
    }
    if(!gripDrag)return;
    const m=mousePos(e),p=snap(toWorld(m.x,m.y)),en=entities[gripDrag.index];
    if(gripDrag.key==='p1'){en.x1=p.x;en.y1=p.y;}
    else if(gripDrag.key==='p2'){en.x2=p.x;en.y2=p.y;}
    else if(gripDrag.key==='center'){en.cx=p.x;en.cy=p.y;}
    else if(gripDrag.key==='pos'){en.x=p.x;en.y=p.y;}
    else if(gripDrag.key.startsWith('pt')){const i=+gripDrag.key.slice(2);en.points[i]={x:p.x,y:p.y};}
    draw();
  });
  addEventListener('pointerup',()=>{
    if(gripDrag){gripDrag=null;autosave();draw();status('Objet modifié par poignée.');}
  });
  draw();
})();

/* ===== Étape 4 : moteur de commandes avec étapes + Étape 5 : POLAR/tracking ===== */
(function step4and5(){
  const G=window.VectoraGeometry;
  let lastCommand=null, polarMode=false;
  // Barre d'instruction de commande (étape de saisie en cours)
  const promptBar=document.createElement('div');
  promptBar.id='commandPrompt';
  promptBar.style.cssText='background:#16263f;color:#bae6fd;border-top:1px solid #2b4a73;padding:6px 12px;font-size:13px';
  promptBar.textContent='Commande : tapez LINE, CIRCLE, MOVE… ou cliquez un outil.';
  const footer=document.querySelector('footer');
  footer.parentNode.insertBefore(promptBar,footer);
  const prompts={
    line:'LINE — Spécifiez le premier point :',circle:'CIRCLE — Spécifiez le centre :',
    rect:'RECTANGLE — Spécifiez le premier coin :',arc:'ARC — Spécifiez le centre :',
    polyline:'PLINE — Spécifiez le premier point :',spline:'SPLINE — Spécifiez le premier point :',
    ellipse:'ELLIPSE — Spécifiez le centre :',polygon:'POLYGON — Spécifiez le centre :',
    wall:'MUR — Spécifiez le premier point :',door:'PORTE — Cliquez sur un mur :',
    move:'MOVE — Sélectionnez l\'objet, puis la nouvelle place :',
    copy:'COPY — Sélectionnez l\'objet, puis la place de la copie :',
    rotate:'ROTATE — Sélectionnez l\'objet, puis le point de rotation :',
    mirror:'MIRROR — Sélectionnez l\'objet, puis l\'axe de symétrie :',
    offset:'OFFSET — Sélectionnez l\'objet à décaler :',
    trim:'TRIM — Sélectionnez la ligne à couper, puis la limite :',
    extend:'EXTEND — Sélectionnez la ligne à prolonger, puis la limite :',
    dimension:'DIM — Spécifiez le premier point :',text:'TEXT — Spécifiez le point d\'insertion :',
    hatch:'HATCH — Cliquez un rectangle fermé :',select:'Sélectionnez un objet ou glissez une fenêtre :'
  };
  function updatePrompt(){
    let txt=prompts[tool]||('Commande : '+tool.toUpperCase());
    if(draft){
      if(tool==='line')txt='LINE — Spécifiez le point suivant [Coordonnées / Distance / Entrée pour terminer] :';
      else if(tool==='polyline'||tool==='spline')txt=tool.toUpperCase()+' — Point suivant [C = Fermer / Entrée pour terminer] :';
      else if(tool==='circle')txt='CIRCLE — Spécifiez le rayon [tapez un nombre, ou D pour diamètre] :';
      else txt=tool.toUpperCase()+' — Spécifiez le point suivant :';
    }
    promptBar.textContent=txt;
  }
  setInterval(updatePrompt,400);
  document.querySelectorAll('#tools .tool').forEach(b=>b.addEventListener('click',()=>{
    lastCommand=b.dataset.tool;setTimeout(updatePrompt,50);
  }));

  // Options dans la ligne de commande + Entrée vide = relancer la dernière commande
  setTimeout(()=>{
    const input=document.getElementById('commandInput');if(!input)return;
    input.addEventListener('keydown',e=>{
      if(e.key!=='Enter')return;
      const raw=input.value.trim();
      if(raw===''){
        if(lastCommand&&!draft){
          e.stopImmediatePropagation();
          document.querySelector('[data-tool="'+lastCommand+'"]')?.click();
          status('Commande relancée : '+lastCommand.toUpperCase());
        }
        return;
      }
      const opt=G.parseOption(raw);
      if(!opt)return;
      e.stopImmediatePropagation();input.value='';
      if(opt==='close'&&(tool==='polyline'||tool==='spline')&&draft&&draft.points.length>2){
        draft.points.push({...draft.points[0]});commit(draft);status('Contour fermé.');
      } else if(opt==='finish'){
        if(draft&&(tool==='polyline'||tool==='spline')&&draft.points.length>1)commit(draft);
        else{draft=null;draw();}
        status('Commande terminée.');
      } else if(opt==='undo'){
        if(draft&&draft.points&&draft.points.length>1){draft.points.pop();draw();status('Dernier point annulé.');}
        else undo();
      } else if(opt==='diameter'&&draft&&draft.type==='circle'){
        const d=parseFloat(prompt('Diamètre du cercle :'));if(d){draft.r=Math.abs(d)/2;commit(draft);status('Cercle créé, diamètre '+d);}
      } else if(opt==='radius'&&draft&&draft.type==='circle'){
        const r=parseFloat(prompt('Rayon du cercle :'));if(r){draft.r=Math.abs(r);commit(draft);status('Cercle créé, rayon '+r);}
      } else status('Option '+raw.toUpperCase()+' : non applicable à l\'étape actuelle.');
      updatePrompt();
    },true);
  },500);

  // Clic droit : terminer la commande en cours, sinon relancer la dernière
  canvas.addEventListener('contextmenu',e=>{
    e.preventDefault();
    if(draft&&(tool==='polyline'||tool==='spline')&&draft.points.length>1){commit(draft);status('Terminé au clic droit.');}
    else if(draft){draft=null;draw();status('Commande terminée au clic droit.');}
    else if(lastCommand){document.querySelector('[data-tool="'+lastCommand+'"]')?.click();
      status('Commande relancée : '+lastCommand.toUpperCase());}
  });

  /* Étape 5 : POLAR (angles 15°), ORTHO déjà présent, tracking */
  const panel=$('panel');
  const div=document.createElement('div');
  div.innerHTML='<h3>Aides au dessin</h3>'+
    '<label><input type="checkbox" id="polarInput"> Mode POLAR (angles de 15°)</label>'+
    '<label><input type="checkbox" id="trackingInput" checked> Tracking (guides d\'alignement)</label>'+
    '<p class="note">ORTHO, grille et accrochage OSNAP sont dans les Options ci-dessus. '+
    'F8 = ORTHO, F10 = POLAR.</p>';
  panel.appendChild(div);
  div.querySelector('#polarInput').onchange=ev=>{polarMode=ev.target.checked;
    status('Mode POLAR '+(polarMode?'activé (15°)':'désactivé'));};
  addEventListener('keydown',e=>{
    if(e.key==='F8'){e.preventDefault();const o=$('orthoInput');o.checked=!o.checked;
      status('ORTHO '+(o.checked?'activé':'désactivé'));}
    if(e.key==='F10'){e.preventDefault();const p=div.querySelector('#polarInput');
      p.checked=!p.checked;polarMode=p.checked;status('POLAR '+(polarMode?'activé':'désactivé'));}
  });
  // POLAR appliqué à l'aperçu du point suivant
  const _upd=updateDraft;
  updateDraft=function(p){
    let q=p;
    if(polarMode&&draft&&draft.x1!==undefined)
      q=G.polarSnap({x:draft.x1,y:draft.y1},p,15);
    _upd(q);
  };
  // Tracking : guides horizontaux/verticaux vers les points existants
  canvas.addEventListener('pointermove',e=>{
    if(!div.querySelector('#trackingInput').checked)return;
    const m=mousePos(e),raw=toWorld(m.x,m.y);
    const pts=[];
    for(const en of entities){
      if(en.x1!==undefined)pts.push({x:en.x1,y:en.y1},{x:en.x2,y:en.y2});
      if(en.cx!==undefined)pts.push({x:en.cx,y:en.cy});
    }
    ctx.save();ctx.strokeStyle='rgba(52,211,153,.55)';ctx.setLineDash([5,5]);ctx.lineWidth=1;
    for(const q of pts){
      if(Math.abs(q.x-raw.x)<0.12){const s=toScreen(q.x,q.y);
        ctx.beginPath();ctx.moveTo(s.x,0);ctx.lineTo(s.x,canvas.height);ctx.stroke();}
      if(Math.abs(q.y-raw.y)<0.12){const s=toScreen(q.x,q.y);
        ctx.beginPath();ctx.moveTo(0,s.y);ctx.lineTo(canvas.width,s.y);ctx.stroke();}
    }
    ctx.restore();
  });
  updatePrompt();draw();
})();

/* ===== Étapes 6-9 : calques pro, propriétés, cotations associatives, blocs ===== */
(function steps6to9(){
  const G=window.VectoraGeometry;
  // Propriétés par calque : type de ligne, épaisseur, transparence
  let layerProps={};
  try{layerProps=JSON.parse(localStorage.getItem('vectora-layer-props')||'{}');}catch(e){}
  const saveLayerProps=()=>{try{localStorage.setItem('vectora-layer-props',JSON.stringify(layerProps));}catch(e){}};
  window.__dimStyle={precision:2,textHeight:13};
  try{Object.assign(window.__dimStyle,JSON.parse(localStorage.getItem('vectora-dim-style')||'{}'));}catch(e){}

  // Le dessin respecte type de ligne et transparence du calque
  const _drawEnt=drawEntity;
  drawEntity=function(e,highlight){
    const lp=layerProps[e.layer]||{};
    ctx.save();
    if(lp.transparency)ctx.globalAlpha=1-lp.transparency;
    if(lp.linetype==='dashed')ctx.setLineDash([8,5]);
    else if(lp.linetype==='dotted')ctx.setLineDash([2,4]);
    else if(lp.linetype==='dashdot')ctx.setLineDash([10,4,2,4]);
    _drawEnt(e,highlight);
    ctx.restore();
  };
  // Calque verrouillé : objets non sélectionnables/modifiables
  const _hit=hitTest;
  hitTest=function(p){
    const i=_hit(p);
    if(i>=0&&window.__vectoraLocked&&window.__vectoraLocked.has(entities[i].layer)){
      status('Calque verrouillé : '+entities[i].layer+'. Déverrouillez-le pour modifier.');
      return -1;
    }
    return i;
  };

  // Panneau : calques pro + propriétés détaillées + style de cotation + blocs
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Calque professionnel</h3>'+
    '<input id="layerFilter" placeholder="Filtrer les calques…" style="width:100%;background:#16263f;color:#e2e8f0;border:1px solid #2b4a73;border-radius:8px;padding:7px;margin-bottom:6px">'+
    '<select id="proLayer"></select>'+
    '<label>Type de ligne <select id="layerLinetype"><option value="continuous">Continue</option><option value="dashed">Tirets</option><option value="dotted">Pointillés</option><option value="dashdot">Mixte</option></select></label>'+
    '<label>Épaisseur du calque <input type="range" id="layerWidth" min="1" max="8" value="2"></label>'+
    '<label>Transparence <input type="range" id="layerTransp" min="0" max="80" value="0"></label>'+
    '<button id="btnRenameLayer" style="width:100%;margin:4px 0">Renommer le calque</button>'+
    '<button id="btnDeleteLayer" style="width:100%;margin:4px 0">Supprimer le calque</button>'+
    '<button id="btnMoveToLayer" style="width:100%;margin:4px 0">Déplacer la sélection vers ce calque</button>'+
    '<h3>Style de cotation</h3>'+
    '<label>Précision <select id="dimPrecision"><option>0</option><option>1</option><option selected>2</option><option>3</option></select></label>'+
    '<label>Hauteur du texte <input type="range" id="dimTextH" min="9" max="24" value="13"></label>'+
    '<h3>Propriétés détaillées</h3><div id="propsDetail" class="note">Sélectionnez un objet.</div>'+
    '<div id="propsEdit"></div>'+
    '<h3>Blocs</h3>'+
    '<button id="btnMakeBlock" style="width:100%;margin:4px 0">Créer un bloc depuis la sélection</button>'+
    '<select id="blockList"></select>'+
    '<button id="btnInsertBlock" style="width:100%;margin:4px 0">Insérer le bloc (puis cliquez)</button>';
  panel.appendChild(div);
  const proLayer=div.querySelector('#proLayer');
  function refreshLayers(filter){
    proLayer.innerHTML='';
    for(const name of Object.keys(layerColors)){
      if(filter&&!name.toLowerCase().includes(filter.toLowerCase()))continue;
      const o=document.createElement('option');o.value=name;o.textContent=name;proLayer.appendChild(o);
    }
    proLayer.value=$('layerSelect').value;
    syncLayerControls();
  }
  function syncLayerControls(){
    const lp=layerProps[proLayer.value]||{};
    div.querySelector('#layerLinetype').value=lp.linetype||'continuous';
    div.querySelector('#layerWidth').value=lp.width||2;
    div.querySelector('#layerTransp').value=(lp.transparency||0)*100;
  }
  proLayer.onchange=()=>{$('layerSelect').value=proLayer.value;
    $('colorInput').value=layerColors[proLayer.value]||'#38bdf8';syncLayerControls();
    status('Calque courant : '+proLayer.value);};
  div.querySelector('#layerFilter').oninput=e=>refreshLayers(e.target.value);
  const applyLayerProp=(key,val)=>{
    const name=proLayer.value;layerProps[name]=layerProps[name]||{};
    layerProps[name][key]=val;saveLayerProps();
    if(key==='width')entities.forEach(e=>{if(e.layer===name)e.width=val;});
    autosave();draw();
  };
  div.querySelector('#layerLinetype').onchange=e=>applyLayerProp('linetype',e.target.value);
  div.querySelector('#layerWidth').oninput=e=>applyLayerProp('width',+e.target.value);
  div.querySelector('#layerTransp').oninput=e=>applyLayerProp('transparency',+e.target.value/100);
  div.querySelector('#btnRenameLayer').onclick=()=>{
    const old=proLayer.value,nw=prompt('Nouveau nom du calque :',old);
    if(!nw||nw===old||layerColors[nw])return;
    layerColors[nw]=layerColors[old];delete layerColors[old];
    if(layerProps[old]){layerProps[nw]=layerProps[old];delete layerProps[old];saveLayerProps();}
    entities.forEach(e=>{if(e.layer===old)e.layer=nw;});
    [...$('layerSelect').options].forEach(o=>{if(o.value===old){o.value=nw;o.textContent=nw;}});
    $('layerSelect').value=nw;refreshLayers();autosave();draw();
    status('Calque renommé : '+nw);
  };
  div.querySelector('#btnDeleteLayer').onclick=()=>{
    const name=proLayer.value;
    if(entities.some(e=>e.layer===name)){alert('Ce calque contient des objets. Déplacez-les d\'abord.');return;}
    delete layerColors[name];delete layerProps[name];saveLayerProps();
    [...$('layerSelect').options].forEach(o=>{if(o.value===name)o.remove();});
    refreshLayers();status('Calque supprimé : '+name);
  };
  div.querySelector('#btnMoveToLayer').onclick=()=>{
    const idx=window.__vectoraMulti&&window.__vectoraMulti.size?[...window.__vectoraMulti]:(selected>=0?[selected]:[]);
    if(!idx.length){status('Sélectionnez d\'abord des objets.');return;}
    pushUndo();idx.forEach(i=>{entities[i].layer=proLayer.value;entities[i].color=layerColors[proLayer.value];});
    autosave();draw();status(idx.length+' objet(s) déplacé(s) vers '+proLayer.value);
  };
  div.querySelector('#dimPrecision').onchange=e=>{window.__dimStyle.precision=+e.target.value;
    localStorage.setItem('vectora-dim-style',JSON.stringify(window.__dimStyle));draw();};
  div.querySelector('#dimTextH').oninput=e=>{window.__dimStyle.textHeight=+e.target.value;
    localStorage.setItem('vectora-dim-style',JSON.stringify(window.__dimStyle));draw();};
  refreshLayers();

  // Propriétés détaillées + édition géométrique
  function describe(e){
    const lines=['Type : '+e.type,'Identifiant : '+(e.id||'-'),'Calque : '+(e.layer||'-'),
      'Couleur : '+e.color,'Épaisseur : '+(e.width||2)];
    if(e.x1!==undefined){
      const la=G.lengthAngle({x:e.x1,y:e.y1},{x:e.x2,y:e.y2});
      lines.push('Départ : '+e.x1.toFixed(2)+', '+e.y1.toFixed(2),
        'Arrivée : '+e.x2.toFixed(2)+', '+e.y2.toFixed(2),
        'Longueur : '+la.length.toFixed(2),'Angle : '+la.angleDeg.toFixed(1)+'°');
      if(e.type==='rect'){const w=Math.abs(e.x2-e.x1),h=Math.abs(e.y2-e.y1);
        lines.push('Largeur : '+w.toFixed(2),'Hauteur : '+h.toFixed(2),
          'Surface : '+(w*h).toFixed(2),'Périmètre : '+(2*(w+h)).toFixed(2));}
    }
    if(e.cx!==undefined)lines.push('Centre : '+e.cx.toFixed(2)+', '+e.cy.toFixed(2),
      'Rayon : '+Math.abs(e.r||e.rx||0).toFixed(2),'Diamètre : '+(2*Math.abs(e.r||e.rx||0)).toFixed(2));
    if(e.points){lines.push('Points : '+e.points.length,
      'Périmètre : '+G.polygonPerimeter(e.points,false).toFixed(2));}
    return lines.join('<br>');
  }
  setInterval(()=>{
    const box=div.querySelector('#propsDetail'),edit=div.querySelector('#propsEdit');
    if(selected<0||!entities[selected]){box.textContent='Sélectionnez un objet.';edit.innerHTML='';return;}
    const e=entities[selected];
    box.innerHTML=describe(e);
    if(edit.dataset.forId!==e.id){
      edit.dataset.forId=e.id;edit.innerHTML='';
      const fields=[];
      if(e.x1!==undefined)fields.push(['x1','X départ'],['y1','Y départ'],['x2','X arrivée'],['y2','Y arrivée']);
      if(e.cx!==undefined)fields.push(['cx','Centre X'],['cy','Centre Y']);
      if(e.r!==undefined)fields.push(['r','Rayon']);
      if(e.type==='solid')fields.push(['x','X'],['y','Y'],['z','Z'],['w','Largeur'],['d','Profondeur'],['h','Hauteur']);
      for(const [key,label] of fields){
        const row=document.createElement('label');
        row.innerHTML=label+' <input type="number" step="0.1" value="'+(+e[key]).toFixed(2)+'" style="width:90px;background:#16263f;color:#e2e8f0;border:1px solid #2b4a73;border-radius:6px;padding:4px">';
        row.querySelector('input').onchange=ev=>{
          pushUndo();entities[selected][key]=parseFloat(ev.target.value)||0;
          autosave();draw();status('Propriété modifiée : '+label);
        };
        edit.appendChild(row);
      }
    }
  },600);

  /* Cotations associatives : la cotation suit les points des objets cotés */
  function nearestEndpoint(p){
    let best=null,bd=0.6;
    for(const e of entities){
      const cand=[];
      if(e.x1!==undefined)cand.push([{x:e.x1,y:e.y1},'p1'],[{x:e.x2,y:e.y2},'p2']);
      if(e.cx!==undefined)cand.push([{x:e.cx,y:e.cy},'center']);
      for(const [q,key] of cand){const d=Math.hypot(p.x-q.x,p.y-q.y);
        if(d<bd){bd=d;best={id:e.id,key,point:q};}}
    }
    return best;
  }
  function pointOf(ref){
    const e=entities.find(x=>x.id===ref.id);if(!e)return null;
    if(ref.key==='p1')return{x:e.x1,y:e.y1};
    if(ref.key==='p2')return{x:e.x2,y:e.y2};
    if(ref.key==='center')return{x:e.cx,y:e.cy};
    return null;
  }
  const _commitDim=commit;
  commit=function(ent){
    if(ent.type==='dimension'){
      const r1=nearestEndpoint({x:ent.x1,y:ent.y1}),r2=nearestEndpoint({x:ent.x2,y:ent.y2});
      if(r1)ent.ref1={id:r1.id,key:r1.key};
      if(r2)ent.ref2={id:r2.id,key:r2.key};
      ent.associative=!!(r1||r2);
    }
    _commitDim(ent);
  };
  setInterval(()=>{
    let changed=false;
    for(const e of entities)if(e.type==='dimension'&&e.associative){
      if(e.ref1){const p=pointOf(e.ref1);if(p&&(p.x!==e.x1||p.y!==e.y1)){e.x1=p.x;e.y1=p.y;changed=true;}}
      if(e.ref2){const p=pointOf(e.ref2);if(p&&(p.x!==e.x2||p.y!==e.y2)){e.x2=p.x;e.y2=p.y;changed=true;}}
    }
    if(changed)draw();
  },500);

  /* Blocs professionnels : définition commune + instances */
  let blockDefs={};
  try{blockDefs=JSON.parse(localStorage.getItem('vectora-blocks')||'{}');}catch(e){}
  const blockList=div.querySelector('#blockList');
  function refreshBlocks(){
    blockList.innerHTML='';
    for(const name of Object.keys(blockDefs)){
      const o=document.createElement('option');o.value=name;o.textContent=name;blockList.appendChild(o);
    }
    if(!Object.keys(blockDefs).length){
      const o=document.createElement('option');o.textContent='(aucun bloc)';blockList.appendChild(o);
    }
  }
  refreshBlocks();
  div.querySelector('#btnMakeBlock').onclick=()=>{
    const idx=window.__vectoraMulti&&window.__vectoraMulti.size?[...window.__vectoraMulti]:(selected>=0?[selected]:[]);
    if(!idx.length){status('Sélectionnez d\'abord les objets du bloc.');return;}
    const name=prompt('Nom du bloc :');if(!name)return;
    const objs=idx.map(i=>entities[i]);
    const cx=objs.reduce((a,e)=>a+entityCenter(e).x,0)/objs.length;
    const cy=objs.reduce((a,e)=>a+entityCenter(e).y,0)/objs.length;
    blockDefs[name]=objs.map(e=>transformEntity(JSON.parse(JSON.stringify(e)),(x,y)=>({x:x-cx,y:y-cy})));
    localStorage.setItem('vectora-blocks',JSON.stringify(blockDefs));
    refreshBlocks();status('Bloc créé : '+name+' ('+objs.length+' objets)');
  };
  let insertingBlock=null;
  div.querySelector('#btnInsertBlock').onclick=()=>{
    if(!blockDefs[blockList.value]){status('Créez d\'abord un bloc.');return;}
    insertingBlock=blockList.value;
    status('Cliquez le point d\'insertion du bloc '+insertingBlock);
  };
  canvas.addEventListener('pointerdown',e=>{
    if(!insertingBlock||e.button!==0)return;
    e.stopImmediatePropagation();e.preventDefault();
    const m=mousePos(e),p=snap(toWorld(m.x,m.y));
    const scale=parseFloat(prompt('Échelle du bloc :','1'))||1;
    const angle=parseFloat(prompt('Rotation du bloc (degrés) :','0'))||0;
    commit({type:'blockInstance',name:insertingBlock,x:p.x,y:p.y,scale,angle,
      layer:$('layerSelect').value,color:$('colorInput').value,width:2});
    status('Bloc inséré : '+insertingBlock);
    insertingBlock=null;
  },true);
  const _segsB=entitySegments;
  entitySegments=function(e){
    if(e.type==='blockInstance'&&blockDefs[e.name]){
      const seg=[];
      for(const child of blockDefs[e.name]){
        for(const s of _segsB(child)){
          const a=G.blockTransform({x:s[0],y:s[1]},{x:e.x,y:e.y},e.scale,e.angle);
          const b=G.blockTransform({x:s[2],y:s[3]},{x:e.x,y:e.y},e.scale,e.angle);
          seg.push([a.x,a.y,b.x,b.y]);
        }
      }
      return seg;
    }
    return _segsB(e);
  };
  const _drawB=drawEntity;
  drawEntity=function(e,highlight){
    if(e.type==='blockInstance'){
      ctx.strokeStyle=highlight?'#facc15':e.color;ctx.lineWidth=(e.width||2)+(highlight?1:0);
      ctx.beginPath();
      for(const s of entitySegments(e)){const a=toScreen(s[0],s[1]),b=toScreen(s[2],s[3]);
        ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}
      ctx.stroke();
    } else _drawB(e,highlight);
  };
  draw();
})();

/* ===== Étapes 10-14 : fichiers, papier, 3D, architecture ===== */
(function steps10to14(){
  const G=window.VectoraGeometry;
  /* --- Étape 10 : sauvegarde complète + modifications non sauvegardées --- */
  let dirty=false,lastSaved=localStorage.getItem('vectora-last-autosave');
  const _autosave2=autosave;
  autosave=function(){
    _autosave2();dirty=true;
    document.title='● VECTORA — modifications non sauvegardées';
    try{localStorage.setItem('vectora-last-autosave',new Date().toISOString());
      localStorage.setItem('vectora-full-state',JSON.stringify({
        entities,layerColors,
        blocks:JSON.parse(localStorage.getItem('vectora-blocks')||'{}'),
        dimStyle:window.__dimStyle,savedAt:new Date().toISOString()}));}catch(e){}
  };
  addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  const _save=$('btnSave').onclick;
  $('btnSave').onclick=()=>{
    download('dessin.vectora.json',JSON.stringify({
      app:'VECTORA',version:2,entities,layerColors,
      blocks:JSON.parse(localStorage.getItem('vectora-blocks')||'{}'),
      dimStyle:window.__dimStyle},null,2),'application/json');
    dirty=false;document.title='VECTORA — Dessin technique 2D et 3D';
    status('Dessin complet sauvegardé : géométrie, calques, cotations, blocs, textes.');
  };
  const _openChange=$('fileInput').onchange;
  $('fileInput').onchange=e=>{
    const f=e.target.files[0];
    if(f&&!f.name.toLowerCase().endsWith('.dxf')){
      f.text().then(txt=>{
        try{const data=JSON.parse(txt);pushUndo();
          entities=data.entities||data;
          if(data.layerColors)Object.assign(layerColors,data.layerColors);
          if(data.blocks)localStorage.setItem('vectora-blocks',JSON.stringify(data.blocks));
          if(data.dimStyle)Object.assign(window.__dimStyle,data.dimStyle);
          dirty=false;document.title='VECTORA — Dessin technique 2D et 3D';
          autosave();dirty=false;draw();
          status('Dessin rouvert : '+entities.length+' objets, calques et blocs restaurés.');
        }catch(err){alert('Fichier non reconnu par VECTORA : '+err.message);}
      });
      return;
    }
    _openChange(e);
  };
  if(lastSaved&&entities.length)
    status('Dessin récupéré automatiquement (sauvegarde du '+new Date(lastSaved).toLocaleString('fr-FR')+').');

  /* --- Étape 11 : espace papier, formats, échelles, aperçu PDF --- */
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Espace papier / Impression</h3>'+
    '<label>Format <select id="paperFormat"><option>A4</option><option>A3</option><option>A2</option><option>A1</option><option>A0</option></select></label>'+
    '<label>Orientation <select id="paperOrient"><option value="landscape">Paysage</option><option value="portrait">Portrait</option></select></label>'+
    '<label>Échelle <select id="paperScale"><option>1:1</option><option>1:2</option><option>1:5</option><option>1:10</option><option>1:20</option><option selected>1:50</option><option>1:100</option></select></label>'+
    '<button id="btnPaperPreview" style="width:100%;margin:4px 0">Aperçu présentation + PDF</button>'+
    '<h3>Modélisation 3D</h3>'+
    '<label>Vue <select id="view3d"><option value="iso">Orbite / Isométrique</option><option value="top">Dessus</option><option value="front">Face</option><option value="side">Côté</option></select></label>'+
    '<label>Style <select id="style3d"><option value="solid">Solide</option><option value="wire">Filaire</option></select></label>'+
    '<button id="btnSTL" style="width:100%;margin:4px 0">Exporter les solides en STL</button>'+
    '<button id="btnAreas" style="width:100%;margin:4px 0">Tableau des surfaces</button>';
  panel.appendChild(div);
  const paperSizes={A4:[297,210],A3:[420,297],A2:[594,420],A1:[841,594],A0:[1189,841]};
  div.querySelector('#btnPaperPreview').onclick=()=>{
    const fmt=div.querySelector('#paperFormat').value;
    const orient=div.querySelector('#paperOrient').value;
    const scale=div.querySelector('#paperScale').value;
    let [w,h]=paperSizes[fmt];if(orient==='portrait')[w,h]=[h,w];
    const win=window.open('','_blank');
    win.document.write('<title>VECTORA — Présentation '+fmt+' '+scale+'</title>'+
      '<style>@page{size:'+fmt+' '+orient+';margin:10mm}body{font-family:sans-serif}'+
      '.sheet{border:2px solid #111;padding:12px}.cartouche{border-top:2px solid #111;margin-top:10px;padding-top:6px;display:flex;justify-content:space-between}</style>'+
      '<div class="sheet"><img style="width:100%" src="'+canvas.toDataURL('image/png')+'">'+
      '<div class="cartouche"><span><b>VECTORA CAD</b> — Plan de dessin technique</span>'+
      '<span>Format '+fmt+' · Échelle '+scale+'</span><span>Dessiné par : Timon</span>'+
      '<span>'+new Date().toLocaleDateString('fr-FR')+'</span></div></div>'+
      '<p>Utilisez Imprimer → Enregistrer au format PDF. Feuille '+w+' × '+h+' mm.</p>');
    win.document.close();win.focus();setTimeout(()=>win.print(),500);
    status('Présentation '+fmt+' '+orient+' échelle '+scale+' prête pour PDF.');
  };

  /* --- Étape 12 : solides 3D réels, vues, STL --- */
  const solidTools={box3d:'box',cylinder3d:'cylinder',sphere3d:'sphere',cone3d:'cone'};
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const m=mousePos(e),p=snap(toWorld(m.x,m.y)),st=style();
    if(solidTools[tool]){
      e.stopImmediatePropagation();e.preventDefault();
      const w=parseFloat(prompt('Largeur du solide :','2'))||2;
      const d=parseFloat(prompt('Profondeur :','2'))||2;
      const h=parseFloat(prompt('Hauteur :','3'))||3;
      commit({type:'solid',kind:solidTools[tool],x:p.x,y:p.y,z:0,w,d,h,...st});
      mode3D=true;$('btn3D').classList.add('active');draw();
      status('Solide 3D créé. Vue 3D activée. Volume boîte : '+G.boxVolume(w,d,h).toFixed(2));
      return;
    }
    if(tool==='room'){
      e.stopImmediatePropagation();e.preventDefault();
      if(!draft){draft={type:'rect',x1:p.x,y1:p.y,x2:p.x,y2:p.y,...st};
        status('Pièce : cliquez le coin opposé.');return;}
      const x1=Math.min(draft.x1,p.x),x2=Math.max(draft.x1,p.x);
      const y1=Math.min(draft.y1,p.y),y2=Math.max(draft.y1,p.y);
      draft=null;pushUndo();
      const wall={layer:'Murs',color:layerColors['Murs'],width:3,thickness:0.2};
      entities.push(
        {type:'wall',x1,y1,x2,y2:y1,...wall},{type:'wall',x1:x2,y1,x2,y2,...wall},
        {type:'wall',x1:x2,y1:y2,x2:x1,y2,...wall},{type:'wall',x1,y1:y2,x2:x1,y2:y1,...wall},
        {type:'text',x:(x1+x2)/2-0.8,y:(y1+y2)/2,
         text:'Pièce '+((x2-x1)*(y2-y1)).toFixed(2)+' m²',layer:'Texte',color:'#f472b6',width:2});
      autosave();draw();
      status('Pièce créée : '+(x2-x1).toFixed(2)+' × '+(y2-y1).toFixed(2)+
        ' · Surface '+((x2-x1)*(y2-y1)).toFixed(2)+' m² · Périmètre '+(2*((x2-x1)+(y2-y1))).toFixed(2)+' m');
    }
  },true);
  // Rendu 3D avec vues et solides
  const _draw3D=typeof draw3D==='function'?draw3D:null;
  window.__vectoraView3d=()=>div.querySelector('#view3d').value;
  div.querySelector('#view3d').onchange=()=>{if(mode3D)draw();};
  div.querySelector('#style3d').onchange=()=>{if(mode3D)draw();};
  const _drawMain=draw;
  draw=function(){
    if(!mode3D)return _drawMain();
    ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
    const W=canvas.width/devicePixelRatio,H=canvas.height/devicePixelRatio;
    ctx.fillStyle='#0b1220';ctx.fillRect(0,0,W,H);
    const viewName=div.querySelector('#view3d').value;
    const solidStyle=div.querySelector('#style3d').value==='solid';
    const proj=(x,y,z)=>{
      const s=view.scale*0.7;
      if(viewName==='top')return{x:view.x+x*s,y:view.y+y*s};
      if(viewName==='front')return{x:view.x+x*s,y:view.y-z*s+200};
      if(viewName==='side')return{x:view.x+y*s,y:view.y-z*s+200};
      const o=window.__vectoraOrbit||{az:0.785,el:0.6};
      return G.orbitProject(x,y,z,o.az,o.el,s,view.x,view.y);
    };
    window.__vectoraProj3d=proj;
    const faces=[];
    const addFace=(pts,color,idx)=>faces.push({pts,color,idx,depth:pts.reduce((a,p)=>a+p[0]+p[1],0)});
    entities.forEach((e,ei)=>{
      if(hiddenLayers.has(e.layer))return;
      if(e.type==='solid'){
        if(e.kind==='box'||e.kind==='prism'){
          for(const f of G.solidFaces(e))addFace(f,e.color,ei);
        } else {
          const seg=20,cx=e.x+e.w/2,cy=e.y+e.d/2;
          for(let i=0;i<seg;i++){
            const a1=i/seg*Math.PI*2,a2=(i+1)/seg*Math.PI*2;
            const r1=e.w/2,r2=e.kind==='cone'?0:e.w/2;
            const zTop=e.kind==='sphere'?e.h/2:e.h;
            addFace([[cx+Math.cos(a1)*r1,cy+Math.sin(a1)*r1,0],
                     [cx+Math.cos(a2)*r1,cy+Math.sin(a2)*r1,0],
                     [cx+Math.cos(a2)*r2,cy+Math.sin(a2)*r2,zTop],
                     [cx+Math.cos(a1)*r2,cy+Math.sin(a1)*r2,zTop]],e.color,ei);
          }
          if(e.kind==='sphere')for(let i=0;i<seg;i++){
            const a1=i/seg*Math.PI*2,a2=(i+1)/seg*Math.PI*2;
            addFace([[cx+Math.cos(a1)*e.w/2,cy+Math.sin(a1)*e.w/2,e.h/2],
                     [cx+Math.cos(a2)*e.w/2,cy+Math.sin(a2)*e.w/2,e.h/2],
                     [cx,cy,e.h],[cx,cy,e.h]],e.color,ei);
          }
        }
      } else {
        for(const s of entitySegments(e))
          addFace([[s[0],s[1],0],[s[2],s[3],0],[s[2],s[3],3],[s[0],s[1],3]],e.color,ei);
      }
    });
    faces.sort((a,b)=>a.depth-b.depth);
    for(const f of faces){
      ctx.beginPath();
      f.pts.forEach((p,i)=>{const q=proj(p[0],p[1],p[2]);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});
      ctx.closePath();
      if(solidStyle){ctx.globalAlpha=0.35;ctx.fillStyle=f.color;ctx.fill();ctx.globalAlpha=1;}
      ctx.strokeStyle=f.idx===selected?'#fb923c':f.color;ctx.lineWidth=f.idx===selected?3:1.2;ctx.stroke();
    }
    ctx.fillStyle='#7dd3fc';ctx.font='14px system-ui';ctx.textAlign='left';
    ctx.fillText('Vue 3D '+viewName+' · glissez pour pivoter · touchez un objet pour le sélectionner',14,24);
  };
  div.querySelector('#btnSTL').onclick=()=>{
    const solids=entities.filter(e=>e.type==='solid');
    if(!solids.length){status('Créez d\'abord un solide 3D (Boîte, Cylindre, Sphère, Cône).');return;}
    let stl='solid VECTORA\n';
    const tri=(a,b,c)=>{
      stl+=' facet normal 0 0 0\n  outer loop\n';
      for(const p of [a,b,c])stl+='   vertex '+p[0]+' '+p[1]+' '+p[2]+'\n';
      stl+='  endloop\n endfacet\n';
    };
    for(const e of solids){
      if(e.kind==='box')for(const f of G.solidFaces(e)){tri(f[0],f[1],f[2]);tri(f[0],f[2],f[3]);}
      else{
        const seg=24,cx=e.x+e.w/2,cy=e.y+e.d/2;
        for(let i=0;i<seg;i++){
          const a1=i/seg*Math.PI*2,a2=(i+1)/seg*Math.PI*2,r=e.w/2;
          const top=e.kind==='cone'?[cx,cy,e.h]:[cx+Math.cos(a2)*r,cy+Math.sin(a2)*r,e.h];
          tri([cx+Math.cos(a1)*r,cy+Math.sin(a1)*r,0],[cx+Math.cos(a2)*r,cy+Math.sin(a2)*r,0],top);
          if(e.kind!=='cone')tri([cx+Math.cos(a1)*r,cy+Math.sin(a1)*r,0],top,
            [cx+Math.cos(a1)*r,cy+Math.sin(a1)*r,e.h]);
        }
      }
    }
    stl+='endsolid VECTORA\n';
    download('modele-vectora.stl',stl,'model/stl');
    status(solids.length+' solide(s) exporté(s) en STL.');
  };
  /* --- Étape 13 : tableau des surfaces --- */
  div.querySelector('#btnAreas').onclick=()=>{
    let total=0;const lines=[];
    entities.forEach((e,i)=>{
      let a=null;
      if(e.type==='rect'||e.type==='hatch'||e.type==='fill')a=Math.abs(e.x2-e.x1)*Math.abs(e.y2-e.y1);
      else if(e.type==='circle')a=Math.PI*e.r*e.r;
      else if(e.type==='polyline'&&e.points.length>2)a=G.polygonArea(e.points);
      if(a!==null){total+=a;lines.push((i+1)+'. '+e.type+' ('+(e.layer||'-')+') : '+a.toFixed(2)+' m²');}
    });
    alert(lines.length?('Surfaces du dessin :\n'+lines.join('\n')+'\n\nTotal : '+total.toFixed(2)+' m²')
      :'Aucune surface fermée trouvée. Dessinez un rectangle, un cercle ou une pièce.');
  };
  draw();
})();

/* ===== Étapes 15-22 : menus, orbite, booléens, assistant IA local ===== */
(function steps15to22(){
  const G=window.VectoraGeometry;
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  // Menus professionnels
  const menuBar=document.createElement('div'); menuBar.id='menus';
  menuBar.style.cssText='display:flex;gap:2px;background:#0f1b31;border-bottom:1px solid #1e3a5f;padding:4px 10px;flex-wrap:wrap';
  const menus={
    'Fichier':[['Nouveau',()=>$('btnNew').click()],['Ouvrir',()=>$('btnOpen').click()],
      ['Enregistrer',()=>$('btnSave').click()],['Exporter DXF',()=>$('btnDXF').click()],
      ['Exporter SVG',()=>$('btnSVG').click()],['Imprimer / PDF',()=>$('btnPrint').click()]],
    'Édition':[['Annuler',()=>undo()],['Refaire',()=>redo()],['Supprimer',()=>$('btnDelete').click()]],
    'Affichage':[['Vue 3D',()=>$('btn3D').click()],['Tout voir',()=>$('btnZoomFit').click()]],
    'Dessin':[['Ligne',()=>document.querySelector('[data-tool="line"]').click()],
      ['Cercle',()=>document.querySelector('[data-tool="circle"]').click()],
      ['Mur',()=>document.querySelector('[data-tool="wall"]').click()]],
    'Modification':[['Déplacer',()=>document.querySelector('[data-tool="move"]').click()],
      ['Copier',()=>document.querySelector('[data-tool="copy"]').click()],
      ['Rotation',()=>document.querySelector('[data-tool="rotate"]').click()]],
    '3D':[['Boîte 3D',()=>document.querySelector('[data-tool="box3d"]').click()],
      ['Cylindre',()=>document.querySelector('[data-tool="cylinder3d"]').click()]],
    'Architecture':[['Pièce',()=>document.querySelector('[data-tool="room"]').click()],
      ['Porte',()=>document.querySelector('[data-tool="door"]').click()],
      ['Fenêtre',()=>document.querySelector('[data-tool="window"]').click()]],
    'Aide':[['À propos de VECTORA',()=>alert('VECTORA CAD — logiciel de dessin technique 2D et 3D, créé par Timon.\nTapez une commande en bas : LINE, MUR, PORTE…\nAssistant IA dans le panneau de droite.')]]
  };
  for(const [name,items] of Object.entries(menus)){
    const wrap=document.createElement('div');wrap.style.position='relative';
    const btn=document.createElement('button');btn.textContent=name;
    btn.style.cssText='background:none;border:none;padding:5px 10px';
    const drop=document.createElement('div');
    drop.style.cssText='display:none;position:absolute;top:100%;left:0;background:#16263f;border:1px solid #2b4a73;border-radius:8px;z-index:50;min-width:180px;padding:4px';
    for(const [label,fn] of items){
      const item=document.createElement('button');item.textContent=label;
      item.style.cssText='display:block;width:100%;text-align:left;background:none;border:none;padding:7px 10px';
      item.onclick=()=>{drop.style.display='none';fn();};
      drop.appendChild(item);
    }
    btn.onclick=()=>{
      const open=drop.style.display==='block';
      menuBar.querySelectorAll('div div').forEach(d=>d.style.display='none');
      drop.style.display=open?'none':'block';
    };
    wrap.append(btn,drop);menuBar.appendChild(wrap);
  }
  document.body.insertBefore(menuBar,document.querySelector('header').nextSibling);

  /* Orbite 3D libre : glisser dans la vue 3D tourne autour du modèle */
  let orbit={az:0.785,el:0.6},orbitDrag=null;
  window.__vectoraOrbit=orbit;
  canvas.addEventListener('pointerdown',e=>{
    if(mode3D&&e.button===0)orbitDrag={x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!orbitDrag||!mode3D)return;
    orbit.az+=(e.clientX-orbitDrag.x)*0.01;
    orbit.el=Math.max(-1.4,Math.min(1.4,orbit.el+(e.clientY-orbitDrag.y)*0.01));
    orbitDrag={x:e.clientX,y:e.clientY};
    draw();
  });
  addEventListener('pointerup',()=>orbitDrag=null);

  /* Assistant IA local : texte -> plan technique modifiable (aucune clé API) */
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Assistant IA VECTORA</h3>'+
    '<textarea id="aiInput" rows="3" style="width:100%;background:#16263f;color:#e2e8f0;border:1px solid #2b4a73;border-radius:8px;padding:8px" '+
    'placeholder="Ex. : Dessine une maison de 10 mètres sur 12 mètres, avec trois chambres, un salon, une cuisine, une salle de bain et une véranda."></textarea>'+
    '<button id="btnAI" style="width:100%;margin:6px 0;background:#0284c7;font-weight:700">Générer le plan</button>'+
    '<button id="btnBoolean" style="width:100%;margin:4px 0">Booléen : soustraire le 2e solide du 1er</button>'+
    '<p class="note">L\'IA locale comprend les dimensions et les pièces, puis crée de vrais murs, portes, fenêtres et cotations modifiables. '+
    'Proposition à faire contrôler par un professionnel avant construction.</p>';
  panel.appendChild(div);

  function generateHouse(req,originX){
    const W=req.width,D=req.depth,ox=originX||0;
    const rooms=[];
    const bed=Math.max(0,req.bedrooms);
    // Bande du haut : chambres ; bande du bas : salon, cuisine, bain, véranda/garage
    const topH=D*0.45,botH=D-topH;
    if(bed>0){const bw=W/bed;
      for(let i=0;i<bed;i++)rooms.push({name:'Chambre '+(i+1),x:ox+i*bw,y:botH,w:bw,h:topH});}
    const bottom=[];
    if(req.living)bottom.push('Salon');
    if(req.kitchen)bottom.push('Cuisine');
    for(let i=0;i<Math.max(0,req.bathrooms);i++)bottom.push('Salle de bain');
    if(req.veranda)bottom.push('Véranda');
    if(req.garage)bottom.push('Garage');
    if(!bottom.length)bottom.push('Séjour');
    const weights=bottom.map(n=>n==='Salon'?2:n==='Garage'?1.8:n==='Salle de bain'?0.8:1.2);
    const totalW=weights.reduce((a,b)=>a+b,0);let cx=ox;
    bottom.forEach((name,i)=>{const w=W*weights[i]/totalW;
      rooms.push({name,x:cx,y:0,w,h:botH});cx+=w;});
    const wall={layer:'Murs',color:layerColors['Murs'],width:3,thickness:0.2};
    const out=[];
    // murs extérieurs
    out.push({type:'wall',x1:ox,y1:0,x2:ox+W,y2:0,...wall},
      {type:'wall',x1:ox+W,y1:0,x2:ox+W,y2:D,...wall},
      {type:'wall',x1:ox+W,y1:D,x2:ox,y2:D,...wall},
      {type:'wall',x1:ox,y1:D,x2:ox,y2:0,...wall});
    if(bed>0)out.push({type:'wall',x1:ox,y1:botH,x2:ox+W,y2:botH,...wall});
    for(const r of rooms){
      if(r.x>ox+0.01)out.push({type:'wall',x1:r.x,y1:r.y,x2:r.x,y2:r.y+r.h,...wall});
      out.push({type:'text',x:r.x+r.w/2-1,y:r.y+r.h/2,
        text:r.name+' '+(r.w*r.h).toFixed(1)+' m²',layer:'Texte',color:'#f472b6',width:2});
      // porte sur le mur du bas de la pièce, fenêtre sur le mur extérieur
      out.push({type:'door',x:r.x+r.w/2-0.45,y:r.y,size:0.9,angle:0,
        layer:'Portes et fenêtres',color:'#fb923c',width:3});
      if(r.y===0)out.push({type:'window',x1:r.x+r.w*0.25,y1:0,x2:r.x+r.w*0.75,y2:0,
        thickness:0.15,layer:'Portes et fenêtres',color:layerColors['Portes et fenêtres'],width:2});
      if(r.y>0)out.push({type:'window',x1:r.x+r.w*0.25,y1:D,x2:r.x+r.w*0.75,y2:D,
        thickness:0.15,layer:'Portes et fenêtres',color:layerColors['Portes et fenêtres'],width:2});
    }
    // cotations principales
    out.push({type:'dimension',x1:ox,y1:-1,x2:ox+W,y2:-1,layer:'Cotations',color:layerColors['Cotations'],width:2},
      {type:'dimension',x1:ox-1,y1:0,x2:ox-1,y2:D,layer:'Cotations',color:layerColors['Cotations'],width:2});
    // toiture en plan
    out.push({type:'roof',x1:ox-0.5,y1:-0.5,x2:ox+W+0.5,y2:D+0.5,layer:'Murs',color:'#94a3b8',width:1});
    return{rooms,out};
  }
  div.querySelector('#btnAI').onclick=()=>{
    const text=div.querySelector('#aiInput').value.trim();
    if(!text){status('Écrivez votre demande à l\'assistant IA.');return;}
    const low=text.toLowerCase();
    // Modifications textuelles simples
    if(low.includes('surface')){document.getElementById('btnAreas')?.click();return;}
    if(low.includes('pdf')||low.includes('présentation')||low.includes('presentation')){
      document.getElementById('btnPaperPreview')?.click();return;}
    if(low.includes('fenêtre')||low.includes('fenetre')){
      status('Cliquez l\'outil Fenêtre, puis les deux points sur le mur.');return;}
    const req=G.parseHouseRequest(text);
    if(entities.length&&!confirm('Générer ce plan à côté du dessin actuel ? Le dessin existant sera conservé.'))return;
    pushUndo();
    let totalRooms=0;
    for(let v=0;v<req.variants;v++){
      const {rooms,out}=generateHouse(req,v*(req.width+4));
      out.forEach(e=>{e.id=G.newId();entities.push(e);});
      totalRooms+=rooms.length;
      if(req.variants>1)entities.push({type:'text',x:v*(req.width+4),y:req.depth+1.5,
        text:'Proposition '+(v+1),layer:'Texte',color:'#7dd3fc',width:2});
    }
    autosave();draw();
    status('Plan IA généré : maison '+req.width+' × '+req.depth+' m, '+totalRooms+
      ' pièces, murs, portes, fenêtres et cotations modifiables. Surface totale '+
      (req.width*req.depth).toFixed(1)+' m².');
  };
  div.querySelector('#btnBoolean').onclick=()=>{
    const solids=entities.filter(e=>e.type==='solid'&&e.kind==='box');
    if(solids.length<2){status('Créez d\'abord deux boîtes 3D qui se croisent.');return;}
    const [a,b]=solids;
    const pieces=G.boxSubtract(a,b);
    if(!pieces.length){status('Soustraction impossible : résultat vide.');return;}
    pushUndo();
    entities=entities.filter(e=>e!==a&&e!==b);
    for(const p of pieces)entities.push({type:'solid',kind:'box',...p,
      layer:a.layer,color:a.color,width:2,id:G.newId()});
    autosave();mode3D=true;draw();
    status('Soustraction booléenne réelle : '+pieces.length+' morceau(x) restant(s). Annuler possible avec Ctrl+Z.');
  };
  draw();
})();

/* ===== Étapes 23-30 : bêta professionnelle ===== */
(function steps23to30(){
  const G=window.VectoraGeometry;
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>VECTORA CAD Bêta 1.0</h3>'+
    '<button id="btnUnion" style="width:100%;margin:4px 0">Booléen UNION (2 boîtes)</button>'+
    '<button id="btnIntersect" style="width:100%;margin:4px 0">Booléen INTERSECTION (2 boîtes)</button>'+
    '<button id="btnMeasure3d" style="width:100%;margin:4px 0">Mesurer les solides (volume, surface)</button>'+
    '<button id="btnMaquette" style="width:100%;margin:4px 0">Maquette 3D depuis le plan</button>'+
    '<button id="btnLegend" style="width:100%;margin:4px 0">Légende + nomenclature portes/fenêtres</button>'+
    '<button id="btnTheme" style="width:100%;margin:4px 0">Mode clair / sombre</button>'+
    '<label>Niveau du bâtiment <select id="levelSelect"><option>Rez-de-chaussée</option><option>Étage 1</option><option>Étage 2</option><option>Toiture</option></select></label>'+
    '<label>Épaisseur des murs <input type="number" id="wallThickness" step="0.05" min="0.05" value="0.2" style="width:80px;background:#16263f;color:#e2e8f0;border:1px solid #2b4a73;border-radius:6px;padding:4px"> m</label>';
  panel.appendChild(div);
  const twoBoxes=()=>{
    const solids=entities.filter(e=>e.type==='solid'&&e.kind==='box');
    if(solids.length<2){status('Créez d\'abord deux boîtes 3D qui se croisent.');return null;}
    return solids;
  };
  div.querySelector('#btnUnion').onclick=()=>{
    const solids=twoBoxes();if(!solids)return;
    const[a,b]=solids,pieces=G.boxUnion(a,b);
    pushUndo();entities=entities.filter(e=>e!==a&&e!==b);
    pieces.forEach(p=>entities.push({type:'solid',kind:'box',...p,layer:a.layer,color:a.color,width:2,id:G.newId()}));
    autosave();mode3D=true;draw();
    status('UNION réelle : volume total '+pieces.reduce((s,p)=>s+G.boxVolume(p.w,p.d,p.h),0).toFixed(2)+' m³. Ctrl+Z pour annuler.');
  };
  div.querySelector('#btnIntersect').onclick=()=>{
    const solids=twoBoxes();if(!solids)return;
    const[a,b]=solids,inter=G.boxIntersect(a,b);
    if(!inter){status('INTERSECTION : les deux boîtes ne se croisent pas.');return;}
    pushUndo();entities=entities.filter(e=>e!==a&&e!==b);
    entities.push({type:'solid',kind:'box',...inter,layer:a.layer,color:'#34d399',width:2,id:G.newId()});
    autosave();mode3D=true;draw();
    status('INTERSECTION réelle : volume '+G.boxVolume(inter.w,inter.d,inter.h).toFixed(2)+' m³.');
  };
  div.querySelector('#btnMeasure3d').onclick=()=>{
    const solids=entities.filter(e=>e.type==='solid');
    if(!solids.length){status('Aucun solide 3D à mesurer.');return;}
    const lines=solids.map((e,i)=>{
      const v=G.validateSolid(e);
      return (i+1)+'. '+e.kind+' '+e.w+'×'+e.d+'×'+e.h+
        ' · Volume '+(e.kind==='box'?G.boxVolume(e.w,e.d,e.h):(Math.PI*Math.pow(e.w/2,2)*e.h)).toFixed(2)+' m³'+
        ' · Surface '+G.boxSurface(e.w,e.d,e.h).toFixed(2)+' m²'+(v.valid?'':' · ERREUR '+v.errors.join(', '));
    });
    const collisions=[];
    for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++)
      if(G.boxesCollide(solids[i],solids[j]))collisions.push((i+1)+' et '+(j+1));
    alert('Mesures 3D :\n'+lines.join('\n')+
      (collisions.length?'\n\nCollisions détectées : solides '+collisions.join(', '):'\n\nAucune collision.'));
  };
  div.querySelector('#btnMaquette').onclick=()=>{
    const walls=entities.filter(e=>e.type==='wall');
    if(!walls.length){status('Dessinez d\'abord un plan avec des murs, ou générez un plan IA.');return;}
    pushUndo();let count=0;
    for(const w of walls){
      const len=Math.hypot(w.x2-w.x1,w.y2-w.y1);if(len<0.1)continue;
      const horizontal=Math.abs(w.x2-w.x1)>=Math.abs(w.y2-w.y1);
      entities.push({type:'solid',kind:'box',
        x:Math.min(w.x1,w.x2),y:Math.min(w.y1,w.y2),z:0,
        w:horizontal?len:(w.thickness||0.2),d:horizontal?(w.thickness||0.2):len,h:3,
        layer:'Murs',color:'#38bdf8',width:2,id:G.newId()});
      count++;
    }
    autosave();mode3D=true;$('btn3D').classList.add('active');draw();
    status('Maquette 3D générée : '+count+' murs montés à 3 m de hauteur.');
  };
  div.querySelector('#btnLegend').onclick=()=>{
    const doors=entities.filter(e=>e.type==='door').length;
    const windows=entities.filter(e=>e.type==='window').length;
    const layers=[...new Set(entities.map(e=>e.layer).filter(Boolean))];
    pushUndo();
    const x=0,y=-4,st={layer:'Texte',color:'#e2e8f0',width:2};
    entities.push({type:'rect',x1:x,y1:y,x2:x+8,y2:y+2.6,...st},
      {type:'text',x:x+0.3,y:y+0.6,text:'LÉGENDE — VECTORA CAD',...st},
      {type:'text',x:x+0.3,y:y+1.2,text:'Portes : '+doors+' · Fenêtres : '+windows,...st},
      {type:'text',x:x+0.3,y:y+1.8,text:'Calques : '+layers.join(', '),...st},
      {type:'text',x:x+0.3,y:y+2.4,text:'Niveau : '+div.querySelector('#levelSelect').value,...st});
    autosave();draw();status('Légende et nomenclature ajoutées sous le plan.');
  };
  let light=false;
  div.querySelector('#btnTheme').onclick=()=>{
    light=!light;
    document.body.style.filter=light?'invert(0.92) hue-rotate(180deg)':'';
    status('Mode '+(light?'clair':'sombre')+' activé.');
  };
  // Poutre et dalle : vrais objets paramétriques
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||(tool!=='beam'&&tool!=='slab'))return;
    e.stopImmediatePropagation();e.preventDefault();
    const m=mousePos(e),p=snap(toWorld(m.x,m.y)),st=style();
    if(!draft){draft={type:'rect',x1:p.x,y1:p.y,x2:p.x,y2:p.y,...st};
      status((tool==='beam'?'Poutre':'Dalle')+' : cliquez le coin opposé.');return;}
    const x1=Math.min(draft.x1,p.x),x2=Math.max(draft.x1,p.x);
    const y1=Math.min(draft.y1,p.y),y2=Math.max(draft.y1,p.y);draft=null;
    const h=tool==='beam'?0.4:0.15;
    commit({type:'solid',kind:'box',x:x1,y:y1,z:tool==='beam'?2.6:0,
      w:Math.max(0.1,x2-x1),d:Math.max(0.1,y2-y1),h,
      layer:'Murs',color:tool==='beam'?'#fbbf24':'#94a3b8',width:2});
    status((tool==='beam'?'Poutre':'Dalle')+' créée : '+(x2-x1).toFixed(2)+' × '+(y2-y1).toFixed(2)+
      ' m, épaisseur '+h+' m.');
  },true);
  // Historique des commandes : flèche haut dans la ligne de commande
  setTimeout(()=>{
    const input=document.getElementById('commandInput');if(!input)return;
    const history=[];let hIndex=-1;
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&input.value.trim()){history.push(input.value.trim());hIndex=history.length;}
      if(e.key==='ArrowUp'&&history.length){e.preventDefault();
        hIndex=Math.max(0,hIndex-1);input.value=history[hIndex]||'';}
      if(e.key==='ArrowDown'&&history.length){e.preventDefault();
        hIndex=Math.min(history.length,hIndex+1);input.value=history[hIndex]||'';}
    });
  },600);
  draw();
})();

/* ===== Android tactile : zoom, déplacement, rotation 3D au doigt ===== */
(function touchControls(){
  const wrap=$('canvasWrap');wrap.style.position='relative';
  const bar=document.createElement('div');bar.id='touchControls';
  bar.innerHTML='<button id="tcZoomIn" title="Zoomer">+</button>'+
    '<button id="tcZoomOut" title="Dézoomer">−</button>'+
    '<button id="tcPan" title="Déplacer la vue">Main</button>'+
    '<button id="tcFit" title="Tout voir">Tout</button>';
  wrap.appendChild(bar);
  const zoomBy=f=>{const c=canvas.getBoundingClientRect();
    zoomAt(c.width/2,c.height/2,f);};
  bar.querySelector('#tcZoomIn').onclick=()=>zoomBy(1.3);
  bar.querySelector('#tcZoomOut').onclick=()=>zoomBy(1/1.3);
  bar.querySelector('#tcFit').onclick=()=>$('btnZoomFit').click();
  bar.querySelector('#tcPan').onclick=()=>{
    document.querySelector('[data-tool="pan"]')?.click();
    status('Mode déplacement : glissez le doigt sur le dessin.');
  };
  // Pincement à deux doigts pour zoomer
  let pinchDist=0;
  canvas.addEventListener('touchmove',e=>{
    if(e.touches.length===2){
      e.preventDefault();
      const[a,b]=e.touches;
      const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
      if(pinchDist)zoomBy(d/pinchDist);
      pinchDist=d;
    }
  },{passive:false});
  canvas.addEventListener('touchend',()=>pinchDist=0);
})();

/* ===== Mise à jour à distance : vérification GitHub Releases ===== */
(function updateChecker(){
  const VERSION='3.6.0';
  const G=window.VectoraGeometry;
  async function checkUpdate(manual){
    try{
      const res=await fetch('https://api.github.com/repos/timonmuhindo1-sys/VECTORA/releases/latest');
      if(!res.ok)throw new Error('pas de version publiée');
      const rel=await res.json();
      const latest=String(rel.tag_name||'').replace(/^v/,'');
      if(latest&&G.compareVersions(latest,VERSION)>0){
        const asset=(rel.assets||[]).find(a=>/\.apk$/i.test(a.name))||
                    (rel.assets||[]).find(a=>/\.(exe|msi)$/i.test(a.name));
        const url=asset?asset.browser_download_url:rel.html_url;
        if(confirm('Nouvelle version VECTORA CAD '+latest+' disponible.\n'+
                   'Voulez-vous la télécharger et l\'installer maintenant ?'))
          window.open(url,'_blank');
      }else if(manual){
        status('VECTORA CAD '+VERSION+' : vous avez la dernière version.');
      }
    }catch(e){
      if(manual)status('Vérification impossible pour le moment (connexion ou aucune version publiée).');
    }
  }
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Version et mise à jour</h3>'+
    '<p class="note">VECTORA CAD version '+VERSION+'</p>'+
    '<button id="btnCheckUpdate" style="width:100%;margin:4px 0">Vérifier les mises à jour</button>';
  panel.appendChild(div);
  div.querySelector('#btnCheckUpdate').onclick=()=>checkUpdate(true);
  // Vérification automatique discrète au démarrage, si en ligne
  if(navigator.onLine)setTimeout(()=>checkUpdate(false),4000);
})();

/* ===== Améliorations Android v1.1 : tactile, précision, édition ===== */
(function androidImprovements(){
  // Boutons tactiles d'édition : annuler, refaire, supprimer la sélection
  const bar=document.getElementById('touchControls');
  if(bar){
    const undoBtn=document.createElement('button');
    undoBtn.textContent='Annuler';undoBtn.title='Annuler';
    undoBtn.onclick=()=>undo();
    const redoBtn=document.createElement('button');
    redoBtn.textContent='Refaire';redoBtn.title='Refaire';
    redoBtn.onclick=()=>redo();
    const delBtn=document.createElement('button');
    delBtn.textContent='Suppr.';delBtn.title='Supprimer la sélection';
    delBtn.onclick=()=>$('btnDelete').click();
    bar.append(undoBtn,redoBtn,delBtn);
  }
  // Double toucher : zoomer sur le point touché
  let lastTap=0;
  canvas.addEventListener('touchend',e=>{
    const now=Date.now();
    if(now-lastTap<350&&e.changedTouches.length===1){
      const t=e.changedTouches[0],r=canvas.getBoundingClientRect();
      zoomAt(t.clientX-r.left,t.clientY-r.top,1.6);
      status('Zoom tactile : double toucher pour zoomer, pincement pour ajuster.');
    }
    lastTap=now;
  });
  // Coordonnées toujours visibles pendant le dessin tactile
  const coords=document.createElement('div');
  coords.style.cssText='position:absolute;left:10px;bottom:14px;z-index:20;background:rgba(15,27,49,.92);'+
    'border:1px solid #2b4a73;border-radius:10px;padding:6px 10px;font-size:14px;color:#7dd3fc';
  coords.textContent='X 0,00 · Y 0,00 m';
  $('canvasWrap').appendChild(coords);
  canvas.addEventListener('pointermove',e=>{
    const m=mousePos(e),p=toWorld(m.x,m.y);
    coords.textContent='X '+p.x.toFixed(2).replace('.',',')+
      ' · Y '+p.y.toFixed(2).replace('.',',')+' m';
  });
})();

/* ===== Modules distants : nouvelles fonctionnalités sans nouvelle APK =====
   L'interface de VECTORA est du code web embarqué : les modules publiés
   dans le dépôt GitHub de Timon peuvent être récupérés par l'application
   installée. Seuls les modules de ce dépôt officiel sont acceptés.
   Le code natif Android, lui, exige toujours une nouvelle APK. */
(function remoteModules(){
  const G=window.VectoraGeometry;
  const MANIFEST='https://raw.githubusercontent.com/timonmuhindo1-sys/VECTORA/main/modules.json';
  const ALLOWED='https://raw.githubusercontent.com/timonmuhindo1-sys/VECTORA/';
  const storeKey='vectora-modules';
  const loadStore=()=>{try{return JSON.parse(localStorage.getItem(storeKey)||'{}');}catch(e){return{};}};
  const saveStore=s=>localStorage.setItem(storeKey,JSON.stringify(s));
  function runModule(code){
    try{new Function(code)();return true;}
    catch(e){console.warn('Module distant en erreur, ignoré :',e);return false;}
  }
  function notify(text){
    const banner=document.createElement('div');
    banner.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:999;'+
      'background:#0284c7;color:white;border-radius:12px;padding:12px 18px;font-size:15px;'+
      'box-shadow:0 8px 24px rgba(0,0,0,.4);max-width:92vw;text-align:center';
    banner.textContent=text;
    document.body.appendChild(banner);
    setTimeout(()=>banner.remove(),7000);
  }
  async function syncModules(manual){
    const store=loadStore();
    // D'abord, lancer les modules déjà en cache : fonctionne hors ligne
    for(const id of Object.keys(store))
      if(store[id].code&&!store[id].disabled)runModule(store[id].code);
    if(!navigator.onLine)return;
    try{
      const res=await fetch(MANIFEST+'?t='+Date.now());
      if(!res.ok)throw new Error('manifeste introuvable');
      const manifest=await res.json();
      let updated=0;
      for(const mod of manifest.modules||[]){
        if(!String(mod.url||'').startsWith(ALLOWED))continue; // sécurité : dépôt officiel seulement
        const installed=store[mod.id];
        if(installed&&installed.disabled)continue;
        if(!G.shouldUpdateModule(installed&&installed.version,mod.version))continue;
        const codeRes=await fetch(mod.url+'?t='+Date.now());
        if(!codeRes.ok)continue;
        const code=await codeRes.text();
        if(runModule(code)){
          store[mod.id]={version:mod.version,code,previous:installed||null};
          updated++;
        }
      }
      saveStore(store);
      if(updated)notify('Nouveauté : '+updated+' nouvelle(s) fonctionnalité(s) VECTORA ajoutée(s) automatiquement.');
      else if(manual)status('Modules à jour : aucune nouvelle fonctionnalité pour le moment.');
    }catch(e){
      if(manual)status('Vérification des modules impossible pour le moment.');
    }
  }
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Fonctionnalités à distance</h3>'+
    '<button id="btnSyncModules" style="width:100%;margin:4px 0">Récupérer les nouveautés</button>'+
    '<button id="btnRollbackModules" style="width:100%;margin:4px 0">Revenir à la version précédente des modules</button>'+
    '<p class="note">Les nouveautés publiées par Timon arrivent automatiquement, '+
    'sans réinstaller l\'application.</p>';
  panel.appendChild(div);
  div.querySelector('#btnSyncModules').onclick=()=>syncModules(true);
  div.querySelector('#btnRollbackModules').onclick=()=>{
    const store=loadStore();let count=0;
    for(const id of Object.keys(store)){
      if(store[id].previous){store[id]=store[id].previous;count++;}
      else{store[id].disabled=true;count++;}
    }
    saveStore(store);
    status(count?'Retour à la version précédente effectué. Redémarrez l\'application.':
      'Aucun module distant à annuler.');
  };
  setTimeout(()=>syncModules(false),2500);
})();

/* ===== Refonte Android : navigation par menus, dessin dégagé ===== */
(function mobileRedesign(){
  const nav=document.createElement('nav');nav.id='mobileNav';
  nav.innerHTML=
    '<button data-menu="tools">Outils</button>'+
    '<button data-menu="archi">Archi</button>'+
    '<button data-menu="panel">Plus</button>'+
    '<button data-menu="draw">Dessiner</button>';
  document.body.appendChild(nav);
  const toolbar=document.getElementById('tools');
  const panel=document.getElementById('panel');
  function closeAll(){
    toolbar.classList.remove('open');panel.classList.remove('open');
    nav.querySelectorAll('button').forEach(b=>b.classList.remove('active'));
  }
  nav.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    const menu=btn.dataset.menu;
    const wasActive=btn.classList.contains('active');
    closeAll();
    if(menu==='draw'||wasActive){status('Zone de dessin dégagée : dessinez au doigt.');return;}
    btn.classList.add('active');
    if(menu==='tools'||menu==='archi'){
      toolbar.classList.add('open');
      if(menu==='archi'){
        const room=document.querySelector('[data-tool="room"]');
        if(room)room.scrollIntoView({block:'center'});
        status('Architecture : pièce, mur, porte, fenêtre, escalier, toiture…');
      }else status('Outils de dessin et de modification.');
    }
    if(menu==='panel'){panel.classList.add('open');
      status('Calques, cotations, 3D, IA, fichiers et paramètres.');}
  });
  // Choisir un outil referme le menu : le dessin redevient dégagé
  toolbar.addEventListener('click',e=>{
    if(e.target.closest('.tool')&&innerWidth<=820)setTimeout(closeAll,120);
  });
})();

/* ===== Développement avancé : cotations en chaîne, contraintes, extrusion ===== */
(function advancedTools(){
  const G=window.VectoraGeometry;
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Outils avancés</h3>'+
    '<button data-adv="continue" style="width:100%;margin:3px 0">Cotation continue (cliquer les points, Entrée)</button>'+
    '<button data-adv="baseline" style="width:100%;margin:3px 0">Cotation cumulée (cliquer les points, Entrée)</button>'+
    '<button data-adv="ordinate" style="width:100%;margin:3px 0">Cotation ordonnée (cliquer les points, Entrée)</button>'+
    '<button data-adv="hatch" style="width:100%;margin:3px 0">Hachurer la forme fermée sélectionnée</button>'+
    '<button data-adv="horizontal" style="width:100%;margin:3px 0">Contrainte horizontale (sélection)</button>'+
    '<button data-adv="vertical" style="width:100%;margin:3px 0">Contrainte verticale (sélection)</button>'+
    '<button data-adv="extrude" style="width:100%;margin:3px 0">Extruder la sélection en 3D</button>'+
    '<button data-adv="revolve" style="width:100%;margin:3px 0">Révolution 3D de la sélection</button>'+
     '<button data-adv="sweep" style="width:100%;margin:3px 0">Balayage 3D de la polyligne sélectionnée</button>'+
    '<button data-adv="loft" style="width:100%;margin:3px 0">Loft 3D entre les deux derniers profils</button>'+
    '<button data-adv="furnish" style="width:100%;margin:3px 0">Meubler automatiquement les pièces</button>';
  panel.appendChild(div);
  let chainMode=null,chainPoints=[];
  function finishChain(){
    if(!chainMode||chainPoints.length<2){chainMode=null;chainPoints=[];return;}
    pushUndo();
    for(const d of G.chainDimensions(chainPoints,chainMode)){
      if(chainMode==='ordinate'){
        entities.push({type:'text',x:d.x1+0.2,y:d.y1+0.2,
          text:'X '+d.value.toFixed(2)+' · Y '+d.ordinateY.toFixed(2),
          layer:'Cotations',color:layerColors['Cotations'],width:2,id:G.newId()});
        entities.push({type:'point',x:d.x1,y:d.y1,layer:'Cotations',
          color:layerColors['Cotations'],width:2,id:G.newId()});
      }else{
        entities.push({type:'dimension',x1:d.x1,y1:d.y1-0.8,x2:d.x2,y2:d.y2-0.8,
          layer:'Cotations',color:layerColors['Cotations'],width:2,id:G.newId()});
      }
    }
    status('Cotation '+chainMode+' créée : '+chainPoints.length+' points.');
    chainMode=null;chainPoints=[];autosave();draw();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!chainMode||e.button!==0)return;
    e.stopImmediatePropagation();e.preventDefault();
    const m=mousePos(e);chainPoints.push(snap(toWorld(m.x,m.y)));
    status('Cotation '+chainMode+' : '+chainPoints.length+' point(s). Entrée pour terminer.');
  },true);
  addEventListener('keydown',e=>{
    if(chainMode&&e.key==='Enter'){e.preventDefault();finishChain();}
    if(chainMode&&e.key==='Escape'){chainMode=null;chainPoints=[];status('Cotation annulée.');}
  });
  div.addEventListener('click',e=>{
    const btn=e.target.closest('[data-adv]');if(!btn)return;
    const action=btn.dataset.adv;
    if(['continue','baseline','ordinate'].includes(action)){
      chainMode=action;chainPoints=[];
      status('Cotation '+action+' : cliquez les points sur le dessin, puis Entrée.');
      return;
    }
    const sel=(typeof selected!=='undefined'&&selected>=0&&entities[selected])?[entities[selected]]:[];
    const target=sel[0]||entities[entities.length-1];
    if(action==='hatch'){
      let pts=null;
      if(target&&target.type==='polyline')pts=target.points;
      else if(target&&target.type==='rect')pts=G.rectCorners(target);
      else if(target&&target.type==='polygon')pts=G.polygonPoints(target);
      if(!pts){status('Sélectionnez d\'abord une forme fermée (polyligne, rectangle, polygone).');return;}
      pushUndo();
      for(const s of G.hatchSegments(pts,0.4))
        entities.push({type:'line',...s,layer:'Cotations',color:'#64748b',width:1,id:G.newId()});
      autosave();draw();status('Hachures créées dans la forme fermée.');
    }
    if(action==='horizontal'||action==='vertical'){
      if(!target||target.x1===undefined){status('Sélectionnez d\'abord une ligne ou un mur.');return;}
      pushUndo();Object.assign(target,G.applyConstraint(target,action));
      autosave();draw();status('Contrainte '+action+' appliquée.');
    }
    if(action==='extrude'){
      if(!target){status('Sélectionnez d\'abord un rectangle, un cercle ou une polyligne.');return;}
      const h=parseFloat(prompt('Hauteur d\'extrusion en mètres :','3'));
      if(!h||h<=0)return;
      const solid=G.extrudeProfile(target,h);
      if(!solid){status('Cette forme ne peut pas être extrudée.');return;}
      pushUndo();
      entities.push({type:'solid',...solid,layer:'Murs',color:'#38bdf8',width:2,id:G.newId()});
      autosave();mode3D=true;draw();
      status('Extrusion 3D créée : hauteur '+h+' m.');
    }
    if(action==='revolve'){
      if(!target){status('Sélectionnez d\'abord un cercle ou un rectangle.');return;}
      const h=parseFloat(prompt('Hauteur de révolution en mètres :','3'));
      if(!h||h<=0)return;
      pushUndo();
      entities.push({type:'solid',...G.revolveProfile(target,h),layer:'Murs',color:'#f59e0b',width:2,id:G.newId()});
      autosave();mode3D=true;draw();status('Révolution 3D créée : hauteur '+h+' m.');
    }
    if(action==='sweep'){
      if(!target||!target.points){status('Sélectionnez d\'abord une polyligne.');return;}
      const h=parseFloat(prompt('Hauteur du balayage en mètres :','3'));
      if(!h||h<=0)return;
      const solid=G.sweepProfile(target.points,h);
      if(!solid)return;
      pushUndo();
      entities.push({type:'solid',...solid,layer:'Murs',color:'#34d399',width:2,id:G.newId()});
      autosave();mode3D=true;draw();status('Balayage 3D créé.');
    }
    if(action==='loft'){
      const profiles=entities.filter(en=>['rect','circle'].includes(en.type));
      if(profiles.length<2){status('Dessinez d\'abord deux profils (rectangles ou cercles).');return;}
      const h=parseFloat(prompt('Hauteur du loft en mètres :','3'));
      if(!h||h<=0)return;
      const solid=G.loftProfiles(profiles[profiles.length-2],profiles[profiles.length-1],h);
      if(!solid)return;
      pushUndo();
      entities.push({type:'solid',...solid,layer:'Murs',color:'#a78bfa',width:2,id:G.newId()});
      autosave();mode3D=true;draw();status('Loft 3D créé entre les deux profils.');
    }
    if(action==='furnish'){
      const rooms=entities.filter(en=>en.type==='text'&&/m²/.test(en.text||''));
      if(!rooms.length){status('Générez d\'abord un plan avec l\'assistant IA.');return;}
      pushUndo();let count=0;
      for(const r of rooms){
        const name=(r.text||'').toLowerCase();
        const kind=name.includes('chambre')?'bed':name.includes('salon')?'sofa':
          name.includes('bain')?'wc':'table';
        entities.push({type:kind,x:r.x+0.5,y:r.y-0.8,layer:'Mobilier',
          color:layerColors['Mobilier']||'#f472b6',width:2,id:G.newId()});
        count++;
      }
      autosave();draw();status(count+' meuble(s) placé(s) automatiquement dans les pièces.');
    }
  });
})();

/* ===== Catégories d'outils mobile 1.5.0 ===== */
(function toolCategories(){
  const cats={
    'Dessin':['select','line','rect','circle','polyline','arc','ellipse','polygon','spline','point','xline','text','mtext','donut','revcloud','fill','hatch'],
    'Modification':['move','copy','rotate','mirror','offset','trim','extend','chamfer','fillet','break','join','stretch','scale','array','explode','divide','align','matchprop','lengthen'],
    'Architecture':['wall','door','window','room','stairs','roof','column','beam','slab','table','bed','sofa','wc','socket','lamp','switch','tap'],
    '3D':['box3d','cylinder3d','sphere3d','cone3d'],
    'Cotations':['dimension','angdim','raddim','leader','measure','area'],
    'Contraintes':[],'Calques':[],'Tout':null
  };
  const bar=document.createElement('div');bar.id='catBar';
  bar.innerHTML=Object.keys(cats).map((c,i)=>
    '<button data-cat="'+c+'"'+(i===0?' class="active"':'')+'>'+c+'</button>').join('');
  const tools=document.getElementById('tools');
  tools.parentNode.insertBefore(bar,tools);
  function apply(cat){
    const list=cats[cat];
    tools.querySelectorAll('.tool').forEach(btn=>{
      const t=btn.dataset.tool;
      btn.style.display=(!list||list.includes(t))?'':'none';
    });
  }
  bar.addEventListener('click',e=>{
    const btn=e.target.closest('[data-cat]');if(!btn)return;
    bar.querySelectorAll('button').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    if(btn.dataset.cat==='Contraintes'||btn.dataset.cat==='Calques'){
      document.getElementById('panel').classList.add('open');
    }else apply(btn.dataset.cat);
    status('Catégorie '+btn.dataset.cat+' : outils affichés ci-dessous.');
  });
  if(innerWidth<=900)apply('Dessin');
})();

/* ===== Contraintes géométriques 1.9.0 ===== */
(function constraintUI(){
  const G=window.VectoraGeometry;
  window.__vectoraConstraints=window.__vectoraConstraints||[];
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Contraintes</h3>'+
    ['horizontal','vertical','parallel','perpendicular','coincident','equalLength','concentric','symmetry','alignment','fix']
    .map(t=>'<button data-cons="'+t+'" style="width:100%;margin:3px 0">Contrainte '+t+'</button>').join('')+
    '<button data-cons="radius" style="width:100%;margin:3px 0">Rayon imposé (cercle sélectionné)</button>'+
    '<button data-cons="distance" style="width:100%;margin:3px 0">Distance imposée (ligne sélectionnée)</button>'+
    '<button data-cons="clear" style="width:100%;margin:3px 0">Supprimer les contraintes</button>'+
    '<p class="note" id="consInfo">Aucune contrainte.</p>';
  panel.appendChild(div);
  div.addEventListener('click',e=>{
    const btn=e.target.closest('[data-cons]');if(!btn)return;
    const type=btn.dataset.cons;
    if(type==='clear'){window.__vectoraConstraints=[];status('Contraintes supprimées.');return;}
    const multi=(window.__vectoraMulti&&window.__vectoraMulti.size)
      ?entities.filter(en=>window.__vectoraMulti.has(en.id)):[];
    const lines=multi.length?multi:entities.filter(en=>en.x1!==undefined);
    const a=lines[lines.length-2]||lines[lines.length-1];
    const b=lines[lines.length-1];
    if(!a){status('Dessinez d\'abord une ou deux lignes.');return;}
    const c={type,a:a.id,b:b?b.id:undefined};
    if(type==='symmetry')c.axis=(a.x1+a.x2)/2+2;
    if(type==='fix')c.saved=JSON.parse(JSON.stringify(a));
    if(type==='radius'){
      const circle=entities.filter(en=>en.type==='circle').pop();
      if(!circle){status('Dessinez d\'abord un cercle.');return;}
      c.a=circle.id;c.value=parseFloat(prompt('Rayon imposé en mètres :','2'));
      if(!c.value)return;
    }
    if(type==='distance'){
      c.value=parseFloat(prompt('Distance imposée en mètres :','5'));
      if(!c.value)return;
    }
    pushUndo();window.__vectoraConstraints.push(c);
    const result=G.solveConstraints(entities,window.__vectoraConstraints);
    document.getElementById('consInfo').textContent=
      window.__vectoraConstraints.length+' contrainte(s), degrés de liberté restants : '+
      result.degreesOfFreedom+(result.errors.length?' — conflit détecté':' — aucune erreur');
    autosave();draw();status('Contrainte '+type+' appliquée et recalculée.');
  });
})();


/* Recalcul automatique des contraintes 2.0.0 */
(function autoSolve(){
  let lastHash='';
  setInterval(()=>{
    if(!window.__vectoraConstraints||!window.__vectoraConstraints.length)return;
    const hash=JSON.stringify(entities.map(e=>[e.id,e.x1,e.y1,e.x2,e.y2,e.x,e.y,e.r]));
    if(hash===lastHash)return;
    lastHash=hash;
    window.VectoraGeometry.solveConstraints(entities,window.__vectoraConstraints);
    const after=JSON.stringify(entities.map(e=>[e.id,e.x1,e.y1,e.x2,e.y2,e.x,e.y,e.r]));
    if(after!==hash){lastHash=after;draw();}
  },600);
})();

/* ===== VECTORA 3.0 : export PNG et tableau technique ===== */
(function v3Tools(){
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>VECTORA 3.0</h3>'+
    '<button data-v3="png" style="width:100%;margin:3px 0">Exporter le dessin en PNG</button>'+
    '<button data-v3="table" style="width:100%;margin:3px 0">Insérer un tableau technique</button>'+
    '<button data-v3="foundation" style="width:100%;margin:3px 0">Plan de fondation automatique</button>';
  panel.appendChild(div);
  div.addEventListener('click',e=>{
    const btn=e.target.closest('[data-v3]');if(!btn)return;
    if(btn.dataset.v3==='png'){
      const a=document.createElement('a');
      a.download='vectora-dessin.png';a.href=canvas.toDataURL('image/png');a.click();
      status('Dessin exporté en PNG.');
    }
    if(btn.dataset.v3==='table'){
      pushUndo();
      const x=1,y=1,w=6,h=2;
      entities.push({type:'rect',x1:x,y1:y,x2:x+w,y2:y+h,layer:'Texte',color:'#e2e8f0',width:2,id:window.VectoraGeometry.newId()});
      for(let i=1;i<3;i++)entities.push({type:'line',x1:x,y1:y+i*h/3,x2:x+w,y2:y+i*h/3,layer:'Texte',color:'#e2e8f0',width:1,id:window.VectoraGeometry.newId()});
      for(let i=1;i<3;i++)entities.push({type:'line',x1:x+i*w/3,y1:y,x2:x+i*w/3,y2:y+h,layer:'Texte',color:'#e2e8f0',width:1,id:window.VectoraGeometry.newId()});
      entities.push({type:'text',x:x+0.2,y:y+h-0.4,text:'Élément | Dimension | Quantité',layer:'Texte',color:'#e2e8f0',width:2,id:window.VectoraGeometry.newId()});
      autosave();draw();status('Tableau technique inséré, modifiable comme les autres objets.');
    }
    if(btn.dataset.v3==='foundation'){
      const walls=entities.filter(en=>en.type==='wall');
      if(!walls.length){status('Dessinez d\'abord des murs ou générez un plan.');return;}
      pushUndo();
      for(const w of walls)
        entities.push({type:'solid',kind:'box',x:Math.min(w.x1,w.x2)-0.3,y:Math.min(w.y1,w.y2)-0.3,z:-0.8,
          w:Math.abs(w.x2-w.x1)+0.6,d:Math.abs(w.y2-w.y1)+0.6,h:0.8,
          layer:'Murs',color:'#78716c',width:2,id:window.VectoraGeometry.newId()});
      autosave();mode3D=true;draw();
      status('Fondations créées sous '+walls.length+' mur(s).');
    }
  });
})();

/* ===== Cotations avancées et blocs dynamiques 3.1.0 ===== */
(function v31Tools(){
  const G=window.VectoraGeometry;
  const panel=$('panel');const div=document.createElement('div');
  div.innerHTML='<h3>Cotations et blocs dynamiques</h3>'+
    '<button data-v31="tolerance" style="width:100%;margin:3px 0">Cotation avec tolérance</button>'+
    '<button data-v31="imperial" style="width:100%;margin:3px 0">Afficher les mesures en pouces</button>'+
    '<button data-v31="dynblock" style="width:100%;margin:3px 0">Insérer un bloc dynamique paramétrique</button>';
  panel.appendChild(div);
  div.addEventListener('click',e=>{
    const btn=e.target.closest('[data-v31]');if(!btn)return;
    if(btn.dataset.v31==='tolerance'){
      const lines=entities.filter(en=>en.x1!==undefined);
      const l=lines[lines.length-1];
      if(!l){status('Dessinez d\'abord une ligne.');return;}
      const tol=prompt('Tolérance, par exemple 0.01 :','0.01');if(!tol)return;
      const len=Math.hypot(l.x2-l.x1,l.y2-l.y1);
      pushUndo();
      entities.push({type:'text',x:(l.x1+l.x2)/2,y:(l.y1+l.y2)/2+0.4,
        text:G.formatDimension(len,'metric',2,tol),
        layer:'Cotations',color:'#facc15',width:2,id:G.newId()});
      autosave();draw();status('Cotation avec tolérance ajoutée.');
    }
    if(btn.dataset.v31==='imperial'){
      const lines=entities.filter(en=>en.x1!==undefined);
      const l=lines[lines.length-1];
      if(!l){status('Dessinez d\'abord une ligne.');return;}
      const len=Math.hypot(l.x2-l.x1,l.y2-l.y1);
      status('Mesure : '+G.formatDimension(len,'metric',2)+' = '+
        G.formatDimension(len,'imperial',1));
    }
    if(btn.dataset.v31==='dynblock'){
      const w=parseFloat(prompt('Largeur du bloc dynamique en mètres :','3'));
      const h=parseFloat(prompt('Hauteur du bloc dynamique en mètres :','2'));
      const rot=parseFloat(prompt('Rotation en degrés :','0'));
      if(!w||!h)return;
      const definition=[
        {type:'line',x1:0,y1:0,x2:1,y2:0,layer:'Mobilier',color:'#38bdf8',width:2},
        {type:'line',x1:1,y1:0,x2:1,y2:1,layer:'Mobilier',color:'#38bdf8',width:2},
        {type:'line',x1:1,y1:1,x2:0,y2:1,layer:'Mobilier',color:'#38bdf8',width:2},
        {type:'line',x1:0,y1:1,x2:0,y2:0,layer:'Mobilier',color:'#38bdf8',width:2}];
      pushUndo();
      for(const en of G.dynamicBlockInstance(definition,
          {x:2,y:2,width:w,height:h,rotation:rot||0}))
        entities.push({...en,id:G.newId()});
      autosave();draw();
      status('Bloc dynamique inséré : '+w+' x '+h+' m, rotation '+(rot||0)+' degrés.');
    }
  });
})();

/* ===== 3.3.0 : barre 3D tactile type AutoCAD (orbite, vues, modifier, supprimer) ===== */
(function bar3d(){
  const G=window.VectoraGeometry;
  const bar=document.createElement('div');bar.id='bar3d';
  bar.innerHTML='<button data-v="iso">Orbite</button><button data-v="top">Dessus</button>'+
    '<button data-v="front">Face</button><button data-v="side">Côté</button>'+
    '<button data-a="edit">Modifier</button><button data-a="move">Déplacer</button>'+
    '<button data-a="del">Supprimer</button>';
  $('canvasWrap').appendChild(bar);
  setInterval(()=>{bar.style.display=mode3D?'flex':'none';},300);
  const selSolid=()=>selected>=0&&entities[selected]&&entities[selected].type==='solid'?entities[selected]:null;
  bar.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{
    const s=document.querySelector('#view3d');if(s){s.value=b.dataset.v;s.dispatchEvent(new Event('change'));}
    if(b.dataset.v==='iso'&&window.__vectoraOrbit){window.__vectoraOrbit.az=0.785;window.__vectoraOrbit.el=0.6;}
    mode3D=true;draw();status('Vue 3D : '+b.textContent+'. Glissez le doigt pour pivoter.');
  });
  bar.querySelector('[data-a="edit"]').onclick=()=>{
    const e=selSolid();if(!e){status('Touchez d\'abord un objet 3D pour le sélectionner.');return;}
    const w=parseFloat(prompt('Largeur (m) :',e.w)),d=parseFloat(prompt('Profondeur (m) :',e.d)),
          h=parseFloat(prompt('Hauteur (m) :',e.h));
    const out=G.resizeSolid(e,w,d,h);
    if(!out){status('Dimensions invalides : valeurs positives requises.');return;}
    pushUndo();entities[selected]=out;autosave();draw();
    status('Objet 3D modifié : '+w+' × '+d+' × '+h+' m.');
  };
  bar.querySelector('[data-a="move"]').onclick=()=>{
    const e=selSolid();if(!e){status('Touchez d\'abord un objet 3D pour le sélectionner.');return;}
    const dx=parseFloat(prompt('Déplacer en X (m) :','0'))||0,
          dy=parseFloat(prompt('Déplacer en Y (m) :','0'))||0,
          dz=parseFloat(prompt('Déplacer en Z, hauteur (m) :','0'))||0;
    pushUndo();entities[selected]=G.moveSolid(e,dx,dy,dz);autosave();draw();
    status('Objet 3D déplacé.');
  };
  bar.querySelector('[data-a="del"]').onclick=()=>{
    if(!selSolid()){status('Touchez d\'abord un objet 3D pour le sélectionner.');return;}
    $('btnDelete').click();
  };
  // Toucher bref en vue 3D = sélectionner le solide le plus proche (glisser = orbite)
  let tapStart=null;
  canvas.addEventListener('pointerdown',e=>{if(mode3D)tapStart={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('pointerup',e=>{
    if(!mode3D||!tapStart)return;
    const moved=Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y);tapStart=null;
    if(moved>8||!window.__vectoraProj3d)return;
    const r=canvas.getBoundingClientRect();
    const i=G.pickSolid(entities,{x:e.clientX-r.left,y:e.clientY-r.top},window.__vectoraProj3d,90);
    if(i>=0){selected=i;draw();
      status('Objet 3D sélectionné ('+entities[i].kind+'). Modifier, Déplacer ou Supprimer ci-dessus.');}
  });
})();


/* ===== 3.4.0 : barre d'état type AutoCAD (GRILLE / ACCROCHAGE / ORTHO / POLAR)
   Branchée sur les vraies options existantes : toucher un bouton bascule
   réellement le réglage correspondant. ===== */
(function buildStatusBar(){
  const footer=document.querySelector('footer'); if(!footer)return;
  const bar=document.createElement('span'); bar.id='statusToggles';
  const defs=[['GRILLE','gridInput'],['ACCROCHAGE','snapInput'],
              ['ORTHO','orthoInput'],['POLAR','polarInput']];
  const btns=[];
  for(const [label,inputId] of defs){
    const b=document.createElement('button'); b.type='button';
    b.className='statusToggle'; b.textContent=label; b.dataset.toggleFor=inputId;
    b.title=label+' : toucher pour activer / désactiver';
    b.onclick=()=>{
      const input=document.getElementById(inputId); if(!input)return;
      input.checked=!input.checked;
      input.dispatchEvent(new Event('change',{bubbles:true}));
      sync();
      if(typeof status==='function')
        status(label+' '+(input.checked?'activé':'désactivé'));
    };
    bar.appendChild(b); btns.push(b);
  }
  footer.appendChild(bar);
  function sync(){
    for(const b of btns){
      const input=document.getElementById(b.dataset.toggleFor);
      b.classList.toggle('on',!!(input&&input.checked));
    }
  }
  document.addEventListener('change',sync);
  sync(); setInterval(sync,1500);
})();


/* ===== 3.6.0 : interface téléphone bien arrangée, tout visible comme AutoCAD
   Une seule structure claire : en-tête, menus, onglets du ruban, ruban de
   groupes défilable, palette verticale à gauche toujours visible, grand
   dessin central, panneau Propriétés en tiroir avec bouton Fermer,
   Modèle/Présentation, ligne de commande, barre d'état, navigation basse
   dans le flux (aucun chevauchement). L'ancienne barre de catégories qui
   masquait des outils est remplacée par les onglets du ruban. ===== */
(function layout350(){
  const tools=document.getElementById('tools');
  const panel=document.getElementById('panel');
  const catBar=document.getElementById('catBar');
  if(catBar)catBar.style.display='none';
  // Aucun outil masqué par l'ancien filtre de catégories
  if(tools)tools.querySelectorAll('.tool').forEach(b=>{b.style.display='';});
  // Titres de sections dans la palette de gauche, comme les groupes AutoCAD
  if(tools&&!tools.querySelector('.toolGroupLabel')){
    const labels=['Dessin','Architecture','Formes et mobilier','Modification',
      'Dessin avancé','Symboles','Édition','3D','Actions'];
    let section=0;
    const first=document.createElement('div');
    first.className='toolGroupLabel';first.textContent=labels[0];
    tools.insertBefore(first,tools.firstChild);
    tools.querySelectorAll('hr').forEach(hr=>{
      section++;
      const lab=document.createElement('div');
      lab.className='toolGroupLabel';
      lab.textContent=labels[Math.min(section,labels.length-1)];
      hr.replaceWith(lab);
    });
  }
  // Panneau Propriétés : bouton Fermer bien visible en haut du tiroir
  if(panel&&!document.getElementById('btnClosePanel')){
    const close=document.createElement('button');
    close.id='btnClosePanel';close.type='button';
    close.textContent='Fermer les propriétés';
    close.onclick=()=>{panel.classList.remove('open');
      document.querySelectorAll('#mobileNav button')
        .forEach(b=>b.classList.remove('active'));
      if(typeof status==='function')status('Propriétés fermées : zone de dessin dégagée.');};
    panel.insertBefore(close,panel.firstChild);
  }
  // Navigation basse : libellés clairs, aucun bouton mystérieux
  const nav=document.getElementById('mobileNav');
  if(nav){
    const names={tools:'Outils',archi:'Architecture',panel:'Propriétés',draw:'Dessiner'};
    nav.querySelectorAll('button').forEach(b=>{
      if(names[b.dataset.menu])b.textContent=names[b.dataset.menu];
    });
  }
  // Changer d'onglet du ruban ramène le ruban au début : groupes bien rangés
  const ribbon=document.getElementById('ribbon');
  const ribbonTabs=document.getElementById('ribbonTabs');
  if(ribbon&&ribbonTabs)ribbonTabs.addEventListener('click',()=>{
    ribbon.scrollLeft=0;
  });
  // Le dessin se recalcule à la nouvelle taille après réorganisation
  setTimeout(()=>{if(typeof resize==='function')resize();},50);
})();

/* ===== 3.6.0 : facile à utiliser sur téléphone, aide simple en français
   Gros boutons (CSS), aide de démarrage en 3 étapes fermable et
   réouvrable par le bouton Aide, consigne claire pour chaque outil.
   Aucune fonction supprimée : l'aide active les vrais outils existants. ===== */
(function easy360(){
  const wrap=document.getElementById('canvasWrap');
  const header=document.querySelector('header');
  if(!wrap)return;
  const help=document.createElement('div');
  help.id='startHelp'; help.setAttribute('role','dialog');
  help.setAttribute('aria-label','Aide pour commencer dans VECTORA');
  help.innerHTML=
    '<strong>Commencer facilement</strong>'+
    '<ol>'+
    '<li>Touchez un outil en haut ou à gauche, par exemple <b>Ligne</b>, <b>Mur</b> ou <b>Porte</b>.</li>'+
    '<li>Touchez le dessin au centre pour placer les points.</li>'+
    '<li>Utilisez <b>Annuler</b> si vous vous trompez, puis <b>Sauvegarder</b> en haut.</li>'+
    '</ol>'+
    '<div class="startHelpBtns">'+
    '<button type="button" id="btnStartLine">Commencer : Ligne</button>'+
    '<button type="button" id="btnCloseHelp">Fermer l\'aide</button>'+
    '</div>';
  wrap.appendChild(help);
  function showHelp(show){
    help.style.display=show?'block':'none';
    try{localStorage.setItem('vectora-aide-360',show?'ouverte':'fermee');}catch(e){}
  }
  let closed=false;
  try{closed=localStorage.getItem('vectora-aide-360')==='fermee';}catch(e){}
  help.style.display=closed?'none':'block';
  help.querySelector('#btnCloseHelp').onclick=()=>{showHelp(false);
    if(typeof status==='function')status('Aide fermée. Touchez Aide en haut pour la rouvrir.');};
  help.querySelector('#btnStartLine').onclick=()=>{
    const line=document.querySelector('[data-tool="line"]');
    if(line)line.click();
    showHelp(false);
    if(typeof status==='function')status('Outil Ligne : touchez le premier point, puis le deuxième point.');
  };
  if(header&&!document.getElementById('btnHelp360')){
    const b=document.createElement('button');
    b.id='btnHelp360'; b.type='button'; b.textContent='Aide';
    b.title='Afficher l\'aide simple pour commencer';
    b.onclick=()=>showHelp(true);
    const first=header.querySelector('button');
    header.insertBefore(b,first||null);
  }
  // Libellés accessibles et lisibles sur tous les boutons
  document.querySelectorAll('button').forEach(b=>{
    if(!b.getAttribute('aria-label'))
      b.setAttribute('aria-label',(b.title||b.textContent||'Bouton').trim());
  });
  // Consigne claire en français pour chaque outil choisi
  document.querySelectorAll('#tools .tool').forEach(b=>{
    b.addEventListener('click',()=>{
      const hint=document.getElementById('hint');
      const name=(b.querySelector('span')?.textContent||b.textContent||'Outil').trim();
      if(hint&&!hint.textContent.trim())
        hint.textContent='Outil '+name+' : touchez le dessin au centre pour l\'utiliser.';
      if(typeof status==='function')status('Outil choisi : '+name);
    });
  });
  // Onglets du ruban : dire simplement ce qu'ils montrent
  const tabHelp={'Début':'Outils de dessin et de modification.',
    'Architecture':'Mur, porte, fenêtre, pièce, escalier, toiture.',
    'Annoter':'Cotation, texte, hachures, mesure et surface.',
    '3D':'Boîte, cylindre, sphère et cône en 3D.',
    'Tout':'Tous les outils, rangés par groupes. Faites glisser le ruban.'};
  document.querySelectorAll('#ribbonTabs button').forEach(b=>{
    b.addEventListener('click',()=>{
      if(typeof status==='function'&&tabHelp[b.textContent.trim()])
        status(tabHelp[b.textContent.trim()]);
    });
  });
})();
