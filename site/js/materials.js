/* materials.js: every surface material, by name, on BB.MAT.
   OWNER: MATERIALS agent. Geometry only references BB.MAT.<name>; never add geometry here.
   Water material lives in lighting.js (reflections and haze belong to the light pass).

   How it works
   - All textures are procedural canvases built once at load (no image files).
     Colour maps use SRGBColorSpace, data maps (normal, roughness) stay linear.
   - Textured materials are WORLD MAPPED in the shader: the fragment shader picks the
     dominant world axis of the surface normal and projects world metres onto the map
     (box mapping). So stone courses, planks, lane lines and windows keep true scale on
     any mesh the geometry pass builds, whatever its UVs. BB.worldUV is kept for
     compatibility but is no longer required for correct stone scale.
   - Weathering (base grime, waterline, rain streaks, macro mottle) is added in the shader
     from world height, so it follows whatever tower shape geometry builds.
   - Round 2: stone is a 20 x 10 m rock faced ashlar tile whose albedo alpha carries a block id; the
     shader tones every block per tile repeat and slides each 10 m band sideways, so no grid shows.
     Skyline facades are procedural in the shader (no textures), per building style.
   - Texture budget: stone 2048x1024 albedo + normal + 1024x512 rough; trim 1024x512 x3; road 512x256 x3;
     wood 512 x3; cable 256 normal. ~40 MB with mips. */
