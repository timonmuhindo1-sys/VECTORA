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
/* Étapes 10-12 : DXF et solides 3D (fonctions pures testables) */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.toDXF=function(entities){
    let out='0\nSECTION\n2\nENTITIES\n';
    for(const e of entities){
      const layer=e.layer||'0';
      if(e.type==='line')out+='0\nLINE\n8\n'+layer+'\n10\n'+e.x1+'\n20\n'+(-e.y1)+'\n30\n0\n11\n'+e.x2+'\n21\n'+(-e.y2)+'\n31\n0\n';
      else if(e.type==='circle')out+='0\nCIRCLE\n8\n'+layer+'\n10\n'+e.cx+'\n20\n'+(-e.cy)+'\n30\n0\n40\n'+Math.abs(e.r)+'\n';
      else if(e.type==='text')out+='0\nTEXT\n8\n'+layer+'\n10\n'+e.x+'\n20\n'+(-e.y)+'\n30\n0\n40\n0.5\n1\n'+e.text+'\n';
      else if(e.type==='polyline'&&e.points){
        out+='0\nLWPOLYLINE\n8\n'+layer+'\n90\n'+e.points.length+'\n70\n0\n';
        for(const p of e.points)out+='10\n'+p.x+'\n20\n'+(-p.y)+'\n';
      }
    }
    return out+'0\nENDSEC\n0\nEOF\n';
  };
  G.parseDXF=function(text){
    const lines=String(text).split(/\r?\n/).map(s=>s.trim());
    const out=[];let cur=null;
    const flush=()=>{if(cur)out.push(cur);cur=null;};
    for(let i=0;i+1<lines.length;i+=2){
      const code=lines[i],val=lines[i+1];
      if(code==='0'){flush();
        if(['LINE','CIRCLE','ARC','TEXT','MTEXT','ELLIPSE','LWPOLYLINE','INSERT'].includes(val))
          cur={kind:val,layer:'Murs',points:[]};
      } else if(cur){
        const num=parseFloat(val)||0;
        if(code==='8')cur.layer=val;
        else if(code==='10'){cur._x=num;if(cur.x1===undefined)cur.x1=num;}
        else if(code==='20'){cur.y1=cur.y1===undefined?-num:cur.y1;cur.points.push({x:cur._x,y:-num});}
        else if(code==='11')cur.x2=num;
        else if(code==='21')cur.y2=-num;
        else if(code==='40')cur.r=num;
        else if(code==='1')cur.text=val;
        else if(code==='2'&&cur.kind==='INSERT')cur.name=val;
      }
    }
    flush();return out;
  };
  G.boxVolume=function(w,d,h){return w*d*h;};
  G.solidFaces=function(e){
    // faces d'une boîte/prisme pour affichage et export STL
    const x=e.x,y=e.y,z=e.z||0,w=e.w||1,d=e.d||1,h=e.h||1;
    const v=[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]];
    const quads=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    return quads.map(q=>q.map(i=>v[i]));
  };
})();
/* Étapes 16-20 : booléens boîtes et assistant IA local (fonctions pures) */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.boxIntersect=function(a,b){
    const x1=Math.max(a.x,b.x),y1=Math.max(a.y,b.y),z1=Math.max(a.z||0,b.z||0);
    const x2=Math.min(a.x+a.w,b.x+b.w),y2=Math.min(a.y+a.d,b.y+b.d),z2=Math.min((a.z||0)+a.h,(b.z||0)+b.h);
    if(x2<=x1||y2<=y1||z2<=z1)return null;
    return{x:x1,y:y1,z:z1,w:x2-x1,d:y2-y1,h:z2-z1};
  };
  G.boxSubtract=function(a,b){
    const inter=G.boxIntersect(a,b);if(!inter)return[{...a}];
    const pieces=[];const az=a.z||0;
    const add=(x,y,z,w,d,h)=>{if(w>0.001&&d>0.001&&h>0.001)pieces.push({x,y,z,w,d,h});};
    add(a.x,a.y,az,inter.x-a.x,a.d,a.h);
    add(inter.x+inter.w,a.y,az,a.x+a.w-(inter.x+inter.w),a.d,a.h);
    add(inter.x,a.y,az,inter.w,inter.y-a.y,a.h);
    add(inter.x,inter.y+inter.d,az,inter.w,a.y+a.d-(inter.y+inter.d),a.h);
    add(inter.x,inter.y,az,inter.w,inter.d,inter.z-az);
    add(inter.x,inter.y,inter.z+inter.h,inter.w,inter.d,az+a.h-(inter.z+inter.h));
    return pieces;
  };
  G.parseHouseRequest=function(text){
    const s=String(text||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const dims=s.match(/(\d+(?:[.,]\d+)?)\s*(?:m|metres?)?\s*(?:sur|x|par)\s*(\d+(?:[.,]\d+)?)/);
    const numWords={un:1,une:1,deux:2,trois:3,quatre:4,cinq:5,six:6};
    const count=(word)=>{const m=s.match(new RegExp('(\\d+|un|une|deux|trois|quatre|cinq|six)\\s+'+word));
      if(!m)return s.includes(word)?1:0;return numWords[m[1]]||parseInt(m[1])||1;};
    return{
      width:dims?parseFloat(dims[1].replace(',','.')):10,
      depth:dims?parseFloat(dims[2].replace(',','.')):12,
      bedrooms:count('chambres?'),living:s.includes('salon')?1:0,
      kitchen:s.includes('cuisine')?1:0,bathrooms:count('salles? de bain'),
      veranda:s.includes('veranda')?1:0,garage:s.includes('garage')?1:0,
      parcel:s.includes('parcelle')||s.includes('terrain'),
      variants:/trois plans|3 plans|variantes/.test(s)?3:1
    };
  };
})();
/* Étapes 23-29 : union, intersection, mesures, performance */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.boxUnion=function(a,b){
    const inter=G.boxIntersect(a,b);
    if(!inter)return[{...a},{...b}];
    return[{...a},...G.boxSubtract(b,a)];
  };
  G.boxSurface=function(w,d,h){return 2*(w*d+w*h+d*h);};
  G.boxesCollide=function(a,b){return !!G.boxIntersect(a,b);};
  G.validateSolid=function(e){
    const errors=[];
    if(!e||e.type!=='solid')errors.push('pas un solide');
    else{
      if(!(e.w>0))errors.push('largeur invalide');
      if(!(e.d>0))errors.push('profondeur invalide');
      if(!(e.h>0))errors.push('hauteur invalide');
      if(!isFinite(e.x)||!isFinite(e.y))errors.push('position invalide');
    }
    return{valid:errors.length===0,errors};
  };
})();
/* Mise à jour à distance : comparaison de versions */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.compareVersions=function(a,b){
    const pa=String(a).replace(/^v/,'').split('.').map(n=>parseInt(n)||0);
    const pb=String(b).replace(/^v/,'').split('.').map(n=>parseInt(n)||0);
    for(let i=0;i<Math.max(pa.length,pb.length);i++){
      const d=(pa[i]||0)-(pb[i]||0);if(d)return d>0?1:-1;
    }
    return 0;
  };
})();
/* Améliorations Android : précision tactile */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.snapToGrid=function(value,step){
    if(!step||step<=0)return value;
    return Math.round(value/step)*step;
  };
  G.touchTolerance=function(scale){return Math.max(0.05,18/Math.max(1,scale));};
})();
/* Modules distants : décision de mise à jour */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.shouldUpdateModule=function(installedVersion,remoteVersion){
    if(!installedVersion)return true;
    return G.compareVersions(remoteVersion,installedVersion)>0;
  };
})();
/* Développement avancé : cotations en chaîne, hachures, contraintes, extrusion */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.chainDimensions=function(points,mode){
    const dims=[];
    if(mode==='continue'){
      for(let i=0;i<points.length-1;i++)
        dims.push({x1:points[i].x,y1:points[i].y,x2:points[i+1].x,y2:points[i+1].y,
          value:Math.hypot(points[i+1].x-points[i].x,points[i+1].y-points[i].y)});
    }else if(mode==='baseline'){
      for(let i=1;i<points.length;i++)
        dims.push({x1:points[0].x,y1:points[0].y,x2:points[i].x,y2:points[i].y,
          value:Math.hypot(points[i].x-points[0].x,points[i].y-points[0].y)});
    }else if(mode==='ordinate'){
      for(const p of points)dims.push({x1:p.x,y1:p.y,x2:p.x,y2:p.y,value:p.x,ordinateY:p.y});
    }
    return dims;
  };
  G.hatchSegments=function(points,spacing,angleDeg){
    const segs=[];if(points.length<3)return segs;
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const minY=Math.min(...ys),maxY=Math.max(...ys);
    const step=spacing||0.5;
    for(let y=minY+step/2;y<maxY;y+=step){
      const hits=[];
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length];
        if((a.y<=y&&b.y>y)||(b.y<=y&&a.y>y)){
          const t=(y-a.y)/(b.y-a.y);hits.push(a.x+t*(b.x-a.x));
        }
      }
      hits.sort((a,b)=>a-b);
      for(let i=0;i+1<hits.length;i+=2)
        segs.push({x1:hits[i],y1:y,x2:hits[i+1],y2:y});
    }
    return segs;
  };
  G.applyConstraint=function(line,kind){
    const out={...line};
    if(kind==='horizontal')out.y2=out.y1;
    if(kind==='vertical')out.x2=out.x1;
    if(kind==='length'){
      const len=Math.hypot(line.x2-line.x1,line.y2-line.y1);
      // longueur conservée, angle ramené au multiple de 45 degrés
      const ang=Math.round(Math.atan2(line.y2-line.y1,line.x2-line.x1)/(Math.PI/4))*(Math.PI/4);
      out.x2=line.x1+len*Math.cos(ang);out.y2=line.y1+len*Math.sin(ang);
    }
    return out;
  };
  G.solidBounds=function(e){
    return{x:e.x,y:e.y,z:e.z||0,w:e.w,d:e.d,h:e.h};
  };
  G.extrudeProfile=function(entity,height){
    if(entity.type==='rect')return{kind:'box',
      x:Math.min(entity.x1,entity.x2),y:Math.min(entity.y1,entity.y2),z:0,
      w:Math.abs(entity.x2-entity.x1),d:Math.abs(entity.y2-entity.y1),h:height};
    if(entity.type==='circle')return{kind:'cylinder',
      x:entity.x-entity.r,y:entity.y-entity.r,z:0,w:entity.r*2,d:entity.r*2,h:height};
    if(entity.type==='polyline'&&entity.points&&entity.points.length){
      const xs=entity.points.map(p=>p.x),ys=entity.points.map(p=>p.y);
      return{kind:'box',x:Math.min(...xs),y:Math.min(...ys),z:0,
        w:Math.max(...xs)-Math.min(...xs),d:Math.max(...ys)-Math.min(...ys),h:height};
    }
    return null;
  };
})();
/* Modélisation avancée : révolution, balayage, loft */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.revolveProfile=function(entity,height){
    const r=entity.r||Math.abs((entity.x2||0)-(entity.x1||0))/2||1;
    return{kind:'cylinder',x:(entity.x||entity.x1||0)-r,y:(entity.y||entity.y1||0)-r,
      z:0,w:r*2,d:r*2,h:height};
  };
  G.sweepProfile=function(points,height){
    if(!points||points.length<2)return null;
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    return{kind:'box',x:Math.min(...xs),y:Math.min(...ys),z:0,
      w:Math.max(...xs)-Math.min(...xs),d:Math.max(...ys)-Math.min(...ys),h:height};
  };
  G.loftProfiles=function(a,b,height){
    const boxA=G.extrudeProfile(a,height),boxB=G.extrudeProfile(b,height);
    if(!boxA||!boxB)return null;
    const x=Math.min(boxA.x,boxB.x),y=Math.min(boxA.y,boxB.y);
    return{kind:'box',x,y,z:0,
      w:Math.max(boxA.x+boxA.w,boxB.x+boxB.w)-x,
      d:Math.max(boxA.y+boxA.d,boxB.y+boxB.d)-y,h:height};
  };
})();
/* Contraintes avancées et volumes exacts */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.cylinderVolume=function(r,h){return Math.PI*r*r*h;};
  G.solidVolume=function(e){
    if(e.kind==='cylinder')return G.cylinderVolume(e.w/2,e.h);
    if(e.kind==='sphere')return 4/3*Math.PI*Math.pow(e.w/2,3);
    if(e.kind==='cone')return Math.PI*Math.pow(e.w/2,2)*e.h/3;
    return G.boxVolume(e.w,e.d,e.h);
  };
  G.parallelLine=function(line,through){
    const dx=line.x2-line.x1,dy=line.y2-line.y1;
    return{x1:through.x,y1:through.y,x2:through.x+dx,y2:through.y+dy};
  };
  G.perpendicularLine=function(line,through){
    const dx=line.x2-line.x1,dy=line.y2-line.y1;
    return{x1:through.x,y1:through.y,x2:through.x-dy,y2:through.y+dx};
  };
})();
/* Précision avancée : point le plus proche, tangente */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.nearestPointOnSegment=function(p,a,b){
    const dx=b.x-a.x,dy=b.y-a.y;
    const len2=dx*dx+dy*dy;
    let t=len2?((p.x-a.x)*dx+(p.y-a.y)*dy)/len2:0;
    t=Math.max(0,Math.min(1,t));
    return{x:a.x+t*dx,y:a.y+t*dy};
  };
  G.tangentPoints=function(circle,point){
    const dx=point.x-circle.x,dy=point.y-circle.y;
    const d2=dx*dx+dy*dy,r=circle.r;
    if(d2<r*r)return[];
    const d=Math.sqrt(d2),a=r*r/d,h=r*Math.sqrt(Math.max(0,d2-r*r))/d;
    const xm=circle.x+a*dx/d,ym=circle.y+a*dy/d;
    return[{x:xm-h*dy/d,y:ym+h*dx/d},{x:xm+h*dy/d,y:ym-h*dx/d}];
  };
})();
/* Solveur de contraintes géométriques VECTORA 1.9.0 */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  function angleOf(l){return Math.atan2(l.y2-l.y1,l.x2-l.x1);}
  function setAngle(l,ang){
    const len=Math.hypot(l.x2-l.x1,l.y2-l.y1);
    l.x2=l.x1+len*Math.cos(ang);l.y2=l.y1+len*Math.sin(ang);
  }
  G.solveConstraints=function(entities,constraints){
    const byId={};entities.forEach(e=>byId[e.id]=e);
    const errors=[];
    for(let iter=0;iter<50;iter++){
      for(const c of constraints){
        const a=byId[c.a],b=byId[c.b];
        if(c.type==='horizontal'&&a)a.y2=a.y1;
        if(c.type==='vertical'&&a)a.x2=a.x1;
        if(c.type==='parallel'&&a&&b)setAngle(b,angleOf(a));
        if(c.type==='perpendicular'&&a&&b)setAngle(b,angleOf(a)+Math.PI/2);
        if(c.type==='coincident'&&a&&b){b.x1=a.x2;b.y1=a.y2;}
        if(c.type==='equalLength'&&a&&b){
          const len=Math.hypot(a.x2-a.x1,a.y2-a.y1);setAngle(b,angleOf(b));
          const bl=Math.hypot(b.x2-b.x1,b.y2-b.y1)||1;
          b.x2=b.x1+(b.x2-b.x1)/bl*len;b.y2=b.y1+(b.y2-b.y1)/bl*len;
        }
        if(c.type==='radius'&&a)a.r=c.value;
        if(c.type==='diameter'&&a)a.r=c.value/2;
        if(c.type==='equalRadius'&&a&&b)b.r=a.r;
        if(c.type==='concentric'&&a&&b){b.x=a.x;b.y=a.y;}
        if(c.type==='distance'&&a){
          const dx=a.x2-a.x1,dy=a.y2-a.y1,len=Math.hypot(dx,dy)||1;
          a.x2=a.x1+dx/len*c.value;a.y2=a.y1+dy/len*c.value;
        }
        if(c.type==='angle'&&a)setAngle(a,c.value*Math.PI/180);
        if(c.type==='tangent'&&a&&b){
          const pts=G.tangentPoints(b,{x:a.x1,y:a.y1});
          if(pts.length){a.x2=pts[0].x;a.y2=pts[0].y;}
        }
      }
    }
    for(const c of constraints){
      const a=byId[c.a],b=byId[c.b];let err=0;
      if(c.type==='horizontal'&&a)err=Math.abs(a.y2-a.y1);
      if(c.type==='vertical'&&a)err=Math.abs(a.x2-a.x1);
      if(c.type==='parallel'&&a&&b)
        err=Math.abs(Math.sin(angleOf(b)-angleOf(a)));
      if(c.type==='perpendicular'&&a&&b)
        err=Math.abs(Math.cos(angleOf(b)-angleOf(a)));
      if(c.type==='radius'&&a)err=Math.abs(a.r-c.value);
      if(c.type==='distance'&&a)
        err=Math.abs(Math.hypot(a.x2-a.x1,a.y2-a.y1)-c.value);
      if(err>1e-6)errors.push({constraint:c.type,error:err});
    }
    const seen=new Set(),redundant=[];
    for(const c of constraints){
      const key=c.type+'|'+c.a+'|'+(c.b||'');
      if(seen.has(key))redundant.push(c.type);seen.add(key);
    }
    return{entities,errors,redundant,
      degreesOfFreedom:Math.max(0,entities.length*4-constraints.length)};
  };
})();
/* Contraintes avancées 2.0.0 : symétrie, alignement, fixation */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  const original=G.solveConstraints;
  G.solveConstraints=function(entities,constraints){
    const byId={};entities.forEach(e=>byId[e.id]=e);
    for(const c of constraints){
      const a=byId[c.a],b=byId[c.b];
      if(c.type==='symmetry'&&a&&b){
        b.x1=2*c.axis-a.x1;b.y1=a.y1;b.x2=2*c.axis-a.x2;b.y2=a.y2;
      }
      if(c.type==='alignment'&&a&&b){b.y1=a.y1;b.y2=a.y1;}
      if(c.type==='fix'&&a&&c.saved)Object.assign(a,JSON.parse(JSON.stringify(c.saved)));
    }
    return original(entities,constraints.filter(c=>
      !['symmetry','alignment','fix'].includes(c.type)));
  };
})();
/* Cotations avancées et blocs dynamiques 3.1.0 */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  G.formatDimension=function(value,unit,precision,tolerance){
    const v=unit==='imperial'?value*39.3701:value;
    const suffix=unit==='imperial'?' po':' m';
    let text=v.toFixed(precision===undefined?2:precision)+suffix;
    if(tolerance)text+=' ±'+tolerance;
    return text;
  };
  G.dynamicBlockInstance=function(definition,params){
    const sx=(params.width||1),sy=(params.height||1),rot=(params.rotation||0)*Math.PI/180;
    return definition.map(e=>{
      const out={...e};
      if(e.x1!==undefined){
        out.x1=params.x+(e.x1*Math.cos(rot)-e.y1*Math.sin(rot))*sx;
        out.y1=params.y+(e.x1*Math.sin(rot)+e.y1*Math.cos(rot))*sy;
        out.x2=params.x+(e.x2*Math.cos(rot)-e.y2*Math.sin(rot))*sx;
        out.y2=params.y+(e.x2*Math.sin(rot)+e.y2*Math.cos(rot))*sy;
      }
      return out;
    });
  };
})();

