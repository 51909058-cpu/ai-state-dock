// Geometry adapted from DSH B02/B03. All edge tests use art pixels.
const floorGeometry=(()=>{

// 纯函数，可直接合并；不读取环境。未知/非法输入返回 null。
const EPS = 1e-7;
const isPt = p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
const isDim = d => !!d && Number.isFinite(d.w) && Number.isFinite(d.h) && d.w > 0 && d.h > 0;
const isPoly = p => Array.isArray(p) && p.length >= 3 && p.every(isPt);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

// 坐标换算：默认 stretch 为满幅线性；fit/offset 须按真实版式显式传入，非法即 null。
function scalePoint(p, src, dst, opt = {}) {
  opt = opt || {};
  const fit = opt.fit === undefined ? 'stretch' : opt.fit;
  const off = opt.offset === undefined ? [0, 0] : opt.offset;
  if (!isPt(p) || !isDim(src) || !isDim(dst) || !isPt(off) ||
      !['stretch', 'contain', 'cover'].includes(fit)) return null;
  let sx = dst.w / src.w, sy = dst.h / src.h;
  if (fit !== 'stretch') { const s = fit === 'contain' ? Math.min(sx, sy) : Math.max(sx, sy); sx = sy = s; }
  return [off[0] + p[0] * sx, off[1] + p[1] * sy];
}

// 节点锚点换算，返回 [x,y]；节点缺失/坐标非法/选项非法返回 null。
function anchor(points, id, src, dst, opt) {
  return points && id != null && Object.prototype.hasOwnProperty.call(points, id) && isPt(points[id])
    ? scalePoint(points[id], src, dst, opt) : null;
}

// 点到线段投影（含限幅）：t∈[0,1]，q 投影点，d 距离。
function project(p, a, b) {
  if (!isPt(p) || !isPt(a) || !isPt(b)) return null;
  const ab = sub(b, a), l2 = dot(ab, ab);
  const t = l2 <= EPS ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  const q = [a[0] + ab[0] * t, a[1] + ab[1] * t];
  return { t, q, d: Math.hypot(p[0] - q[0], p[1] - q[1]) };
}

// 线段到线段最小距离；相交、共线重叠、端点相切均返回 0。
function segSegDist(a, b, c, d) {
  if (![a, b, c, d].every(isPt)) return null;
  const ab = sub(b, a), cd = sub(d, c), den = cross(ab, cd), ac = sub(c, a);
  if (Math.abs(den) > EPS) {
    const t = cross(ac, cd) / den, u = cross(ac, ab) / den;
    if (t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS) return 0;
  }
  return Math.min(project(a, c, d).d, project(b, c, d).d, project(c, a, b).d, project(d, a, b).d);
}

// 点是否在多边形内（含边界）；无效返回 null。
function pointInPoly(p, poly, eps = EPS) {
  if (!isPt(p) || !isPoly(poly) || !Number.isFinite(eps) || eps < 0) return null;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    if (project(p, a, b).d <= eps) return true;
    if ((a[1] > p[1]) !== (b[1] > p[1]) &&
        p[0] < a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) inside = !inside;
  }
  return inside;
}

// 单线段对单禁区：相切/贴边/端点在内/内部/穿越均命中？hit 含 tan。
function segPoly(a, b, poly, eps = EPS) {
  if (!isPt(a) || !isPt(b) || !isPoly(poly) || !Number.isFinite(eps) || eps < 0) return null;
  let dist = Infinity, tan = false;
  for (let i = 0; i < poly.length; i++) {
    const d2 = segSegDist(a, b, poly[i], poly[(i + 1) % poly.length]);
    if (d2 === null) return null;
    tan = tan || d2 <= eps;
    dist = Math.min(dist, d2);
  }
  return { hit: tan || pointInPoly(a, poly, eps) || pointInPoly(b, poly, eps), tan, dist };
}

// 路径对多禁区全长校验：path 与 zones 必须已在同一坐标系。
function routeClear(path, zones, eps = EPS) {
  if (!Array.isArray(path) || path.length < 2 || !Array.isArray(zones) ||
      !Number.isFinite(eps) || eps < 0) return null;
  for (let i = 0; i + 1 < path.length; i++) {
    for (let j = 0; j < zones.length; j++) {
      const r = segPoly(path[i], path[i + 1], zones[j], eps);
      if (!r) return null;
      if (r.hit) return { ok: false, seg: i, zone: j, tan: r.tan, dist: r.dist };
    }
  }
  return { ok: true, seg: null, zone: null, tan: false, dist: null };
}



 // Tests the *whole* segment against every boundary of the union, not just
 // its endpoints. Subdivide at crossings, then test a point in each interval.
 function walkSegment(a,b,regions,holes){
  if(!isPt(a)||!isPt(b)||!Array.isArray(regions)||!regions.length||
      !regions.every(isPoly)||!Array.isArray(holes)||!routeClear([a,b],holes)?.ok)return false;
  const inGround=p=>regions.some(poly=>pointInPoly(p,poly));
  if(!inGround(a)||!inGround(b))return false;
  const ab=sub(b,a), l2=dot(ab,ab);
  if(l2<=EPS)return true;
  const cuts=[0,1];
  const add=t=>{ if(t>EPS&&t<1-EPS)cuts.push(t); };
  for(const poly of regions)for(let i=0;i<poly.length;i++){
    const c=poly[i], d=poly[(i+1)%poly.length], cd=sub(d,c), ac=sub(c,a), den=cross(ab,cd);
    if(Math.abs(den)<=EPS){
      if(Math.abs(cross(ab,ac))<=EPS){add(dot(ac,ab)/l2);add(dot(sub(d,a),ab)/l2);}
    }else{
      const t=cross(ac,cd)/den,u=cross(ac,ab)/den;
      if(u>=-EPS&&u<=1+EPS)add(t);
    }
  }
  cuts.sort((a,b)=>a-b);
  return cuts.slice(1).every((end,i)=>{
    const t=(cuts[i]+end)/2;
    return inGround([a[0]+t*ab[0],a[1]+t*ab[1]]);
  });
 }

return {routeClear,project,scalePoint,walkSegment};
})();

