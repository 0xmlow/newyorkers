/* row.js: Schermerhorn Row, the Fulton Market Building, 211 and 213 Water Street, and the shopfront and sign kit
   every tenant in the scene uses. OWNER: Opus (structure), Neon (surface).

   Schermerhorn Row: the lots are OpenStreetMap's own footprints for 4, 6, 8, 12 Fulton, 91 and 92 South, 165, 167, 171 John,
   189, 191, 193, 195 Front, and the unnumbered corner lot at Fulton and Front: thirteen footprints for the twelve
   warehouses of 1811 to 1812 (OSM splits one lot). Height to the ridge is OSM's per lot height (17.5 to 19.8 m), inside
   the handoff's 50 to 60 ft estimate. Each lot gets its own brick (three scans, tinted), walls with real window
   openings, set back glass with six over six sashes, granite splayed lintels and sills, a painted cornice, a slate roof
   pitched to its street, dormers, and chimneys on the party walls. Shopfronts only where section 5 names a tenant at
   that address; other ground floors get a plain painted storefront with no sign. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G, M = BB.MAT, D = window.SS_OSM;
  var GR = G.row;

  /* ============ the sign kit: lettering drawn as text, never a picture of a logo ============ */
  var signs = BB.signs = [];
  BB.signTex = function(lines, o){
    o = o || {};
    var W = o.w || 1024, H = o.h || 192, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = o.bg || '#1d2a24'; x.fillRect(0, 0, W, H);
    if (o.border !== false){ x.strokeStyle = o.fg2 || o.fg || '#efe9dc'; x.lineWidth = H * 0.035; x.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); }
    x.fillStyle = o.fg || '#efe9dc'; x.textAlign = 'center'; x.textBaseline = 'middle';
    var fam = o.font || '"Didot", "Bodoni 72", "Times New Roman", serif';
    var big = lines[0], small = lines[1];
    var fs = H * (small ? 0.46 : 0.58);
    x.font = (o.weight || '700') + ' ' + fs + 'px ' + fam;
    while (x.measureText(big).width > W * 0.86 && fs > 8){ fs -= 2; x.font = (o.weight || '700') + ' ' + fs + 'px ' + fam; }
    if (o.spacing) x.letterSpacing = o.spacing;
    x.fillText(big, W / 2, small ? H * 0.40 : H * 0.53);
    if (small){
      var fs2 = H * 0.2; x.font = '500 ' + fs2 + 'px ' + (o.font2 || fam); x.fillStyle = o.fg2 || o.fg || '#efe9dc';
      while (x.measureText(small).width > W * 0.86 && fs2 > 6){ fs2 -= 1; x.font = '500 ' + fs2 + 'px ' + (o.font2 || fam); }
      x.fillText(small, W / 2, H * 0.76);
    }
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  /* a sign board: w x h metres at a point on a wall facing (nx, nz); lit after dark by gooseneck lamps (emissive) */
  BB.signBoard = function(text, x, y, z, nx, nz, w, h, o){
    o = o || {};
    var tex = BB.signTex(text, Object.assign({ w: Math.round(Math.min(2048, 256 * w / h)), h: 256 }, o));
    var mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
    var g = new THREE.Group();
    var board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [M.trimDark, M.trimDark, M.trimDark, M.trimDark, mat, M.trimDark]);
    board.castShadow = true; board.receiveShadow = true; g.add(board);
    g.position.set(x + nx * 0.04, y, z + nz * 0.04);
    g.rotation.y = Math.atan2(nx, nz);
    (o.group || GR).add(g);
    signs.push({ mat: mat, lit: o.lit == null ? 0.55 : o.lit, text: text[0], x: x, y: y, z: z, addr: o.addr, src: o.src, inferred: o.inferred, hours: o.hours });
    return g;
  };
  /* a blade sign hung from a bracket, perpendicular to the wall */
  BB.bladeSign = function(text, x, y, z, nx, nz, o){
    o = o || {};
    var tx = -nz, tz = nx, w = o.w || 1.1, h = o.h || 0.75;
    BB.put(M.blackIron, BB.lineTube(new THREE.Vector3(x, y + h / 2 + 0.1, z), new THREE.Vector3(x + nx * (w + 0.25), y + h / 2 + 0.1, z + nz * (w + 0.25)), 0.02, 6), null, GR);
    var tex = BB.signTex(text, Object.assign({ w: 512, h: Math.round(512 * h / w) }, o));
    var mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, side: THREE.DoubleSide });
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x + nx * (w / 2 + 0.2), y, z + nz * (w / 2 + 0.2)); m.rotation.y = Math.atan2(tx, tz); m.castShadow = true;
    GR.add(m); signs.push({ mat: mat, lit: 0.4, text: text[0], x: x, y: y, z: z, addr: o.addr, src: o.src, inferred: o.inferred, hours: o.hours });
  };

  /* ============ lit windows by rule: five occupancy tiers ============ */
  /* each window gets a fixed tier; a tier is lit when the use's occupancy for the hour passes its threshold */
  var TIERS = [0.1, 0.3, 0.5, 0.7, 0.9];
  /* interior mapping: behind every pane a room is ray cast in the fragment shader (floor, ceiling, side walls,
     back wall, blinds, a ceiling light), so windows read as rooms with depth instead of black holes. The glass itself
     is a dielectric: Fresnel reflection of the sky at grazing angles, the room visible head on. */
  var INT = BB.interiorU = { uDayI: { value: 0.32 }, uWP: { value: null } };
  /* Firefly wallpapers (2 x 2 sheet: counting house damask, maritime ships, pressed tin, leaf trellis), made 2026-12-11
     for the rooms behind the glass: about half the homes and offices are papered, a few shops */
  (function(){ var t = new THREE.TextureLoader().load('assets/firefly/wallpapers.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; INT.uWP.value = t; })();
  BB.interiorGlass = function(m, use, tier){
    var cell = use === 'shop' ? 'vec3(4.0, 4.0, 6.0)' : use === 'home' ? 'vec3(3.2, 3.3, 4.2)' : 'vec3(3.0, 3.4, 5.0)';
    m.customProgramCacheKey = function(){ return 'int_' + use; };
    m.onBeforeCompile = function(sh){
      sh.uniforms.uDayI = INT.uDayI; sh.uniforms.uWP = INT.uWP;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIWP; varying vec3 vIWN;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvIWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vIWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', [
        '#include <common>', 'varying vec3 vIWP; varying vec3 vIWN; uniform float uDayI; uniform sampler2D uWP;',
        'float iH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        /* one room per pane cell. Audit fix 4: by day rooms are dim behind reflective glass (no white paper), every
           window draws its own dressing (bare, roller blind at its own height and colour, side curtains, venetian
           slats), shops carry stocked shelves and a counter, and the ceiling light only exists when the room is lit */
        'vec3 room(vec3 wp, vec3 nW, float lit, out float fres){',
        '  vec3 N = normalize(nW); vec3 up = vec3(0.0, 1.0, 0.0); vec3 T = cross(up, N); T = length(T) < 0.1 ? vec3(1.0, 0.0, 0.0) : normalize(T);',
        '  vec3 Vd = normalize(wp - cameraPosition); fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(-Vd, N), 0.0, 1.0), 5.0);',
        '  vec3 C = ' + cell + ';',
        '  vec2 p = vec2(dot(wp, T), wp.y) / C.xy; vec2 id = floor(p); vec3 ro = vec3(fract(p), 0.0);',
        '  vec3 rd = vec3(dot(Vd, T), Vd.y, dot(Vd, -N)) / C; rd = sign(rd) * max(abs(rd), vec3(1e-4));',
        '  vec3 tt = (step(vec3(0.0), rd) - ro) / rd; float t = min(min(tt.x, tt.y), tt.z); vec3 h = ro + rd * t;',
        '  vec2 cid = id + floor(wp.xz * 0.05);',
        '  float r1 = iH(cid), r2 = iH(cid.yx + 7.3), r3 = iH(cid * 1.7 + 3.1), r4 = iH(cid * 2.3 + 11.7), r5 = iH(cid * 0.7 + 5.9);',
        '  vec3 wall = mix(vec3(0.50, 0.45, 0.38), vec3(0.34, 0.38, 0.40), r1); wall = mix(wall, vec3(0.58, 0.55, 0.50), step(0.7, r2)); wall = mix(wall, vec3(0.42, 0.30, 0.26), step(0.88, r4));',
        '  float wpOn = step(' + (use === 'shop' ? '0.8' : '0.45') + ', r5); vec2 wq = vec2(step(0.5, fract(r1 * 2.0)), step(0.5, r1)) * 0.5;',
        '  #define WC(uv) mix(wall, texture(uWP, wq + 0.01 + fract((uv) * vec2(2.4, 1.7)) * 0.48).rgb * 0.75, wpOn)',
        '  vec3 col;',
        '  if (t == tt.z){ col = WC(h.xy) * 0.85;',
        (use === 'shop' ?
        '    float sh = step(0.12, h.y) * step(h.y, 0.82); float row = floor(h.y * 7.0); float itm = iH(vec2(floor(h.x * (9.0 + 6.0 * r3)), row) + cid); vec3 prod = mix(mix(vec3(0.62, 0.18, 0.14), vec3(0.16, 0.30, 0.46), step(0.33, itm)), mix(vec3(0.82, 0.78, 0.66), vec3(0.20, 0.36, 0.24), step(0.5, fract(itm * 7.0))), step(0.66, itm));'
        + ' float gap = step(0.18, fract(h.y * 7.0)) * step(0.1, fract(h.x * (9.0 + 6.0 * r3))); col = mix(col, prod * 0.8, sh * gap * step(0.25, r5)); col = mix(col, vec3(0.18, 0.13, 0.09), sh * (1.0 - step(0.18, fract(h.y * 7.0)))); }'
        :
        '    float shelf = step(0.55, r3) * step(0.15, h.y) * step(h.y, 0.75) * step(0.6, fract(h.y * 6.0)); col = mix(col, vec3(0.22, 0.16, 0.11), shelf * 0.8);'
        + ' float art = step(0.5, r4) * step(abs(h.x - 0.3 - 0.4 * r5), 0.14) * step(abs(h.y - 0.55), 0.12); col = mix(col, mix(vec3(0.14, 0.22, 0.36), vec3(0.62, 0.30, 0.22), r1), art); }'),
        '  else if (t == tt.y){ if (rd.y > 0.0){ col = vec3(0.62, 0.60, 0.57); float lamp = smoothstep(0.16, 0.0, length(h.xz - vec2(0.5, 0.45 + 0.2 * r5)) - 0.04); col += vec3(1.3, 1.1, 0.85) * lamp * clamp(lit * 3.0, 0.0, 1.0); }',
        '    else { col = mix(vec3(0.26, 0.17, 0.10), vec3(0.20, 0.20, 0.22), step(0.5, r2)); col *= 0.8 + 0.2 * step(0.5, fract(h.x * 8.0)); } }',
        '  else { col = WC(h.zy) * 0.7; }',
        (use === 'shop' ?
        '  float ctr = step(abs(h.z - 0.45 - 0.2 * r3), 0.12) * step(h.y, 0.28) * step(0.3, r4); col = mix(col, vec3(0.20, 0.15, 0.11), ctr * step(t, tt.z));'
        : ''),
        '  col *= mix(1.0, 0.5, h.z);',
        /* window dressing in the plane of the glass */
        '  vec3 fab = mix(mix(vec3(0.78, 0.74, 0.66), vec3(0.86, 0.86, 0.84), step(0.4, r4)), mix(vec3(0.30, 0.34, 0.30), vec3(0.52, 0.42, 0.32), step(0.5, r1)), step(0.75, r4));',
        '  float blindH = 0.15 + 0.7 * r3;',
        '  if (r2 > 0.30 && r2 < 0.58){ float b = step(1.0 - blindH, ro.y); col = mix(col, fab * (0.55 + 0.1 * step(0.5, fract(ro.y * 30.0))), b); }',
        '  else if (r2 >= 0.58 && r2 < 0.78){ float cw = 0.12 + 0.18 * r5; float c2 = max(step(ro.x, cw), step(1.0 - cw, ro.x)); col = mix(col, fab * (0.45 + 0.12 * sin(ro.x * 60.0)), c2); }',
        '  else if (r2 >= 0.78 && r2 < 0.9){ float sl = step(0.45, fract(ro.y * 22.0)); col = mix(col, fab * 0.5, sl * step(1.0 - blindH, ro.y)); }',
        '  return col;',
        '}'].join('\n'))
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        '{ float lit = dot(totalEmissiveRadiance, vec3(0.333)); float fres; vec3 rc = room(vIWP, vIWN, lit, fres);',
        '  totalEmissiveRadiance = rc * (1.0 - fres) * (uDayI + lit * ' + (use === 'shop' ? '0.9' : '0.95') + ') * mix(vec3(1.0), vec3(1.0, 0.76, 0.52), clamp(lit * 2.0, 0.0, 1.0)); }'].join('\n'));
    };
  };
  var glassT = { office: [], home: [], shop: [] };
  ['office', 'home', 'shop'].forEach(function(u){
    TIERS.forEach(function(th, i){
      var m = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.035, metalness: 0.0, envMapIntensity: 1.6, emissive: u === 'shop' ? 0xffd6a0 : 0xffc58a, emissiveIntensity: 0 });
      m.userData = { th: th, use: u }; glassT[u].push(m);
      BB.interiorGlass(m, u, i);
    });
  });
  BB.glassTier = function(use, h){ return glassT[use][Math.min(4, Math.floor(h * 5))]; };
  var prevLight = BB.onLight;
  BB.onLight = function(p){
    if (prevLight) prevLight(p);
    var hr = BB.clock ? BB.clock.hour : 13, o = BB.occFor(hr), dark = Math.max(0, Math.min(1, (1.2 - p.sunI) / 1.2));
    var dk = Math.pow(dark, 1.4);
    INT.uDayI.value = 0.04 + 0.11 * Math.min(1, p.sunI / 4);   /* rooms dim behind the glass by day (audit: windows read as white paper) */
    ['office', 'home', 'shop'].forEach(function(u, k){ glassT[u].forEach(function(m, i){ m.emissiveIntensity = (o[k] > m.userData.th ? 1 : 0) * (u === 'shop' ? 0.8 + 0.1 * i : 0.75 + 0.1 * i) * dk;   /* audit 2: upper floors read dark at night */ }); });
    signs.forEach(function(s){ s.mat.emissiveIntensity = s.lit * dark * (o[2] > 0.3 ? 1 : 0.25); });
  };

  /* ============ helpers ============ */
  var V = function(x, y, z){ return new THREE.Vector3(x, y, z); };
  /* winding such that the edge normal [dz, -dx] / L points out of the footprint */
  function cw(P){ return BB.polyArea(P) > 0 ? P.slice() : P.slice().reverse(); }
  /* a point is "street" if it is on land and not inside any building footprint */
  var near = D.buildings.filter(function(b){ var c = BB.centroid(b.p); return Math.hypot(c[0] - 40, c[1] + 70) < 260; });
  function inBuilding(x, z, self){ for (var i = 0; i < near.length; i++){ var b = near[i]; if (b === self) continue; if (BB.inPoly(x, z, b.p)) return true; } return false; }
  BB.inBuilding = inBuilding;
  /* a box by its two base corners along a wall: from a to b (x,z), y0..y1, thickness t, pushed out by o along normal n */
  function wallBox(mat, a, b, y0, y1, t, o, n, group, opt){
    var dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.01 || y1 <= y0) return;
    var cx = (a[0] + b[0]) / 2 + n[0] * o, cz = (a[1] + b[1]) / 2 + n[1] * o;
    BB.put(mat, BB.boxGeo(L, y1 - y0, t), BB.mat4(cx, (y0 + y1) / 2, cz, -Math.atan2(dz, dx)), group || GR, opt);
  }
  BB.wallBox = wallBox;
  function lerp2(a, b, t){ return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

  /* a sash window: opening w x h centred at s along the edge, sill at y; glass set back; 6 over 6 by default */
  function sashWindow(a, b, n, s, y, w, h, o){
    o = o || {};
    var L = Math.hypot(b[0] - a[0], b[1] - a[1]), t0 = (s - w / 2) / L, t1 = (s + w / 2) / L;
    var p0 = lerp2(a, b, t0), p1 = lerp2(a, b, t1), back = -(o.reveal || 0.22);
    var frame = o.frame || M.sash;
    wallBox(BB.glassTier(o.use || 'office', o.tier == null ? BB.hash(s * 7.1 + y, a[0]) : o.tier), p0, p1, y, y + h, 0.02, back, n);
    /* reveals: the thickness of the wall at the jambs and head, in the wall's own brick */
    if (o.wallMat){
      wallBox(o.wallMat, p0, lerp2(p0, p1, 0.001), y, y + h, (o.reveal || 0.22), back / 2, n);
    }
    /* frame and meeting rail */
    var fw = 0.06;
    wallBox(frame, p0, p1, y, y + fw, 0.08, back + 0.03, n);
    wallBox(frame, p0, p1, y + h - fw, y + h, 0.08, back + 0.03, n);
    wallBox(frame, p0, lerp2(p0, p1, fw / w), y, y + h, 0.08, back + 0.03, n);
    wallBox(frame, lerp2(p0, p1, 1 - fw / w), p1, y, y + h, 0.08, back + 0.03, n);
    wallBox(frame, p0, p1, y + h / 2 - 0.035, y + h / 2 + 0.035, 0.09, back + 0.05, n);
    /* muntins: 3 lights wide, 2 high per sash */
    var cols = o.cols || 3, rows = o.rows || 2;
    for (var i = 1; i < cols; i++){ var q = lerp2(p0, p1, i / cols); wallBox(frame, lerp2(q, p1, -0.012 / w), lerp2(q, p1, 0.012 / w), y, y + h, 0.035, back + 0.03, n, GR, { noShadow: true }); }
    for (var j = 1; j < rows * 2; j++){ if (j === rows) continue; var yy = y + h * j / (rows * 2); wallBox(frame, p0, p1, yy - 0.014, yy + 0.014, 0.035, back + 0.03, n, GR, { noShadow: true }); }
    /* granite sill and splayed lintel */
    if (o.sill !== false){
      wallBox(M.lintel, lerp2(p0, p1, -0.08), lerp2(p0, p1, 1.08), y - 0.09, y, 0.2, 0.04, n);
    }
    if (o.lintel !== false){
      var lt = o.lintelMat || M.lintel;
      /* Federal flat lintel: one dressed stone slightly wider than the opening, flush to a hair proud of the brick */
      wallBox(lt, lerp2(p0, p1, -0.1), lerp2(p0, p1, 1.1), y + h, y + h + 0.24, 0.06, 0.01, n);
      if (o.keystone) wallBox(lt, lerp2(p0, p1, 0.44), lerp2(p0, p1, 0.56), y + h + 0.02, y + h + 0.3, 0.1, 0.02, n);
    }
  }
  BB.sashWindow = sashWindow;

  /* a facade with openings: wall pieces around a grid of windows. floors: [{y, h, win}] where win is window height (0 = solid). */
  function openFacade(a, b, n, mat, eave, bays, floors, o){
    o = o || {};
    var L = Math.hypot(b[0] - a[0], b[1] - a[1]), T = o.t || 0.35, ww = o.ww || 1.0;
    var sp = L / bays, slots = [];
    for (var i = 0; i < bays; i++) slots.push(sp * (i + 0.5));
    var yPrev = 0;
    floors.forEach(function(F){
      if (!F.win){ return; }
      var sy = F.y + (F.sill || 0.85), ey = sy + F.win;
      wallBox(mat, a, b, yPrev, sy, T, -T / 2, n);
      var s0 = 0;
      slots.forEach(function(s){ wallBox(mat, lerp2(a, b, s0 / L), lerp2(a, b, (s - ww / 2) / L), sy, ey, T, -T / 2, n); s0 = s + ww / 2; });
      wallBox(mat, lerp2(a, b, s0 / L), b, sy, ey, T, -T / 2, n);
      slots.forEach(function(s){ sashWindow(a, b, n, s, sy, ww, F.win, { use: o.use, wallMat: mat, frame: o.frame, lintelMat: o.lintelMat, cols: F.cols, rows: F.rows }); });
      yPrev = ey;
    });
    wallBox(mat, a, b, yPrev, eave, T, -T / 2, n);
    return slots;
  }
  BB.openFacade = openFacade;

  /* a shopfront across a ground floor edge span [s0, s1]: pilasters, plate glass on a stall riser, a recessed door,
     transom, a sign band. tenant: { name, sub, colour, awning } or null for an unsigned front */
  function shopfront(a, b, n, s0, s1, y1, tenant, o){
    o = o || {};
    var L = Math.hypot(b[0] - a[0], b[1] - a[1]), wood = (tenant && tenant.trim) || o.trim || M.trimCream;
    var p0 = lerp2(a, b, s0 / L), p1 = lerp2(a, b, s1 / L), w = s1 - s0, mid = (s0 + s1) / 2;
    var bandY = y1 - 0.95;
    /* sign band and cornice */
    wallBox(wood, p0, p1, bandY, y1, 0.25, 0.1, n);
    wallBox(wood, lerp2(p0, p1, -0.01), lerp2(p0, p1, 1.01), y1 - 0.12, y1 + 0.06, 0.42, 0.17, n);
    /* pilasters: one per ~2.4 m */
    var np = Math.max(2, Math.round(w / 2.4) + 1);
    for (var i = 0; i < np; i++){
      var t = i / (np - 1), q = lerp2(p0, p1, t), q0 = lerp2(q, p1, -0.16 / w), q1 = lerp2(q, p1, 0.16 / w);
      if (i === 0){ q0 = p0; q1 = lerp2(p0, p1, 0.32 / w); }
      if (i === np - 1){ q0 = lerp2(p0, p1, 1 - 0.32 / w); q1 = p1; }
      wallBox(wood, q0, q1, 0, bandY, 0.3, 0.1, n);
      wallBox(wood, q0, q1, 0, 0.18, 0.36, 0.12, n);
    }
    /* door bay: the middle bay (or o.door), recessed 1 m with a transom */
    var doorS = o.door == null ? mid : o.door, dw = 1.3;
    var d0 = lerp2(a, b, (doorS - dw / 2) / L), d1 = lerp2(a, b, (doorS + dw / 2) / L);
    var use = 'shop', tier = tenant ? 0.05 : 0.95;
    /* plate glass either side of the door, on a 0.55 m stall riser */
    [[p0, d0], [d1, p1]].forEach(function(seg){
      var sl = Math.hypot(seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]); if (sl < 0.4) return;
      wallBox(wood, seg[0], seg[1], 0.18, 0.6, 0.18, -0.08, n);
      wallBox(BB.glassTier(use, tier), seg[0], seg[1], 0.6, bandY - 0.45, 0.02, -0.12, n);
      wallBox(wood, seg[0], seg[1], bandY - 0.5, bandY - 0.42, 0.12, -0.1, n);
      wallBox(BB.glassTier(use, tier), seg[0], seg[1], bandY - 0.42, bandY - 0.04, 0.02, -0.12, n);   /* transom lights */
      var nm = Math.max(1, Math.round(sl / 1.2));
      for (var k = 1; k < nm; k++){ var q = lerp2(seg[0], seg[1], k / nm); wallBox(wood, lerp2(q, seg[1], -0.03 / sl), lerp2(q, seg[1], 0.03 / sl), 0.6, bandY - 0.04, 0.06, -0.1, n, GR, { noShadow: true }); }
    });
    /* recess: floor, side returns, the door itself (glazed) */
    wallBox(M.granite, d0, d1, 0, 0.04, 1.05, -0.55, n);
    wallBox(wood, d0, lerp2(d0, d1, 0.06 / dw), 0, bandY, 1.0, -0.55, n);
    wallBox(wood, lerp2(d0, d1, 1 - 0.06 / dw), d1, 0, bandY, 1.0, -0.55, n);
    wallBox(wood, d0, d1, 2.35, bandY, 0.1, -1.0, n);
    wallBox(wood, lerp2(d0, d1, 0.06 / dw), lerp2(d0, d1, 1 - 0.06 / dw), 0, 2.35, 0.08, -1.04, n);
    wallBox(BB.glassTier(use, tier), lerp2(d0, d1, 0.18), lerp2(d0, d1, 0.82), 0.9, 2.2, 0.02, -0.99, n);
    wallBox(BB.glassTier(use, tier), d0, d1, 2.4, bandY - 0.05, 0.02, -1.04, n);
    /* back wall of the shop behind the glass: dark, so the glass reads as depth by day */
    wallBox(M.trimDark, p0, p1, 0, bandY, 0.05, -1.6, n, GR, { noShadow: true });
    if (!tenant) return;
    var cx = (p0[0] + p1[0]) / 2, cz = (p0[1] + p1[1]) / 2;
    BB.signBoard([tenant.name, tenant.sub], cx + n[0] * 0.24, bandY + 0.47, cz + n[1] * 0.24, n[0], n[1], Math.min(w - 0.6, tenant.signW || 5.2), 0.66,
      { bg: tenant.bg || '#1f2b27', fg: tenant.fg || '#e8d6a2', font: tenant.font, addr: tenant.addr, src: tenant.src, inferred: tenant.inferred, hours: tenant.hours, group: GR });
    if (tenant.blade) BB.bladeSign([tenant.name], p1[0] - n[0] * 0, 3.2, p1[1], n[0], n[1], { bg: tenant.bg || '#1f2b27', fg: tenant.fg || '#e8d6a2', font: tenant.font });
    /* goosenecks over the sign band */
    for (var g = 0; g < 2; g++){
      var gp = lerp2(p0, p1, 0.3 + 0.4 * g);
      BB.put(M.blackIron, BB.tubeGeo([V(gp[0] + n[0] * 0.1, y1 + 0.02, gp[1] + n[1] * 0.1), V(gp[0] + n[0] * 0.45, y1 + 0.25, gp[1] + n[1] * 0.45), V(gp[0] + n[0] * 0.75, y1 + 0.12, gp[1] + n[1] * 0.75)], 0.015, 8, 5), null, GR);
      BB.put(M.lampGlow, new THREE.ConeGeometry(0.11, 0.14, 10, 1, true), BB.mat4(gp[0] + n[0] * 0.78, y1 + 0.06, gp[1] + n[1] * 0.78, 0), GR, { noShadow: true });
    }
    /* awning: canvas on iron arms, sloping out 1.3 m */
    if (tenant.awning){
      var aw = M.canvas(tenant.awning), ay = bandY - 0.05, out = 1.3, drop = 0.6;
      var A0 = lerp2(p0, p1, 0.04), A1 = lerp2(p0, p1, 0.96), al = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]);
      var g2 = new THREE.PlaneGeometry(al, Math.hypot(out, drop), 1, 1);
      var ang = Math.atan2(drop, out);
      var m = new THREE.Mesh(g2, aw); m.castShadow = true; m.receiveShadow = true;
      var ry = -Math.atan2(A1[1] - A0[1], A1[0] - A0[0]);
      m.position.set((A0[0] + A1[0]) / 2 + n[0] * out / 2, ay - drop / 2, (A0[1] + A1[1]) / 2 + n[1] * out / 2);
      m.rotation.order = 'YXZ'; m.rotation.y = ry; m.rotation.x = -(Math.PI / 2 - ang);
      m.material.side = THREE.DoubleSide;
      GR.add(m);
      wallBox(aw, lerp2(A0, A1, 0), A1, ay - drop - 0.28, ay - drop, 0.01, out, n);   /* valance */
    }
  }
  BB.shopfront = shopfront;

  /* ============ a historic loft: walls with openings on street edges, slate roof, dormers, chimneys ============ */
  function historicLot(b, o){
    var P = cw(b.p), H = b.h || 18, nE = P.length;
    var mat = o.brick;
    var eave = o.eave || (H - 4.4), floors = o.floors;
    /* pick the main street edge: the longest edge whose outside is street */
    var edges = [];
    for (var i = 0; i < nE; i++){
      var a = P[i], c = P[(i + 1) % nE], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.3) continue;
      var n = [dz / L, -dx / L], mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      var street = L > 2.5 && !inBuilding(mx + n[0] * 2.2, mz + n[1] * 2.2, b) && BB.onLand(mx + n[0] * 2.2, mz + n[1] * 2.2);
      edges.push({ a: a, b: c, n: n, L: L, street: street, mx: mx, mz: mz });
    }
    var rank = o.mainDir ? function(e){ return Math.abs(e.n[0] * o.mainDir[0] + e.n[1] * o.mainDir[1]) > 0.8 ? 1000 + e.L : e.L; } : function(e){ return e.L; };
    var main = edges.filter(function(e){ return e.street; }).sort(function(x, y){ return rank(y) - rank(x); })[0] || edges.slice().sort(function(x, y){ return y.L - x.L; })[0];
    edges.forEach(function(e){
      if (e.street && e.L > 3){
        var bays = Math.max(1, Math.round(e.L / 2.3));
        var fl = floors.map(function(F, k){ return k === 0 ? { y: 0, win: 0 } : F; });
        /* ground floor: shopfront under a lintel beam, then the upper storeys with openings */
        var gTop = floors[1].y;
        wallBox(mat, e.a, e.b, gTop - 0.35, gTop, 0.35, -0.175, e.n);
        var slots = openFacadeFrom(e, mat, eave, bays, floors.slice(1), gTop, o);
        var ten = (o.tenants || {})[e === main ? 'main' : (e.n[1] > 0.5 ? 'south' : e.n[0] > 0.5 ? 'east' : e.n[0] < -0.5 ? 'west' : 'north')];
        if (e === main && o.tenantMain !== undefined) ten = o.tenantMain;
        shopfront(e.a, e.b, e.n, 0.05, e.L - 0.05, gTop - 0.35, ten || null, { trim: ten && ten.trim || o.trim });
        /* cornice along the eave */
        wallBox(o.corniceMat || M.trimCream, e.a, e.b, eave - 0.55, eave - 0.1, 0.32, 0.12, e.n);
        wallBox(o.corniceMat || M.trimCream, lerp2(e.a, e.b, -0.01), lerp2(e.a, e.b, 1.01), eave - 0.12, eave + 0.06, 0.55, 0.22, e.n);
        e.slots = slots;
        (BB.frontages = BB.frontages || []).push({ a: e.a, b: e.b, n: e.n, L: e.L, id: b.id, main: e === main, tenant: ten ? ten.name : null });
      } else {
        wallBox(mat, e.a, e.b, 0, eave, 0.35, -0.175, e.n);
      }
    });
    /* downspouts: black iron leaders at both ends of every street face, eave to a cast shoe at the kerb */
    edges.forEach(function(e){
      if (!e.street || e.L < 3) return;
      [0.12, e.L - 0.12].forEach(function(sv){
        var q = lerp2(e.a, e.b, sv / e.L), x = q[0] + e.n[0] * 0.12, z = q[1] + e.n[1] * 0.12;
        BB.put(M.blackIron, new THREE.CylinderGeometry(0.055, 0.055, eave - 0.6, 8), BB.mat4(x, (eave + 0.6) / 2, z, 0), GR);
        BB.put(M.blackIron, new THREE.CylinderGeometry(0.09, 0.07, 0.5, 8), BB.mat4(x, 0.35, z, 0), GR);
        BB.put(M.blackIron, BB.boxGeo(0.22, 0.28, 0.22), BB.mat4(x, eave - 0.25, z, 0), GR);
      });
    });
    if (o.mansard) return mansardRoof(P, edges, main, eave, b, o, mat);
    /* roof: a slate gable pitched to the main street, ridge parallel to it at the middle of the lot depth */
    var m = main, ux = (m.b[0] - m.a[0]) / m.L, uz = (m.b[1] - m.a[1]) / m.L, inx = -m.n[0], inz = -m.n[1];
    var dmin = 0, dmax = 0, smin = 1e9, smax = -1e9;
    P.forEach(function(p){ var rx = p[0] - m.a[0], rz = p[1] - m.a[1]; var s = rx * ux + rz * uz, d = rx * inx + rz * inz; smin = Math.min(smin, s); smax = Math.max(smax, s); dmax = Math.max(dmax, d); dmin = Math.min(dmin, d); });
    /* the ridge sits a common distance behind the street face (o.ridgeD), so neighbouring lots of different depth share one
       ridge line instead of exposing a sawtooth of gable ends (audit fix 3); anything deeper is a flat tar roof at the eave */
    var depth = dmax - dmin, ridgeY = Math.max(eave + 2.2, H), rise = ridgeY - eave, half = o.ridgeD ? Math.min(o.ridgeD, depth / 2) : depth / 2, slopeL = Math.hypot(half, rise);
    var ang = Math.atan2(rise, half);
    var Lr = smax - smin;
    function onLot(s, d){ return [m.a[0] + ux * s + inx * d, m.a[1] + uz * s + inz * d]; }
    var mid = onLot((smin + smax) / 2, dmin + half);
    var ry = -Math.atan2(uz, ux);
    [1, -1].forEach(function(sd){
      var c = onLot((smin + smax) / 2, dmin + half - sd * half / 2);
      var g = BB.boxGeo(Lr + 0.3, 0.12, slopeL + 0.35);
      var mm = new THREE.Matrix4().compose(V(c[0], eave + rise / 2, c[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(-sd * ang, ry, 0, 'YXZ')), V(1, 1, 1));
      BB.put(M.slate, g, mm, GR);
    });
    /* gable end infill above the eave on both ends (brick triangles) */
    [smin, smax].forEach(function(s){
      var A = onLot(s, dmin), B = onLot(s, dmin + 2 * half), C = onLot(s, dmin + half);
      var pos = [A[0], eave, A[1], B[0], eave, B[1], C[0], ridgeY, C[1]];
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.concat([B[0], eave, B[1], A[0], eave, A[1], C[0], ridgeY, C[1]]), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, eave, 2 * half, eave, half, ridgeY, 2 * half, eave, 0, eave, half, ridgeY], 2));
      g.computeVertexNormals(); BB.put(mat, g, null, GR);
    });
    if (depth - 2 * half > 0.3){
      var F = [onLot(smin, dmin + 2 * half), onLot(smax, dmin + 2 * half), onLot(smax, dmax), onLot(smin, dmax)];
      BB.put(M.leadRoof, BB.capGeo(F, eave + 0.03), null, GR);
    }
    /* ridge cap */
    BB.put(M.blackIron, BB.boxGeo(Lr + 0.3, 0.1, 0.22), BB.mat4(mid[0], ridgeY + 0.02, mid[1], ry), GR);
    /* chimneys on the party walls: tall brick stacks with a corbelled cap and clay pots */
    /* audit fix 3: the 2010 photograph shows tall, wide party wall stacks standing on the street slope, read from the
       pavement. Each stack is 0.8 m thick (along the street) and 2.6 m deep, centred a third of the way up the front
       slope, rising 3.4 to 4.4 m above the ridge, with a corbelled band, a stone cap and four clay pots. */
    [smin + 0.45, smax - 0.45].forEach(function(s, k){
      if (o.chimneys === 0 && k) return;
      var dC = dmin + half * 0.62, c = onLot(s, dC), hh = ridgeY + 3.4 + BB.hash(s, b.id % 97) * 1.0;
      var base = eave + rise * (dC - dmin) / half - 0.4;
      BB.put(mat, BB.boxGeo(0.8, hh - base, 2.6), BB.mat4(c[0], (hh + base) / 2, c[1], ry), GR);
      BB.put(mat, BB.boxGeo(0.98, 0.3, 2.78), BB.mat4(c[0], hh - 0.55, c[1], ry), GR);
      BB.put(mat, BB.boxGeo(0.92, 0.12, 2.72), BB.mat4(c[0], hh - 0.95, c[1], ry), GR);
      BB.put(M.lintel, BB.boxGeo(1.0, 0.12, 2.8), BB.mat4(c[0], hh - 0.12, c[1], ry), GR);
      /* lead flashing where the stack meets the slate */
      BB.put(M.leadRoof, BB.boxGeo(1.0, 0.18, 2.8), BB.mat4(c[0], base + 0.45, c[1], ry), GR);
      [-0.9, -0.3, 0.3, 0.9].forEach(function(dd, j){ var pp = onLot(s, dC + dd), ph = 0.45 + BB.hash(j + s, b.id % 13) * 0.35; BB.put(M.clayPot, new THREE.CylinderGeometry(0.12, 0.16, ph, 10), BB.mat4(pp[0], hh + ph / 2, pp[1], 0), GR); });
    });
    /* dormers on the street slope, over every other bay */
    if (o.dormers === true && m.slots){
      m.slots.forEach(function(s, k){
        if (k % 2 && m.slots.length > 2) return;
        var dd = 1.3, cy = eave + rise * (dd / half), c = onLot(s + smin * 0, dd), base = onLot(s, 0.2);
        var dw = 1.3, dh = 1.6;
        var fr = onLot(s, 0.55);
        var g = BB.boxGeo(dw, dh, 1.6);
        BB.put(M.trimCream, g, BB.mat4(onLot(s, 1.25)[0], eave + 0.25 + dh / 2, onLot(s, 1.25)[1], ry), GR);
        var fa = onLot(s - dw / 2 + 0.12, 0.44), fb = onLot(s + dw / 2 - 0.12, 0.44);
        wallBox(BB.glassTier(o.use || 'office', BB.hash(s, k + 3)), fa, fb, eave + 0.45, eave + 0.25 + dh - 0.15, 0.02, 0, [m.n[0], m.n[1]]);
        wallBox(M.sash, fa, fb, eave + 0.25 + dh / 2 - 0.03, eave + 0.25 + dh / 2 + 0.03, 0.05, 0.01, [m.n[0], m.n[1]]);
        /* little gable roof */
        [1, -1].forEach(function(sd){
          var rc = onLot(s + sd * dw / 4, 1.1);
          var gg = BB.boxGeo(dw * 0.62, 0.08, 2.0), mm = new THREE.Matrix4().compose(V(rc[0], eave + 0.25 + dh + 0.32, rc[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, -sd * 0.6, 'YZX')), V(1, 1, 1));
          BB.put(M.slate, gg, mm, GR);
        });
      });
    }
    /* roof hatches and small skylights on the street slope: what the photograph shows instead of dormers */
    if (o.dormers !== true){
      var nh = Math.max(1, Math.round(Lr / 9));
      for (var hk = 0; hk < nh; hk++){
        var hs = smin + Lr * (hk + 0.5) / nh + (BB.hash(b.id % 991, hk) - 0.5) * 2, hd = half * 0.45;
        var hc = onLot(hs, hd), hy = eave + rise * (hd / half);
        var hm = new THREE.Matrix4().compose(V(hc[0], hy + 0.12, hc[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang, ry, 0, 'YXZ')), V(1, 1, 1));
        BB.put(M.blackIron, BB.boxGeo(1.0, 0.22, 1.2), hm, GR);
        var hm2 = new THREE.Matrix4().compose(V(hc[0], hy + 0.24, hc[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang, ry, 0, 'YXZ')), V(1, 1, 1));
        BB.put(M.glass, BB.boxGeo(0.86, 0.04, 1.06), hm2, GR);
      }
    }
    return { main: main, eave: eave, ridge: ridgeY };
  }

  /* inset a polygon by d (m): offset every edge inward and intersect neighbours */
  function insetPoly(P, d){
    var n = P.length, L = [], out = [];
    for (var i = 0; i < n; i++){
      var a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      var nx = -dz / l, nz = dx / l;   /* outward for the Row's winding is (dz,-dx); inward is its negative */
      L.push({ p: [a[0] + nx * d, a[1] + nz * d], v: [dx / l, dz / l] });
    }
    for (var j = 0; j < n; j++){
      var A = L[(j + n - 1) % n], B = L[j], den = A.v[0] * B.v[1] - A.v[1] * B.v[0];
      if (Math.abs(den) < 1e-4){ out.push(B.p); continue; }
      var t = ((B.p[0] - A.p[0]) * B.v[1] - (B.p[1] - A.p[1]) * B.v[0]) / den;
      out.push([A.p[0] + A.v[0] * t, A.p[1] + A.v[1] * t]);
    }
    return out;
  }
  /* the mansard at the South Street end of the Row (the 1868 hotel storey): a steep slate face on every side,
     a dormer per bay on the street faces, a low leaded top, chimneys through it */
  function mansardRoof(P, edges, main, eave, b, o, mat){
    var MH = 3.5, Q = insetPoly(P, 1.05), top = eave + MH, n = P.length, pos = [], uv = [];
    for (var i = 0; i < n; i++){
      var a = P[i], c = P[(i + 1) % n], qa = Q[i], qc = Q[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]), sl = Math.hypot(1.05, MH);
      var v = [[a[0], eave, a[1], 0, 0], [c[0], eave, c[1], L, 0], [qc[0], top, qc[1], L, sl], [qa[0], top, qa[1], 0, sl]];
      [0, 1, 2, 0, 2, 3].forEach(function(k){ pos.push(v[k][0], v[k][1], v[k][2]); uv.push(v[k][3], v[k][4]); });
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    var sm = M.slate.clone(); sm.side = THREE.DoubleSide;
    BB.put(sm, g, null, GR);
    BB.put(M.blackIron, BB.capGeo(Q, top + 0.02), null, GR);
    /* a moulded curb where the steep face meets the top */
    for (var k = 0; k < n; k++) wallBox(M.trimCream, Q[k], Q[(k + 1) % n], top - 0.12, top + 0.08, 0.3, 0.05, (function(){ var a = Q[k], c = Q[(k + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l]; })());
    /* dormers: one per bay on the street faces, segmental heads, sitting on the slope */
    edges.forEach(function(e){
      if (!e.street || !e.slots) return;
      var ry = -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
      e.slots.forEach(function(sv){
        var q = lerp2(e.a, e.b, sv / e.L), cx = q[0] - e.n[0] * 0.35, cz = q[1] - e.n[1] * 0.35;
        BB.put(M.trimCream, BB.boxGeo(1.25, 2.3, 0.9), BB.mat4(cx, eave + 0.2 + 1.15, cz, ry), GR);
        BB.put(M.trimCream, new THREE.CylinderGeometry(0.66, 0.66, 0.95, 16, 1, false, 0, Math.PI), BB.mat4(cx, eave + 2.45, cz, ry, 0, Math.PI / 2), GR);
        var fa = lerp2(e.a, e.b, (sv - 0.42) / e.L), fb = lerp2(e.a, e.b, (sv + 0.42) / e.L);
        wallBox(BB.glassTier('home', BB.hash(sv, b.id % 31)), fa, fb, eave + 0.55, eave + 2.25, 0.02, 0.12, e.n);
        wallBox(M.sash, fa, fb, eave + 1.38, eave + 1.44, 0.05, 0.13, e.n);
        wallBox(M.slate, lerp2(e.a, e.b, (sv - 0.7) / e.L), lerp2(e.a, e.b, (sv + 0.7) / e.L), eave + 2.95, eave + 3.05, 1.1, -0.3, e.n);
      });
    });
    /* chimneys through the top, tall and slender as in the photograph */
    var cx0 = 0, cz0 = 0; Q.forEach(function(q){ cx0 += q[0] / n; cz0 += q[1] / n; });
    [[-1.6, 0], [1.6, 0]].forEach(function(o2, k){
      var x = cx0 + o2[0] * (k ? 1 : -1) * 0.8, z = cz0 + o2[0] * 0.6, hh = top + 2.6;
      BB.put(mat, BB.boxGeo(0.7, hh - eave, 1.2), BB.mat4(x, (hh + eave) / 2, z, 0), GR);
      BB.put(M.lintel, BB.boxGeo(0.9, 0.12, 1.4), BB.mat4(x, hh, z, 0), GR);
    });
    /* iron balconies stacked up the Fulton face: platforms, railings and drop ladders in black iron */
    if (o.balconies){
      var e = main, ry2 = -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]), w = Math.min(5.2, e.L * 0.6), sv0 = e.L * 0.5;
      [4.3, 7.7, 11.0].forEach(function(fy, fi){
        var q = lerp2(e.a, e.b, sv0 / e.L), x = q[0] + e.n[0] * 0.55, z = q[1] + e.n[1] * 0.55;
        BB.put(M.blackIron, BB.boxGeo(w, 0.05, 1.0), BB.mat4(x, fy, z, ry2), GR);
        BB.put(M.blackIron, BB.boxGeo(w, 0.04, 0.04), BB.mat4(x + e.n[0] * 0.48, fy + 1.0, z + e.n[1] * 0.48, ry2), GR);
        for (var bi = 0; bi <= Math.round(w / 0.12); bi++){
          var qq = lerp2(e.a, e.b, (sv0 - w / 2 + bi * 0.12) / e.L);
          BB.put(M.blackIron, BB.boxGeo(0.016, 1.0, 0.016), BB.mat4(qq[0] + e.n[0] * 1.03, fy + 0.5, qq[1] + e.n[1] * 1.03, ry2), GR, { noShadow: bi % 3 !== 0 });
        }
        [-1, 1].forEach(function(sd){ var qs = lerp2(e.a, e.b, (sv0 + sd * w / 2) / e.L); BB.put(M.blackIron, BB.boxGeo(0.04, 1.0, 1.0), BB.mat4(qs[0] + e.n[0] * 0.55, fy + 0.5, qs[1] + e.n[1] * 0.55, ry2), GR); });
        if (fi < 2){
          var la = lerp2(e.a, e.b, (sv0 - w / 2 + 0.5) / e.L), lb = lerp2(e.a, e.b, (sv0 + w / 2 - 1.2) / e.L), d = (fi % 2) ? [lb, la] : [la, lb];
          BB.put(M.blackIron, BB.lineTube ? BB.tubeGeo([V(d[0][0] + e.n[0] * 0.8, fy + 0.05, d[0][1] + e.n[1] * 0.8), V(d[1][0] + e.n[0] * 0.8, fy + 3.35, d[1][1] + e.n[1] * 0.8)], 0.03, 2, 5) : BB.boxGeo(0.1, 0.1, 0.1), null, GR);
          BB.put(M.blackIron, BB.tubeGeo([V(d[0][0] + e.n[0] * 0.35, fy + 0.05, d[0][1] + e.n[1] * 0.35), V(d[1][0] + e.n[0] * 0.35, fy + 3.35, d[1][1] + e.n[1] * 0.35)], 0.03, 2, 5), null, GR);
        }
      });
    }
    return { main: main, eave: eave, ridge: top };
  }
  function openFacadeFrom(e, mat, eave, bays, floors, gTop, o){
    var sp = e.L / bays, slots = [];
    for (var i = 0; i < bays; i++) slots.push(sp * (i + 0.5));
    var yPrev = gTop, ww = o.ww || 1.0, T = 0.35;
    floors.forEach(function(F){
      var sy = F.y + (F.sill || 0.8), ey = sy + F.win;
      wallBox(mat, e.a, e.b, yPrev, sy, T, -T / 2, e.n);
      var s0 = 0;
      slots.forEach(function(s){ wallBox(mat, lerp2(e.a, e.b, s0 / e.L), lerp2(e.a, e.b, (s - ww / 2) / e.L), sy, ey, T, -T / 2, e.n); s0 = s + ww / 2; });
      wallBox(mat, lerp2(e.a, e.b, s0 / e.L), e.b, sy, ey, T, -T / 2, e.n);
      slots.forEach(function(s){ sashWindow(e.a, e.b, e.n, s, sy, ww, F.win, { use: o.use, frame: o.frame, lintelMat: o.lintelMat }); });
      yPrev = ey;
    });
    wallBox(mat, e.a, e.b, yPrev, eave, T, -T / 2, e.n);
    return slots;
  }

  /* ============ Schermerhorn Row ============ */
  /* tenants: handoff section 5, Schermerhorn Row and Fulton, Front, Water Streets, OPEN (verified live 11 Dec 2026) */
  var T = {
    mcnally:  { name: 'McNALLY JACKSON', sub: '', addr: '4 Fulton Street', bg: '#20262b', fg: '#efe6cf', awning: 0x2a3440, src: 'handoff s5' },
    funny:    { name: 'FUNNY FACE', sub: '', addr: '6 Fulton Street', bg: '#f1e9dc', fg: '#2a2422', font: 'Archivo, "Helvetica Neue", Helvetica, sans-serif', src: 'handoff s5' },
    museum:   { name: 'SOUTH STREET SEAPORT MUSEUM', sub: '', addr: '12 Fulton Street', bg: '#1b2630', fg: '#e9e1cf', awning: 0x6a1c1c, src: 'handoff s5', signW: 7.5 },
    mure:     { name: 'MURE + GRAND', sub: '', addr: '16 Fulton Street', bg: '#2a2a2a', fg: '#f0ece4', font: 'Archivo, "Helvetica Neue", Helvetica, sans-serif', src: 'handoff s5', inferred: 'OSM has no lot numbered 16 Fulton; placed on the next unnumbered Fulton frontage toward Front Street' },
    stall:    { name: 'FULTON STALL MARKET', sub: '', addr: '91 South Street', bg: '#24352a', fg: '#efe3c2', awning: 0x2f4a33, src: 'handoff s5' },
    cork:     { name: 'CORK', sub: '', addr: '193 Front Street', bg: '#3a2420', fg: '#efe2c8', src: 'handoff s5' }
  };
  /* the Row reads as one run of soft salmon brick in the photographs; lots differ only slightly in tone */
  var bricks = [0xffffff, 0xf4e8e2, 0xfff2ea, 0xeee2da, 0xf8ece4, 0xffe9df, 0xf2e6e0, 0xfbefe6, 0xeadcd4, 0xfff4ee, 0xf6e6dc, 0xefe5df, 0xfdeee6].map(function(t, i){ return i === 4 ? M.brickB(0xf0d8cc) : M.brickRow(t); });
  /* storefront paint from the photograph: mostly cream, one deep green, one oxblood, one black */
  var SHOP_PAINT = [M.trimCream, M.trimCream, M.paint(0x24392e, 0.55), M.trimDark, M.trimCream, M.paint(0x4a1c1a, 0.55), M.trimCream, M.trimCream];
  var ROW = [
    [278084881, T.stall], [278084883, null], [278084872, T.mcnally], [278084875, T.funny], [278084879, null], [278084761, T.museum],
    [278084906, T.mure], [278084793, null], [278084791, T.cork], [278084789, null], [278084785, null],
    [278084778, null], [278084781, null], [278084783, null], [278084917, null]
  ];
  BB.rowLots = [];
  var floors4 = [{ y: 0 }, { y: 4.3, win: 1.75 }, { y: 7.7, win: 1.7 }, { y: 11.0, win: 1.6 }];
  ROW.forEach(function(r, i){
    var b = BB.osmById[r[0]]; if (!b) return;
    var H = b.h || 18.5;
    var southEnd = r[0] === 278084917 || r[0] === 278084881 || r[0] === 278084883;
    var res = historicLot(b, { brick: bricks[i % bricks.length], eave: southEnd ? Math.min(H - 3.6, 14.6) : Math.min(H - 3.6, 14.6), floors: floors4, tenantMain: r[1], use: 'office',
      trim: SHOP_PAINT[i % SHOP_PAINT.length], mansard: r[0] === 278084917, balconies: r[0] === 278084917, dormers: southEnd && r[0] !== 278084917, mainDir: BB.fultonN, ridgeD: 7.2 });
    BB.rowLots.push({ id: r[0], addr: b.a || 'Schermerhorn Row (unnumbered in OSM)', h: H, eave: res.eave, ridge: res.ridge, tenant: r[1] && r[1].name });
  });
  /* the interior lot (OSM 278084888, 12.5 m): a lower back building, roof only seen from above */
  var ib = BB.osmById[278084888]; if (ib) BB.put(M.brickB(0x9a7866), BB.prismGeo(ib.p, 0, ib.h || 12.5, true), null, GR);
  var ib2 = BB.osmById[278084899]; if (ib2) historicLot(ib2, { brick: bricks[5], eave: (ib2.h || 19) - 4.2, floors: floors4, use: 'office' });

  /* ============ Fulton Market Building, 11 Fulton Street (1983): 3 storeys, brick clad, corrugated metal canopy, metal gabled roof ============ */
  (function(){
    var b = BB.osmById[278084740]; if (!b) return;
    var P = cw(b.p), brick = M.brickD(0xe6d2c6), eave = 14.4, ridge = b.h || 21.3;
    var tenants = {
      fulton: { name: 'THE CINEMAS', sub: '', addr: '11 Fulton Street', bg: '#141414', fg: '#f2e7cf', font: 'Archivo, "Helvetica Neue", Helvetica, sans-serif', src: 'handoff s5', signW: 7 },
      south:  { name: 'LAWN CLUB', sub: '', addr: '1 Fulton Street', bg: '#1f3326', fg: '#f1ead6', src: 'handoff s5', inferred: 'OSM maps the whole block as 11 Fulton; 1 Fulton placed on the South Street front, the low numbered end', awning: 0x24402c }
    };
    var mainEdges = [];
    for (var i = 0; i < P.length; i++){
      var a = P[i], c = P[(i + 1) % P.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < 1) continue;
      var n = [dz / L, -dx / L];
      var facing = Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] < 0 ? 'fulton' : 'beekman') : (n[1] > 0 ? 'south' : 'front');
      var floors = [{ y: 5.0, win: 2.6, sill: 0.9 }, { y: 9.6, win: 2.4, sill: 0.9 }];
      wallBox(brick, a, c, 4.6, 5.0, 0.4, -0.2, n);
      var bays = Math.max(2, Math.round(L / 4.2)), sp = L / bays;
      openFacadeFrom({ a: a, b: c, n: n, L: L }, brick, eave, bays, floors, 5.0, { ww: 2.2, use: 'office', frame: M.trimDark, lintelMat: M.granite });
      /* ground floor: shopfronts per bay pair */
      var ten = tenants[facing];
      for (var s = 0; s < bays; s += 2){
        var s0 = s * sp + 0.2, s1 = Math.min(L, (s + 2) * sp) - 0.2;
        shopfront(a, c, n, s0, s1, 4.6, s === 0 ? ten : null, { trim: M.trimDark, door: (s0 + s1) / 2 });
      }
      /* the corrugated metal canopy at the first floor line, on iron brackets */
      var cg = BB.boxGeo(L, 0.08, 2.6), ry = -Math.atan2(dz, dx), mx = (a[0] + c[0]) / 2 + n[0] * 1.3, mz = (a[1] + c[1]) / 2 + n[1] * 1.3;
      BB.put(M.tin, cg, BB.mat4(mx, 4.85, mz, ry, 0.12 * (n[1] > 0 ? 1 : 1)), GR);
      /* tie rods hang the canopy from the brick above it, so nothing crosses the sign band below (audit: rods cut THE CINEMAS) */
      for (var k = 0; k <= bays; k++){ var q = lerp2(a, c, k / bays); BB.put(M.blackIron, BB.lineTube(V(q[0] + n[0] * 0.05, 6.3, q[1] + n[1] * 0.05), V(q[0] + n[0] * 2.45, 4.92, q[1] + n[1] * 2.45), 0.035, 6), null, GR); }
      wallBox(M.trimDark, a, c, eave - 0.5, eave + 0.1, 0.5, 0.15, n);
      mainEdges.push({ a: a, c: c, n: n, L: L, facing: facing });
    }
    /* metal gabled roof: three gables running inland from South Street (ridge along z) */
    var xs = P.map(function(p){ return p[0]; }), zs = P.map(function(p){ return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), z0 = Math.min.apply(null, zs), z1 = Math.max.apply(null, zs);
    var roofM = BB.pbr('corrugated_iron', { tint: 0xa8b4b0, env: 0.9 });
    var ng = 4, gw = (x1 - x0) / ng, rise = Math.min(3.4, ridge - eave);
    for (var gi = 0; gi < ng; gi++){
      var cx = x0 + gw * (gi + 0.5), half = gw / 2, sl = Math.hypot(half, rise), ang = Math.atan2(rise, half);   /* rise capped: the gables are low market sheds, OSM's 21.3 m includes the skylights */
      [1, -1].forEach(function(sd){
        var g = BB.boxGeo(sl + 0.2, 0.1, z1 - z0 + 0.6);
        g.rotateZ(sd * ang);
        BB.put(roofM, g, BB.mat4(cx - sd * half / 2, eave + rise / 2, (z0 + z1) / 2, 0), GR);
      });
      [z0, z1].forEach(function(zz){
        var top = eave + rise, pos = [cx - half, eave, zz, cx + half, eave, zz, cx, top, zz];
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.concat([cx + half, eave, zz, cx - half, eave, zz, cx, top, zz]), 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, gw, 0, half, rise, gw, 0, 0, 0, half, rise], 2)); g.computeVertexNormals();
        BB.put(roofM, g, null, GR);
      });
      /* ridge cap and a glazed ridge skylight down each gable */
      BB.put(M.trimDark, BB.boxGeo(0.5, 0.18, z1 - z0 + 0.7), BB.mat4(cx, eave + rise + 0.05, (z0 + z1) / 2, 0), GR);
      BB.put(M.glass, BB.boxGeo(1.6, 0.5, z1 - z0 - 6), BB.mat4(cx, eave + rise + 0.25, (z0 + z1) / 2, 0), GR);
    }
    /* gutters along every valley */
    for (gi = 0; gi <= ng; gi++) BB.put(M.trimDark, BB.boxGeo(0.35, 0.25, z1 - z0 + 0.6), BB.mat4(x0 + gw * gi, eave + 0.1, (z0 + z1) / 2, 0), GR);
    BB.put(M.concrete, BB.capGeo(P, eave), null, GR);
    /* The Tuck Room, 3rd floor: a small plaque by the Fulton Street entrance (no shop sign: it is upstairs) */
    var fe = mainEdges.filter(function(e){ return e.facing === 'fulton'; })[0];
    if (fe){
      var q = lerp2(fe.a, fe.c, 0.62);
      BB.signBoard(['THE TUCK ROOM', '3rd floor'], q[0], 2.0, q[1], fe.n[0], fe.n[1], 1.1, 0.5, { bg: '#1a1a1a', fg: '#efe9dc', addr: '11 Fulton Street, 3rd floor', src: 'handoff s5', lit: 0.5 });
    }
    BB.fmb = { eave: eave, ridge: ridge };
  })();

  /* ============ 211 Water (Bowne & Co., Stationers) and 213 Water (A.A. Thomson and Co., 1868, Maritime City) ============ */
  function waterLot(id, o){
    var b = BB.osmById[id]; if (!b) return;
    var P = cw(b.p), H = b.h || 18;
    for (var i = 0; i < P.length; i++){
      var a = P[i], c = P[(i + 1) % P.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.3) continue;
      var n = [dz / L, -dx / L], mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      var street = L > 3 && !inBuilding(mx + n[0] * 2.2, mz + n[1] * 2.2, b);
      if (!street){ wallBox(o.wall, a, c, 0, H, 0.35, -0.175, n); continue; }
      var gTop = 4.4, bays = Math.max(2, Math.round(L / 2.6));
      wallBox(o.wall, a, c, gTop - 0.4, gTop, 0.4, -0.2, n);
      var fl = []; for (var y = gTop; y < H - 3.6; y += 3.4) fl.push({ y: y, win: 2.0, sill: 0.7 });
      openFacadeFrom({ a: a, b: c, n: n, L: L }, o.wall, H, bays, fl, gTop, { use: 'office', frame: o.frame || M.sashDark, lintelMat: o.lintel || M.lintel, ww: o.ww || 1.1 });
      shopfront(a, c, n, 0.1, L - 0.1, gTop - 0.4, o.tenant, { trim: o.trim });
      /* Italianate cornice on brackets */
      wallBox(o.cornice || M.trimCream, lerp2(a, c, -0.01), lerp2(a, c, 1.01), H - 0.9, H - 0.6, 0.45, 0.2, n);
      wallBox(o.cornice || M.trimCream, lerp2(a, c, -0.02), lerp2(a, c, 1.02), H - 0.6, H - 0.35, 0.85, 0.4, n);
      for (var k = 0; k <= bays; k++){ var q = lerp2(a, c, k / bays); BB.put(o.cornice || M.trimCream, BB.boxGeo(0.22, 0.6, 0.6), BB.mat4(q[0] + n[0] * 0.3, H - 1.2, q[1] + n[1] * 0.3, -Math.atan2(dz, dx)), GR); }
      if (o.cast){
        /* cast iron front: piers between every bay and a band at each floor line */
        for (var k2 = 0; k2 <= bays; k2++){ var q2 = lerp2(a, c, Math.min(1, Math.max(0, k2 / bays))); var q3 = lerp2(a, c, Math.min(1, Math.max(0, k2 / bays + 0.25 / L))); wallBox(M.castIron, lerp2(a, c, Math.max(0, k2 / bays - 0.25 / L)), q3, gTop, H - 0.9, 0.12, 0.05, n); }
        fl.forEach(function(F){ wallBox(M.castIron, a, c, F.y - 0.1, F.y + 0.12, 0.16, 0.06, n); });
      }
      if (o.banner){ var bq = lerp2(a, c, 0.85); BB.bladeSign(o.banner, bq[0], 7.5, bq[1], n[0], n[1], { w: 1.0, h: 2.6, bg: '#7a1d1d', fg: '#f3ead6', font: 'Archivo, "Helvetica Neue", Helvetica, sans-serif', addr: o.tenant && o.tenant.addr, src: 'handoff s5' }); }
    }
    BB.put(M.concrete, BB.capGeo(P, H), null, GR);
  }
  waterLot(278084814, { wall: M.brickB(0xe0c8bc), tenant: { name: 'BOWNE & CO.', sub: '', addr: '211 Water Street', bg: '#2b2118', fg: '#e8d5a6', src: 'handoff s5', signW: 5.6 }, trim: M.trimDark, ww: 1.05 });
  waterLot(278084818, { wall: BB.pbr('granite_tile_03', { metal: 0, tint: 0xd8cebe, scale: 1.0 }), cast: true, cornice: M.castIron, frame: M.sash, ww: 1.3,
    tenant: { name: 'MARITIME CITY', sub: '', addr: '213 Water Street', bg: '#1b2630', fg: '#ece2cc', src: 'handoff s5', signW: 6 },
    trim: M.castIron, banner: ['MARITIME', 'CITY'] });
  /* ============ the other section 5 tenants whose address matches an OSM lot: a sign over the ground floor on the face
     toward the named street. Addresses with no OSM lot (19 Fulton, 192 Front, 222 Front, 214 Front, 119 and 24 Peck Slip)
     are not placed: they stay in the directory. ============ */
  var OTHER = [
    ['203 Front Street', "SADIE'S BAKERY", 'Front Street'], ['224 Front Street', 'VAN LEEUWEN', 'Front Street'], ['252 Front Street', 'THE LITTLE SHOP', 'Front Street'],
    ['259 Front Street', 'COWGIRL SEAHORSE', 'Front Street'], ['146 Beekman Street', 'FRESH SALT', 'Beekman Street'], ['70 South Street', 'INDUSTRY KITCHEN', 'South Street'],
    ['106 South Street', 'KINSHIP', 'South Street'], ['261 Water Street', 'MARK JOSEPH', 'Water Street'], ['170 John Street', 'OLD MATES', 'John Street']
  ];
  var PAL = [['#1d2622', '#ecdfbf'], ['#f0ebe0', '#24302c'], ['#2c1f1a', '#f0e2c6'], ['#14202c', '#e8e0cc'], ['#30302c', '#f2ede2']];
  BB.placedTenants = [];
  OTHER.forEach(function(o, k){
    var b = D.buildings.filter(function(x){ return x.a === o[0]; })[0]; if (!b) return;
    var P = cw(b.p), best = null;
    var rs = BB.roads.filter(function(R){ return R.r.n === o[2]; });
    for (var i = 0; i < P.length; i++){
      var a = P[i], c = P[(i + 1) % P.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < 3) continue;
      var n = [dz / L, -dx / L], mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      if (inBuilding(mx + n[0] * 2, mz + n[1] * 2, b)) continue;
      var d = 1e9;
      rs.forEach(function(R){ R.r.p.forEach(function(q){ d = Math.min(d, Math.hypot(q[0] - mx, q[1] - mz)); }); });
      if (!best || d < best.d) best = { d: d, a: a, c: c, n: n, L: L, mx: mx, mz: mz };
    }
    if (!best) return;
    var pal = PAL[k % PAL.length], h = b.h || 0;
    if (h < 2.5){
      /* Industry Kitchen: OSM gives no height; a single storey pavilion is drawn so the sign has a wall */
      BB.put(M.trimDark, BB.prismGeo(b.p, 0, 4.2, true), null, GR);
      BB.put(BB.glassTier('shop', 0.05), BB.prismGeo(b.p.map(function(p){ return p; }), 0.3, 3.4, false), BB.mat4(0, 0, 0, 0, 0, 0, 1, 1, 1), GR);
    }
    var w = Math.min(best.L - 1, Math.max(3.2, o[1].length * 0.36));
    BB.signBoard([o[1], ''], best.mx, 3.9, best.mz, best.n[0], best.n[1], w, 0.62, { bg: pal[0], fg: pal[1], addr: o[0], src: 'handoff s5', group: GR, inferred: 'position on the frontage estimated', flagged: /Mark Joseph/i.test(o[1]) });
    BB.placedTenants.push(o[1]);
  });
  /* the subs on these two are descriptions from the handoff, not slogans painted on the real buildings: keep them factual */
})();
