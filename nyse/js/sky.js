/* sky.js: the real sun over Broad Street, the three light states, sky dome, environment, fog and post.
   OWNER: Neon (scene and surface). Loads after core.js.

   Sun: NOAA solar position (the Meeus series) for 40.706833 N, 74.011028 W, from a New York local date and time.
   The three states are fixed to Friday 11 December 2026 at real clock times:
     Day   12:00 ET, sun near its winter noon height (about 26 degrees), so the Broad Street plaza is mostly in shade,
     Dusk  16:40 ET, 12 minutes after the computed sunset, civil twilight,
     Night 19:30 ET.
   Skies: Poly Haven CC0 HDR panoramas (kloofendal_38d_partly_cloudy_puresky for Day, belfast_sunset_puresky for Dusk).
   Each is rotated so its own sun sits at the real solar azimuth; its own sun height is NOT the real one (38 and 2
   degrees in the files), which the build notes say. Below 3 degrees the dome fades into haze, so the hills in the
   panoramas never show at the end of the Wall Street canyon. Night is a measured gradient for a light polluted
   city sky (no photographed night sky with a New York horizon was available); the moonlit panorama is not used. */
(function(){
  'use strict';
  var NY = window.NY, THREE = window.THREE, scene = NY.scene, renderer = NY.renderer;
  var LAT = 40.706833, LON = -74.011028, D2R = Math.PI / 180, R2D = 180 / Math.PI, TZ = 'America/New_York';

  /* ---------- time ---------- */
  var fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function nyParts(ms){ var o = {}; fmt.formatToParts(new Date(ms)).forEach(function(p){ o[p.type] = p.value; }); return { y: +o.year, m: +o.month, d: +o.day, min: +o.hour * 60 + +o.minute + +o.second / 60 }; }
  function nyToUTC(y, m, d, minutes){
    var t = Date.UTC(y, m - 1, d) + minutes * 60000 + 5 * 3600000;
    for (var i = 0; i < 3; i++){ var p = nyParts(t), have = Date.UTC(p.y, p.m - 1, p.d) / 60000 + p.min, want = Date.UTC(y, m - 1, d) / 60000 + minutes; t += (want - have) * 60000; }
    return t;
  }
  NY.nyParts = nyParts; NY.nyToUTC = nyToUTC;

  /* ---------- NOAA solar position ---------- */
  function sunAt(ms){
    var jd = ms / 86400000 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360, M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(M * D2R) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * D2R) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * D2R) * 0.000289;
    var lam = L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * D2R);
    var eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos((125.04 - 1934.136 * T) * D2R);
    var dec = Math.asin(Math.sin(eps * D2R) * Math.sin(lam * D2R));
    var y = Math.pow(Math.tan(eps * D2R / 2), 2);
    var eqt = 4 * R2D * (y * Math.sin(2 * L0 * D2R) - 2 * e * Math.sin(M * D2R) + 4 * e * y * Math.sin(M * D2R) * Math.cos(2 * L0 * D2R) - 0.5 * y * y * Math.sin(4 * L0 * D2R) - 1.25 * e * e * Math.sin(2 * M * D2R));
    var utcMin = ((ms / 60000) % 1440 + 1440) % 1440;
    var tst = utcMin + eqt + 4 * LON, ha = tst / 4 - 180;
    var zen = Math.acos(Math.sin(LAT * D2R) * Math.sin(dec) + Math.cos(LAT * D2R) * Math.cos(dec) * Math.cos(ha * D2R));
    var az = Math.atan2(Math.sin(ha * D2R), Math.cos(ha * D2R) * Math.sin(LAT * D2R) - Math.tan(dec) * Math.cos(LAT * D2R)) * R2D + 180;
    return { az: (az + 360) % 360, el: 90 - zen * R2D };
  }
  NY.sunAt = sunAt;
  /* compass azimuth and elevation to a scene direction (see core.js for the bearing) */
  NY.dirFrom = function(az, el, out){
    var a = (az - NY.BEARING) * D2R, c = Math.cos(el * D2R);
    return (out || new THREE.Vector3()).set(-Math.cos(a) * c, Math.sin(el * D2R), Math.sin(a) * c);
  };
  function sunset(y, m, d){
    var lo = nyToUTC(y, m, d, 14 * 60), hi = nyToUTC(y, m, d, 19 * 60);
    for (var i = 0; i < 30; i++){ var mid = (lo + hi) / 2; if (sunAt(mid).el > -0.833) lo = mid; else hi = mid; }
    return nyParts(lo).min;
  }
  NY.sunset = sunset;

  /* ---------- presets ---------- */
  var DATE = [2026, 12, 11];
  var P = NY.PRESETS = {
    Day:   { min: 12 * 60,      file: 'day.hdr',  sky: 1.0,  exposure: 0.92, sun: [1.0, 0.93, 0.82], sunI: 3.4, hemiSky: [0.62, 0.72, 0.85], hemiGround: [0.35, 0.31, 0.27], hemiI: 0.55, env: 0.75, fog: [0.68, 0.73, 0.80], fogD: 0.0015, flood: 0, windows: 0.12, lamps: 0 },
    Dusk:  { min: 16 * 60 + 40, file: 'dusk.hdr', sky: 0.6,  exposure: 1.0,  sun: [1.0, 0.55, 0.32], sunI: 0.0, hemiSky: [0.30, 0.36, 0.58], hemiGround: [0.18, 0.14, 0.12], hemiI: 0.62, env: 0.7, fog: [0.40, 0.36, 0.44], fogD: 0.0020, flood: 0.75, windows: 0.85, lamps: 1 },
    Night: { min: 19 * 60 + 30, file: null,       sky: 1.0,  exposure: 1.05, sun: [0.6, 0.7, 1.0],   sunI: 0.0, hemiSky: [0.10, 0.11, 0.16], hemiGround: [0.11, 0.08, 0.06], hemiI: 0.4, env: 0.35, fog: [0.06, 0.055, 0.075], fogD: 0.0022, flood: 1, windows: 1, lamps: 1 }
  };

  /* ---------- lights ---------- */
  var sun = NY.sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  var SH = NY.mobile ? 2048 : 4096;
  sun.shadow.mapSize.set(SH, SH);
  Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 10, far: 900 });
  sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  var hemi = NY.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
  scene.add(hemi);
  scene.fog = new THREE.FogExp2(0x9aa4ad, 0.002);

  /* ---------- RGBE (Radiance .hdr) decoder: the bundle has no HDR loader ---------- */
  function decodeHDR(buf){
    var d = new Uint8Array(buf), p = 0, line = '';
    function readLine(){ var s = ''; while (p < d.length && d[p] !== 10) s += String.fromCharCode(d[p++]); p++; return s; }
    while ((line = readLine()) !== '' && p < d.length){}
    var dims = readLine().split(/\s+/), H = +dims[1], W = +dims[3];
    var out = new Float32Array(W * H * 4), row = new Uint8Array(W * 4);
    for (var y = 0; y < H; y++){
      if (d[p] === 2 && d[p+1] === 2){
        p += 4;
        for (var c = 0; c < 4; c++){
          var x = 0;
          while (x < W){ var n = d[p++]; if (n > 128){ n -= 128; var v = d[p++]; while (n--) row[(x++) * 4 + c] = v; } else { while (n--) row[(x++) * 4 + c] = d[p++]; } }
        }
      } else { for (var k = 0; k < W * 4; k++) row[k] = d[p++]; }
      for (x = 0; x < W; x++){
        var e = row[x*4+3], f = e ? Math.pow(2, e - 136) : 0, o = ((H - 1 - y) * W + x) * 4;
        out[o] = row[x*4] * f; out[o+1] = row[x*4+1] * f; out[o+2] = row[x*4+2] * f; out[o+3] = 1;
      }
    }
    var t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.FloatType);
    t.colorSpace = THREE.LinearSRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
    /* sun column in the file, so the panorama can be turned to the real azimuth */
    var best = 0, bu = 0.5;
    for (y = H >> 2; y < H; y++) for (x = 0; x < W; x++){ var i2 = (y * W + x) * 4, L = out[i2] + out[i2+1] + out[i2+2]; if (L > best){ best = L; bu = x / W; } }
    t.userData.sunU = bu;
    return t;
  }

  /* ---------- the dome ---------- */
  var domeU = {
    uMap: { value: null }, uHasMap: { value: 0 }, uRot: { value: 0 }, uGain: { value: 1 },
    uHaze: { value: new THREE.Color() }, uZenith: { value: new THREE.Color(0.05, 0.055, 0.08) }, uHorizon: { value: new THREE.Color(0.32, 0.22, 0.17) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }
  };
  var dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({
    uniforms: domeU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
    fragmentShader: [
      'uniform sampler2D uMap; uniform float uHasMap, uRot, uGain; uniform vec3 uHaze, uZenith, uHorizon, uSunDir, uSunCol; varying vec3 vD;',
      'void main(){',
      '  vec3 d = normalize(vD); vec3 col;',
      '  if (uHasMap > 0.5){',
      '    float u = atan(d.z, d.x) / 6.2831853 + 0.5 - uRot; float v = asin(clamp(d.y,-1.0,1.0)) / 3.1415927 + 0.5;',
      '    col = min(texture2D(uMap, vec2(u, max(v, 0.515))).rgb, vec3(24.0)) * uGain;',
      '  } else {',
      '    float h = clamp(d.y, 0.0, 1.0); col = mix(uHorizon, uZenith, pow(h, 0.45));',
      '  }',
      '  float haze = 1.0 - smoothstep(-0.02, 0.09, d.y);',
      '  col = mix(col, uHaze, haze);',
      '  gl_FragColor = vec4(col, 1.0);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'].join('\n')
  }));
  dome.frustumCulled = false; dome.renderOrder = -10;
  scene.add(dome);
  NY.dome = dome;

  /* environment for reflections: the dome rendered into a PMREM, redone when the state changes */
  var pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(), envRT = null;
  var envDome = new THREE.Mesh(dome.geometry, dome.material); envScene.add(envDome);
  function rebuildEnv(){
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.02, 1, 3000);
    scene.environment = envRT.texture;
  }

  var maps = {};
  function loadMap(file, cb){
    if (maps[file]) return cb(maps[file]);
    NY.pending++;
    fetch('materials/' + file).then(function(r){ return r.arrayBuffer(); }).then(function(b){ maps[file] = decodeHDR(b); NY.pending--; cb(maps[file]); })
      .catch(function(e){ NY.pending--; console.warn('sky', e); cb(null); });
  }

  /* ---------- apply ---------- */
  var sunDir = NY.sunDir = new THREE.Vector3();
  NY.lightState = 'Day';
  NY.lightLevel = { flood: 0, windows: 0, lamps: 0, night: 0 };
  NY.setLight = function(name, cb){
    var p = P[name]; if (!p) return;
    NY.lightState = name;
    var ms = nyToUTC(DATE[0], DATE[1], DATE[2], p.min), s = sunAt(ms);
    NY.sunNow = s; NY.lightTime = p.min;
    NY.dirFrom(s.az, s.el, sunDir);
    sun.color.setRGB(p.sun[0], p.sun[1], p.sun[2]);
    sun.intensity = s.el > 0 ? p.sunI * Math.min(1, s.el / 8) : 0;
    sun.castShadow = sun.intensity > 0;
    hemi.color.setRGB(p.hemiSky[0], p.hemiSky[1], p.hemiSky[2]);
    hemi.groundColor.setRGB(p.hemiGround[0], p.hemiGround[1], p.hemiGround[2]);
    hemi.intensity = p.hemiI;
    scene.fog.color.setRGB(p.fog[0], p.fog[1], p.fog[2]); scene.fog.density = p.fogD;
    domeU.uHaze.value.copy(scene.fog.color);
    domeU.uSunDir.value.copy(sunDir);
    renderer.toneMappingExposure = p.exposure * (NY.TM_GAIN || 1);
    scene.environmentIntensity = p.env;
    NY.lightLevel = { flood: p.flood, windows: p.windows, lamps: p.lamps, night: name === 'Night' ? 1 : name === 'Dusk' ? 0.55 : 0 };
    if (p.file){
      loadMap(p.file, function(t){
        if (NY.lightState !== name) return;
        if (t){
          domeU.uMap.value = t; domeU.uHasMap.value = 1; domeU.uGain.value = p.sky;
          /* turn the panorama: its sun column to the real azimuth, measured as atan(z, x) like the shader */
          var real = Math.atan2(sunDir.z, sunDir.x) / (2 * Math.PI) + 0.5;
          domeU.uRot.value = real - t.userData.sunU;
        } else domeU.uHasMap.value = 0;
        rebuildEnv(); if (cb) cb();
      });
    } else {
      domeU.uHasMap.value = 0;
      domeU.uZenith.value.setRGB(0.012, 0.016, 0.03); domeU.uHorizon.value.setRGB(0.16, 0.11, 0.085);
      rebuildEnv(); if (cb) cb();
    }
    NY.updaters.forEach(function(f){ if (f.onLight) f.onLight(NY.lightLevel, name); });
    if (NY.onLight) NY.onLight(name);
  };

  /* shadow frustum follows the camera's look point so the canyon keeps sharp shadows where you are looking */
  var look = new THREE.Vector3();
  NY.updaters.push(function(){
    look.copy(NY.controls.target);
    sun.target.position.copy(look);
    sun.position.copy(look).addScaledVector(sunDir, 420);
    var ext = Math.min(220, 60 + NY.camera.position.distanceTo(look) * 0.9);
    var c = sun.shadow.camera; if (Math.abs(c.right - ext) > 4){ c.left = c.bottom = -ext; c.right = c.top = ext; c.updateProjectionMatrix(); }
  });

  /* ---------- post: bloom for lamps, floods and lit windows at night ---------- */
  /* the composer's own target has no MSAA: give it 4 samples on desktop (Gemini audit). r186 already defaults to half float. */
  var rt = new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: NY.mobile ? 0 : 4 });
  var composer = NY.composer = new THREE.EffectComposer(renderer, rt);
  composer.addPass(new THREE.RenderPass(scene, NY.camera));
  var bloom = NY.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.45, 1.0);
  composer.addPass(bloom);
  composer.addPass(new THREE.OutputPass());
  NY.render = function(){
    bloom.enabled = NY.lightState !== 'Day' || NY.G.int.visible;
    bloom.strength = NY.lightState === 'Night' ? 0.26 : 0.16;
    composer.render();
  };
})();
