
    (function(){
      "use strict";
      function start(){
      var errBox = document.getElementById('err');
      window.addEventListener('error', function(e){ errBox.style.display='block'; errBox.textContent = 'Error: ' + (e.message||e.type); });

      /* ============ spec constants (cables.js) ============ */
      var TOWER_DIST = 486, HALF = 243, SAG = 38, TOWER_Y = 84, DECK_Y = 10;
      var A = 783.2; // solved: A*(cosh(243/A)-1) = 38
      function cableY(z){ return A * Math.cosh(z / A) - A + TOWER_Y - SAG; }
      var CABLE_X = [-8, -6, 6, 8];

      /* ============ renderer / scene ============ */
      var canvas = document.getElementById('view');
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x2c4256);
      scene.fog = new THREE.Fog(0x2c4256, 900, 2600);

      var camera = new THREE.PerspectiveCamera(50, 2, 0.5, 5000);
      var CAM_HOME = new THREE.Vector3(438, 64, 268);
      var TGT_HOME = new THREE.Vector3(0, 34, 0);
      camera.position.copy(CAM_HOME);

      var controls = new THREE.OrbitControls(camera, canvas);
      controls.target.copy(TGT_HOME);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI * 0.52;
      controls.minDistance = 60;
      controls.maxDistance = 1600;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.45;

      /* environment for metals */
      try {
        var pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
      } catch(e) {}

      /* ============ lights ============ */
      var hemi = new THREE.HemisphereLight(0xbcd3e6, 0x2a2f26, 0.55);
      scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xffd9a8, 1.5);
      sun.position.set(-420, 300, -260);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -560; sun.shadow.camera.right = 560;
      sun.shadow.camera.top = 300; sun.shadow.camera.bottom = -300;
      sun.shadow.camera.far = 1800;
      scene.add(sun);
      var fill = new THREE.DirectionalLight(0x9fc4de, 0.35);
      fill.position.set(380, 160, 420);
      scene.add(fill);
      var lampLight = new THREE.PointLight(0xffb35c, 0, 480, 1.8);
      lampLight.position.set(0, 40, 0);
      scene.add(lampLight);

      /* ============ materials ============ */
      /* granite block texture for the towers — coursed ashlar joints */
      var granC = document.createElement('canvas'); granC.width = 256; granC.height = 256;
      var gx = granC.getContext('2d');
      gx.fillStyle = '#8a8172'; gx.fillRect(0,0,256,256);
      for (var gy=0; gy<256; gy+=32){
        var off = (gy/32) % 2 ? 42 : 0;
        for (var gxx=-42; gxx<256; gxx+=84){
          var tone = 118 + Math.floor(Math.random()*22);
          gx.fillStyle = 'rgb(' + (tone+14) + ',' + (tone+4) + ',' + (tone-12) + ')';
          gx.fillRect(gxx+off+2, gy+2, 80, 28);
          gx.fillStyle = 'rgba(255,255,255,0.05)';
          for (var sp=0; sp<26; sp++) gx.fillRect(gxx+off+3+Math.random()*76, gy+3+Math.random()*26, 1.6, 1.6);
        }
      }
      gx.strokeStyle = 'rgba(52,46,38,0.55)'; gx.lineWidth = 2;
      for (var gy2=0; gy2<=256; gy2+=32){ gx.beginPath(); gx.moveTo(0,gy2); gx.lineTo(256,gy2); gx.stroke(); }
      var granTex = new THREE.CanvasTexture(granC);
      granTex.wrapS = granTex.wrapT = THREE.RepeatWrapping; granTex.repeat.set(3, 6);
      var granTexDark = granTex.clone(); granTexDark.repeat.set(3, 2); granTexDark.needsUpdate = true;
      var stoneMat  = new THREE.MeshStandardMaterial({ map: granTex, color: 0xb8b0a0, roughness: 0.94, metalness: 0.0 });
      var stoneDark = new THREE.MeshStandardMaterial({ map: granTexDark, color: 0x8f887c, roughness: 0.97 });
      var woodMat   = new THREE.MeshStandardMaterial({ color: 0x9a7c56, roughness: 0.9 });
      var railMat   = new THREE.MeshStandardMaterial({ color: 0x2e343a, roughness: 0.45, metalness: 0.7 });
      var landMat   = new THREE.MeshStandardMaterial({ color: 0x3c434a, roughness: 1 });
      var steelMat  = new THREE.MeshStandardMaterial({ color: 0x39424c, roughness: 0.38, metalness: 0.85 });
      var cableMat  = new THREE.MeshStandardMaterial({ color: 0x272d33, roughness: 0.32, metalness: 0.9 });
      var suspMat   = new THREE.MeshStandardMaterial({ color: 0xb9c2c9, roughness: 0.45, metalness: 0.7 });
      var deckMat   = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.9 });
      var trussMat  = new THREE.MeshStandardMaterial({ color: 0x46525e, roughness: 0.5, metalness: 0.6 });
      var concMat   = new THREE.MeshStandardMaterial({ color: 0x7a766c, roughness: 0.95 });
      var lampMat   = new THREE.MeshStandardMaterial({ color: 0x333a41, roughness: 0.5, metalness: 0.6 });
      var lampGlowMat = new THREE.MeshStandardMaterial({ color: 0xffc37a, emissive: 0xffa63e, emissiveIntensity: 0.4, roughness: 0.4 });

      function box(w,h,d,mat,x,y,z,parent,shadow){
        var m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
        m.position.set(x,y,z);
        if (shadow !== false){ m.castShadow = true; m.receiveShadow = true; }
        parent.add(m); return m;
      }

      /* ============ groups (build order) ============ */
      var gWater = new THREE.Group(), gTowers = new THREE.Group(),
          gCables = new THREE.Group(), gDeck = new THREE.Group(),
          gSplat = new THREE.Group(), gMeasure = new THREE.Group(),
          gCapture = new THREE.Group();
      scene.add(gWater, gTowers, gCables, gDeck, gSplat, gMeasure, gCapture);
      var buildGroups = [gWater, gTowers, gCables, gDeck];

      /* ============ WATER (water.js) ============ */
      var waterGeo = new THREE.PlaneGeometry(4200, 4200, 90, 90);
      waterGeo.rotateX(-Math.PI/2);
      var waterBase = waterGeo.attributes.position.array.slice();
      var waterMat = new THREE.MeshStandardMaterial({ color: 0x1d4048, roughness: 0.32, metalness: 0.08 });
      var water = new THREE.Mesh(waterGeo, waterMat);
      water.position.y = 0; water.receiveShadow = true;
      gWater.add(water);
      /* shorelines: the East River runs between the towers; land starts
         just beyond each tower, Manhattan (z<0) and Brooklyn (z>0) */
      box(4200, 9, 1500, landMat, 0, 0, -1155, gWater);
      box(4200, 9, 1500, landMat, 0, 0,  1155, gWater);
      box(4200, 7, 10, concMat, 0, 1.5, -402, gWater);
      box(4200, 7, 10, concMat, 0, 1.5,  402, gWater);
      /* skylines */
      var winCanvas = document.createElement('canvas'); winCanvas.width = 64; winCanvas.height = 128;
      var wctx = winCanvas.getContext('2d');
      wctx.fillStyle = '#232a31'; wctx.fillRect(0,0,64,128);
      for (var wy=6; wy<122; wy+=9) for (var wx=5; wx<58; wx+=9){
        wctx.fillStyle = Math.random() > 0.45 ? '#d8b46a' : '#39434d';
        wctx.fillRect(wx, wy, 5, 6);
      }
      var winTex = new THREE.CanvasTexture(winCanvas);
      var bldMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.9 });
      var bldMat2 = new THREE.MeshStandardMaterial({ color: 0x2b333c, roughness: 0.9 });
      function skyline(zc, seed, count, hMin, hMax){
        var rnd = seed;
        function rand(){ rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }
        for (var i=0;i<count;i++){
          var bx = -1250 + i*(2500/count) + rand()*36, bh = hMin + rand()*(hMax-hMin), bw = 34+rand()*30, bd = 34+rand()*30;
          if (Math.abs(bx) < 52) bx += bx < 0 ? -70 : 70; /* keep the bridge corridor clear */
          var b = box(bw, bh, bd, (i%3===0)? bldMat2 : bldMat, bx, 4 + bh/2, zc + (rand()-0.5)*300, gWater);
          b.castShadow = false;
        }
      }
      skyline(-640, 12345, 52, 55, 215); /* Manhattan: tall, dense */
      skyline(660, 98765, 40, 22, 78);   /* Brooklyn: low-rise */

      /* ============ TOWERS (towers.js) ============ */
      /* One massive granite pier pierced by TWO tall pointed Gothic
         arches side by side — the Brooklyn Bridge tower silhouette.
         Three legs (outer, centre, outer) carry the top band. */
      function towerPanel(){
        var W = 34, H = 73; /* deck (y=11) to tower top (y=84) */
        var s = new THREE.Shape();
        s.moveTo(-W/2, 0); s.lineTo(W/2, 0); s.lineTo(W/2, H); s.lineTo(-W/2, H); s.lineTo(-W/2, 0);
        [-8.75, 8.75].forEach(function(cx){
          var hw = 3.9, springY = 42, apexY = 57;
          var hole = new THREE.Path();
          hole.moveTo(cx - hw, 0);
          hole.lineTo(cx - hw, springY);
          hole.quadraticCurveTo(cx - hw, apexY*0.93, cx, apexY);
          hole.quadraticCurveTo(cx + hw, apexY*0.93, cx + hw, springY);
          hole.lineTo(cx + hw, 0);
          hole.lineTo(cx - hw, 0);
          s.holes.push(hole);
        });
        var g = new THREE.ExtrudeGeometry(s, { depth: 11, bevelEnabled: false });
        g.translate(0, 0, -5.5);
        return g;
      }
      /* small US flag — the real towers fly one from the top */
      var flagC = document.createElement('canvas'); flagC.width = 60; flagC.height = 32;
      var fx = flagC.getContext('2d');
      for (var fs=0; fs<7; fs++){ fx.fillStyle = fs%2 ? '#f0ece4' : '#b03a2e'; fx.fillRect(0, fs*5, 60, 5); }
      fx.fillStyle = '#2c3a6e'; fx.fillRect(0, 0, 26, 18);
      fx.fillStyle = '#f0ece4';
      for (var fr=0; fr<4; fr++) for (var fc=0; fc<5; fc++) fx.fillRect(3+fc*5, 2+fr*4, 2, 2);
      var flagTex = new THREE.CanvasTexture(flagC);
      function buildTower(z){
        var t = new THREE.Group();
        /* caisson / pier base, standing in the river */
        box(44, 5, 26, stoneDark, 0, 0.5, 0, t);
        box(38, 12, 20, stoneDark, 0, 2, 0, t);
        /* the pier itself: twin Gothic arches, deck level to top */
        var panel = new THREE.Mesh(towerPanel(), stoneMat);
        panel.position.y = 11; panel.castShadow = true; panel.receiveShadow = true; t.add(panel);
        /* cornice + cap */
        box(35.5, 2.4, 12.4, stoneDark, 0, 81.8, 0, t);
        box(34.5, 1.6, 11.8, stoneMat, 0, 83.8, 0, t);
        /* saddle blocks where cables rest */
        [-8,-6,6,8].forEach(function(x){ box(1.6, 2.2, 3.4, steelMat, x, 85.2, 0, t); });
        /* flag pole + flag */
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7, 6), steelMat);
        pole.position.set(0, 88, 0); t.add(pole);
        var flag = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9),
          new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide }));
        flag.position.set(1.85, 90.2, 0); t.add(flag);
        t.position.z = z;
        gTowers.add(t);
      }
      buildTower(-HALF); buildTower(HALF);

      /* ============ CABLES (cables.js) ============ */
      var ANCH_Z = 585, ANCH_Y = 13;
      function addTube(points, radius, mat, parent){
        var curve = new THREE.CatmullRomCurve3(points);
        var geo = new THREE.TubeGeometry(curve, Math.max(24, points.length), radius, 10, false);
        var m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        parent.add(m); return m;
      }
      CABLE_X.forEach(function(x){
        /* main span — 128 points, requested formula, solved a */
        var pts = [];
        for (var i=0;i<128;i++){
          var z = -HALF + (TOWER_DIST * i) / 127;
          pts.push(new THREE.Vector3(x, cableY(z), z));
        }
        addTube(pts, 0.6, cableMat, gCables);
        /* side spans: tower top down to anchorage */
        [-1, 1].forEach(function(sgn){
          var sp = [];
          for (var j=0;j<=24;j++){
            var t = j/24, zz = sgn * (HALF + (ANCH_Z - HALF) * t);
            var yy = TOWER_Y + (ANCH_Y - TOWER_Y) * (t*t*(3-2*t)) - Math.sin(t*Math.PI)*4;
            sp.push(new THREE.Vector3(x, yy, zz));
          }
          addTube(sp, 0.6, cableMat, gCables);
        });
      });
      /* anchorages */
      [-1,1].forEach(function(sgn){
        box(34, 16, 42, concMat, 0, 6, sgn*ANCH_Z, gCables);
        box(30, 6, 36, stoneDark, 0, 16, sgn*ANCH_Z, gCables);
      });

      /* suspenders — instanced, every 4.6 m, r=0.08, deck y=10 → cable */
      var suspPositions = [];
      for (var sz=-241; sz<=241.01; sz+=4.6) suspPositions.push(sz);
      var suspGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 5);
      var suspCount = suspPositions.length * CABLE_X.length;
      var suspenders = new THREE.InstancedMesh(suspGeo, suspMat, suspCount);
      var dummy = new THREE.Object3D(); var idx = 0;
      suspPositions.forEach(function(z){
        var yTop = cableY(z);
        CABLE_X.forEach(function(x){
          var h = yTop - DECK_Y;
          dummy.position.set(x, DECK_Y + h/2, z);
          dummy.scale.set(1, h, 1);
          dummy.rotation.set(0,0,0);
          dummy.updateMatrix();
          suspenders.setMatrixAt(idx++, dummy.matrix);
        });
      });
      suspenders.instanceMatrix.needsUpdate = true;
      gCables.add(suspenders);

      /* diagonal stays — fan from tower tops to deck (Brooklyn signature) */
      var stayPts = [];
      [-HALF, HALF].forEach(function(tz){
        [-7, 7].forEach(function(x){
          for (var k=1;k<=6;k++){
            var dz = tz + (tz < 0 ? 1 : -1) * k * 27;
            if (Math.abs(dz) > HALF - 12) continue;
            stayPts.push(new THREE.Vector3(x, 79, tz), new THREE.Vector3(11.8 * Math.sign(x), DECK_Y + 1.5, dz));
          }
          for (var k2=1;k2<=3;k2++){
            var dz2 = tz + (tz < 0 ? -1 : 1) * k2 * 32;
            stayPts.push(new THREE.Vector3(x, 79, tz), new THREE.Vector3(11.8 * Math.sign(x), DECK_Y + 1.5, dz2));
          }
        });
      });
      var stayGeo = new THREE.BufferGeometry().setFromPoints(stayPts);
      var stays = new THREE.LineSegments(stayGeo, new THREE.LineBasicMaterial({ color: 0x39434c, transparent: true, opacity: 0.55 }));
      gCables.add(stays);

      /* ============ DECK (deck.js) ============ */
      var DECK_LEN = 1420;
      box(26, 1.4, DECK_LEN, deckMat, 0, DECK_Y - 0.7, 0, gDeck);
      /* roadway canvas texture: lanes */
      var roadC = document.createElement('canvas'); roadC.width = 128; roadC.height = 128;
      var rc = roadC.getContext('2d');
      rc.fillStyle = '#26292e'; rc.fillRect(0,0,128,128);
      rc.fillStyle = '#c8cdd2'; rc.fillRect(62,0,4,128);
      rc.fillStyle = '#8f959c';
      [22, 100].forEach(function(lx){ for (var ly=0; ly<128; ly+=32) rc.fillRect(lx, ly, 3, 18); });
      rc.fillStyle = '#e8a33d'; rc.fillRect(0,0,3,128); rc.fillRect(125,0,3,128);
      var roadTex = new THREE.CanvasTexture(roadC);
      roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 180);
      var road = new THREE.Mesh(new THREE.PlaneGeometry(24, DECK_LEN), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 }));
      road.rotation.x = -Math.PI/2; road.position.y = DECK_Y + 0.02; road.receiveShadow = true;
      gDeck.add(road);
      /* raised central promenade — the bridge's signature walkway,
         carried above the traffic between the two inner cables */
      box(5.6, 0.5, DECK_LEN, woodMat, 0, DECK_Y + 3.1, 0, gDeck);
      [-2.9, 2.9].forEach(function(x){
        box(0.35, 2.6, DECK_LEN, trussMat, x*0.72, DECK_Y + 1.6, 0, gDeck);
        box(0.18, 0.5, DECK_LEN, railMat, x, DECK_Y + 3.6, 0, gDeck);
        box(0.18, 0.18, DECK_LEN, railMat, x, DECK_Y + 2.9, 0, gDeck);
      });
      /* trusses */
      [-12.6, 12.6].forEach(function(x){
        box(0.5, 0.6, DECK_LEN*0.86, trussMat, x, DECK_Y + 4.6, 0, gDeck);
        box(0.5, 0.6, DECK_LEN*0.86, trussMat, x, DECK_Y + 0.6, 0, gDeck);
      });
      var postGeo = new THREE.BoxGeometry(0.4, 4.4, 0.4);
      var nPost = 120;
      var posts = new THREE.InstancedMesh(postGeo, trussMat, nPost*2);
      idx = 0;
      for (var pi=0; pi<nPost; pi++){
        var pz = -610 + pi * (1220/(nPost-1));
        [-12.6, 12.6].forEach(function(x){
          dummy.position.set(x, DECK_Y + 2.5, pz); dummy.scale.set(1,1,1); dummy.rotation.set(0,0,0);
          dummy.updateMatrix(); posts.setMatrixAt(idx++, dummy.matrix);
        });
      }
      posts.instanceMatrix.needsUpdate = true;
      gDeck.add(posts);
      /* diagonal X-bracing between the truss chords */
      var braceGeo = new THREE.BoxGeometry(0.26, 11, 0.26);
      var nBrace = 60;
      var braces = new THREE.InstancedMesh(braceGeo, trussMat, nBrace*2);
      idx = 0;
      for (var bi=0; bi<nBrace; bi++){
        var bz = -602 + bi * (1204/(nBrace-1));
        [-12.6, 12.6].forEach(function(x){
          dummy.position.set(x, DECK_Y + 2.6, bz + 5.1);
          dummy.scale.set(1,1,1);
          dummy.rotation.set((bi % 2 ? -1 : 1) * 1.20, 0, 0);
          dummy.updateMatrix(); braces.setMatrixAt(idx++, dummy.matrix);
        });
      }
      braces.instanceMatrix.needsUpdate = true;
      gDeck.add(braces);
      /* lamps */
      var lampHeads = [];
      for (var lz=-580; lz<=580; lz+=58){
        [-11.5, 11.5].forEach(function(x){
          var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.4, 6), lampMat);
          pole.position.set(x, DECK_Y + 2.7, lz); gDeck.add(pole);
          var head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lampGlowMat);
          head.position.set(x, DECK_Y + 5.5, lz); gDeck.add(head); lampHeads.push(head);
        });
      }
      /* traffic */
      var cars = [];
      var carColors = [0xc94f38, 0xe8e4da, 0x3f6d9e, 0x777d84, 0xd9a441, 0x4a7a5c, 0x222528];
      for (var ci=0; ci<16; ci++){
        var lane = [-8.6, -4.2, 4.2, 8.6][ci % 4];
        var dir = lane < 0 ? 1 : -1;
        var car = new THREE.Group();
        var body = box(1.8, 0.55, 4.1, new THREE.MeshStandardMaterial({ color: carColors[ci % carColors.length], roughness: 0.35, metalness: 0.4 }), 0, 0.55, 0, car);
        box(1.6, 0.5, 2.1, new THREE.MeshStandardMaterial({ color: 0x1c2126, roughness: 0.2, metalness: 0.3 }), 0, 1.05, -0.2, car);
        var hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), lampGlowMat);
        hl.position.set(0.55, 0.6, dir * 2.1); car.add(hl);
        var hl2 = hl.clone(); hl2.position.x = -0.55; car.add(hl2);
        car.position.set(lane, DECK_Y + 0.05, -650 + ci * 82);
        if (dir < 0) car.rotation.y = Math.PI;
        car.userData = { dir: dir, speed: 26 + (ci % 5) * 5 };
        gDeck.add(car); cars.push(car);
      }

      /* ============ SPLAT point cloud (stand-in) ============ */
      function softDot(){
        var c = document.createElement('canvas'); c.width = c.height = 64;
        var x = c.getContext('2d');
        var g = x.createRadialGradient(32,32,2,32,32,30);
        g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.55,'rgba(255,255,255,.55)'); g.addColorStop(1,'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0,0,64,64);
        return new THREE.CanvasTexture(c);
      }
      var splatPts = [], splatCols = [];
      var cStone = new THREE.Color(0xa89f8f), cSteel = new THREE.Color(0x7e93a4),
          cDeck = new THREE.Color(0x596066), cWater = new THREE.Color(0x2c5a68), tmpC = new THREE.Color();
      function pushPt(x,y,z,col,jit){
        splatPts.push(x + (Math.random()-0.5)*jit, y + (Math.random()-0.5)*jit, z + (Math.random()-0.5)*jit);
        tmpC.copy(col).offsetHSL(0, 0, (Math.random()-0.5)*0.07);
        splatCols.push(tmpC.r, tmpC.g, tmpC.b);
      }
      CABLE_X.forEach(function(x){
        for (var i=0;i<2600;i++){ var z = -HALF + Math.random()*TOWER_DIST; pushPt(x, cableY(z), z, cSteel, 0.8); }
        for (var j=0;j<900;j++){ var t = Math.random(), sgn = Math.random()>0.5?1:-1;
          var zz = sgn*(HALF + (ANCH_Z-HALF)*t), yy = TOWER_Y + (ANCH_Y-TOWER_Y)*(t*t*(3-2*t));
          pushPt(x, yy, zz, cSteel, 0.8); }
      });
      suspPositions.forEach(function(z){
        var yTop = cableY(z);
        CABLE_X.forEach(function(x){ for (var i=0;i<7;i++) pushPt(x, DECK_Y + Math.random()*(yTop-DECK_Y), z, cSteel, 0.3); });
      });
      [-HALF, HALF].forEach(function(tz){
        for (var i=0;i<5200;i++){
          var side = Math.random();
          var px = (Math.random()-0.5)*34, py = 11 + Math.random()*72, pz = tz + (Math.random()-0.5)*11;
          if (side < 0.45) px = [-13.5, 0, 13.5][Math.floor(Math.random()*3)] + (Math.random()-0.5)*5.5;
          pushPt(px, py, pz, cStone, 0.7);
        }
      });
      for (var di=0; di<9000; di++) pushPt((Math.random()-0.5)*25, DECK_Y + Math.random()*0.6, (Math.random()-0.5)*1250, cDeck, 0.5);
      for (var wi=0; wi<2600; wi++) pushPt((Math.random()-0.5)*700, 0.4, (Math.random()-0.5)*1500, cWater, 1.6);
      var splatGeo = new THREE.BufferGeometry();
      splatGeo.setAttribute('position', new THREE.Float32BufferAttribute(splatPts, 3));
      splatGeo.setAttribute('color', new THREE.Float32BufferAttribute(splatCols, 3));
      var splatMat = new THREE.PointsMaterial({ size: 1.5, map: softDot(), vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true });
      var splat = new THREE.Points(splatGeo, splatMat);
      splat.renderOrder = 3;
      gSplat.add(splat);
      gSplat.visible = false;

      /* ============ MEASURE helpers (Phase 3) ============ */
      function labelSprite(text, scale){
        var c = document.createElement('canvas'); c.width = 512; c.height = 128;
        var x = c.getContext('2d');
        x.fillStyle = 'rgba(10,14,18,0.85)'; x.fillRect(0,0,512,128);
        x.strokeStyle = '#e8a33d'; x.lineWidth = 5; x.strokeRect(4,4,504,120);
        x.fillStyle = '#f2ead8'; x.font = 'bold 52px ui-monospace, monospace';
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
        sp.scale.set(64*scale, 16*scale, 1); sp.renderOrder = 10;
        return sp;
      }
      function dimLine(a, b, parent){
        var g = new THREE.BufferGeometry().setFromPoints([a,b]);
        parent.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xe8a33d, depthTest: false, transparent: true })));
      }
      dimLine(new THREE.Vector3(-20, 2, -HALF), new THREE.Vector3(-20, 2, HALF), gMeasure);
      var l1 = labelSprite('SPAN 486 m', 1); l1.position.set(-34, 6, 0); gMeasure.add(l1);
      dimLine(new THREE.Vector3(24, 0, -HALF), new THREE.Vector3(24, TOWER_Y, -HALF), gMeasure);
      var l2 = labelSprite('TOWER 84 m', 1); l2.position.set(38, 44, -HALF); gMeasure.add(l2);
      dimLine(new THREE.Vector3(0, TOWER_Y, -HALF), new THREE.Vector3(0, TOWER_Y, HALF), gMeasure);
      dimLine(new THREE.Vector3(0, TOWER_Y - SAG, 0), new THREE.Vector3(0, TOWER_Y, 0), gMeasure);
      var l3 = labelSprite('SAG 38 m', 0.9); l3.position.set(16, 66, 0); gMeasure.add(l3);
      var l4 = labelSprite('a ≈ 783.2', 0.9); l4.position.set(-18, 96, 0); gMeasure.add(l4);
      gMeasure.visible = false;

      /* cable probe marker (math card slider) */
      var probe = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0x5fc9d6, emissive: 0x1d6d7a, emissiveIntensity: 0.9 }));
      probe.position.set(0, cableY(0), 0);
      scene.add(probe);

      /* ============ CAPTURE helpers (Phase 1) ============ */
      var capRing = new THREE.Mesh(new THREE.TorusGeometry(560, 1.1, 8, 90),
        new THREE.MeshBasicMaterial({ color: 0x5fc9d6, transparent: true, opacity: 0.35 }));
      capRing.rotation.x = Math.PI/2; capRing.position.y = 60;
      gCapture.add(capRing);
      var frameMat = new THREE.MeshBasicMaterial({ color: 0x5fc9d6, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      for (var fi=0; fi<40; fi++){
        var ang = (fi/40) * Math.PI * 2;
        var fp = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), frameMat);
        fp.position.set(Math.cos(ang)*560, 60 + Math.sin(fi*1.7)*36, Math.sin(ang)*560);
        fp.lookAt(0, 40, 0);
        gCapture.add(fp);
      }
      var capCounter = document.createElement('div');
      gCapture.visible = false;

      /* ============ phase state machine ============ */
      var PHASES = {
        1: { title: 'Phase 1 — Capture', body: 'A camera sweep collects 1,902 frames around the real bridge — from the promenade, the river and both banks. On stage: the capture orbit and frame planes. Nothing is modelled yet; this is the raw evidence every later step must answer to.',
             readout: '<b>Phase 1 — Capture</b> · 1,902 frames on the orbit' },
        2: { title: 'Phase 2 — Splat ground truth', body: 'The 1,902 frames are fused into a Gaussian Splat: a point-cloud reference that freezes the real bridge\u2019s proportions. The solid model disappears — what remains on stage is the ground truth the agents will be graded against, sampled here from the measured geometry.',
             readout: '<b>Phase 2 — Splat</b> · ground truth point cloud' },
        3: { title: 'Phase 3 — Measure & fit', body: 'Agents extract the numbers from the splat: 486 m between towers, 84 m tower tops, deck at y = 10 — and fit the catenary. The fit is where a = 200 fails: it predicts 167 m of sag. Solving a·(cosh(243/a) − 1) = 38 gives a ≈ 783.2, the value cables.js ships with.',
             readout: '<b>Phase 3 — Measure</b> · span 486 · tower 84 · sag 38 · a ≈ 783.2' },
        4: { title: 'Phase 4 — Agent rebuild', body: 'With measurements locked, the agents write the scene as small modules and assemble it in dependency order: water and anchorages first, then the two stone towers, the four catenary cables, suspenders and stays, and finally the deck with live traffic. Watch the stage — the bridge builds itself in that order.',
             readout: '<b>Phase 4 — Agent rebuild</b> · towers.js · cables.js · deck.js · water.js' },
        5: { title: 'Phase 5 — Side-by-side', body: 'The Golden Temple test: synthetic and splat in one frame. Use the SPLAT ↔ SYNTHETIC slider in the stage corner to blend between them. Where the points and the mesh disagree, the mesh is wrong — that loop is what caught the catenary error in Phase 3.',
             readout: '<b>Phase 5 — Compare</b> · drag the SPLAT ↔ SYNTHETIC slider' }
      };
      var phase = 4, buildT = 1, buildAnim = null;
      var phaseBtns = Array.prototype.slice.call(document.querySelectorAll('.phase-btn'));
      var readout = document.getElementById('readout');
      var compareBox = document.getElementById('compareBox');
      var compareRange = document.getElementById('compareRange');
      var allBridgeMats = [];
      [stoneMat, stoneDark, steelMat, cableMat, suspMat, deckMat, trussMat, concMat, lampMat, woodMat, railMat, landMat].forEach(function(m){ allBridgeMats.push(m); });

      function setBridgeOpacity(o){
        allBridgeMats.forEach(function(m){ m.transparent = o < 1; m.opacity = o; });
        road.material.transparent = o < 1; road.material.opacity = o;
      }
      function applyPhase(p, animateBuild){
        phase = p;
        phaseBtns.forEach(function(b){ b.setAttribute('aria-pressed', String(+b.dataset.phase === p)); });
        document.getElementById('phaseTitle').textContent = PHASES[p].title;
        document.getElementById('phaseBody').textContent = PHASES[p].body;
        readout.innerHTML = PHASES[p].readout;
        gCapture.visible = (p === 1);
        gMeasure.visible = (p === 3);
        compareBox.classList.toggle('on', p === 5);
        if (p === 2){ gSplat.visible = true; splatMat.opacity = 0.95; buildGroups.forEach(function(g){ g.visible = false; }); }
        else if (p === 5){ gSplat.visible = true; buildGroups.forEach(function(g){ g.visible = true; }); applyCompare(); }
        else {
          gSplat.visible = false; setBridgeOpacity(1);
          buildGroups.forEach(function(g){ g.visible = true; });
          if (p === 4 && animateBuild){ buildT = 0; buildAnim = { start: performance.now(), dur: 3400 }; }
          else if (p !== 4){ buildT = 1; buildGroups.forEach(function(g){ g.scale.y = 1; }); }
        }
        if (p === 4 && !animateBuild){ buildT = 1; }
      }
      function applyCompare(){
        var v = (+compareRange.value) / 100; /* 0 = splat, 1 = synthetic */
        splatMat.opacity = 0.95 * (1 - v);
        setBridgeOpacity(0.15 + 0.85 * v);
      }
      compareRange.addEventListener('input', applyCompare);
      phaseBtns.forEach(function(b){
        b.addEventListener('click', function(){ stopRun(); applyPhase(+b.dataset.phase, true); });
      });

      /* run-all tour */
      var runTimer = null;
      function stopRun(){ if (runTimer){ clearInterval(runTimer); runTimer = null; document.getElementById('runBtn').textContent = '▶ Run all 5 phases'; } }
      document.getElementById('runBtn').addEventListener('click', function(){
        if (runTimer){ stopRun(); return; }
        var p = 1; applyPhase(1, true);
        this.textContent = '■ Stop tour';
        var btn = this;
        runTimer = setInterval(function(){
          p++;
          if (p > 5){ stopRun(); return; }
          applyPhase(p, true);
        }, 4200);
      });

      /* toggles */
      var suspBtn = document.getElementById('suspendBtn');
      suspBtn.addEventListener('click', function(){
        suspenders.visible = !suspenders.visible;
        this.setAttribute('aria-pressed', String(suspenders.visible));
        this.textContent = 'Suspenders: ' + (suspenders.visible ? 'on' : 'off');
      });
      var staysBtn = document.getElementById('staysBtn');
      staysBtn.addEventListener('click', function(){
        stays.visible = !stays.visible;
        this.setAttribute('aria-pressed', String(stays.visible));
        this.textContent = 'Diagonal stays: ' + (stays.visible ? 'on' : 'off');
      });

      /* lighting presets */
      var PRESETS = {
        day:   { bg: 0x9fc3dd, fog: 0x9fc3dd, sun: 0xfff2dd, sunI: 1.9, hemiI: 0.85, water: 0x336b74, expo: 1.0, lamp: 0.15, lampLight: 0 },
        dusk:  { bg: 0x2c4256, fog: 0x2c4256, sun: 0xffd9a8, sunI: 1.5, hemiI: 0.55, water: 0x1d4048, expo: 1.05, lamp: 0.5, lampLight: 0.25 },
        night: { bg: 0x0a1420, fog: 0x0a1420, sun: 0x8fb4d8, sunI: 0.35, hemiI: 0.22, water: 0x0d2b38, expo: 0.95, lamp: 1.6, lampLight: 0.7 }
      };
      document.querySelectorAll('[data-light]').forEach(function(b){
        b.addEventListener('click', function(){
          document.querySelectorAll('[data-light]').forEach(function(x){ x.setAttribute('aria-pressed','false'); });
          b.setAttribute('aria-pressed','true');
          var pr = PRESETS[b.dataset.light];
          scene.background.setHex(pr.bg); scene.fog.color.setHex(pr.fog);
          sun.color.setHex(pr.sun); sun.intensity = pr.sunI;
          hemi.intensity = pr.hemiI;
          waterMat.color.setHex(pr.water);
          renderer.toneMappingExposure = pr.expo;
          lampGlowMat.emissiveIntensity = pr.lamp;
          lampLight.intensity = pr.lampLight;
        });
      });

      /* camera buttons */
      var orbitBtn = document.getElementById('orbitBtn');
      orbitBtn.addEventListener('click', function(){
        controls.autoRotate = !controls.autoRotate;
        this.setAttribute('aria-pressed', String(controls.autoRotate));
      });
      document.getElementById('resetBtn').addEventListener('click', function(){
        camera.position.copy(CAM_HOME); controls.target.copy(TGT_HOME);
      });

      /* math slider → probe marker */
      var zRange = document.getElementById('zRange'), zOut = document.getElementById('zOut');
      zRange.addEventListener('input', function(){
        var z = +zRange.value, y = cableY(z);
        zOut.textContent = 'z = ' + z + ' → y = ' + y.toFixed(1);
        probe.position.set(0, y, z);
      });

      /* ============ resize + render loop ============ */
      function resize(){
        var w = canvas.clientWidth, h = canvas.clientHeight;
        if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())){
          renderer.setSize(w, h, false);
          camera.aspect = w / h; camera.updateProjectionMatrix();
        }
      }
      var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) controls.autoRotate = false;
      var lastNow = performance.now(), elapsed = 0;
      function tick(){
        requestAnimationFrame(tick);
        try {
          var nowMs = performance.now();
          var dt = Math.min((nowMs - lastNow) / 1000, 0.05); lastNow = nowMs; elapsed += dt;
          var t = elapsed;
          resize();
          /* water swell */
          if (!reduced){
            var pos = waterGeo.attributes.position;
            for (var i=0;i<pos.count;i++){
              var bx = waterBase[i*3], bz = waterBase[i*3+2];
              pos.array[i*3+1] = Math.sin(bx*0.011 + t*0.7) * 0.55 + Math.cos(bz*0.014 + t*0.5) * 0.55;
            }
            pos.needsUpdate = true;
          }
          /* traffic */
          cars.forEach(function(car){
            car.position.z += car.userData.dir * car.userData.speed * dt;
            if (car.position.z > 690) car.position.z = -690;
            if (car.position.z < -690) car.position.z = 690;
          });
          /* phase 4 build-in: groups rise in module order */
          if (buildAnim){
            var k = (performance.now() - buildAnim.start) / buildAnim.dur;
            if (k >= 1){ k = 1; buildAnim = null; }
            buildT = k;
          }
          if (phase === 4){
            buildGroups.forEach(function(g, gi){
              var local = Math.min(1, Math.max(0, buildT * 1.6 - gi * 0.18));
              g.scale.y = 0.02 + 0.98 * local;
              g.visible = local > 0;
            });
          }
          /* capture ring pulse */
          if (gCapture.visible){ capRing.rotation.z = t * 0.05; capRing.material.opacity = 0.25 + 0.12 * Math.sin(t * 2); }
          probe.material.emissiveIntensity = 0.7 + 0.35 * Math.sin(t * 3);
          controls.update();
          renderer.render(scene, camera);
        } catch(err){
          errBox.style.display = 'block'; errBox.textContent = 'Render error: ' + err.message;
        }
      }
      applyPhase(4, false);
      tick();
      }
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function(){ setTimeout(start, 10); });
      } else { setTimeout(start, 10); }
    })();
    