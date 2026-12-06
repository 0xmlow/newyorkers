/* traffic.js (round 4): live traffic on the five lanes, walkers on the promenade, riders on the bike lane.
   OWNER: coordinator. Loads after geometry.js (BB.deckY, BB.deckSlope) and reads BB.clock, BB.sky, BB.weather (sky.js).
   Cars: intelligent driver model per lane (desired speed about the 30 mph limit, 1.3 s headway, 2.5 m jam gap),
   arrivals as a Poisson stream whose rate follows the hour and the day (AM rush into Manhattan, PM rush to
   Brooklyn, thin at night, lighter on weekends), a slow zone at the Manhattan exits in rush hours so queues
   form and roll back, brake lights when a car slows. No trucks or buses (they are barred from the bridge):
   sedans, SUVs, yellow cabs, vans. Head and tail lights brighten with the dark. ?shot=1 freezes everything at
   a deterministic warm state for the hour. Walkers and cyclists scale with the hour and the weather. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G;
  var deckY = BB.deckY, slopeAt = BB.deckSlope;
  var END = BB.SPEC.TOTAL_LEN / 2 - 18;
  var seed = 7777;
  function R(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  /* lanes: x, travel direction along z (+1 toward Brooklyn) */
  var LANES = [{ x: -10.35, dir: -1 }, { x: -7.5, dir: -1 }, { x: -5.1, dir: -1 }, { x: 7.4, dir: 1 }, { x: 10.3, dir: 1 }];
  var TYPES = [
    { name: 'sedan', p: 0.42, w: 1.82, h: 0.72, l: 4.7, cab: [1.6, 0.52, 2.3, -0.25], colors: [0x1d1f22, 0xe6e4df, 0x8a8f96, 0x2c3e5a, 0x6b1f1f, 0x4b4f55, 0xb9bcc0] },
    { name: 'suv',   p: 0.30, w: 1.95, h: 0.95, l: 4.9, cab: [1.78, 0.68, 3.0, -0.35], colors: [0x111316, 0xd9d8d4, 0x5b6068, 0x23303f, 0x3d4a3a, 0x9fa3a8] },
    { name: 'cab',   p: 0.18, w: 1.85, h: 0.75, l: 4.85, cab: [1.62, 0.55, 2.35, -0.25], colors: [0xf2b705] },
    { name: 'van',   p: 0.10, w: 2.0, h: 1.75, l: 5.4, cab: [1.86, 0.5, 1.2, 1.9], colors: [0xf1f1ef, 0x2a2d31, 0xc9cbcd] }
  ];
  var MAXC = 640;
  var unit = new THREE.BoxGeometry(1, 1, 1);
  var bodyM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.45 });
  bodyM.defines = { BB_NOSNOW: '' };
  var cabM = new THREE.MeshStandardMaterial({ color: 0x0f1316, roughness: 0.08, metalness: 0.3 });
  cabM.defines = { BB_NOSNOW: '' };
  var headM = new THREE.MeshBasicMaterial({ color: 0xffffff }); headM.defines = { BB_NOSNOW: '' };
  var tailM = new THREE.MeshBasicMaterial({ color: 0xffffff }); tailM.defines = { BB_NOSNOW: '' };
  var lampPair = function(off){ return THREE.BufferGeometryUtils.mergeGeometries([
    new THREE.BoxGeometry(0.26, 0.12, 0.05).translate(0.62, 0, off), new THREE.BoxGeometry(0.26, 0.12, 0.05).translate(-0.62, 0, off)]); };
  var bodies = new THREE.InstancedMesh(unit, bodyM, MAXC), cabs = new THREE.InstancedMesh(unit, cabM, MAXC);
  var heads = new THREE.InstancedMesh(lampPair(0), headM, MAXC), tails = new THREE.InstancedMesh(lampPair(0), tailM, MAXC);
  var roofSigns = new THREE.InstancedMesh(unit, tailM, MAXC);
  bodies.castShadow = cabs.castShadow = true; bodies.receiveShadow = true;
  [bodies, cabs, heads, tails, roofSigns].forEach(function(m){ m.frustumCulled = false; m.count = 0; G.deck.add(m); });
  var white = new THREE.Color(1, 1, 1);
  for (var i0 = 0; i0 < MAXC; i0++){ heads.setColorAt(i0, white); tails.setColorAt(i0, white); roofSigns.setColorAt(i0, white); bodies.setColorAt(i0, white); }

  /* ---------- demand by hour (vehicles per hour per lane) ---------- */
  function flow(dir, hour, dow){
    var weekend = dow === 0 || dow === 6;
    var base = [110, 70, 50, 45, 70, 220, 520, 980, 1150, 950, 780, 760, 780, 800, 840, 920, 1000, 1060, 980, 820, 640, 520, 380, 220];
    var h = Math.floor(hour) % 24, f = (hour - Math.floor(hour)), v = base[h] + (base[(h + 1) % 24] - base[h]) * f;
    if (weekend) v = v * 0.7 + (hour > 10 && hour < 20 ? 220 : 0);
    if (!weekend && dir < 0 && hour >= 6.5 && hour <= 10) v *= 1.3;     /* AM: into Manhattan */
    if (!weekend && dir > 0 && hour >= 15.5 && hour <= 19.5) v *= 1.3;  /* PM: home to Brooklyn */
    if (BB.weather === 'snow') v *= 0.55; else if (BB.weather === 'rain') v *= 0.85;
    return v;
  }
  function rush(dir, hour, dow){
    if (dow === 0 || dow === 6) return 0;
    if (dir < 0) return Math.max(0, 1 - Math.abs(hour - 8.3) / 1.6);
    return Math.max(0, 1 - Math.abs(hour - 17.6) / 1.8);
  }
  function v0For(){ var v = 12.5 + R() * 3.2; if (BB.weather === 'snow') v *= 0.6; else if (BB.weather === 'rain' || BB.weather === 'fog') v *= 0.82; return v; }

  /* ---------- state: per lane arrays ordered from the front (largest s) ---------- */
  var lanes = LANES.map(function(L){ return { x: L.x, dir: L.dir, cars: [], next: 0 }; });
  function newCar(s, v){
    var r = R(), t = TYPES[0], acc = 0;
    for (var k = 0; k < TYPES.length; k++){ acc += TYPES[k].p; if (r <= acc){ t = TYPES[k]; break; } }
    return { s: s, v: v, v0: v0For(), t: t, col: new THREE.Color(t.colors[Math.floor(R() * t.colors.length)]), brake: 0 };
  }
  var LEN = 2 * END;
  function seedLanes(hour, dow){
    lanes.forEach(function(L){
      L.cars.length = 0;
      var q = flow(L.dir, hour, dow) / 3600, v = 13 * (1 - 0.55 * rush(L.dir, hour, dow)), s = LEN - R() * 30;
      while (s > 0){
        L.cars.push(newCar(s, v * (0.85 + R() * 0.3)));
        var gap = Math.max(7 + v * 1.1, -Math.log(1 - R()) * v / Math.max(q, 0.002));
        /* queue near the Manhattan exit in rush: tight spacing */
        if (L.dir < 0 && s > LEN - 420 && rush(L.dir, hour, dow) > 0.3) gap = Math.min(gap, 7.5 + R() * 3);
        if (L.dir > 0 && s > LEN - 300 && rush(L.dir, hour, dow) > 0.3) gap = Math.min(gap, 8 + R() * 4);
        s -= gap;
      }
      L.next = R() * 3;
    });
  }
  /* IDM step */
  var A = 1.4, Bc = 2.2, S0 = 2.5, TH = 1.3;
  function step(dt, hour, dow){
    lanes.forEach(function(L){
      var cars = L.cars, rz = rush(L.dir, hour, dow);
      for (var i = 0; i < cars.length; i++){
        var c = cars[i], v0 = c.v0;
        /* slow zone at the Manhattan end (signals at the ramps): rush builds a queue */
        var toExit = LEN - c.s;
        if (L.dir < 0 && toExit < 380) v0 *= 1 - 0.75 * rz * (1 - toExit / 380);
        if (L.dir > 0 && toExit < 260) v0 *= 1 - 0.55 * rz * (1 - toExit / 260);
        var free = 1 - Math.pow(c.v / Math.max(v0, 0.5), 4), inter = 0;
        if (i > 0){
          var lead = cars[i - 1], gap = lead.s - c.s - lead.t.l - 0.5;
          var sStar = S0 + Math.max(0, c.v * TH + c.v * (c.v - lead.v) / (2 * Math.sqrt(A * Bc)));
          inter = Math.pow(sStar / Math.max(gap, 0.3), 2);
        }
        var acc = A * (free - inter);
        acc = Math.max(-7, acc);
        c.brake = acc < -0.6 || c.v < 0.8 ? 1 : 0;
        c.v = Math.max(0, c.v + acc * dt);
        c.s += c.v * dt;
      }
      while (cars.length && cars[0].s > LEN) cars.shift();
      /* arrivals */
      L.next -= dt;
      if (L.next <= 0){
        var q = flow(L.dir, hour, dow) / 3600;
        L.next = -Math.log(1 - R()) / Math.max(q, 0.002);
        var last = cars[cars.length - 1];
        if (!last || last.s > 9 + last.t.l) cars.push(newCar(0, last ? Math.min(last.v, 12) : 12));
        else L.next = 0.5;
      }
    });
  }

  /* ---------- draw ---------- */
  var dm = new THREE.Object3D(), tmp = new THREE.Color(), headC = new THREE.Color(), tailC = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function draw(){
    var n = 0, sky = BB.sky || { lamp: 0 }, dark = Math.min(1, Math.max(0, (sky.lamp - 0.5) / 6));
    var gloom = BB.weather === 'rain' || BB.weather === 'fog' || BB.weather === 'snow' ? 0.5 : 0;
    var on = Math.max(dark, gloom);
    headM.color.setRGB(1, 0.95, 0.85).multiplyScalar(0.35 + 4.5 * on);
    tailM.color.setRGB(1, 1, 1).multiplyScalar(0.4 + 2.2 * on);
    lanes.forEach(function(L){
      L.cars.forEach(function(c){
        if (n >= MAXC) return;
        var z = L.dir > 0 ? -END + c.s : END - c.s, y = deckY(z), sl = slopeAt(z), t = c.t;
        var rotY = L.dir > 0 ? 0 : Math.PI, rotX = -sl * (L.dir > 0 ? 1 : -1);
        var fwd = L.dir;
        /* body */
        dm.rotation.set(rotX, rotY, 0, 'YXZ');
        dm.position.set(L.x, y + 0.28 + t.h / 2, z); dm.scale.set(t.w, t.h, t.l); dm.updateMatrix(); bodies.setMatrixAt(n, dm.matrix);
        bodies.setColorAt(n, c.col);
        /* cabin glass */
        dm.position.set(L.x, y + 0.28 + t.h + t.cab[1] / 2 - (t.name === 'van' ? t.h * 0.5 : 0), z + fwd * t.cab[3] * (t.name === 'van' ? 0.7 : 1));
        dm.scale.set(t.cab[0], t.cab[1], t.cab[2]); dm.updateMatrix(); cabs.setMatrixAt(n, dm.matrix);
        if (t.name === 'van'){ dm.position.set(L.x, y + 0.28 + t.h * 0.55, z + fwd * (t.l / 2 - 0.02)); dm.scale.set(t.w * 0.9, t.h * 0.35, 0.06); dm.updateMatrix(); cabs.setMatrixAt(n, dm.matrix); }
        /* lights */
        dm.scale.set(1, 1, 1);
        dm.position.set(L.x, y + 0.28 + t.h * 0.62, z + fwd * (t.l / 2 + 0.02)); dm.updateMatrix(); heads.setMatrixAt(n, dm.matrix);
        dm.position.set(L.x, y + 0.28 + t.h * 0.7, z - fwd * (t.l / 2 + 0.02)); dm.updateMatrix(); tails.setMatrixAt(n, dm.matrix);
        tailC.setRGB(c.brake ? 1.0 : 0.45, c.brake ? 0.04 : 0.02, c.brake ? 0.03 : 0.02); tails.setColorAt(n, tailC);
        if (t.name === 'cab'){
          dm.position.set(L.x, y + 0.28 + t.h + t.cab[1] + 0.14, z); dm.scale.set(0.9, 0.26, 0.3); dm.updateMatrix(); roofSigns.setMatrixAt(n, dm.matrix);
          tmp.setRGB(0.9, 0.75, 0.35); roofSigns.setColorAt(n, tmp);
        } else roofSigns.setMatrixAt(n, zero);
        n++;
      });
    });
    [bodies, cabs, heads, tails, roofSigns].forEach(function(m){
      m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    return n;
  }

  /* ---------- walkers on the promenade, riders in the bike lane ---------- */
  var PROM_TOP = 5.35 + 0.175, PZ = BB.SPEC.TOTAL_LEN / 2 - 64, MAXP = 420, MAXB = 70;
  var walkG = new THREE.CapsuleGeometry(0.22, 1.1, 3, 6).translate(0, 0.77, 0);
  var walkM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  var walkers = new THREE.InstancedMesh(walkG, walkM, MAXP); walkers.frustumCulled = false; walkers.castShadow = true; walkers.count = 0; G.deck.add(walkers);
  var bikeG = THREE.BufferGeometryUtils.mergeGeometries([
    new THREE.BoxGeometry(0.08, 0.7, 1.7).translate(0, 0.45, 0), new THREE.CapsuleGeometry(0.2, 0.55, 3, 6).rotateX(0.35).translate(0, 1.25, -0.1)]);
  var bikers = new THREE.InstancedMesh(bikeG, walkM, MAXB); bikers.frustumCulled = false; bikers.castShadow = true; bikers.count = 0; G.deck.add(bikers);
  var coats = [0x22262b, 0x3b4048, 0x6b2a2a, 0x2c4a6b, 0xb8b2a6, 0x5a4a3a, 0xd9d2c4, 0x1f3b2d, 0x8a2d3b, 0xc98a2b];
  var people = [], riders = [];
  for (var p = 0; p < MAXP; p++){ people.push({ z: -PZ + R() * 2 * PZ, x: -2.1 + R() * 4.2, dir: R() < 0.5 ? -1 : 1, v: 1.1 + R() * 0.5, ph: R() * 6.28 }); walkers.setColorAt(p, tmp.setHex(coats[Math.floor(R() * coats.length)])); }
  for (var b = 0; b < MAXB; b++){ var bd = R() < 0.5 ? -1 : 1; riders.push({ z: -PZ + R() * 2 * PZ, x: bd > 0 ? 5.45 : 4.6, dir: bd, v: 4.5 + R() * 2.5 }); bikers.setColorAt(b, tmp.setHex(coats[Math.floor(R() * coats.length)])); }
  function crowd(hour){
    var h = hour, base = h < 6 ? 0.05 : h < 9 ? 0.25 + (h - 6) * 0.1 : h < 17 ? 0.75 + 0.25 * Math.sin((h - 9) / 8 * Math.PI) : h < 21 ? 0.8 - (h - 17) * 0.12 : 0.2 - (h - 21) * 0.04;
    var w = BB.weather === 'rain' ? 0.3 : BB.weather === 'snow' ? 0.35 : BB.weather === 'fog' ? 0.6 : 1;
    return Math.max(0.03, base) * w;
  }
  function inTower(z){ return Math.abs(Math.abs(z) - BB.SPEC.HALF) < 12; }
  function drawPeople(t, dt, hour){
    var k = crowd(hour), np = Math.round(MAXP * k), nb = Math.round(MAXB * k * (BB.weather === 'snow' ? 0.2 : 1));
    for (var i = 0; i < np; i++){
      var w = people[i];
      w.z += w.dir * w.v * dt; if (w.z > PZ) w.z = -PZ; if (w.z < -PZ) w.z = PZ;
      var y = deckY(w.z) + PROM_TOP, x = w.x;
      if (inTower(w.z)) x = (x < 0 ? -1 : 1) * (5.2 + Math.abs(x) * 0.2);    /* the walkway passes round the centre leg */
      w.px = x; w.py = y; w.pz = w.z;
      dm.position.set(x, y + Math.abs(Math.sin(t * 5 + w.ph)) * 0.04, w.z); dm.rotation.set(0, w.dir > 0 ? 0 : Math.PI, 0); dm.scale.set(1, 0.92 + (i % 5) * 0.04, 1);
      dm.updateMatrix(); walkers.setMatrixAt(i, dm.matrix);
    }
    BB._peopleN = np;
    if (BB.walkerDraw && BB.walkerDraw(people, np, t)) np = 0;   /* round 5: real figures (walkers.js) replace the capsules */
    for (var j = 0; j < nb; j++){
      var r = riders[j];
      r.z += r.dir * r.v * dt; if (r.z > END) r.z = -END; if (r.z < -END) r.z = END;
      dm.position.set(r.x, deckY(r.z) + 0.05, r.z); dm.rotation.set(-slopeAt(r.z) * r.dir, r.dir > 0 ? 0 : Math.PI, 0, 'YXZ'); dm.scale.set(1, 1, 1);
      dm.updateMatrix(); bikers.setMatrixAt(j, dm.matrix);
    }
    walkers.count = np; bikers.count = nb;
    walkers.instanceMatrix.needsUpdate = bikers.instanceMatrix.needsUpdate = true;
    if (walkers.instanceColor) walkers.instanceColor.needsUpdate = true;
    if (bikers.instanceColor) bikers.instanceColor.needsUpdate = true;
  }

  /* ---------- clock ---------- */
  var seededFor = null, simT = 0;
  BB.updaters.push(function(t, dt){
    var clk = BB.clock || { hour: 17, dow: 3, utc: 0 };
    var key = Math.round(clk.hour * 4) + '|' + clk.dow + '|' + BB.weather;
    /* reseed on a jump in time (slider, buttons) so the road matches the hour at once; time lapse runs live */
    if (seededFor === null || Math.abs(clk.utc - seededFor.utc) > 20 * 60000 || seededFor.weather !== BB.weather){
      seed = 7777; seedLanes(clk.hour, clk.dow);
      if (!dt){ simT = 0; for (var w = 0; w < 30; w++) step(0.5, clk.hour, clk.dow); }   /* settle the shot state */
    }
    seededFor = { key: key, utc: clk.utc, weather: BB.weather };
    if (dt > 0){ var sub = Math.min(4, Math.ceil(dt / 0.05)); for (var i = 0; i < sub; i++) step(dt / sub, clk.hour, clk.dow); }
    draw();
    drawPeople(t, dt, clk.hour);
  });
  BB.traffic = { lanes: lanes, count: function(){ return lanes.reduce(function(a, L){ return a + L.cars.length; }, 0); } };
})();
