/* bake.js: turn the finished Seaport scene into a walk grid, once, on the GPU.
   Two top down orthographic renders of the real geometry:
   1. height: everything below 2.2 m, depth packed, so the ground, kerbs, decks and water read as metres.
   2. occupancy: the slab from 0.55 m to 1.7 m, drawn five times into one target, once straight down and four
      times sheared, so vertical walls, railings, lamp posts and hulls leave a footprint a top down view would miss.
   3. tall: the slab one storey up, for the camera.  4. top: the highest surface, for anything in the air.
   The result is NYO.grid: free, height and reach for walking; pass, floor and ceil for a body at any height. Nothing is hand placed, so a change to the
   scene is a change to the collision. */
window.NYO = window.NYO || {};
NYO.bake = function(opt){
  var T = THREE, BB = window.BB, r = BB.renderer, scene = BB.scene;
  opt = opt || {};
  var cell = opt.cell || 0.25, x0 = -256, x1 = 256, z0 = -288, z1 = 224;
  var W = Math.round((x1 - x0) / cell), H = Math.round((z1 - z0) / cell);
  var max = r.capabilities.maxTextureSize;
  while (W > max || H > max){ cell *= 2; W = Math.round((x1 - x0) / cell); H = Math.round((z1 - z0) / cell); }
  /* only the built world is baked: the sky dome, the water, traffic, people and helpers are hidden for it */
  var hide = [], keep = ((NYO.WORLD && NYO.WORLD.bake) || ['ground', 'city', 'row', 'piers', 'ships', 'deck', 'props', 'mlow']).map(function(k){ return BB.G[k]; });
  scene.children.forEach(function(o){ if (keep.indexOf(o) < 0 && o.visible){ o.visible = false; hide.push(o); } });
  var cam = new T.OrthographicCamera(x0, x1, -z0, -z1, 0, 1);
  cam.up.set(0, 0, -1);
  function aim(y, depth, kx, kz){
    cam.left = x0; cam.right = x1; cam.top = -z0; cam.bottom = -z1; cam.near = 0; cam.far = depth;
    cam.position.set(0, y, 0); cam.lookAt(0, y - 1, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    /* shear: view x is world x, view y is world -z, view z is height above the camera (negative below it) */
    cam.projectionMatrix.elements[8] = (kx || 0) * 2 / (x1 - x0);
    cam.projectionMatrix.elements[9] = (kz || 0) * 2 / (z1 - z0);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  var rt = new T.WebGLRenderTarget(W, H, { depthBuffer: true });
  var old = { rt: r.getRenderTarget(), ov: scene.overrideMaterial, bg: scene.background, fog: scene.fog, auto: r.autoClear, sh: r.shadowMap.autoUpdate, tm: r.toneMapping };
  var cc = new T.Color(); r.getClearColor(cc); var ca = r.getClearAlpha();
  scene.background = null; scene.fog = null; r.shadowMap.autoUpdate = false; r.toneMapping = T.NoToneMapping;
  r.setRenderTarget(rt); r.setClearColor(0x000000, 0);

  /* pass 1: height */
  var TOP = 2.2, DEEP = 12.2;
  scene.overrideMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  aim(TOP, DEEP); r.autoClear = true; r.clear(); r.render(scene, cam);
  var px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, px);
  var hgt = new Float32Array(W * H);
  for (var i = 0; i < W * H; i++){
    var a = px[i * 4 + 3];
    var d = a === 0 && px[i * 4] === 0 && px[i * 4 + 1] === 0 && px[i * 4 + 2] === 0 ? 1 :
      px[i * 4] / 255 + px[i * 4 + 1] / 65025 + px[i * 4 + 2] / 16581375 + px[i * 4 + 3] / 4228250625;
    hgt[i] = TOP - d * DEEP;
  }

  /* pass 2: occupancy slab, five projections accumulated */
  scene.overrideMaterial = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
  var LO = 0.55, HI = 1.7, K = 0.3 / (HI - LO);
  r.autoClear = false; r.clear();
  [[0, 0], [K, 0], [-K, 0], [0, K], [0, -K]].forEach(function(s){ aim(HI, HI - LO, s[0], s[1]); r.clearDepth(); r.render(scene, cam); });
  r.readRenderTargetPixels(rt, 0, 0, W, H, px);
  var occ = new Uint8Array(W * H);
  for (i = 0; i < W * H; i++) occ[i] = px[i * 4] > 40 ? 1 : 0;

  /* pass 3: the same, one storey up (2.3 m to 3.4 m): walls, posts and trunks, but not benches, railings or cars.
     The camera boom uses it to tell a building from street furniture. */
  r.clear();
  [[0, 0], [K, 0], [-K, 0], [0, K], [0, -K]].forEach(function(s){ aim(3.4, 1.1, s[0], s[1]); r.clearDepth(); r.render(scene, cam); });
  r.readRenderTargetPixels(rt, 0, 0, W, H, px);
  var tall = new Uint8Array(W * H);
  for (i = 0; i < W * H; i++) tall[i] = px[i * 4] > 40 ? 1 : 0;

  /* pass 4: the top of everything, from 160 m up. Roofs, canopies, the highway deck, mast heads.
     With it the grid knows what is under a body in the air, so roofs can be stood on and flown over. */
  var SKY = 160, DOWN = 172;
  scene.overrideMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  aim(SKY, DOWN); r.autoClear = true; r.clear(); r.render(scene, cam);
  r.readRenderTargetPixels(rt, 0, 0, W, H, px);
  var top = new Float32Array(W * H);
  for (i = 0; i < W * H; i++){
    var e = px[i * 4 + 3] === 0 && px[i * 4] === 0 && px[i * 4 + 1] === 0 && px[i * 4 + 2] === 0 ? 1 :
      px[i * 4] / 255 + px[i * 4 + 1] / 65025 + px[i * 4 + 2] / 16581375 + px[i * 4 + 3] / 4228250625;
    top[i] = Math.max(hgt[i], SKY - e * DOWN);
  }

  scene.overrideMaterial = old.ov; scene.background = old.bg; scene.fog = old.fog; r.autoClear = old.auto;
  r.shadowMap.autoUpdate = old.sh; r.toneMapping = old.tm; r.setRenderTarget(old.rt); r.setClearColor(cc, ca);
  hide.forEach(function(o){ o.visible = true; }); rt.dispose();

  /* rows come back bottom first, and the bottom of the view is the largest z */
  function idx(x, z){
    var c = Math.floor((x - x0) / cell), rw = Math.floor((z1 - z) / cell);
    return c < 0 || rw < 0 || c >= W || rw >= H ? -1 : rw * W + c;
  }
  var MIN = -0.9; /* anything lower is water or the drop off a pier */
  var g = {
    cell: cell, W: W, H: H, x0: x0, x1: x1, z0: z0, z1: z1, occ: occ, hgt: hgt, idx: idx,
    height: function(x, z){ var j = idx(x, z); return j < 0 ? -9 : hgt[j]; },
    solid: function(x, z){ var j = idx(x, z); return j < 0 || occ[j] === 1; },
    /* can a body of radius rad stand at x,z, coming from ground level y */
    free: function(x, z, rad, y){
      for (var a = 0; a < 8; a++){
        var px = x + Math.cos(a * 0.7854) * rad, pz = z + Math.sin(a * 0.7854) * rad, j = idx(px, pz);
        if (j < 0 || occ[j] === 1) return false;
        var h = hgt[j]; if (h < MIN || h - y > 0.42) return false;
      }
      var c = idx(x, z); return c >= 0 && occ[c] === 0 && hgt[c] >= MIN;
    },
    /* nearest standable spot to x,z, spiralling out; used to seat NPCs and pickups on real ground */
    settle: function(x, z, rad){
      rad = rad || 0.4;
      for (var d = 0; d < 30; d += 0.5) for (var a = 0; a < 6.28; a += d ? 0.5 / d : 7){
        var px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = g.height(px, pz);
        if (h > MIN && g.free(px, pz, rad, h)) return [px, pz, h];
      }
      return [x, z, 0];
    },
    /* first blocked point on a segment, for the camera boom */
    cast: function(ax, az, bx, bz){
      var L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / (cell * 0.5));
      for (var s = 1; s <= n; s++){ var t = s / n; if (g.solid(ax + (bx - ax) * t, az + (bz - az) * t)) return Math.max(0, (s - 1) / n); }
      return 1;
    }
  };
  g.tall = tall;
  g.tallAt = function(x, z){ var j = idx(x, z); return j >= 0 && tall[j] === 1; };
  /* reach: every half metre cell a body can get to on foot from the start, flood filled once */
  var RW = W >> 1, RH = H >> 1, rc = cell * 2, reach = new Uint8Array(RW * RH);
  function rj(x, z){ var c = Math.floor((x - x0) / rc), rw = Math.floor((z1 - z) / rc); return c < 0 || rw < 0 || c >= RW || rw >= RH ? -1 : rw * RW + c; }
  g.reach = function(x, z){ var j = rj(x, z); return j >= 0 && reach[j] === 1; };
  g.inside = function(x, z){ var j = idx(x, z); if (j < 0) return false; return !g.reach(x, z) && (hgt[j] >= MIN || occ[j] === 1 || tall[j] === 1); };
  /* ---- the same grid for a body at any height (jumping, jetpack, flight, rooftops) ----
     A column is solid from the ground to its top, except where the ground under it is somewhere a person can
     walk to (under the highway, an awning, a wire) or open water. HEAD is the room a body needs. */
  var HEAD = 1.9, STEP = 0.45;
  g.top = top;
  g.topAt = function(x, z){ var j = idx(x, z); return j < 0 ? 999 : top[j]; };
  function near(x, z){ return g.reach(x, z) || g.reach(x + 0.5, z) || g.reach(x - 0.5, z) || g.reach(x, z + 0.5) || g.reach(x, z - 0.5); }
  g.near = near;
  /* what a body at height y would land on at x,z: the top if it is above it, else the ground below */
  g.floor = function(x, z, y){ var j = idx(x, z); if (j < 0) return -9; return y >= top[j] - STEP ? top[j] : hgt[j]; };
  /* how high the feet may rise at x,z before the head meets something */
  g.ceil = function(x, z, y){ var j = idx(x, z); if (j < 0) return 1e9; return y >= top[j] - STEP ? 1e9 : top[j] - HEAD; };
  /* can a body with its feet at y be at x,z. air: it is not standing, so open water is allowed */
  g.pass = function(x, z, rad, y, air){
    for (var a = 0; a < 9; a++){
      var px = a < 8 ? x + Math.cos(a * 0.7854) * rad : x, pz = a < 8 ? z + Math.sin(a * 0.7854) * rad : z, j = idx(px, pz);
      if (j < 0) return false;
      var t = top[j], h = hgt[j];
      if (y >= t - STEP){ if (!air && t < MIN) return false; continue; }
      if (occ[j] === 1 || tall[j] === 1) return false;
      if (t - y < HEAD || h - y > STEP) return false;
      if (h < MIN){ if (!air) return false; }
      else if (!near(px, pz)) return false;
    }
    return true;
  };
  /* a straight walk between two points with ground under every step */
  g.clear = function(ax, az, bx, bz){ var L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.4); for (var s = 0; s <= n; s++){ var t = n ? s / n : 0; if (!g.reach(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; };
  NYO.reachFrom = function(sx, sz){
    var st = g.settle(sx, sz, 0.36), q = new Int32Array(RW * RH), head = 0, tail = 0, j0 = rj(st[0], st[1]);
    var cx = function(j){ return x0 + (j % RW + 0.5) * rc; }, cz = function(j){ return z1 - (Math.floor(j / RW) + 0.5) * rc; };
    reach[j0] = 1; q[tail++] = j0;
    var nb = [1, -1, RW, -RW];
    while (head < tail){
      var j = q[head++], x = cx(j), z = cz(j), h = g.height(x, z);
      for (var k = 0; k < 4; k++){
        var m = j + nb[k]; if (m < 0 || m >= RW * RH || reach[m]) continue;
        if ((k === 0 && j % RW === RW - 1) || (k === 1 && j % RW === 0)) continue;
        var mx = cx(m), mz = cz(m), mh = g.height(mx, mz);
        if (Math.abs(mh - h) > 0.42 || !g.free(mx, mz, 0.33, mh)) continue;
        reach[m] = 1; q[tail++] = m;
      }
    }
    g.reachN = tail;
    /* seat things only where the player can get to */
    var raw = g.settle;
    g.settle = function(x, z, rad){
      for (var d = 0; d < 40; d += 0.5) for (var a = 0; a < 6.28; a += d ? 0.5 / d : 7){
        var px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (g.reach(px, pz)){ var hh = g.height(px, pz); if (g.free(px, pz, rad || 0.36, hh)) return [px, pz, hh]; }
      }
      return raw(x, z, rad);
    };
    return tail;
  };
  NYO.grid = g; return g;
};

/* what the ears should hear at x,z: how near open water, how near the elevated highway, how covered */
NYO.ambience = function(x, z){
  var g = NYO.grid, near = 60;
  for (var a = 0; a < 8; a++) for (var d = 4; d < near; d += 5){ if (g.height(x + Math.cos(a * 0.7854) * d, z + Math.sin(a * 0.7854) * d) < -0.9){ near = d; break; } }
  var fdr = Math.abs(z - 11);
  return { water: Math.max(0, 1 - near / 45), traffic: Math.max(0.12, 1 - fdr / 70), indoor: fdr < 9 ? 0.5 : 0 };
};

/* a small map of the baked grid: water, ground and what stands on it */
NYO.mapCanvas = function(size){
  var g = NYO.grid, c = document.createElement('canvas'), step = Math.max(1, Math.round(g.W / size));
  c.width = Math.floor(g.W / step); c.height = Math.floor(g.H / step);
  var x = c.getContext('2d'), im = x.createImageData(c.width, c.height), d = im.data;
  for (var r = 0; r < c.height; r++) for (var q = 0; q < c.width; q++){
    var j = (g.H - 1 - r * step) * g.W + q * step, o = (r * c.width + q) * 4, h = g.hgt[j];
    /* canvas row 0 is the smallest z, so north is up the page the way the scene is laid out */
    var x_ = g.x0 + (q * step + 0.5) * g.cell, z_ = g.z0 + (r * step + 0.5) * g.cell;
    var col = h < -0.9 && !g.occ[j] ? [22, 64, 90] : g.reach(x_, z_) ? [222, 213, 192] : g.occ[j] || g.tall[j] ? [20, 27, 36] : [58, 72, 84];
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
};
