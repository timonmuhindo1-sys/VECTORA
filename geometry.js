'use strict';
/* VECTORA — moteur géométrique central (fonctions pures, testables) */
(function (root) {
  const G = {
    dist: (a, b) => Math.hypot(b.x - a.x, b.y - a.y),
    midpoint: (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
    angle: (a, b) => Math.atan2(b.y - a.y, b.x - a.x),
    polar: (base, distance, angleDeg) => ({
      x: base.x + distance * Math.cos(angleDeg * Math.PI / 180),
      y: base.y + distance * Math.sin(angleDeg * Math.PI / 180)
    }),
    lineIntersect(a, b, c, d) {
      const den = (a.x - b.x) * (c.y - d.y) - (a.y - b.y) * (c.x - d.x);
      if (!den) return null;
      const t = ((a.x - c.x) * (c.y - d.y) - (a.y - c.y) * (c.x - d.x)) / den;
      return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
    },
    distToSegment(p, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1;
      let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    },
    polygonArea(points) {
      let s = 0;
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        s += a.x * b.y - b.x * a.y;
      }
      return Math.abs(s / 2);
    },
    polygonPerimeter(points, closed) {
      let s = 0;
      for (let i = 0; i + 1 < points.length; i++) s += G.dist(points[i], points[i + 1]);
      if (closed && points.length > 2) s += G.dist(points[points.length - 1], points[0]);
      return s;
    },
    rotatePoint(p, center, angleRad) {
      const dx = p.x - center.x, dy = p.y - center.y;
      return { x: center.x + dx * Math.cos(angleRad) - dy * Math.sin(angleRad),
               y: center.y + dx * Math.sin(angleRad) + dy * Math.cos(angleRad) };
    },
    mirrorPoint(p, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1;
      const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
      const proj = { x: a.x + t * dx, y: a.y + t * dy };
      return { x: 2 * proj.x - p.x, y: 2 * proj.y - p.y };
    },
    /* Saisie de coordonnées : "3,4" absolu, "@3,4" relatif, "5<45" polaire, "@5<45" polaire relatif */
    parseCoordinate(text, base) {
      if (!text) return null;
      let s = String(text).trim().replace(/\s+/g, '');
      const relative = s.startsWith('@');
      if (relative) s = s.slice(1);
      const origin = relative && base ? base : { x: 0, y: 0 };
      let m = s.match(/^(-?[\d.]+)<(-?[\d.]+)$/);
      if (m) return G.polar(origin, parseFloat(m[1]), parseFloat(m[2]));
      m = s.match(/^(-?[\d.]+),(-?[\d.]+)$/);
      if (m) return { x: origin.x + parseFloat(m[1]), y: origin.y + parseFloat(m[2]) };
      return null;
    },
    newId() {
      return 'obj-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = G;
  root.VectoraGeometry = G;
})(typeof window !== 'undefined' ? window : globalThis);
/* Fonctions de dessin 2D ajoutées au même moteur (étape 2) */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;
  if(!G)return;
  G.chainSegments=function(points){const s=[];for(let i=0;i+1<points.length;i++)s.push([points[i],points[i+1]]);return s;};
  G.rectCorners=function(a,b){return[{x:a.x,y:a.y},{x:b.x,y:a.y},{x:b.x,y:b.y},{x:a.x,y:b.y}];};
  G.polygonPoints=function(center,radius,sides){const pts=[];for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2-Math.PI/2;pts.push({x:center.x+Math.cos(a)*radius,y:center.y+Math.sin(a)*radius});}return pts;};
  G.circlePoint=function(center,radius,angleDeg){return G.polar(center,radius,angleDeg);};
  G.arcPoints=function(center,radius,a1,a2,steps){const pts=[];steps=steps||24;for(let i=0;i<=steps;i++){const a=a1+(a2-a1)*i/steps;pts.push({x:center.x+Math.cos(a)*radius,y:center.y+Math.sin(a)*radius});}return pts;};
  G.lengthAngle=function(a,b){return{length:G.dist(a,b),angleDeg:G.angle(a,b)*180/Math.PI};};
})();
/* Étape 4/5 : options de commande et POLAR */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry; if(!G)return;
  G.parseOption=function(text){
    const s=String(text||'').trim().toLowerCase();
    const map={c:'close',close:'close',fermer:'close',f:'close',
      t:'finish',terminer:'finish',fin:'finish',
      r:'radius',rayon:'radius',radius:'radius',
      d:'diameter',diametre:'diameter',diameter:'diameter',
      a:'angle',angle:'angle',u:'undo',annuler:'undo',undo:'undo',
      m:'multiple',multiple:'multiple',copier:'copy',copy:'copy',
      centre:'center',center:'center',distance:'distance'};
    return map[s]||null;
  };
  G.polarSnap=function(base,point,incrementDeg){
    const dx=point.x-base.x,dy=point.y-base.y,len=Math.hypot(dx,dy);
    if(!len)return point;
    const step=(incrementDeg||15)*Math.PI/180;
    const ang=Math.round(Math.atan2(dy,dx)/step)*step;
    return{x:base.x+Math.cos(ang)*len,y:base.y+Math.sin(ang)*len};
  };
})();
/* Étapes 6-9 : cotations et blocs (fonctions pures testables) */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.dimensionValue=function(a,b,mode){
    if(mode==='linear-x')return Math.abs(b.x-a.x);
    if(mode==='linear-y')return Math.abs(b.y-a.y);
    return G.dist(a,b);
  };
  G.blockTransform=function(point,insert,scale,angleDeg){
    const a=(angleDeg||0)*Math.PI/180,s=scale||1;
    return{x:insert.x+(point.x*Math.cos(a)-point.y*Math.sin(a))*s,
           y:insert.y+(point.x*Math.sin(a)+point.y*Math.cos(a))*s};
  };
})();