// Solid floor footprints, art pixels. Seat access uses only the traced edges.
function footprint(x,y,r,b){return [[x,y],[r,y],[r,b],[x,b]]}
const floorBlocks={
 'layout-reading-detail':[footprint(520,465,1110,590),footprint(1310,456,1550,578)],
 // Use the actual floor footprint below the coffee table, not its taller
 // tabletop projection. The authored sofa approach stays between these two.
 'atelier-duo':[footprint(590,522,1037,684),footprint(651,709,970,776),footprint(1180,682,1470,836),footprint(1290,435,1540,522)],
 'atelier-quad':[
   ...Object.values(ROOM_ANCHORS.rooms.quad.studyFootprints),
   footprint(62,620,256,707),footprint(480,771,979,850)
 ],
 attic:[footprint(1084,377,1442,510),footprint(336,689,565,748)]
};


// The seven photographed rooms have independently traced public floor areas.
// Art coordinates use 1619x971 even for the older attic plate. Furniture
// access and the very narrow routes between furniture stay explicit graph
// edges; don't infer a safe shortcut from transparent pixels or from a hull.
const walkableGround = {
  attic: [[[77,649],[256,649],[291,721],[334,766],[655,771],[752,726],[865,707],[1020,710],[1190,681],[1517,677],[1544,807],[1540,932],[79,932]]],
  'layout-reading-detail': [[[104,801],[390,784],[582,778],[1100,775],[1250,782],[1371,808],[1534,815],[1538,938],[104,938]]],
  'atelier-duo': [[[360,901],[465,879],[576,851],[639,816],[688,797],[999,799],[1075,845],[1160,866],[1300,875],[1539,879],[1556,945],[356,945]]],
  'atelier-quad': [[[106,896],[249,877],[374,892],[678,933],[1004,913],[1149,886],[1228,839],[1339,809],[1540,810],[1545,947],[106,947]]]
};
const surfaceCache=new WeakMap();
function movementSurface(plan){
  let surface=surfaceCache.get(plan);
  if(!surface){
    const scale=poly=>poly.map(([x,y])=>[sx(x),sy(y)]);
    const regions=(walkableGround[plan.art||'attic']||[]).map(scale);
    const holes=(plan.obstacles||[]).map(scale);
    const at=p=>floorGeometry.walkSegment(p,p,regions,holes);
    // Point graph portals are immutable and derived once from the room traces.
    // Slightly inset corners avoid closed obstacle edges when rounding a turn.
    const points=[];
    for(const [polys,d] of [[regions,1.5],[holes,3]]){
      for(const poly of polys){
        for(const p of poly){
          const offsets=[[d,d],[d,-d],[-d,d],[-d,-d],[d,0],[-d,0],[0,d],[0,-d]];
          const q=offsets.map(([x,y])=>[p[0]+x,p[1]+y]).find(at);
          if(q)points.push(q);
        }
      }
    }
    surface={regions,holes,points,at,clear:(a,b)=>floorGeometry.walkSegment(a,b,regions,holes)};
    surfaceCache.set(plan,surface);
  }
  return surface;
}

// Keep the entire furniture group, residents, masks and hit areas in one camera.
function roomCamera(){
  // Full 1:1 room framing.  The old 0.91/0.95 zoom required a margin around
  // the plate, and filling that margin read as a protruding outer layer.
  // Quad's two edge seats and adjacent walk points are inset instead.
  return 1;
}
function drawRoomPlate(plate){
  g.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
  g.drawImage(plate,0,0,WIDTH,HEIGHT);
}
function cameraHits(areas){
  const z=roomCamera();
  return z===1?areas:areas.map(a=>({...a,x:a.x*z+WIDTH*(1-z)/2,y:a.y*z+HEIGHT*(1-z)/2,width:a.width*z,height:a.height*z}));
}