(function(){
  "use strict";
  var BB = window.BB;

  /* one draw from BB.rand seeds a local generator: deterministic, and geometry.js always sees
     the shared BB.rand stream advanced by exactly one call whatever this file does */
  var _s = Math.floor(BB.rand() * 4294967295) >>> 0;
  function R(){ _s = (_s + 0x6D2B79F5) >>> 0; var t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

  var maxAniso = 8;
  try { maxAniso = Math.min(8, BB.renderer.capabilities.getMaxAnisotropy()); } catch(e) {}

  /* ============ helpers: tileable noise, canvas to texture, height to normal ============ */
  function ihash(x, y, s){ var h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  /* periodic value noise: x,y in lattice units, period px,py lattice cells */
  function vnoise(x, y, px, py, s){
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    var u = xf*xf*(3-2*xf), v = yf*yf*(3-2*yf);
    var a = ihash(x0,y0,s), b = ihash(x1,y0,s), c = ihash(x0,y1,s), d = ihash(x1,y1,s);
    return a + (b-a)*u + (c-a)*v + (a-b-c+d)*u*v;
  }
  /* fbm over a W x H pixel tile; base cells across the tile cx, cy */
  function fbm(px, py, W, H, cx, cy, oct, s){
    var sum = 0, amp = 0.5, norm = 0;
    for (var o=0; o<oct; o++){
      sum += amp * vnoise(px / W * cx, py / H * cy, cx, cy, s + o * 17);
      norm += amp; amp *= 0.5; cx *= 2; cy *= 2;
    }
    return sum / norm;
  }
  function mkCanvas(w, h){ var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texFrom(canvas, srgb){
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function putRGB(w, h, fn){
    var c = mkCanvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    for (var y=0; y<h; y++) for (var x=0; x<w; x++){
      var i = (y*w + x) * 4, rgb = fn(x, y, i/4);
      d[i] = rgb[0]; d[i+1] = rgb[1]; d[i+2] = rgb[2]; d[i+3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }
  /* height (Float32, 0..1) to tangent space normal map, wrapping edges; strength in "pixels of rise" */
  function normalFromHeight(hgt, w, h, strength){
    return putRGB(w, h, function(x, y){
      var xl = (x - 1 + w) % w, xr = (x + 1) % w, yu = (y - 1 + h) % h, yd = (y + 1) % h;
      var dx = (hgt[y*w + xr] - hgt[y*w + xl]) * strength;
      var dy = (hgt[yd*w + x] - hgt[yu*w + x]) * strength;   /* canvas rows run down, v runs up */
      var nx = -dx, ny = dy, nz = 1, l = Math.sqrt(nx*nx + ny*ny + nz*nz);
      return [ (nx/l*0.5+0.5)*255, (ny/l*0.5+0.5)*255, (nz/l*0.5+0.5)*255 ];
    });
  }
  function clamp255(v){ return v < 0 ? 0 : v > 255 ? 255 : v; }

  /* ============ STONE: coursed rock faced ashlar ============
     buildAshlar makes one tile of masonry: uneven course heights, random block lengths, a chisel draft
     round each block, a pitched (rock faced) or dressed face, deep recessed joints.
     Albedo is a DataTexture (no canvas premultiply) whose ALPHA is a per block id, so the shader can
     give every block a different tone in every tile repeat: the repeat is broken without a bigger map. */
  function dataTex(data, w, h){
    var t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }
  function buildAshlar(o){
    var W = o.W, H = o.H, PX = W / o.mw, i, x, y, k;
    var hgt = new Float32Array(W*H), rgh = new Float32Array(W*H), alb = new Uint8Array(W*H*4);
    /* courses: uneven heights, an occasional thin bond course, summing to exactly mh metres */
    var hs = [], tot = 0;
    while (true){
      var hh = R() < o.thinP ? o.cMin*0.75 + R()*0.1 : o.cMin + Math.pow(R(), 0.8)*(o.cMax - o.cMin);
      if (tot + hh > o.mh - o.cMin){ hs.push(o.mh - tot); break; }
      hs.push(hh); tot += hh;
    }
    if (hs[hs.length-1] > o.cMax*1.1){ var last = hs.pop(); hs.push(last*0.55, last*0.45); }
    var rowY = [0], acc = 0;
    hs.forEach(function(v){ acc += v; rowY.push(Math.round(acc * PX)); });
    rowY[rowY.length-1] = H;
    /* blocks per course: lengths scale loosely with course height, wrap across the tile */
    var rows = [];
    for (var r=0; r<hs.length; r++){
      var lensM = [], t = 0;
      while (true){
        var L = (o.bMin + R()*(o.bMax - o.bMin)) * (0.75 + hs[r]*0.35);
        if (o.mw - t - L < o.bMin){ lensM.push(o.mw - t); break; }
        lensM.push(L); t += L;
      }
      var at = new Int16Array(W), e0 = new Int16Array(W), e1 = new Int16Array(W);
      var start = Math.floor(R() * W), cum = 0, blocks = [];
      for (k=0; k<lensM.length; k++){
        var s = Math.round(cum * PX); cum += lensM[k]; var e = k === lensM.length-1 ? W : Math.round(cum * PX);
        for (var p=s; p<e; p++){ var xx = (start + p) % W; at[xx] = k; e0[xx] = p - s; e1[xx] = e - 1 - p; }
        var tone = 0.93 + R()*0.14;
        blocks.push({ id: 1 + Math.floor(R()*254), tone: tone, warm: (R() - 0.5)*0.06,
          rock: R() < o.rockP ? 1 : 0, bulge: 0.4 + R()*0.6, seed: Math.floor(R()*9999), rough: 0.84 + R()*0.12 });
      }
      rows.push({ at: at, e0: e0, e1: e1, blocks: blocks });
    }
    var JW = o.joint, DR = o.draft, base = o.base, mort = o.mortar;
    var gcx = Math.round(o.mw*6), gcy = Math.round(o.mh*6);
    for (y=0; y<H; y++){
      var row = 0; while (y >= rowY[row+1]) row++;
      var y0 = rowY[row], y1 = rowY[row+1], rb = rows[row];
      var dyEdge = Math.min(y - y0, y1 - 1 - y);
      var orow = (H - 1 - y) * W;                /* DataTexture row 0 is v = 0: flip */
      for (x=0; x<W; x++){
        i = y*W + x;
        var bk = rb.blocks[rb.at[x]];
        var edge = Math.min(rb.e0[x], rb.e1[x], dyEdge);
        var grain = vnoise(x / W * o.mw * 40, y / H * o.mh * 40, Math.round(o.mw*40), Math.round(o.mh*40), 7);
        var mott = fbm(x, y, W, H, gcx, gcy, 3, 11);
        var oi = (orow + x) * 4, cr, cg, cb, h;
        if (edge < JW){
          /* mortar: deep recess, dark lime grey with dirt */
          var mg = mort * (0.8 + grain*0.3);
          cr = mg; cg = mg*0.97; cb = mg*0.92;
          h = 0.02 + grain*0.04;
          rgh[i] = 0.97;
          alb[oi] = clamp255(cr); alb[oi+1] = clamp255(cg); alb[oi+2] = clamp255(cb); alb[oi+3] = 0;
          hgt[i] = h; continue;
        }
        var t = edge - JW;
        var arris = Math.min(1, t / 2.5); arris = arris*arris*(3 - 2*arris);
        var rockN = fbm(x, y, W, H, gcx*2, gcy*2, 4, bk.seed);
        if (t < DR || !bk.rock){
          /* chisel draft margin (or a dressed block): flat, tooled */
          h = 0.25 + 0.35*arris + (grain - 0.5)*0.04 + (bk.rock ? 0 : (rockN - 0.5)*0.05);
        } else {
          /* pitched rock face: rises out of the draft, lumpy */
          var q = Math.min(1, (t - DR) / (o.rise * PX));
          q = q*q*(3 - 2*q);
          h = 0.6 + q*(0.25*bk.bulge) + q*(rockN - 0.5)*o.rockAmp + (grain - 0.5)*0.05;
        }
        hgt[i] = h;
        /* colour: neutral warm grey brown; per block tone small here (the shader does the strong one) */
        var m = (0.88 + mott*0.22) * (0.94 + grain*0.12) * bk.tone;
        cr = base[0]*m*(1 + bk.warm); cg = base[1]*m; cb = base[2]*m*(1 - bk.warm);
        var sp = ihash(x, y, 3);
        if (sp > 0.982){ cr *= 0.55; cg *= 0.55; cb *= 0.58; }          /* biotite / pits */
        else if (sp < 0.01){ cr *= 1.15; cg *= 1.14; cb *= 1.12; }     /* quartz */
        if (bk.rock && t >= DR){ var sh = 0.86 + rockN*0.26; cr *= sh; cg *= sh; cb *= sh; }
        /* grime and occlusion in the joint shoulders */
        var ao = 0.62 + 0.38*Math.min(1, t / (DR + 3));
        cr *= ao; cg *= ao; cb *= ao;
        rgh[i] = bk.rough + (grain - 0.5)*0.08 - (bk.rock ? 0 : 0.06);
        alb[oi] = clamp255(cr); alb[oi+1] = clamp255(cg); alb[oi+2] = clamp255(cb); alb[oi+3] = bk.id;
      }
    }
    var nrm = texFrom(normalFromHeight(hgt, W, H, o.nStrength), false);
    var hw = W >> 1, hh2 = H >> 1;
    var rg = texFrom(putRGB(hw, hh2, function(x, y){ var v = clamp255(rgh[(y*2)*W + x*2] * 255); return [v, v, v]; }), false);
    return { map: dataTex(alb, W, H), nrm: nrm, rgh: rg, mw: o.mw, mh: o.mh };
  }
  /* tower granite and limestone: 20 m x 10 m tile, 102 px per metre */
  var STONE = buildAshlar({ W: 2048, H: 1024, mw: 20, mh: 10, cMin: 0.45, cMax: 0.95, thinP: 0.12, bMin: 0.9, bMax: 2.4,
    rockP: 0.86, joint: 2.0, draft: 4, rise: 0.06, rockAmp: 0.7, nStrength: 8.5,
    base: [154, 139, 120], mortar: 72 });
  /* dressed limestone trim: 10 m x 5 m tile, long smooth blocks, fine joints */
  var TRIM = buildAshlar({ W: 1024, H: 512, mw: 10, mh: 5, cMin: 0.45, cMax: 0.8, thinP: 0.0, bMin: 1.3, bMax: 2.8,
    rockP: 0.0, joint: 1.3, draft: 3, rise: 0.05, rockAmp: 0.1, nStrength: 4.0,
    base: [170, 160, 142], mortar: 96 });

  /* ============ ROAD: asphalt, 512 x 256 = 24 m across x 12 m along ============ */
  var RW = 512, RH = 256, RPX = RW / 24;
  var roadH = new Float32Array(RW*RH), roadRv = new Float32Array(RW*RH);
  function xpx(m){ return (m + 12) * RPX; }
  var roadCanvas = putRGB(RW, RH, function(x, y, i){
    var mx = x / RPX - 12, mz = y / RPX;
    var agg = ihash(x, y, 21), g = fbm(x, y, RW, RH, 48, 24, 3, 23), patch = fbm(x, y, RW, RH, 4, 2, 3, 29);
    var base = 62 + g*18 + (agg > 0.92 ? 22 : 0) - (agg < 0.05 ? 14 : 0);
    var ax = Math.abs(mx);
    /* wheel path polish and darkening, two per lane */
    var lanes = [4.4, 7.4, 10.4], wear = 0;
    lanes.forEach(function(lc){ [lc - 0.9, lc + 0.9].forEach(function(wc){ var d = Math.abs(ax - wc); if (d < 0.35) wear = Math.max(wear, 1 - d/0.35); }); });
    base *= 1 - wear*0.12;
    if (patch > 0.68) base *= 0.82;                    /* patched asphalt */
    var r = base, gg = base, bb = base * 1.03, rough = 0.88 - wear*0.18 - (patch > 0.68 ? 0.05 : 0), hgt = 0.5 + (agg - 0.5)*0.4 + g*0.2;
    /* under the promenade the deck is not road: neutral dark */
    if (ax < 4.0){ r *= 0.8; gg *= 0.8; bb *= 0.82; }
    /* markings: inner edge yellow solid, outer edge white solid, lane dashes white (3 m dash in 12 m) */
    function paint(cx, wm, col, dashed){
      if (Math.abs(ax - cx) < wm/2 && (!dashed || mz < 3)){
        var worn = 0.75 + ihash(x, y, 31)*0.25 - (fbm(x, y, RW, RH, 24, 12, 2, 37) > 0.62 ? 0.35 : 0);
        r = r + (col[0] - r)*worn; gg = gg + (col[1] - gg)*worn; bb = bb + (col[2] - bb)*worn; rough = 0.7; hgt += 0.15;
      }
    }
    if (mx > 4.15 && mx < 5.9){                       /* two way bike lane on the Manhattan bound side (x > 0) */
      var gn = 0.85 + g*0.2; r = 66*gn; gg = 112*gn; bb = 78*gn; rough = 0.8;
      if (Math.abs(mx - 5.02) < 0.06 && mz % 6 < 3){ r = 210; gg = 196; bb = 90; }
    }
    paint(4.3, 0.15, [214, 176, 64], false);
    paint(11.75, 0.15, [222, 222, 214], false);
    if (mx > 0){ paint(5.9, 0.2, [222, 222, 214], false); paint(8.85, 0.12, [222, 222, 214], true); }
    else { paint(6.3, 0.12, [222, 222, 214], true); paint(8.9, 0.12, [222, 222, 214], true); }
    /* sealed cracks: dark shiny meanders */
    var cr = fbm(x, y, RW, RH, 8, 4, 3, 41);
    if (Math.abs(cr - 0.5) < 0.006){ r *= 0.55; gg *= 0.55; bb *= 0.55; rough = 0.45; hgt -= 0.2; }
    roadH[i] = hgt; roadRv[i] = rough;
    return [clamp255(r), clamp255(gg), clamp255(bb)];
  });
  var roadMap = texFrom(roadCanvas, true);
  var roadNrm = texFrom(normalFromHeight(roadH, RW, RH, 2.0), false);
  var roadRgh = texFrom(putRGB(RW, RH, function(x, y, i){ var v = clamp255(roadRv[i]*255); return [v, v, v]; }), false);

  /* ============ WOOD: transverse promenade planks, 512 px = 6 m across (x) by 4 m along (z) ============ */
  var WW = 512, WH = 512, PLANKS = 32;                /* 4 m / 28 = 14.3 cm boards */
  var woodH = new Float32Array(WW*WH), woodRv = new Float32Array(WW*WH);
  var plankInfo = [];
  for (var pk=0; pk<PLANKS; pk++){
    var tone = R();
    plankInfo.push({ tone: tone, joint: Math.floor(R()*WW), seed: Math.floor(R()*9999),
      c: tone < 0.25 ? [128,122,112] : tone < 0.6 ? [124,104,82] : tone < 0.85 ? [140,116,88] : [104,88,72] });
  }
  var woodCanvas = putRGB(WW, WH, function(x, y, i){
    var ph = WH / PLANKS, p = Math.floor(y / ph), py = y - p*ph, P = plankInfo[p];
    var gap = py < 2.0 || py > ph - 0.6;
    var dj = Math.abs(x - P.joint); dj = Math.min(dj, WW - dj);
    var grain = fbm(x, y, WW, WH, 6, 112, 4, P.seed), fine = fbm(x, y, WW, WH, 64, 256, 2, P.seed + 3);
    var k = 0.82 + grain*0.3 + (fine - 0.5)*0.12;
    var r = P.c[0]*k, g = P.c[1]*k, b = P.c[2]*k, rough = 0.86 + (grain-0.5)*0.1, hgt = 0.6 + (grain-0.5)*0.15 + (fine-0.5)*0.08;
    /* silvering at plank edges, dark ends at butt joints, nail pairs on joists every 1 m */
    var edgeW = Math.min(py, ph - py) / ph;
    if (edgeW < 0.2){ var s = (0.2 - edgeW) * 1.2; r = r + (120 - r)*s; g = g + (118 - g)*s; b = b + (112 - b)*s; }
    if (dj < 1.5){ r *= 0.3; g *= 0.3; b *= 0.3; hgt = 0.1; }
    else if (dj < 6){ r *= 0.85; g *= 0.85; b *= 0.85; }
    var jx = x % (WW/6);
    if (jx > 40 && jx < 46 && (Math.abs(py - ph*0.28) < 1.6 || Math.abs(py - ph*0.72) < 1.6)){ r *= 0.45; g *= 0.42; b *= 0.4; rough = 0.5; }
    if (gap){ r = 26; g = 22; b = 18; hgt = 0; rough = 1; }
    woodH[i] = hgt; woodRv[i] = rough;
    return [clamp255(r), clamp255(g), clamp255(b)];
  });
  var woodMap = texFrom(woodCanvas, true);
  var woodNrm = texFrom(normalFromHeight(woodH, WW, WH, 3.0), false);
  var woodRgh = texFrom(putRGB(WW, WH, function(x, y, i){ var v = clamp255(woodRv[i]*255); return [v, v, v]; }), false);

  /* ============ CABLE: wrapping wire grooves (normal only), u runs along the tube ============ */
  var cableNrm = (function(){
    var w = 256, h = 64, hg = new Float32Array(w*h);
    for (var y=0; y<h; y++) for (var x=0; x<w; x++){
      var ph = (x / w * 32 + y / h * 1.0) % 1;            /* slight helix */
      hg[y*w + x] = Math.sin(ph * Math.PI) * 0.8 + ihash(x, y, 71)*0.1;
    }
    var t = texFrom(normalFromHeight(hg, w, h, 1.5), false);
    t.repeat.set(1800, 2);
    return t;
  })();

  /* ============ shader injection: world box mapping + weathering ============ */
  var GLSL_NOISE = [
    'varying vec3 bbWP; varying vec3 bbWN; varying vec3 bbObj;',
    'float bbH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float bbN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);',
    '  return mix(mix(bbH(i), bbH(i+vec2(1.0,0.0)), f.x), mix(bbH(i+vec2(0.0,1.0)), bbH(i+vec2(1.0,1.0)), f.x), f.y); }',
    'float bbF(vec2 p){ return 0.5*bbN(p) + 0.25*bbN(p*2.03+7.1) + 0.125*bbN(p*4.01+3.7) + 0.125*bbN(p*8.1+1.3); }'
  ].join('\n');

  function f(v){ var s = String(v); return s.indexOf('.') < 0 && s.indexOf('e') < 0 ? s + '.0' : s; }

  /* opt: name, scale [su, sv] metres to uv, offset [ou, ov], topOnly (always project on xz),
     pre (GLSL before any map sampling: may edit bbUV), color (GLSL after map sampling: edits diffuseColor),
     rough (edits roughnessFactor), metal (edits metalnessFactor), emis (edits totalEmissiveRadiance) */
  function worldMapped(mat, opt){
    var su = opt.scale[0], sv = opt.scale[1], ou = (opt.offset || [0,0])[0], ov = (opt.offset || [0,0])[1];
    mat.customProgramCacheKey = function(){ return 'bbmat2_' + opt.name; };
    mat.onBeforeCompile = function(sh){
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 bbWP; varying vec3 bbWN; varying vec3 bbObj;')
        .replace('#include <worldpos_vertex>', [
          '#include <worldpos_vertex>',
          'vec4 bbw = vec4(transformed, 1.0); vec4 bbo = vec4(0.0, 0.0, 0.0, 1.0);',
          '#ifdef USE_INSTANCING',
          'bbw = instanceMatrix * bbw; bbo = instanceMatrix * bbo;',
          '#endif',
          'bbWP = (modelMatrix * bbw).xyz; bbObj = (modelMatrix * bbo).xyz;',
          'bbWN = normalize(inverseTransformDirection(transformedNormal, viewMatrix));'
        ].join('\n'));
      function chunk(name){
        return THREE.ShaderChunk[name].replace(/vMapUv|vRoughnessMapUv|vNormalMapUv|vEmissiveMapUv|vMetalnessMapUv/g, 'bbUV');
      }
      var pre = [
        'vec3 bbAN = abs(bbWN);',
        'float bbAxis = (bbAN.y >= bbAN.x && bbAN.y >= bbAN.z) ? 1.0 : (bbAN.x >= bbAN.z ? 0.0 : 2.0);',
        opt.topOnly ? 'vec2 bbM = bbWP.xz;' : 'vec2 bbM = bbAxis > 0.5 && bbAxis < 1.5 ? bbWP.xz : (bbAxis < 0.5 ? vec2(bbWP.z, bbWP.y) : bbWP.xy);',
        'vec2 bbUV = bbM * vec2(' + f(su) + ', ' + f(sv) + ') + vec2(' + f(ou) + ', ' + f(ov) + ');',
        'float bbWet = 0.0;',
        opt.pre || ''
      ].join('\n');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + GLSL_NOISE)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + pre)
        .replace('#include <map_fragment>', chunk('map_fragment') + '\n' + (opt.color || ''))
        .replace('#include <roughnessmap_fragment>', chunk('roughnessmap_fragment') + '\n' + (opt.rough || ''))
        .replace('#include <metalnessmap_fragment>', chunk('metalnessmap_fragment') + '\n' + (opt.metal || ''))
        .replace('#include <normal_fragment_begin>', chunk('normal_fragment_begin'))
        .replace('#include <normal_fragment_maps>', chunk('normal_fragment_maps'))
        .replace('#include <emissivemap_fragment>', chunk('emissivemap_fragment') + '\n' + (opt.emis || ''));
    };
    return mat;
  }

  /* ---- stone ----
     pre: every 10 m course band of the tile is slid sideways by a random amount (band edges are
     always bed joints, so this is seamless) which breaks the vertical repeat.
     blockTone: the albedo alpha holds a block id; hash(id, tile cell) gives each block a tone and a
     granite or limestone cast that changes from repeat to repeat. Faded out where blocks are sub pixel. */
  var stonePre = 'bbUV.x += bbH(vec2(floor(bbUV.y), 5.3));';
  function blockTone(lo, hi, hue){
    return [
      'float bbBid = 0.0;',
      '#ifdef USE_MAP',
      'bbBid = floor(sampledDiffuseColor.a * 255.0 + 0.5);',
      '#endif',
      'diffuseColor.a = opacity;',
      'vec2 bbTi = floor(bbUV);',
      'float bbBh = bbH(vec2(bbBid * 1.618 + bbTi.x * 7.31, bbTi.y * 3.17 + bbBid * 0.37));',
      'float bbBh2 = bbH(vec2(bbBid * 2.71 + bbTi.y * 5.13, bbTi.x * 1.93 + 11.0));',
      'float bbFw = 1.0 - smoothstep(0.012, 0.05, max(fwidth(bbUV.x), fwidth(bbUV.y)));',
      'float bbTone = mix(' + f(lo) + ', ' + f(hi) + ', bbBh * bbBh * (3.0 - 2.0 * bbBh));',
      'vec3 bbHue = bbBh2 > 0.72 ? vec3(1.10, 1.04, 0.90) : (bbBh2 < 0.30 ? vec3(0.90, 0.92, 0.95) : (bbBh2 < 0.42 ? vec3(1.03, 0.96, 0.90) : vec3(1.0)));',
      'bbHue = mix(vec3(1.0), bbHue, ' + f(hue) + ');',
      'diffuseColor.rgb *= mix(vec3(1.0), bbTone * bbHue, bbFw * step(0.5, bbBid));'
    ].join('\n');
  }
  /* weathering, all from world position (metres). y = 0 is mean high water. */
  function stoneWeather(amount, tint){
    var A = f(amount);
    return [
      'float bbY = bbWP.y;',
      'float bbHz = bbAxis < 0.5 ? bbWP.z : bbWP.x;',
      /* macro mottle */
      'float bbMac = bbF(vec2(bbHz, bbY) * 0.05 + bbWP.xz * 0.013);',
      'diffuseColor.rgb *= 0.80 + 0.36 * bbMac;',
      /* rain and soot streaks: broad dark curtains plus thin dark runs, brownish */
      'float bbSc = bbF(vec2(bbHz * 0.8, bbY * 0.014));',
      'float bbSn = bbN(vec2(bbHz * 3.1, bbY * 0.035 + 2.0));',
      'float bbStreak = smoothstep(0.42, 0.76, bbSc) * (0.45 + 0.55 * bbSn);',
      'float bbRun = smoothstep(0.60, 0.92, bbN(vec2(bbHz * 7.3, bbY * 0.025 + 9.0))) * smoothstep(0.3, 0.7, bbN(vec2(bbHz * 0.7, bbY * 0.05)));',
      'diffuseColor.rgb *= 1.0 - ' + A + ' * (0.40 * bbStreak + 0.30 * bbRun);',
      'diffuseColor.rgb *= mix(vec3(1.0), vec3(0.93, 0.89, 0.83), clamp(bbStreak + bbRun, 0.0, 1.0) * ' + A + ');',
      /* pale lime runs below some joints */
      'float bbLime = smoothstep(0.84, 0.97, bbN(vec2(bbHz * 4.3 + 17.0, bbY * 0.06)));',
      'diffuseColor.rgb *= 1.0 + 0.14 * bbLime;',
      /* darker overall toward the water, soot and grime at the base, green brown splash zone, wet band */
      'diffuseColor.rgb *= mix(0.70, 1.0, smoothstep(3.0, 78.0, bbY));',
      'float bbBase = 1.0 - smoothstep(2.0, 26.0, bbY);',
      'float bbBN = bbF(vec2(bbHz, bbY) * 0.18);',
      'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.60, 0.60, 0.52), bbBase * (0.45 + 0.4 * bbBN) * ' + A + ');',
      'bbWet = 1.0 - smoothstep(-0.5, 3.2 + bbBN * 1.5, bbY);',
      'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.34, 0.38, 0.33), bbWet * 0.85);',
      /* ledges collect dirt, soffits sit in shadow and soot */
      'if (bbAxis > 0.5 && bbAxis < 1.5 && bbWN.y > 0.0) diffuseColor.rgb *= 0.74 + 0.12 * bbMac;',
      'if (bbAxis > 0.5 && bbAxis < 1.5 && bbWN.y < 0.0) diffuseColor.rgb *= 0.62;',
      'diffuseColor.rgb *= ' + tint + ';'
    ].join('\n');
  }
  var stoneRough = 'roughnessFactor = mix(roughnessFactor, 0.45, bbWet); roughnessFactor = clamp(roughnessFactor + 0.05 * bbStreak, 0.0, 1.0);';

  /* painted steel wear: faint rust runs and grime under members */
  var paintWear = [
    'float bbPw = bbF(bbWP.xz * 0.35 + vec2(bbWP.y * 0.9, 0.0));',
    'float bbRun = bbF(vec2((bbAxis < 0.5 ? bbWP.z : bbWP.x) * 1.7, bbWP.y * 0.12));',
    'diffuseColor.rgb *= 0.88 + 0.2 * bbPw;',
    'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.70, 0.58, 0.48), smoothstep(0.62, 0.85, bbRun) * 0.5);',
    'if (bbAxis > 0.5 && bbAxis < 1.5 && bbWN.y < 0.0) diffuseColor.rgb *= 0.55;'
  ].join('\n');

  /* ============ materials ============ */
  var M = BB.MAT = {};
  function stoneMat(T, nScale, color, name, offset, tone, weather, tint){
    return worldMapped(new THREE.MeshStandardMaterial({
      map: T.map, normalMap: T.nrm, normalScale: new THREE.Vector2(nScale, nScale), roughnessMap: T.rgh,
      color: color, roughness: 1.0, metalness: 0.0
    }), { name: name, scale: [1/T.mw, 1/T.mh], offset: offset, pre: stonePre,
          color: tone + '\n' + stoneWeather(weather, tint), rough: stoneRough });
  }

  /* tower granite and limestone: mid dark warm grey brown, rock faced, strongly varied per block.
     Linear albedo lands about 0.15 to 0.30 after tone and weathering. */
  M.stone = stoneMat(STONE, 1.2, 0xffffff, 'stone', [0, 0], blockTone(0.66, 1.26, 1.0), 1.0, 'vec3(1.0)');
  /* darker weathered stone: caissons, bases, bands */
  M.stoneDark = stoneMat(STONE, 1.5, 0xcfc8be, 'stoneDark', [0.37, 0.21], blockTone(0.7, 1.2, 0.8), 1.3, 'vec3(0.97, 0.96, 0.95)');
  /* dressed limestone trim: mouldings, cornices, arch surrounds; lighter, smoother, finer joints */
  M.stoneTrim = stoneMat(TRIM, 0.55, 0xffffff, 'stoneTrim', [0.13, 0.4], blockTone(0.86, 1.12, 0.5), 0.75, 'vec3(1.0)');
  /* anchorages, seawalls: same granite, bigger blocks, greyer, heavier soot */
  M.conc = stoneMat(STONE, 1.2, 0xc9c6c0, 'conc', [0.61, 0.13], blockTone(0.72, 1.2, 0.6), 1.5, 'vec3(0.93, 0.94, 0.95)');

  /* promenade boardwalk: weathered transverse planks */
  M.wood = worldMapped(new THREE.MeshStandardMaterial({
    map: woodMap, normalMap: woodNrm, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: woodRgh,
    color: 0xffffff, roughness: 1.0, metalness: 0.0
  }), { name: 'wood', scale: [1/6, 1/4],
        color: 'diffuseColor.rgb *= 0.88 + 0.2 * bbF(bbWP.xz * vec2(0.4, 0.05));' });

  /* roadway asphalt with lane lines; projected from above, x = -12..12 across, 12 m dash cycle */
  M.road = worldMapped(new THREE.MeshStandardMaterial({
    map: roadMap, normalMap: roadNrm, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: roadRgh,
    color: 0xffffff, roughness: 1.0, metalness: 0.0
  }), { name: 'road', scale: [1/24, 1/12], offset: [0.5, 0], topOnly: true,
        color: 'diffuseColor.rgb *= 0.9 + 0.18 * bbF(bbWP.xz * vec2(0.08, 0.02));' });

  /* steelwork, Brooklyn Bridge tan as it reads in ref 1: truss members a mid brown tan (lighter paint),
     deck slab and floor beams much darker (in its own shadow, grimy), rails a touch darker than members */
  M.truss = worldMapped(new THREE.MeshStandardMaterial({ color: 0x8a7860, roughness: 0.62, metalness: 0.0 }),
    { name: 'truss', scale: [1, 1], color: paintWear });
  M.deck = worldMapped(new THREE.MeshStandardMaterial({ color: 0x3b352e, roughness: 0.8, metalness: 0.0 }),
    { name: 'deck', scale: [1, 1], color: paintWear });
  M.rail = worldMapped(new THREE.MeshStandardMaterial({ color: 0x7c6c57, roughness: 0.58, metalness: 0.0 }),
    { name: 'rail', scale: [1, 1], color: paintWear });

  /* saddles, flag pole, misc fittings: dark weathered painted steel */
  M.steel = new THREE.MeshStandardMaterial({ color: 0x4a4740, roughness: 0.55, metalness: 0.35 });

  /* main cables: wire wrapped, painted, weathered dark warm grey (brief: dark steel); grooves in the normal map.
     Suspenders and stays: painted wire rope, a muted light grey tan as in refs 1 and 2, low metalness,
     so against the sky they read as fine light lines and not black bars. */
  M.cable = new THREE.MeshStandardMaterial({ color: 0x4f4a42, roughness: 0.62, metalness: 0.25,
    normalMap: cableNrm, normalScale: new THREE.Vector2(0.6, 0.6) });
  M.susp = new THREE.MeshStandardMaterial({ color: 0x8c8474, roughness: 0.72, metalness: 0.05 });
  M.stay = new THREE.MeshStandardMaterial({ color: 0x80796b, roughness: 0.72, metalness: 0.05 });

  /* ground beyond the seawalls: dark urban ground with large patches */
  M.land = worldMapped(new THREE.MeshStandardMaterial({ color: 0x4a4b48, roughness: 0.95, metalness: 0.0 }),
    { name: 'land', scale: [1, 1],
      /* round 5: the land read as one grey void. Now: a city grid (asphalt streets, kerbed sidewalks, lots) on both
         shores, and on the Brooklyn side the park: lawns (season tinted, places.js drives the base colour) crossed by
         granite paths, along the waterfront and round Jane's Carousel and Empire Stores. Values are linear. */
      color: [
        'vec3 bbLawnBase = diffuseColor.rgb;',
        'vec2 bbP = bbWP.xz;',
        'float bbMot = (0.8 + 0.4 * bbF(bbP * 0.05)) * (0.9 + 0.2 * bbN(bbP * 1.1));',
        /* city grid: blocks 74 x 58 m with 13 m streets, a 3 m sidewalk inside each kerb */
        'vec2 bbB = vec2(87.0, 71.0); vec2 bbC = mod(bbP + vec2(31.0, 17.0), bbB);',
        'vec2 bbE = min(bbC, bbB - bbC);',
        'float bbStreet = 1.0 - smoothstep(6.3, 6.7, min(bbE.x, bbE.y));',
        'float bbWalk = (1.0 - bbStreet) * (1.0 - smoothstep(9.3, 9.6, min(bbE.x, bbE.y)));',
        'float bbDash = step(0.5, fract((bbE.x < bbE.y ? bbP.y : bbP.x) * 0.1)) * (1.0 - smoothstep(0.08, 0.14, min(bbE.x, bbE.y)));',
        'vec3 bbCity = vec3(0.055, 0.054, 0.05) * bbMot;',
        'bbCity = mix(bbCity, vec3(0.13, 0.125, 0.115) * (0.9 + 0.2 * bbN(bbP * 0.7)), bbWalk);',
        'bbCity = mix(bbCity, vec3(0.022, 0.023, 0.024) * (0.85 + 0.3 * bbF(bbP * 0.2)), bbStreet);',
        'bbCity = mix(bbCity, vec3(0.32, 0.28, 0.12), bbDash * bbStreet * 0.7);',
        /* park: Brooklyn shore only, a waterfront band and the Main Street / Empire Fulton Ferry lawns */
        'float bbPark = (bbWP.z > 0.0) ? max(smoothstep(372.0, 362.0, bbWP.z) * smoothstep(-820.0, -800.0, bbWP.x) * smoothstep(470.0, 450.0, bbWP.x), smoothstep(-225.0, -215.0, bbWP.x) * smoothstep(-25.0, -35.0, bbWP.x) * smoothstep(492.0, 482.0, bbWP.z)) : 0.0;',
        'vec3 bbLawn = bbLawnBase * vec3(0.95, 1.12, 0.7) * (0.75 + 0.5 * bbF(bbP * 0.08)) * (0.85 + 0.3 * bbN(bbP * 2.3));',
        'float bbPa = abs(fract((bbP.x * 0.8 + bbP.y * 0.6) / 46.0) - 0.5) * 46.0;',
        'float bbPb = abs(fract((bbP.x * 0.6 - bbP.y * 0.8) / 61.0) - 0.5) * 61.0;',
        'float bbPw = abs(bbWP.z - 300.0);',
        'float bbPath = 1.0 - smoothstep(1.6, 2.0, min(min(bbPa, bbPb), bbPw - 2.0));',
        'vec3 bbParkC = mix(bbLawn, vec3(0.16, 0.155, 0.145) * (0.9 + 0.2 * bbN(bbP * 3.0)), bbPath);',
        'diffuseColor.rgb = mix(bbCity, bbParkC, bbPark);'
      ].join('\n') });

  /* lamp posts: dark painted cast iron; lamp glass glow (lighting.js drives emissiveIntensity) */
  M.lamp = new THREE.MeshStandardMaterial({ color: 0x2c2f2c, roughness: 0.5, metalness: 0.4 });
  M.lampGlow = new THREE.MeshStandardMaterial({ color: 0xffc37a, emissive: 0xffb86b, emissiveIntensity: 0.4, roughness: 0.4 });

  /* ============ skyline facades: fully procedural in the shader, per building ============
     Each box hashes its origin into a style, a wall material, a bay width and a floor height, so no two
     neighbours share a grid. Windows are box filtered with fwidth and fade to their mean coverage at
     distance (no moire). Glass reflects scene.environment (the sky); curtain walls are metallic tinted
     mirrors with per panel tilt (tone and roughness) like real oil canned glass. Ground floors are
     storefronts, tops get a parapet band, roofs vary (tar, gravel, white membrane, green).
     Lit windows: per window hash, per floor occupancy, warm and cool mix; strength follows the preset. */
  var FAC_COMMON = [
    'float bbh = bbH(floor(bbObj.xz * 0.37) + 0.5);',
    'float bbh2 = bbH(floor(bbObj.zx * 0.53) + 1.7);',
    'float bbh3 = bbH(floor(bbObj.xz * 0.71) + 4.2);',
    'float bbh4 = bbH(floor(bbObj.zx * 0.29) + 8.9);',
    'float bbRoof = (bbAxis > 0.5 && bbAxis < 1.5 && bbWN.y > 0.0) ? 1.0 : 0.0;',
    'float bbTop = 2.0 * bbObj.y - 3.2;',
    'float bbZ = bbWP.y - 3.2;'
  ].join('\n');
  /* window mask helper: fr = fract of cell coords, fw = fwidth of cell coords; x0 side gap, y0..y1 sill to head */
  var FAC_WIN = [
    'vec2 bbFr = fract(bbFc); vec2 bbFwd = max(fwidth(bbFc), vec2(1e-4));',
    'float bbMx = clamp(min(bbFr.x - bbX0, 1.0 - bbX0 - bbFr.x) / bbFwd.x + 0.5, 0.0, 1.0);',
    'float bbMy = clamp(min(bbFr.y - bbY0, bbY1 - bbFr.y) / bbFwd.y + 0.5, 0.0, 1.0);',
    'float bbFarX = smoothstep(0.25, 0.65, bbFwd.x), bbFarY = smoothstep(0.25, 0.65, bbFwd.y);',
    'float bbFar = max(bbFarX, bbFarY);',
    /* columns and floors fade to their mean separately, so floor bands survive after the bays blur */
    'float bbWin = mix(bbMx, 1.0 - 2.0 * bbX0, bbFarX) * mix(bbMy, bbY1 - bbY0, bbFarY);',
    'float bbShop = 1.0 - step(4.6, bbZ);',
    'float bbPar = step(bbTop - 1.6, bbWP.y);',
    'bbWin *= (1.0 - bbRoof) * (1.0 - bbPar) * (1.0 - bbShop);',
    'vec2 bbCell = floor(bbFc);',
    'float bbCh = bbH(bbCell + floor(bbObj.xz) * 0.13);'
  ].join('\n');
  var FAC_EMIS = [
    'float bbFl = bbH(vec2(bbCell.y * 1.31, bbh * 17.0 + bbh4 * 5.0));',
    /* round 6 (Carbon r5c): fewer lit rooms, fewer still near the top, light falling off into the room, some blinds half down,
       storefronts lit in runs instead of one white ribbon */
    'float bbTopFade = smoothstep(bbTop + 8.0, bbTop - 45.0, bbWP.y);',
    'float bbFrac = (0.03 + 0.22 * bbh2) * (0.2 + 1.0 * bbFl * bbFl) * (0.4 + 0.6 * bbTopFade);',
    'float bbLit = mix(step(bbCh, bbFrac), clamp(bbFrac, 0.0, 1.0), bbFar);',
    'float bbRoom = (0.3 + 0.7 * smoothstep(0.15, 0.75, bbFr.y)) * (0.5 + 0.5 * bbN(bbFc * vec2(2.3, 1.1)));',
    'float bbBlind = step(0.68, bbH(bbCell + 3.1)) * step(0.52, bbFr.y) * (1.0 - bbFar);',
    'vec3 bbLc = bbH(bbCell * 1.7 + 3.0) > 0.30 ? vec3(1.0, 0.72, 0.43) : vec3(0.60, 0.69, 0.81);',
    'float bbShopLit = bbShop * (1.0 - bbRoof) * 0.28 * step(0.5, bbh3) * step(0.35, bbH(vec2(floor(bbFc.x * 0.25), bbh * 19.0)));',
    'totalEmissiveRadiance *= bbLc * (bbLit * bbWin * bbRoom * (1.0 - 0.75 * bbBlind) * (0.45 + 0.75 * bbH(bbCell + 7.7)) + bbShopLit);'
  ].join('\n');
  var ROOF = [
    'vec3 bbRc = bbh4 < 0.35 ? vec3(0.05, 0.05, 0.05) : (bbh4 < 0.65 ? vec3(0.17, 0.16, 0.14) : (bbh4 < 0.88 ? vec3(0.42, 0.42, 0.40) : vec3(0.07, 0.10, 0.06)));',
    'bbRc *= 0.75 + 0.5 * bbF(bbWP.xz * 0.3);'
  ].join('\n');

  /* masonry: 0 prewar brick punched, 1 limestone with piers, 2 postwar ribbon windows, 3 pale brick, 4 dark brick */
  var masonPre = FAC_COMMON + '\n' + [
    'float bbStyle = floor(bbh3 * 5.0);',
    'float bbBay = mix(2.5, 4.2, bbh2);',
    'float bbFlr = mix(3.1, 3.8, bbh);',
    'if (bbStyle == 2.0) bbFlr = mix(3.5, 4.1, bbh);',
    'vec2 bbFc = vec2(bbM.x / bbBay + bbh * 7.0, bbZ / bbFlr);',
    'float bbX0 = bbStyle == 2.0 ? 0.03 : mix(0.2, 0.3, bbh4);',
    'float bbY0 = bbStyle == 2.0 ? 0.36 : 0.26;',
    'float bbY1 = bbStyle == 2.0 ? 0.88 : 0.84;'
  ].join('\n') + '\n' + FAC_WIN;
  var masonColor = [
    'vec3 bbWall = bbStyle == 0.0 ? mix(vec3(0.26, 0.10, 0.065), vec3(0.36, 0.17, 0.11), bbh) :',
    '  (bbStyle == 1.0 ? vec3(0.50, 0.45, 0.37) * (0.85 + 0.25 * bbh) :',
    '  (bbStyle == 2.0 ? vec3(0.40, 0.40, 0.39) * (0.8 + 0.4 * bbh) :',
    '  (bbStyle == 3.0 ? vec3(0.58, 0.53, 0.45) * (0.85 + 0.2 * bbh) : vec3(0.16, 0.10, 0.08) * (0.9 + 0.3 * bbh))));',
    /* weathering on the wall: macro patches, soot runs from each sill, floor lines, pier shading */
    'bbWall *= 0.82 + 0.3 * bbF(bbM * vec2(0.12, 0.05) + bbh * 9.0);',
    'bbWall *= 1.0 - 0.18 * smoothstep(0.55, 0.9, bbN(vec2(bbM.x * 1.3, bbZ * 0.04)));',
    'if (bbStyle == 1.0) bbWall *= mix(1.0, 1.12, step(0.5, fract(bbFc.x * 0.5 + 0.25)) * (1.0 - bbFar));',
    'bbWall *= mix(1.0, 0.86, (1.0 - bbFar) * (1.0 - smoothstep(0.0, 0.06, bbFr.y)));',
    'bbWall *= mix(1.0, 0.7, bbPar);',
    /* glass: dark, some blinds drawn, slight sky tint */
    'vec3 bbGl = mix(vec3(0.020, 0.024, 0.030), vec3(0.06, 0.068, 0.078), bbCh);',
    'bbGl = mix(bbGl, vec3(0.20, 0.18, 0.15), step(0.82, bbCh) * step(0.6, bbFr.y) * (1.0 - bbFar));',
    'vec3 bbShopC = vec3(0.035, 0.035, 0.04);',
    'vec3 bbC = mix(bbWall, bbGl, bbWin);',
    'bbC = mix(bbC, bbShopC, bbShop * (1.0 - bbRoof));',
    ROOF,
    'diffuseColor.rgb = mix(bbC, bbRc, bbRoof);'
  ].join('\n');
  M.bld = worldMapped(new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0, color: 0xffffff, roughness: 0.85, metalness: 0.0 }),
    { name: 'bld', scale: [1, 1], pre: masonPre, color: masonColor,
      rough: 'roughnessFactor = mix(mix(0.9, 0.12, bbWin), 0.92, bbRoof);', emis: FAC_EMIS });

  /* curtain walls: 1.5 m panels, 4 m floors, spandrel band, tinted reflective glass */
  var curtPre = FAC_COMMON + '\n' + [
    'float bbStyle = floor(bbh3 * 5.0);',
    'float bbPw = bbh2 < 0.5 ? 1.5 : 3.0;',
    'vec2 bbFc = vec2(bbM.x / bbPw + bbh * 5.0, bbZ / mix(3.8, 4.3, bbh));',
    'float bbX0 = 0.025 / bbPw * 1.5;',
    'float bbY0 = bbh4 < 0.5 ? 0.22 : 0.06;',
    'float bbY1 = 0.97;'
  ].join('\n') + '\n' + FAC_WIN;
  var curtColor = [
    'vec3 bbTint = bbStyle == 0.0 ? vec3(0.32, 0.38, 0.45) : (bbStyle == 1.0 ? vec3(0.32, 0.39, 0.38) :',
    '  (bbStyle == 2.0 ? vec3(0.40, 0.35, 0.29) : (bbStyle == 3.0 ? vec3(0.48, 0.50, 0.52) : vec3(0.15, 0.16, 0.18))));',
    'float bbOil = mix(1.0, 0.78 + 0.4 * bbCh, 1.0 - bbFar);',
    'vec3 bbSp = bbTint * 0.35 + vec3(0.03);',
    'vec3 bbMul = vec3(0.55, 0.56, 0.58);',
    'vec3 bbC = mix(bbSp, bbTint * bbOil, bbWin);',
    'float bbMr = 1.0 - smoothstep(0.0, 0.5, min(bbFr.x, 1.0 - bbFr.x) / bbFwd.x);',
    'bbC = mix(bbC, bbMul, bbMr * (1.0 - bbFar) * 0.8);',
    'bbC = mix(bbC, vec3(0.04, 0.045, 0.05), bbShop);',
    'bbC = mix(bbC, bbSp * 0.8, bbPar);',
    ROOF,
    'diffuseColor.rgb = mix(bbC, bbRc, bbRoof);'
  ].join('\n');
  M.bld2 = worldMapped(new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0, color: 0xffffff, roughness: 0.2, metalness: 0.5 }),
    { name: 'bld2', scale: [1, 1], pre: curtPre, color: curtColor,
      rough: 'roughnessFactor = mix(mix(0.55, 0.14 + 0.1 * bbCh * (1.0 - bbFar), bbWin), 0.92, bbRoof);',
      metal: 'metalnessFactor = mix(0.85 * bbWin, 0.0, bbRoof);',
      emis: FAC_EMIS });

  /* car glass */
  M.glass = new THREE.MeshStandardMaterial({ color: 0x15191d, roughness: 0.08, metalness: 0.2 });

  /* window glow follows the light preset (lighting.js sets BB.preset) */
  var GLOW = { day: 0.0, dusk: 0.35, night: 1.05 };   /* round 6 (Carbon r5c): 1.25 still mapped to white checkerboards */
  BB.updaters.push(function(){
    /* follow the blended sky (sky.js scrubs time continuously); the preset table is only the fallback (audit 2026-12-19) */
    var g = (BB.sky && typeof BB.sky.windows === 'number') ? BB.sky.windows * 0.8 : GLOW[BB.preset]; if (g === undefined) g = 1.0;
    M.bld.emissiveIntensity = g; M.bld2.emissiveIntensity = g * 0.8;
  });

  /* stone uses world-space UVs. Kept for geometry.js; materials above box map in world space in the
     shader, so this is optional now. Same projection as the shader: y faces (x,z), x faces (z,y), z faces (x,y). */
  BB.worldUV = function(geo, scale){
    scale = scale || 1;
    geo.computeVertexNormals();
    var p = geo.attributes.position, n = geo.attributes.normal, uv = [];
    for (var i=0;i<p.count;i++){
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) uv.push(x*scale, z*scale);
      else if (ax >= az) uv.push(z*scale, y*scale);
      else uv.push(x*scale, y*scale);
    }
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return geo;
  };

  /* car paint: clear coated, cached per colour */
  var carCache = {};
  BB.carMat = function(hex){
    if (!carCache[hex]) carCache[hex] = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.38, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.08 });
    return carCache[hex];
  };
})();