/* 3.3.0 : orbite 3D reelle, selection et edition des solides (fonctions pures) */
(function(){
  const G=(typeof window!=='undefined'?window:globalThis).VectoraGeometry;if(!G)return;
  // Projection orbite : az = rotation autour de Z, el = inclinaison.
  G.orbitProject=function(x,y,z,az,el,scale,cx,cy){
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
    const rx=x*ca-y*sa, ry=x*sa+y*ca;
    return{x:cx+rx*scale, y:cy+(ry*se-z*ce)*scale, depth:ry*ce+z*se};
  };
  G.orbitDrag=function(orbit,dx,dy){
    return{az:orbit.az+dx*0.01,
      el:Math.max(-1.45,Math.min(1.45,orbit.el+dy*0.01))};
  };
  G.solidCenter=function(e){return{x:e.x+(e.w||0)/2,y:e.y+(e.d||0)/2,z:(e.z||0)+(e.h||0)/2};};
  // Choisit le solide dont le centre projete est le plus proche du toucher.
  G.pickSolid=function(entities,point,project,maxDist){
    let best=-1,bd=maxDist||90;
    entities.forEach((e,i)=>{if(e.type!=='solid')return;
      const c=G.solidCenter(e),q=project(c.x,c.y,c.z);
      const d=Math.hypot(q.x-point.x,q.y-point.y);
      if(d<bd){bd=d;best=i;}});
    return best;
  };
  G.resizeSolid=function(e,w,d,h){
    if(!(w>0&&d>0&&h>0))return null;
    return{...e,w,d,h};
  };
  G.moveSolid=function(e,dx,dy,dz){
    return{...e,x:e.x+(dx||0),y:e.y+(dy||0),z:(e.z||0)+(dz||0)};
  };
})();
