/* core.js: shared state, renderer, units and the material and geometry kit.
   OWNER: Opus (structure and math). Every other module builds through NY.batch so that one material is one draw call.

   Frame: metres, y up. City footprints come from NYC building footprints joined to PLUTO, projected about the
   handoff centre 40.706833 N, 74.011028 W. Measured against two footprints fetched from the city dataset on
   2026-12-11 (BIN 1001006 and 1001026): local -x points to compass bearing 25.5 degrees (up Broad Street toward
   Wall Street and Federal Hall), local +z to 115.5 degrees (down Wall Street toward the East River). The temple
   front of 18 Broad Street faces +z onto Broad Street. */
(function(){
  'use strict';
  var THREE = window.THREE, NY = window.NY = {};
  NY.FT = 0.3048;
  NY.BEARING = 25.5;                                   // compass bearing of local -x
  var q = new URLSearchParams(location.search);
  NY.Q = q;
  if (q.get('dev') === '1') document.documentElement.classList.add('dev');
  NY.shot = q.get('shot') === '1';
  NY.mobile = matchMedia('(max-width:760px)').matches;
  NY.updaters = [];
  NY.pending = 0;

  var canvas = NY.canvas = document.getElementById('view');
  var renderer = NY.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: NY.shot, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, NY.mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  /* Khronos Neutral keeps Evil Eye Blue blue and the stone out of mustard; ?tm=aces or ?tm=agx to compare (audit 2026-12-19) */
  renderer.toneMapping = (function(){ var q = new URLSearchParams(location.search).get('tm'); return q === 'aces' ? THREE.ACESFilmicToneMapping : q === 'agx' ? THREE.AgXToneMapping : THREE.NeutralToneMapping; })();
  NY.TM_GAIN = ({ aces: 1.0, agx: 1.35 }[new URLSearchParams(location.search).get('tm')] || 1.1);
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  var scene = NY.scene = new THREE.Scene();
  var camera = NY.camera = new THREE.PerspectiveCamera(55, 2, 0.12, 4000);
  NY.controls = new THREE.OrbitControls(camera, canvas);
  NY.controls.enableDamping = true; NY.controls.dampingFactor = 0.08;
  NY.controls.maxPolarAngle = Math.PI * 0.97;   // street cameras look up at the front; the ground stops nothing
  NY.controls.screenSpacePanning = true;

  NY.G = { ext: new THREE.Group(), int: new THREE.Group(), people: new THREE.Group(), fabric: new THREE.Group() };
  NY.G.ext.name = 'exterior'; NY.G.int.name = 'interior';
  scene.add(NY.G.ext, NY.G.int, NY.G.people, NY.G.fabric);
  NY.G.int.visible = false;

  /* deterministic random, so every load and every agent's screenshot draws the same city */
  var seed = 1234567;
  NY.rand = function(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  NY.hash = function(a, b){ var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };

  /* ---------- textures: photographed scans only (materials/SOURCES in BUILD-NOTES) ---------- */
  var loader = new THREE.TextureLoader(), cache = {};
  NY.texture = function(file, srgb){
    if (cache[file]) return cache[file];
    NY.pending++;
    var t = loader.load('materials/' + file, function(){ NY.pending--; }, undefined, function(){ NY.pending--; console.warn('missing', file); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return (cache[file] = t);
  };
  var scaledCache = {};
  function scaled(t, tile){   /* one clone per file and tile, shared by every material that asks (Gemini audit) */
    var k = t.uuid + '|' + tile; if (scaledCache[k]) return scaledCache[k];
    var c = t.clone(); c.repeat.set(1 / tile, 1 / tile); c.needsUpdate = true; return (scaledCache[k] = c); }

  /* A photographed PBR set: <name>-color.jpg, -normal.jpg (OpenGL), -arm.jpg (R occlusion, G roughness, B metal).
     UVs everywhere are metres, so `tile` is the physical size of one texture repeat. Stone gets a grime pass:
     soot darkening toward the ground and in vertical rain streaks, driven by world position so it never repeats
     with the texture. The streak field is procedural and says so in the build notes. */
  NY.pbr = function(name, o){
    o = o || {};
    var tile = o.tile || 2;
    var m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(o.tint == null ? 0xffffff : o.tint),
      map: scaled(NY.texture(name + '-color.jpg', true), tile),
      normalMap: scaled(NY.texture(name + '-normal.jpg'), tile),
      roughnessMap: scaled(NY.texture(name + '-arm.jpg'), tile),
      aoMap: scaled(NY.texture(name + '-arm.jpg'), tile),
      roughness: o.rough == null ? 1 : o.rough,
      metalness: 0,
      envMapIntensity: o.env == null ? 0.9 : o.env,
      aoMapIntensity: 0.8
    });
    m.normalScale.set(o.normal || 1, o.normal || 1);
    if (o.grime) grime(m, o.grime);
    m.name = name;
    return m;
  };
  function grime(m, k){
    m.onBeforeCompile = function(sh){
      sh.uniforms.uGrime = { value: k };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uGrime;\n' +
        'float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' +
        'float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <map_fragment>', '#include <map_fragment>\n' +
        '{ float a = vWP.x*0.83+vWP.z*0.61; float streak = gn(vec2(a*1.7, vWP.y*0.06)) * gn(vec2(a*0.35, vWP.y*0.015+3.1));\n' +
        '  float foot = 1.0 - smoothstep(0.0, 2.6, vWP.y);\n' +
        '  float blot = gn(vWP.xz*0.21+vWP.y*0.13);\n' +
        '  diffuseColor.rgb *= 1.0 - uGrime*(0.55*streak + 0.35*foot + 0.12*blot); }');
    };
    m.customProgramCacheKey = function(){ return 'grime' + k; };
  }
  NY.plain = function(color, rough, metal, extra){
    var m = new THREE.MeshStandardMaterial({ color: color, roughness: rough == null ? 0.6 : rough, metalness: metal || 0 });
    if (extra) Object.assign(m, extra);
    return m;
  };

  /* ---------- geometry batching with metric UVs ---------- */
  var batches = new Map();
  var tmpM = new THREE.Matrix4(), tmpE = new THREE.Euler(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1,1,1), tmpP = new THREE.Vector3();
  /* box projection: each vertex takes the two world axes across its face normal */
  NY.metricUV = function(g){
    var p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (var i = 0; i < p.count; i++){
      var nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (ny >= nx && ny >= nz){ uv[i*2] = x; uv[i*2+1] = z; }
      else if (nx >= nz){ uv[i*2] = z * Math.sign(n.getX(i) || 1); uv[i*2+1] = y; }
      else { uv[i*2] = -x * Math.sign(n.getZ(i) || 1); uv[i*2+1] = y; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  };
  /* add(geometry, material, position, rotation, opts): geometry is consumed. opts.uv: 'keep' keeps native UVs (scaled by opts.us/vs) */
  NY.add = function(g, mat, x, y, z, rx, ry, rz, opts){
    opts = opts || {};
    if (g.index) g = g.toNonIndexed();
    if (opts.uv === 'keep'){
      if (opts.us || opts.vs){ var u = g.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (opts.us || 1), u.getY(i) * (opts.vs || 1)); }
      tmpM.compose(tmpP.set(x||0, y||0, z||0), tmpQ.setFromEuler(tmpE.set(rx||0, ry||0, rz||0)), tmpS.set(1,1,1));
      g.applyMatrix4(tmpM);
    } else {
      tmpM.compose(tmpP.set(x||0, y||0, z||0), tmpQ.setFromEuler(tmpE.set(rx||0, ry||0, rz||0)), tmpS.set(1,1,1));
      g.applyMatrix4(tmpM);
      if (!g.attributes.normal) g.computeVertexNormals();
      NY.metricUV(g);
    }
    if (!g.attributes.uv) NY.metricUV(g);
    for (var k in g.attributes) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    var key = mat.uuid + '|' + (opts.group || NY.target).uuid + (opts.noShadow ? '|ns' : '');   // the target group is part of the key: a local frame never merges into a world batch
    if (!batches.has(key)) batches.set(key, { mat: mat, group: opts.group || NY.target, list: [], noShadow: !!opts.noShadow });
    batches.get(key).list.push(g);
  };
  NY.target = NY.G.ext;
  NY.box = function(w, h, d, mat, x, y, z, ry, opts){ NY.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, ry || 0, 0, opts); };
  NY.cyl = function(r0, r1, h, mat, x, y, z, seg, opts){ NY.add(new THREE.CylinderGeometry(r0, r1, h, seg || 24), mat, x, y, z, 0, 0, 0, opts); };
  /* extrude a 2D profile (array of [across, up] in metres) along a straight run: mouldings, cornices, kerbs */
  NY.moulding = function(profile, length, mat, x, y, z, ry, opts){
    var s = new THREE.Shape(); profile.forEach(function(p, i){ i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); });
    var g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -length / 2);
    g.rotateY(-Math.PI / 2);               // profile now runs along x, projecting toward +z
    NY.add(g, mat, x, y, z, 0, ry || 0, 0, opts);
  };
  NY.flush = function(){
    var meshes = [];
    batches.forEach(function(b){
      var merged = THREE.BufferGeometryUtils.mergeGeometries(b.list, false);
      if (!merged) return;
      merged.computeBoundingSphere();
      var mesh = new THREE.Mesh(merged, b.mat);
      mesh.castShadow = !b.noShadow; mesh.receiveShadow = true;
      b.group.add(mesh); meshes.push(mesh);
    });
    batches.clear();
    return meshes;
  };

  /* polygon helpers for footprints, [x, z] pairs */
  NY.area = function(pts){ var a = 0; for (var i = 0; i < pts.length; i++){ var p = pts[i], q2 = pts[(i+1) % pts.length]; a += p[0]*q2[1] - q2[0]*p[1]; } return a / 2; };
  NY.centroid = function(pts){ var x = 0, z = 0; pts.forEach(function(p){ x += p[0]; z += p[1]; }); return [x / pts.length, z / pts.length]; };
  /* inset (d > 0) or outset (d < 0) by miter, clamped so sharp notches do not explode */
  /* drop near duplicate and collinear points, and edges shorter than minLen, so offsets of city outlines stay clean */
  NY.simplify = function(pts, minLen){
    minLen = minLen || 1.2;
    var out = pts.slice(), changed = true;
    while (changed && out.length > 3){
      changed = false;
      for (var i = 0; i < out.length && out.length > 3; i++){
        var a = out[(i - 1 + out.length) % out.length], b = out[i], c = out[(i + 1) % out.length];
        var l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
        var cross = ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / ((l1 * l2) || 1);
        if (l1 < minLen || Math.abs(cross) < 0.06){ out.splice(i, 1); changed = true; i--; }
      }
    }
    return out;
  };
  NY.offset = function(pts, d){
    pts = NY.simplify(pts, Math.min(1.2, Math.abs(d) * 0.8 + 0.3));
    var ccw = NY.area(pts) > 0, n = pts.length, out = [];
    for (var i = 0; i < n; i++){
      var a = pts[(i-1+n) % n], b = pts[i], c = pts[(i+1) % n];
      var e1 = norm2([b[0]-a[0], b[1]-a[1]]), e2 = norm2([c[0]-b[0], c[1]-b[1]]);
      var n1 = ccw ? [-e1[1], e1[0]] : [e1[1], -e1[0]], n2 = ccw ? [-e2[1], e2[0]] : [e2[1], -e2[0]];
      var m = norm2([n1[0]+n2[0], n1[1]+n2[1]]), dot = Math.max(0.6, m[0]*n1[0] + m[1]*n1[1]);
      out.push([b[0] + m[0] * d / dot, b[1] + m[1] * d / dot]);
    }
    /* an inset longer than a short edge flips that edge: drop the vertices whose edge reversed, a few passes */
    for (var pass = 0; pass < 4 && out.length > 3; pass++){
      var keep = [], src = [];
      for (i = 0; i < out.length; i++){
        var j = (i + 1) % out.length, oi = i % pts.length, oj = (i + 1) % pts.length;
        var dx0 = pts[oj][0] - pts[oi][0], dz0 = pts[oj][1] - pts[oi][1], dx1 = out[j][0] - out[i][0], dz1 = out[j][1] - out[i][1];
        if (dx0 * dx1 + dz0 * dz1 > 0 || out.length !== pts.length){ keep.push(out[i]); src.push(pts[oi]); }
      }
      if (keep.length === out.length || keep.length < 3) break;
      out = keep; pts = src;
    }
    return out;
  };
  function norm2(v){ var l = Math.hypot(v[0], v[1]) || 1; return [v[0]/l, v[1]/l]; }
  /* prism from a footprint: walls only or with a roof cap. Shape space is (x, -z) so the extrusion maps back to +z */
  NY.prism = function(pts, y0, h, mat, cap, opts){
    var shape = new THREE.Shape(pts.map(function(p){ return new THREE.Vector2(p[0], -p[1]); }));
    var g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    if (!cap){
      /* drop the two caps: keep triangles whose normal is horizontal */
      g = g.toNonIndexed(); g.computeVertexNormals();
      var p = g.attributes.position, nr = g.attributes.normal, keep = [];
      for (var i = 0; i < p.count; i += 3) if (Math.abs(nr.getY(i)) < 0.5) keep.push(i);
      var pos = new Float32Array(keep.length * 9);
      keep.forEach(function(i, k){ for (var j = 0; j < 9; j++) pos[k*9 + j] = p.array[i*3 + j]; });
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
    }
    NY.add(g, mat, 0, 0, 0, 0, 0, 0, opts);
  };
  /* a run of segments along a polyline footprint edge, used for cornices along irregular outlines */
  NY.alongEdges = function(pts, fn){
    var ccw = NY.area(pts) > 0;
    for (var i = 0; i < pts.length; i++){
      var a = pts[i], b = pts[(i+1) % pts.length], dx = b[0]-a[0], dz = b[1]-a[1], L = Math.hypot(dx, dz);
      if (L < 0.6) continue;
      /* outward normal and the yaw that turns local +z to face it */
      var nx = ccw ? dz / L : -dz / L, nz = ccw ? -dx / L : dx / L;
      fn((a[0]+b[0])/2, (a[1]+b[1])/2, L, Math.atan2(nx, nz), nx, nz, i);
    }
  };

  NY.err = function(msg){ var e = document.getElementById('err'); if (e){ e.textContent = msg; } console.error(msg); };
  window.addEventListener('error', function(e){ NY.err('Script error: ' + e.message); });
})();
