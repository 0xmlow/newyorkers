/* places.js (round 4): real places at the Brooklyn foot of the bridge, and the park trees that carry the seasons.
   OWNER: coordinator. Loads after geometry.js. Positions come from OpenStreetMap, projected into scene axes
   (+z along the bridge to Brooklyn, bearing 136.3; +x downstream; origin the main span centre):
   Jane's Carousel   way, centre (-153, 333), a square pavilion turned 45 degrees to the bridge
   Empire Stores     55 Water Street, footprint corners (-67, 412) (-123, 470) (-164, 430) (-108, 372)
   Cecconi's Dumbo   inside Empire Stores at (-135, 441), on the Water Street end; Time Out Market on the roof
   Jane's Carousel: the 1922 Philadelphia Toboggan Company carousel, 48 horses in three rows, in Jean Nouvel's
   clear acrylic box (about 22 m square, 9 m high). It turns during opening hours (11:00 to 19:00) and its
   canopy lights burn after dark. Trees: Brooklyn Bridge Park lawns and the Manhattan esplanade, leaf out in
   April, turn in October, bare from late November, snow on them when it snows (lighting.js chunk). */
(function(){
  "use strict";
  var BB = window.BB, M = BB.MAT, G = BB.G, THREE = window.THREE;
  var GY = 3.2;
  var seed = 4242;
  function R(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var merge = THREE.BufferGeometryUtils.mergeGeometries;
  var places = new THREE.Group(); places.name = 'places'; G.water.add(places);
  BB.places = {};

  function canvasTex(w, h, draw, srgb){
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function noDefines(m){ m.defines = Object.assign(m.defines || {}, { BB_NOSNOW: '' }); return m; }

  /* ===================== JANE'S CAROUSEL ===================== */
  (function(){
    var root = new THREE.Group();
    root.position.set(-153, GY, 333);
    root.rotation.y = Math.PI / 4;
    places.add(root);
    var S = 21.9, Hp = 8.8;
    /* pavilion: pale stone floor, slim steel frame, thin flat roof, clear acrylic walls */
    var steel = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.45, metalness: 0.6 });
    var floorM = new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.8 });
    var acrylic = noDefines(new THREE.MeshStandardMaterial({ color: 0xdfe8ec, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide }));
    acrylic.defines.BB_NOWET = '';
    var f = new THREE.Mesh(new THREE.BoxGeometry(S + 1.2, 0.5, S + 1.2), floorM); f.position.y = 0.05; f.receiveShadow = true; root.add(f);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(S + 0.6, 0.55, S + 0.6), steel); roof.position.y = Hp; roof.castShadow = roof.receiveShadow = true; root.add(roof);
    var frame = [];
    for (var k = 0; k <= 8; k++){
      var a = -S/2 + k * S / 8;
      [[a, -S/2], [a, S/2], [-S/2, a], [S/2, a]].forEach(function(p){
        frame.push(new THREE.BoxGeometry(0.14, Hp, 0.14).translate(p[0], Hp/2, p[1]));
      });
    }
    frame.push(new THREE.BoxGeometry(S, 0.12, 0.12).translate(0, 3.2, -S/2), new THREE.BoxGeometry(S, 0.12, 0.12).translate(0, 3.2, S/2),
               new THREE.BoxGeometry(0.12, 0.12, S).translate(-S/2, 3.2, 0), new THREE.BoxGeometry(0.12, 0.12, S).translate(S/2, 3.2, 0));
    var fr = new THREE.Mesh(merge(frame), steel); fr.castShadow = true; root.add(fr);
    var walls = new THREE.Mesh(merge([
      new THREE.PlaneGeometry(S, Hp - 0.3).translate(0, (Hp - 0.3)/2 + 0.3, S/2),
      new THREE.PlaneGeometry(S, Hp - 0.3).translate(0, (Hp - 0.3)/2 + 0.3, -S/2),
      new THREE.PlaneGeometry(S, Hp - 0.3).rotateY(Math.PI/2).translate(S/2, (Hp - 0.3)/2 + 0.3, 0),
      new THREE.PlaneGeometry(S, Hp - 0.3).rotateY(Math.PI/2).translate(-S/2, (Hp - 0.3)/2 + 0.3, 0)]), acrylic);
    walls.renderOrder = 3; root.add(walls);

    /* the carousel itself: it turns as one group */
    var car = new THREE.Group(); car.position.y = 0.3; root.add(car);
    var RAD = 7.3;
    var cream = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.55 });
    var stripes = canvasTex(512, 64, function(x, w, h){
      for (var i = 0; i < 32; i++){ x.fillStyle = i % 2 ? '#efe3c6' : '#b0302b'; x.fillRect(i * w / 32, 0, w / 32 + 1, h); }
      x.fillStyle = '#c9a44a'; x.fillRect(0, h - 7, w, 7); x.fillRect(0, 0, w, 5);
    });
    var canopyM = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 });
    var rimTex = canvasTex(1024, 64, function(x, w, h){
      x.fillStyle = '#efe3c6'; x.fillRect(0, 0, w, h);
      for (var i = 0; i < 24; i++){
        var cx = (i + 0.5) * w / 24;
        x.fillStyle = '#b0302b'; x.beginPath(); x.ellipse(cx, h * 0.5, w / 60, h * 0.32, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#c9a44a'; x.fillRect(cx - w / 48, h * 0.12, 3, h * 0.76);
      }
      x.fillStyle = '#c9a44a'; x.fillRect(0, 0, w, 5); x.fillRect(0, h - 5, w, 5);
    });
    var rimM = new THREE.MeshStandardMaterial({ map: rimTex, roughness: 0.5 });
    var plat = new THREE.Mesh(new THREE.CylinderGeometry(RAD, RAD, 0.45, 48), new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.7 }));
    plat.position.y = 0.22; plat.receiveShadow = true; car.add(plat);
    var core = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.4, 16), new THREE.MeshStandardMaterial({ color: 0xc8b48a, roughness: 0.25, metalness: 0.55 }));
    core.position.y = 2.1; car.add(core);
    var rim = new THREE.Mesh(new THREE.CylinderGeometry(RAD + 0.2, RAD + 0.2, 1.0, 48, 1, true), rimM);
    rim.position.y = 4.15; car.add(rim);
    var cone = new THREE.Mesh(new THREE.ConeGeometry(RAD + 0.35, 2.4, 32, 1, true), canopyM);
    cone.position.y = 5.85; car.add(cone);
    var ceil = new THREE.Mesh(new THREE.CircleGeometry(RAD + 0.15, 48).rotateX(Math.PI/2), cream); ceil.position.y = 3.65; car.add(ceil);
    var fin = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc9a44a, metalness: 0.7, roughness: 0.3 }));
    fin.position.y = 7.2; car.add(fin);
    /* canopy bulbs: lit when it runs and after dark */
    var bulbM = noDefines(new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    var bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), bulbM, 160), dm = new THREE.Object3D();
    for (var b = 0; b < 160; b++){
      var row = b < 96 ? 0 : 1, n = row ? 64 : 96, i2 = row ? b - 96 : b, ang = i2 / n * Math.PI * 2, r = row ? RAD - 1.2 : RAD + 0.25;
      dm.position.set(Math.cos(ang) * r, row ? 3.62 : 3.7 + (i2 % 2) * 0.55, Math.sin(ang) * r); dm.updateMatrix(); bulbs.setMatrixAt(b, dm.matrix);
    }
    car.add(bulbs);
    var glow = new THREE.PointLight(0xffc98a, 0, 26, 2); glow.position.y = 3.2; car.add(glow);
    /* horses: three rows (18, 16, 14), brass poles, each rides up and down on its crank */
    var horseG = merge([
      new THREE.BoxGeometry(0.34, 0.42, 1.05).translate(0, 0, 0),
      new THREE.BoxGeometry(0.22, 0.5, 0.26).rotateX(-0.6).translate(0, 0.32, 0.5),
      new THREE.BoxGeometry(0.2, 0.22, 0.42).translate(0, 0.55, 0.72),
      new THREE.BoxGeometry(0.08, 0.5, 0.1).rotateX(0.5).translate(0.11, -0.38, 0.38),
      new THREE.BoxGeometry(0.08, 0.5, 0.1).rotateX(0.7).translate(-0.11, -0.36, 0.3),
      new THREE.BoxGeometry(0.08, 0.5, 0.1).rotateX(-0.6).translate(0.11, -0.36, -0.38),
      new THREE.BoxGeometry(0.08, 0.5, 0.1).rotateX(-0.8).translate(-0.11, -0.34, -0.42),
      new THREE.BoxGeometry(0.1, 0.42, 0.1).rotateX(-0.9).translate(0, -0.05, -0.62),
      new THREE.BoxGeometry(0.36, 0.08, 0.36).translate(0, 0.25, -0.05)]);
    var horseM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    var poleG = new THREE.CylinderGeometry(0.035, 0.035, 3.3, 6).translate(0, 1.65, 0);
    var poleM = new THREE.MeshStandardMaterial({ color: 0xd6b25c, metalness: 0.85, roughness: 0.25 });
    var NH = 48, horses = new THREE.InstancedMesh(horseG, horseM, NH), poles = new THREE.InstancedMesh(poleG, poleM, NH);
    horses.castShadow = true;
    var hdat = [], cols = [0xf4f1ea, 0xf4f1ea, 0x5b3a24, 0xb8b2a6, 0x2b2522, 0xd8c7a4, 0x8a5a3a], hc = new THREE.Color();
    [[18, 6.3], [16, 5.0], [14, 3.7]].forEach(function(rw, ri){
      for (var j = 0; j < rw[0]; j++){
        var idx = hdat.length;
        hdat.push({ a: j / rw[0] * Math.PI * 2 + ri * 0.2, r: rw[1], ph: R() * 6.283, still: ri === 0 && j % 3 === 0 });
        hc.setHex(cols[Math.floor(R() * cols.length)]); horses.setColorAt(idx, hc);
      }
    });
    car.add(horses); car.add(poles);
    function placeHorses(t){
      hdat.forEach(function(h, i){
        var y = 1.35 + (h.still ? 0 : Math.sin(t * 2.2 + h.ph) * 0.28);
        dm.position.set(Math.cos(h.a) * h.r, y, Math.sin(h.a) * h.r);
        dm.rotation.set(0, -h.a, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); horses.setMatrixAt(i, dm.matrix);
        dm.position.y = 0.4; dm.updateMatrix(); poles.setMatrixAt(i, dm.matrix);
      });
      horses.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
    }
    placeHorses(0);
    var spinT = 0;
    BB.updaters.push(function(t, dt){
      var hr = BB.clock ? BB.clock.hour : 15, open = hr >= 11 && hr < 19 && BB.weather !== 'snow';
      var dark = BB.sky ? Math.min(1, Math.max(0, (BB.sky.lamp - 1) / 6)) : 0;
      bulbM.color.setRGB(1, 0.85, 0.62).multiplyScalar(open || dark > 0.3 ? 1.2 + 2.8 * dark : 0.25);
      glow.intensity = (open || dark > 0.3) ? 40 + 160 * dark : 0;
      if (open && dt > 0){ spinT += dt; car.rotation.y += dt * 0.36; placeHorses(spinT); }
    });
    BB.places.carousel = root;
  })();

  /* ===================== EMPIRE STORES (55 Water Street) ===================== */
  (function(){
    var A = [-67, 412], B = [-123, 470], D = [-108, 372];
    var ux = B[0] - A[0], uz = B[1] - A[1], L = Math.hypot(ux, uz); ux /= L; uz /= L;
    var W = Math.hypot(D[0] - A[0], D[1] - A[1]);
    var cx = (A[0] + B[0]) / 2 + (D[0] - A[0]) / 2, cz = (A[1] + B[1]) / 2 + (D[1] - A[1]) / 2;
    var root = new THREE.Group(); root.position.set(cx, GY, cz); root.rotation.y = Math.atan2(-uz, ux); places.add(root);
    /* local +x runs along A to B (toward Cecconi's end), local +z faces the river */
    var FL = 4.1, NF = 5;
    /* one facade tile: a 4 m bay, five storeys of 1870s brick, iron shuttered windows, arched ground floor */
    function facade(lit){
      return canvasTex(128, 640, function(x, w, h){
        var fh = h / NF;
        if (!lit){
          x.fillStyle = '#6a2f22'; x.fillRect(0, 0, w, h);
          for (var yy = 0; yy < h; yy += 4){ for (var xx = (yy / 4) % 2 ? 0 : 8; xx < w; xx += 16){
            var v = 70 + Math.floor(R() * 34); x.fillStyle = 'rgb(' + (v + 18) + ',' + Math.floor(v * 0.5) + ',' + Math.floor(v * 0.4) + ')'; x.fillRect(xx, yy, 15, 3); } }
          x.fillStyle = 'rgba(30,18,14,0.35)'; x.fillRect(0, 0, 4, h); x.fillRect(w - 4, 0, 4, h);
        } else { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); }
        for (var f = 0; f < NF; f++){
          var top = h - (f + 1) * fh;
          if (f === 0){
            /* ground floor: tall round headed storefront */
            x.fillStyle = lit ? '#b8834c' : '#1d2224';
            x.beginPath(); x.moveTo(22, h - 4); x.lineTo(22, top + fh * 0.42); x.arc(64, top + fh * 0.42, 42, Math.PI, 0); x.lineTo(106, h - 4); x.closePath(); x.fill();
            if (!lit){ x.strokeStyle = '#2c3a33'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#2c3a33'; x.fillRect(62, top + fh * 0.2, 4, fh * 0.8); }
          } else {
            var on = R() < 0.22;
            x.fillStyle = lit ? (on ? '#ffd9a0' : '#000') : '#23292b';
            x.fillRect(40, top + fh * 0.22, 48, fh * 0.6);
            if (!lit){
              x.fillStyle = '#7a3a2b'; x.fillRect(36, top + fh * 0.17, 56, 6);       /* stone lintel */
              x.fillStyle = '#2f3d35'; x.fillRect(28, top + fh * 0.22, 11, fh * 0.6); x.fillRect(89, top + fh * 0.22, 11, fh * 0.6);   /* open iron shutters */
              x.fillStyle = '#3c4a44'; x.fillRect(62, top + fh * 0.22, 4, fh * 0.6);
            }
          }
        }
      }, lit ? true : true);
    }
    var wallTex = facade(false), litTex = facade(true);
    var wall = new THREE.MeshStandardMaterial({ map: wallTex, emissiveMap: litTex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.88 });
    var roofM = new THREE.MeshStandardMaterial({ color: 0x3b3a38, roughness: 0.92 });
    /* seven warehouses, slightly different heights, a courtyard slot cut through the middle */
    var bays = 7, bl = L / bays, parts = [];
    function scaledBox(w, h, d){
      var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
      var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (var fi = 0; fi < 6; fi++) for (var vi = 0; vi < 4; vi++){
        var ix = fi * 4 + vi;
        uv.setX(ix, uv.getX(ix) * dims[fi][0] / 4);
        if (fi < 2 || fi > 3) uv.setY(ix, uv.getY(ix) * dims[fi][1] / (FL * NF));
      }
      return g;
    }
    var pierM = new THREE.MeshStandardMaterial({ color: 0x5c271c, roughness: 0.9 });
    for (var i = 0; i < bays; i++){
      var h = FL * NF + 0.6 + (i % 3) * 0.7 - (i === 3 ? 0.9 : 0);
      var depth = i === 3 ? W * 0.45 : W;
      var zoff = i === 3 ? -W * 0.275 : 0;
      var m = new THREE.Mesh(scaledBox(bl - 0.25, h, depth), [wall, wall, roofM, roofM, wall, wall]);
      m.position.set(-L/2 + (i + 0.5) * bl, h / 2, zoff); m.castShadow = m.receiveShadow = true; root.add(m);
      /* stepped brick parapet cap */
      var cap = new THREE.Mesh(new THREE.BoxGeometry(bl - 0.1, 0.45, depth + 0.3), new THREE.MeshStandardMaterial({ color: 0x5a281d, roughness: 0.9 }));
      cap.position.set(m.position.x, h + 0.2, zoff); cap.castShadow = true; root.add(cap);
      /* round 6 (Carbon r5c): brick piers every bay on the long faces, so low sun rakes across real relief */
      for (var px_ = -bl/2 + 0.2; px_ <= bl/2 - 0.1; px_ += 4.1) [-1, 1].forEach(function(sz){
        var pier = new THREE.Mesh(new THREE.BoxGeometry(0.5, h - 0.4, 0.3), pierM);
        pier.position.set(m.position.x + px_, (h - 0.4) / 2, zoff + sz * (depth / 2 + 0.13)); pier.castShadow = pier.receiveShadow = true; root.add(pier);
      });
    }
    /* rooftop glass addition (Time Out Market and the roof terrace) */
    var glassM = noDefines(new THREE.MeshStandardMaterial({ color: 0x1b2328, roughness: 0.08, metalness: 0.4, emissive: 0xffc98a, emissiveIntensity: 0 }));
    var add = new THREE.Mesh(new THREE.BoxGeometry(bl * 2.4, 4.2, W * 0.55), glassM);
    add.position.set(L/2 - bl * 1.4, FL * NF + 2.7, -W * 0.12); add.castShadow = true; root.add(add);
    /* signs */
    function sign(text, w, h, bg, fg, font){
      var t = canvasTex(1024, Math.round(1024 * h / w), function(x, cw, ch){
        x.fillStyle = bg; x.fillRect(0, 0, cw, ch);
        x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = font.replace('{s}', Math.round(ch * 0.62)); x.fillText(text, cw / 2, ch / 2 + 2);
      });
      var mm = noDefines(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }));
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm);
    }
    var cec = sign("CECCONI'S", 7.5, 1.3, '#16322a', '#f1ead8', 'italic 600 {s}px Didot, "Bodoni 72", Georgia, serif');
    cec.position.set(L/2 + 0.32, 4.6, W * 0.18); cec.rotation.y = Math.PI / 2; root.add(cec);
    var awn = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 9), new THREE.MeshStandardMaterial({ color: 0x16322a, roughness: 0.8 }));
    awn.position.set(L/2 + 0.75, 3.75, W * 0.18); awn.rotation.z = -0.25; root.add(awn);
    var es = sign('EMPIRE STORES', 22, 1.6, '#6a2f22', '#e9dfc8', '700 {s}px "Avenir Next Condensed", "Helvetica Neue", sans-serif');
    es.position.set(0, FL * NF - 1.0, W / 2 + 0.08); root.add(es);
    var tom = sign('TIME OUT MARKET', 9, 1.2, '#d8262e', '#ffffff', '800 {s}px "Helvetica Neue", Arial, sans-serif');
    tom.position.set(L/2 - bl * 1.4, FL * NF + 5.4, -W * 0.12 + W * 0.275 + 0.05); root.add(tom);
    BB.updaters.push(function(){
      var win = BB.sky ? BB.sky.windows : 0, dark = BB.sky ? Math.min(1, Math.max(0, (BB.sky.lamp - 1) / 6)) : 0;
      wall.emissiveIntensity = win * 0.18;   /* round 5: was 1.4, blew the warehouse out to a white block at night */
      glassM.emissiveIntensity = 0.04 + dark * 0.6;
      [cec, es, tom].forEach(function(s){ s.material.emissiveIntensity = 0.05 + dark * 0.7; });
    });
    BB.places.empireStores = root;
  })();

  /* ===================== TREES (seasons) ===================== */
  (function(){
    var spots = [];
    function blocked(x, z){
      if (Math.abs(x) < 26) return true;                                         /* bridge approach */
      if (Math.hypot(x + 153, z - 333) < 19) return true;                       /* carousel */
      if (Math.hypot(x + 115, z - 421) < 50) return true;                       /* Empire Stores */
      if (Math.abs(x + 48) < 22 && Math.abs(z - 380) < 40) return true;         /* Tobacco Warehouse */
      if (z > 0 && x > 50 && z < 452) return true;                              /* the cove (water) */
      return false;
    }
    function tryAdd(x, z){ if (!blocked(x, z)) spots.push([x, z]); }
    for (var i = 0; i < 520 && spots.length < 260; i++){
      var r = R();
      if (r < 0.45) tryAdd(-760 + R() * 1180, 308 + R() * 26);                  /* Brooklyn Bridge Park waterfront lawns */
      else if (r < 0.65) tryAdd(-215 + R() * 185, 340 + R() * 160);             /* between the carousel, Empire Stores and the bridge */
      else if (r < 0.75) tryAdd(60 + R() * 380, 456 + R() * 14);                /* behind the cove */
      else tryAdd(-760 + R() * 1400, -300 - R() * 30);                          /* Manhattan esplanade */
    }
    var N = spots.length;
    var trunkG = new THREE.CylinderGeometry(0.16, 0.3, 1, 6).translate(0, 0.5, 0);
    var ico = function(r, x, y, z){ return new THREE.IcosahedronGeometry(r, 1).translate(x, y, z); };
    var crownG = merge([ico(2.6, 0, 6.2, 0), ico(2.0, 1.5, 5.2, 0.6), ico(2.1, -1.3, 5.5, -0.8), ico(1.8, 0.3, 7.6, -0.5)]);
    /* leaf and twig texture: alpha holes cut by alphaTest, so density follows the season */
    var leafTex = canvasTex(256, 256, function(x, w, h){
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
      for (var k = 0; k < 2600; k++){
        var v = Math.floor(60 + R() * 195); x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        x.beginPath(); x.arc(R() * w, R() * h, 1.5 + R() * 4, 0, Math.PI * 2); x.fill();
      }
    }, false);
    var crownM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, alphaMap: leafTex, alphaTest: 0.3, side: THREE.DoubleSide });
    var trunkM = new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 0.95 });
    var trunks = new THREE.InstancedMesh(trunkG, trunkM, N), crowns = new THREE.InstancedMesh(crownG, crownM, N);
    trunks.castShadow = crowns.castShadow = true; trunks.receiveShadow = crowns.receiveShadow = true;
    var dm = new THREE.Object3D(), tone = [];
    spots.forEach(function(p, k){
      var s = 1.25 + R() * 0.8, th = 4.4 * s;   /* round 6 (Carbon r5c): park trees 10 to 14 m, not saplings */
      dm.position.set(p[0], GY, p[1]); dm.rotation.set(0, R() * 6.28, 0);
      dm.scale.set(s, th, s); dm.updateMatrix(); trunks.setMatrixAt(k, dm.matrix);
      dm.scale.set(s, s, s); dm.updateMatrix(); crowns.setMatrixAt(k, dm.matrix);
      tone.push({ v: R(), a: R() });
    });
    places.add(trunks); places.add(crowns);
    var c = new THREE.Color(), summer = new THREE.Color(0x3d5a26), spring = new THREE.Color(0x7aa244), bare = new THREE.Color(0x4a3f36);
    var fall = [new THREE.Color(0xc4561f), new THREE.Color(0xd99a2b), new THREE.Color(0x9c2f22), new THREE.Color(0xb7862e), new THREE.Color(0x6e6a2c)];
    var landBase = M.land ? M.land.color.clone() : null;
    BB.onSeason = function(s, weather){
      if (!s) return;
      var dense = Math.max(s.leaf, s.autumn * 0.85);
      crownM.alphaTest = 0.14 + (1 - dense) * 0.6;           /* 0.2 full leaf, 0.86 bare twigs */
      tone.forEach(function(t, k){
        c.copy(summer).lerp(spring, s.spring);
        c.multiplyScalar(0.8 + t.v * 0.4);
        if (s.autumn > 0) c.lerp(fall[Math.floor(t.a * fall.length)], Math.min(1, s.autumn * (0.6 + t.v * 0.6)));
        if (dense < 0.4) c.lerp(bare, 1 - dense / 0.4);
        crowns.setColorAt(k, c);
      });
      crowns.instanceColor.needsUpdate = true;
      /* lawns: green in summer, straw and brown in winter */
      if (landBase){ M.land.color.copy(landBase).lerp(new THREE.Color(0x4d5a3e), s.leaf * 0.5).lerp(new THREE.Color(0x55493b), s.winter * 0.35); }
    };
    BB.places.trees = { trunks: trunks, crowns: crowns, count: N };
  })();
})();
