/* lighting.js: sky, environment, lights, fog and haze, tone mapping, water material, post, day/dusk/night presets.
   OWNER: LIGHTING AND PHOTOREALISM agent. No geometry changes here (sky dome and light rigs are fine).

   Hooks other files can rely on:
   BB.setPreset(name)  day | dusk | night, sets BB.preset
   BB.render()         composer render (bloom + grade); app.js calls it every frame
   BB.MAT.water        river material (geometry.js builds the mesh)
   BB.L                { sun, hemi, floods, dome, composer, sunDir } for debugging
   Fog is FogExp2 plus a height haze and sun scattering patched into ShaderChunk.fog_*,
   so every built in material (and ShaderMaterial with fog:true) gets the same haze. */
(function(){
  "use strict";
  var BB = window.BB, scene = BB.scene, renderer = BB.renderer, camera = BB.camera;
  var M = BB.MAT;

  /* ================= 1. height haze + sun scattering in the fog chunks ================= */
  /* plain objects (not Vector3) so UniformsUtils.clone keeps the reference shared across all materials */
  var FOGU = {
    bbFogSun:      { value: { x: 0, y: 1, z: 0 } },
    bbFogSunColor: { value: { r: 1, g: 1, b: 1 } },
    bbFogParams:   { value: { x: 60, y: 3, z: 8, w: 1 } },  /* x: haze scale height m, y: extra density at water, z: sun lobe power, w: on */
    bbEnv:         { value: { x: 0, y: 0, z: 0, w: 0 } }    /* round 4 weather: x snow cover 0..1, y wetness 0..1 (sky.js) */
  };
  /* setValueV3f / V4f accept {x,y,z} and {r,g,b}; keep both shapes */
  Object.keys(THREE.ShaderLib).forEach(function(k){
    var u = THREE.ShaderLib[k].uniforms;
    if (u && u.fogColor){ for (var n in FOGU) u[n] = FOGU[n]; }
  });
  var SC = THREE.ShaderChunk;
  SC.fog_pars_vertex = [
    '#ifdef USE_FOG',
    '  varying float vFogDepth;',
    '  varying vec3 vFogWorld;',
    '#endif'].join('\n');
  SC.fog_vertex = [
    '#ifdef USE_FOG',
    '  vFogDepth = - mvPosition.z;',
    '  vFogWorld = mvPosition.xyz * mat3( viewMatrix ) + cameraPosition;',
    '#endif'].join('\n');
  SC.fog_pars_fragment = [
    '#ifdef USE_FOG',
    '  uniform vec3 fogColor;',
    '  uniform vec3 bbFogSun;',
    '  uniform vec3 bbFogSunColor;',
    '  uniform vec4 bbFogParams;',
    '  uniform vec4 bbEnv;',
    '  varying float vFogDepth;',
    '  varying vec3 vFogWorld;',
    '  #ifdef FOG_EXP2',
    '    uniform float fogDensity;',
    '  #else',
    '    uniform float fogNear;',
    '    uniform float fogFar;',
    '  #endif',
    '#endif'].join('\n');
  SC.fog_fragment = [
    '#ifdef USE_FOG',
    '  #ifdef FOG_EXP2',
    '    float fogFactor;',
    '    vec3 bbFogCol = fogColor;',
    '    if ( bbFogParams.w > 0.5 ) {',
    '      vec3 bbRay = vFogWorld - cameraPosition;',
    '      float bbDist = length( bbRay );',
    '      float bbK = 1.0 / max( bbFogParams.x, 1.0 );',
    '      float bbDy = bbRay.y * bbK;',
    '      float bbE0 = exp( - bbK * max( cameraPosition.y, 0.0 ) );',
    '      float bbH = abs( bbDy ) > 1e-3 ? bbE0 * ( 1.0 - exp( - bbDy ) ) / bbDy : bbE0;',
    '      float bbOpt = fogDensity * bbDist * ( 1.0 + bbFogParams.y * bbH );',
    '      fogFactor = 1.0 - exp( - bbOpt );',
    '      vec3 bbV = bbRay / max( bbDist, 1e-3 );',
    '      float bbSun = pow( max( dot( bbV, bbFogSun ), 0.0 ), bbFogParams.z );',
    '      bbFogCol = mix( fogColor, bbFogSunColor, bbSun );',
    '    } else {',
    '      fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );',
    '    }',
    '    gl_FragColor.rgb = mix( gl_FragColor.rgb, bbFogCol, fogFactor );',
    '  #else',
    '    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );',
    '    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    '  #endif',
    '#endif'].join('\n');

  /* round 4 weather on every lit standard material: snow settles on up facing surfaces above the waterline
     (broken up by world noise, thinner on steep faces), rain darkens and glosses everything. Opt out per
     material with defines BB_NOSNOW (road, glass, cars, lights) or BB_NOWET (water). */
  SC.lights_physical_fragment = [
    '#ifdef USE_FOG',
    '{',
    '  float bbAbove = smoothstep( 2.2, 3.4, vFogWorld.y );',
    '  vec3 bbWNs = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );',
    '  float bbUpF = smoothstep( 0.25, 0.85, bbWNs.y );',
    '  #ifndef BB_NOSNOW',
    '  if ( bbEnv.x > 0.001 ) {',
    '    vec2 bbSp = floor( vFogWorld.xz * 1.7 );',
    '    float bbNz = fract( sin( dot( bbSp, vec2( 12.99, 78.23 ) ) ) * 43758.55 );',
    '    float bbS = bbAbove * smoothstep( 0.0, 1.0, bbEnv.x * 1.25 * bbUpF - bbNz * 0.25 * ( 1.0 - bbEnv.x ) );',
    '    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.89, 0.93 ), bbS );',
    '    roughnessFactor = mix( roughnessFactor, 0.75, bbS );',
    '    metalnessFactor = mix( metalnessFactor, 0.0, bbS );',
    '  }',
    '  #endif',
    '  #ifndef BB_NOWET',
    '  if ( bbEnv.y > 0.001 ) {',
    '    float bbW = bbEnv.y * bbAbove * ( 0.45 + 0.55 * bbUpF );',
    '    diffuseColor.rgb *= 1.0 - 0.3 * bbW;',
    '    roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.3, bbW );',
    '  }',
    '  #endif',
    '}',
    '#endif',
    SC.lights_physical_fragment].join('\n');

  scene.fog = new THREE.FogExp2(0x4a5566, 0.0003);
  scene.background = null;   /* the sky dome draws the background */

  /* ================= 2. sky dome (also the source of scene.environment) ================= */
  var skyU = {
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color() },
    uFogColor: { value: new THREE.Color() }, uFogSunColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
    uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() }, uBelt: { value: new THREE.Color() },
    uSunGlow: { value: 1 }, uSunPow: { value: 8 }, uDisc: { value: 1 }, uDiscSize: { value: 0.9995 },
    uCloud: { value: 0.5 }, uCloudA: { value: 1 }, uStars: { value: 0 }, uHaze: { value: 0.12 }, uHorizW: { value: 0.35 }, uSkyPow: { value: 0.42 }, uEnv: { value: 0 }, uTime: { value: 0 }
  };
  var skyMat = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: [
      'varying vec3 vDir;',
      'void main(){',
      '  vDir = position;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );',
      '  gl_Position.z = gl_Position.w;',
      '}'].join('\n'),
    fragmentShader: [
      'uniform vec3 uZenith, uHorizon, uGround, uFogColor, uFogSunColor, uSunDir, uSunColor, uCloudLit, uCloudShade, uBelt;',
      'uniform float uSunGlow, uSunPow, uDisc, uDiscSize, uCloud, uCloudA, uStars, uHaze, uHorizW, uSkyPow, uEnv, uTime;',
      'varying vec3 vDir;',
      'float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }',
      'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);',
      '  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }',
      'float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }',
      'void main(){',
      '  vec3 d = normalize(vDir);',
      '  float y = d.y, h = max(y, 0.0);',
      '  float mu = dot(d, uSunDir);',
      '  float lobe = pow(max(mu, 0.0), uSunPow);',
      '  vec3 fogc = mix(uFogColor, uFogSunColor, lobe);',
      '  vec3 sky = mix(uHorizon, uZenith, pow(h, uSkyPow));',
      '  sky = mix(sky, fogc, (1.0 - smoothstep(0.0, uHorizW, h)) * 0.55);',
      '  sky += uBelt * smoothstep(-0.02, 0.10, y) * smoothstep(0.38, 0.10, y) * pow(max(-mu, 0.0), 1.5);',
      '  sky += uSunColor * uSunGlow * (0.6 * pow(max(mu, 0.0), 6.0) + 0.12 * pow(max(mu, 0.0), 1.5)) * smoothstep(-0.1, 0.1, y + 0.05);',
      /* cumulus layer: a flat cloud deck projected on a plane, domain warped fbm for puffy heaps,
         self shading by a second density tap toward the sun (lit tops, grey cores and bases) */
      '  if (uCloud > 0.0 && y > 0.0) {',
      '    vec2 p = d.xz / (y + 0.09) * 0.55 + vec2(uTime * 0.003, 0.0);',
      '    vec2 w = vec2(fbm(p * 0.55 + 3.1), fbm(p * 0.55 + 7.7));',
      '    vec2 q = p + (w - 0.5) * 0.55;',
      '    float c = fbm(q) * 0.66 + fbm(q * 4.1 + 11.0) * 0.34;',
      '    float thr = mix(0.80, 0.46, uCloud);',
      '    float dens = smoothstep(thr - 0.02, thr + 0.12, c);   /* round 5b: softer cloud edges (was +0.045, read as cut paper) */',
      '    vec2 sd = normalize(uSunDir.xz + vec2(1e-4)) * 0.16;',
      '    float c2 = fbm(q + sd) * 0.66 + fbm((q + sd) * 4.1 + 11.0) * 0.34;',
      '    float lit = clamp(0.5 + (c - c2) * 9.0, 0.0, 1.0);',
      '    float core = smoothstep(thr + 0.06, thr + 0.32, c);',
      '    vec3 cc = mix(uCloudShade, uCloudLit, clamp(lit * 0.85 + (1.0 - core) * 0.35, 0.0, 1.0));',
      '    cc += uSunColor * uSunGlow * 0.5 * pow(max(mu, 0.0), 3.0) * (1.0 - core * 0.5);',
      '    cc = mix(cc, fogc, (1.0 - smoothstep(0.02, 0.30, y)) * 0.55);',
      '    sky = mix(sky, cc, dens * uCloudA * smoothstep(0.0, 0.10, y));',
      '  }',
      '  if (uStars > 0.0 && y > 0.05) {',
      '    vec2 sp = d.xz / (y + 0.3) * 240.0; vec2 ci = floor(sp);',
      '    float st = step(0.996, h21(ci)) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5));',
      '    sky += vec3(st) * uStars * smoothstep(0.05, 0.4, y);',
      '  }',
      '  if (uEnv < 0.5) sky += uSunColor * uDisc * smoothstep(uDiscSize, uDiscSize + 0.0003, mu);',
      '  float band = 1.0 - smoothstep(-0.01, uHaze, y);',
      '  vec3 col = mix(sky, fogc, band);',
      '  if (uEnv > 0.5 && y < 0.0) col = mix(col, uGround, smoothstep(0.0, -0.25, y));',
      '  gl_FragColor = vec4(col, 1.0);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'].join('\n')
  });
  var dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), skyMat);
  dome.frustumCulled = false; dome.renderOrder = -10;
  dome.onBeforeRender = function(r, s, cam){ dome.position.copy(cam.position); dome.updateMatrixWorld(); };
  scene.add(dome);
  var envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(dome.geometry, skyMat));
  var pmrem = new THREE.PMREMGenerator(renderer);
  var envRT = null;
  function rebuildEnv(){
    skyU.uEnv.value = 1;
    var rt = pmrem.fromScene(envScene, 0.02, 0.1, 1000);
    skyU.uEnv.value = 0;
    if (envRT) envRT.dispose();
    envRT = rt;
    scene.environment = rt.texture;
  }

  /* ================= 3. lights ================= */
  var hemi = new THREE.HemisphereLight(0xbcd3e6, 0x1c2226, 0.3);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  var sc = sun.shadow.camera;
  sc.left = -980; sc.right = 980; sc.top = 980; sc.bottom = -980; sc.near = 10; sc.far = 4200;
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.35;
  sun.shadow.radius = 2.2;   /* PCF in r186 takes a Vogel disk of this radius in texels: soft edge, no extra warning */
  sun.target.position.set(0, 20, 0);
  scene.add(sun); scene.add(sun.target);
  var sunDir = new THREE.Vector3();

  /* round 5 (audit 2026-12-20): the shadow box follows the view instead of one 1960 m box (0.48 m a texel, so railings,
     walkers and cars cast nothing readable). It sits on the orbit target and takes one of four fixed sizes picked from the
     camera's distance, with hysteresis, so its scale only ever changes in a whole step and never breathes as you zoom.
     Its centre is snapped to whole shadow texels in the light's own frame (not world x and z, which is not the texel
     grid for a slanted sun), so moving the view slides the map by exact texels and shadow edges hold still instead of
     crawling. normalBias scales with the texel. ?shadow=fixed restores the old box to compare. */
  var SH_LEVELS = [170, 340, 640, 980], shR = 980, shFixed = new URLSearchParams(location.search).get('shadow') === 'fixed';
  var shDir = new THREE.Vector3(), shC = new THREE.Vector3(), shM = new THREE.Matrix4(), shMi = new THREE.Matrix4(), shO = new THREE.Vector3(), shUp = new THREE.Vector3(0, 1, 0);
  function setShadowSize(r){
    shR = r; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix();
    var texel = 2 * r / sun.shadow.mapSize.x;
    sun.shadow.normalBias = Math.max(0.04, 0.73 * texel);   /* 0.35 at the old 980 m box, 0.06 at 170 m */
  }
  BB.shadowFollow = function(){
    if (shFixed || !BB.controls) return;
    var t = BB.controls.target, d = BB.camera.position.distanceTo(t), need = d * 1.4, r = SH_LEVELS[SH_LEVELS.length - 1], i;
    for (i = 0; i < SH_LEVELS.length; i++) if (SH_LEVELS[i] >= need){ r = SH_LEVELS[i]; break; }
    /* grow at once; shrink only when the smaller box clears the need by 25 percent */
    if (r > shR || (r < shR && r >= need * 1.25)) setShadowSize(r);
    shDir.subVectors(sun.position, sun.target.position); if (shDir.lengthSq() < 1e-6) return; shDir.normalize();
    /* the light's frame, as DirectionalLightShadow builds it: looking along -shDir with world up */
    shM.lookAt(shDir, shO.set(0, 0, 0), Math.abs(shDir.y) > 0.999 ? shUp.set(0, 0, 1) : shUp.set(0, 1, 0)); shMi.copy(shM).invert();
    var step = 2 * shR / sun.shadow.mapSize.x;
    shC.set(t.x, Math.min(t.y, 60), t.z).applyMatrix4(shMi);
    shC.x = Math.round(shC.x / step) * step; shC.y = Math.round(shC.y / step) * step;
    shC.applyMatrix4(shM);
    sun.target.position.copy(shC); sun.target.updateMatrixWorld();
    sun.position.copy(shDir).multiplyScalar(2000).add(shC);
  };

  /* night floodlights on the tower faces the cameras see (+x side and +z arch face); off by day */
  var floods = [];
  [-BB.SPEC.HALF, BB.SPEC.HALF].forEach(function(tz){
    /* far away and narrow so the faces wash evenly (no hot pool on the deck); one on the arch face, one on the river side */
    var sgn = tz < 0 ? 1 : -1;
    [[0, 44, tz + sgn * 95], [90, 18, tz + 45], [-90, 18, tz - 45]].forEach(function(p){   /* round 6 (Carbon r5c): closer and lower so they graze up the stone */
      var s = new THREE.SpotLight(0xffd2a0, 0, 0, 0.2, 0.9, 2);
      s.position.set(p[0], p[1], p[2]);
      s.target.position.set(0, 66, tz);
      scene.add(s); scene.add(s.target); floods.push(s);
    });
  });

  /* ================= 4. the East River ================= */
  function waterNormalTex(){
    var N = 256, hgt = new Float32Array(N*N), i, x, y;
    var waves = [];
    var rs = 97;
    function rr(){ rs = (rs * 16807) % 2147483647; return (rs - 1) / 2147483646; }
    for (i=0;i<48;i++){
      /* integer wave vectors keep the tile seamless; skip near axis aligned ones so no grid shows */
      var kx, ky, km;
      do { kx = Math.round((rr()*2-1) * 22); ky = Math.round((rr()*2-1) * 22); km = Math.sqrt(kx*kx + ky*ky); }
      while (km < 3 || km > 22 || Math.min(Math.abs(kx), Math.abs(ky)) < 1);
      waves.push([kx, ky, rr()*6.283, 1 / Math.pow(km, 1.3)]);
    }
    for (y=0;y<N;y++) for (x=0;x<N;x++){
      var v = 0;
      for (i=0;i<waves.length;i++){ var w = waves[i]; v += w[3] * Math.sin((w[0]*x + w[1]*y) * 6.283 / N + w[2]); }
      hgt[y*N+x] = v;
    }
    var c = document.createElement('canvas'); c.width = c.height = N;
    var ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
    for (y=0;y<N;y++) for (x=0;x<N;x++){
      var dx = hgt[y*N + (x+1)%N] - hgt[y*N + (x-1+N)%N];
      var dy = hgt[((y+1)%N)*N + x] - hgt[((y-1+N)%N)*N + x];
      var nx = -dx * 5.0, ny = -dy * 5.0, nz = 1, l = Math.sqrt(nx*nx + ny*ny + nz*nz);
      var o = (y*N + x) * 4;
      img.data[o] = (nx/l*0.5+0.5)*255; img.data[o+1] = (ny/l*0.5+0.5)*255; img.data[o+2] = (nz/l*0.5+0.5)*255; img.data[o+3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  /* planar mirror reflection: the scene is rendered from a camera mirrored in the plane y = 0 into a
     half resolution HDR target before each frame (see renderReflection); the water shader samples it
     in projective space, distorts it by the ripple normal and smears it vertically by roughness. */
  var waterU = {
    uTime: { value: 0 }, uWaveAmp: { value: 0.13 },
    tRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 },
    uReflI: { value: 1 }, uReflBlur: { value: 0.004 }, uReflDist: { value: 0.03 }, uReflTint: { value: new THREE.Color(1, 1, 1) },
    uTexel: { value: new THREE.Vector2(1/800, 1/450) },
    uGlitDir: { value: new THREE.Vector3(0, 1, 0) }, uGlitCol: { value: new THREE.Color(1, 0.9, 0.7) }, uGlit: { value: 0 }   /* round 5 sun glitter path (from Neon) */
  };
  M.water = new THREE.MeshStandardMaterial({ color: 0x2a3020, roughness: 0.16, metalness: 0.0, envMapIntensity: 0.2, normalMap: waterNormalTex() });
  M.water.defines = { BB_NOSNOW: '', BB_NOWET: '' };
  ['road', 'glass', 'lampGlow'].forEach(function(k){ if (M[k]) M[k].defines = Object.assign(M[k].defines || {}, { BB_NOSNOW: '' }); });
  if (M.glass) M.glass.defines.BB_NOWET = '';
  M.water.onBeforeCompile = function(sh){
    for (var k in waterU) sh.uniforms[k] = waterU[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uReflMat;\nvarying vec4 vReflCoord;\nvarying vec3 vWWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vec4 bbWp = modelMatrix * vec4( transformed, 1.0 );\n  vWWorld = bbWp.xyz;\n  vReflCoord = uReflMat * bbWp;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'uniform float uTime, uWaveAmp, uReflOn, uReflI, uReflBlur, uReflDist;',
        'uniform sampler2D tRefl;',
        'uniform vec3 uReflTint;',
        'uniform vec2 uTexel;',
        'uniform vec3 uGlitDir, uGlitCol;',
        'uniform float uGlit;',
        'varying vec4 vReflCoord;',
        'varying vec3 vWWorld;'].join('\n'))
      .replace('#include <normal_fragment_maps>', [
        'vec3 bbWn;',
        'float bbDist = length( vViewPosition );',
        '{',
        /* world xz in metres, three octaves of the seamless tile at unrelated scales and angles so no repeat shows,
           a large scale slick mask (calm and rough patches) and high frequencies faded out with distance */
        '  vec2 wp = vWWorld.xz;',
        '  float slick = smoothstep( 0.30, 0.72, texture2D( normalMap, wp / 1900.0 ).x ) * 0.6 + smoothstep( 0.35, 0.65, texture2D( normalMap, mat2( 0.8, -0.6, 0.6, 0.8 ) * wp / 610.0 + 0.37 ).y ) * 0.4;',
        '  vec3 n1 = texture2D( normalMap, wp * vec2( 1.0 / 61.0, 1.0 / 41.0 ) + uTime * vec2( 0.006, 0.0025 ) ).xyz * 2.0 - 1.0;',
        '  vec3 n2 = texture2D( normalMap, mat2( 0.8, -0.6, 0.6, 0.8 ) * wp / 19.0 + uTime * vec2( -0.010, 0.007 ) ).xyz * 2.0 - 1.0;',
        '  vec3 n3 = texture2D( normalMap, mat2( 0.28, 0.96, -0.96, 0.28 ) * wp / 5.5 + uTime * vec2( 0.02, -0.013 ) ).xyz * 2.0 - 1.0;',
        '  float far = smoothstep( 120.0, 1400.0, bbDist );',
        '  float amp = uWaveAmp * mix( 0.45, 1.25, slick );',
        '  vec2 slope = ( n1.xy * 0.6 + n2.xy * 0.45 * ( 1.0 - far * 0.6 ) + n3.xy * 0.22 * ( 1.0 - far ) ) * amp;',
        '  bbWn = normalize( vec3( slope.x, 1.0, - slope.y ) );',
        '  normal = normalize( ( viewMatrix * vec4( bbWn, 0.0 ) ).xyz );',
        '}'].join('\n'))
      .replace('#include <opaque_fragment>', [
        '{',
        '  vec3 bbV = normalize( vViewPosition );',
        '  float bbNv = clamp( dot( normal, bbV ), 0.0, 1.0 );',
        '  float bbF = 0.02 + 0.98 * pow( 1.0 - bbNv, 5.0 );',
        '  vec3 bbBody = outgoingLight * ( 1.0 - bbF * 0.85 );',
        '  if ( uReflOn > 0.5 ) {',
        '    vec2 ruv = vReflCoord.xy / vReflCoord.w;',
        '    float dk = uReflDist / ( 1.0 + bbDist * 0.0022 );',
        '    ruv += vec2( bbWn.x * 1.6, bbWn.z * 0.9 ) * dk;   /* round 6: break the long mirror streaks across the crests */',
        '    float bl = uReflBlur * ( 1.0 + bbDist * 0.0012 );',
        '    vec3 rc = texture2D( tRefl, ruv ).rgb * 0.24;',
        '    rc += texture2D( tRefl, ruv + vec2( 0.0,  1.0 ) * bl ).rgb * 0.17;',
        '    rc += texture2D( tRefl, ruv + vec2( 0.0, -1.0 ) * bl ).rgb * 0.17;',
        '    rc += texture2D( tRefl, ruv + vec2( 0.3,  2.2 ) * bl ).rgb * 0.11;',
        '    rc += texture2D( tRefl, ruv + vec2(-0.3, -2.2 ) * bl ).rgb * 0.11;',
        '    rc += texture2D( tRefl, ruv + vec2( 0.0,  3.6 ) * bl ).rgb * 0.06;',
        '    rc += texture2D( tRefl, ruv + vec2( 0.0, -3.6 ) * bl ).rgb * 0.06;',
        '    rc += texture2D( tRefl, ruv + vec2( 1.2, 0.0 ) * uTexel ).rgb * 0.04;',
        '    rc += texture2D( tRefl, ruv - vec2( 1.2, 0.0 ) * uTexel ).rgb * 0.04;',
        '    outgoingLight = bbBody + rc * uReflTint * bbF * uReflI;',
        '  }',
        /* sun glitter: the low sun lays a broken path of sparkles across the river toward the viewer; a tight lobe
           on the rippled normal for the sparkles and a wide one for the sheen around them (round 5, from Neon) */
        '  if ( uGlit > 0.001 ) {',
        '    vec3 gV = normalize( cameraPosition - vWWorld );',
        '    vec3 gH = normalize( uGlitDir + gV );',
        '    float gD = max( dot( bbWn, gH ), 0.0 );',
        '    float gS = pow( gD, 1400.0 ) * 60.0 + pow( gD, 160.0 ) * 1.6 + pow( max( dot( reflect( -gV, vec3( 0.0, 1.0, 0.0 ) ), uGlitDir ), 0.0 ), 40.0 ) * 0.25;',
        '    outgoingLight += uGlitCol * gS * uGlit;',
        '  }',
        /* round 6 (Carbon r5c): wet dark water hugging both caissons (51 x 31 m at z = +-243), so the towers sit in the river */
        '  vec2 cD = max( abs( vec2( vWWorld.x, abs( vWWorld.z ) - 243.0 ) ) - vec2( 25.5, 15.5 ), 0.0 );',
        '  outgoingLight *= 0.5 + 0.5 * smoothstep( 0.0, 12.0, length( cD ) );',
        '}',
        '#include <opaque_fragment>'].join('\n'));
  };
  /* ---- mirror pass ---- */
  var refl = { rt: null, cam: new THREE.PerspectiveCamera(), meshes: null, sz: new THREE.Vector2(), hidden: [] };
  var rN = new THREE.Vector3(0, 1, 0), rP = new THREE.Vector3(0, 0, 0), rCamPos = new THREE.Vector3(), rView = new THREE.Vector3(),
      rLook = new THREE.Vector3(), rTarget = new THREE.Vector3(), rRot = new THREE.Matrix4(), rPlane = new THREE.Plane(),
      rClip = new THREE.Vector4(), rQ = new THREE.Vector4();
  function renderReflection(){
    if (!refl.meshes){
      refl.meshes = [];
      scene.traverse(function(o){ if (o.isMesh && o.material === M.water) refl.meshes.push(o); });
    }
    if (!refl.meshes.length) return;
    /* the mirror pass reuses the frame's shadow map (autoUpdate off); before the first main render it does not
       exist yet and binding nothing to a sampler2DShadow is a GL error, so wait one frame */
    if (!sun.shadow.map) return;
    var visible = refl.meshes.some(function(m){ var o = m; while (o){ if (!o.visible) return false; o = o.parent; } return true; });
    if (!visible) return;
    renderer.getDrawingBufferSize(refl.sz);
    var w = Math.max(2, Math.floor(refl.sz.x * 0.5)), h = Math.max(2, Math.floor(refl.sz.y * 0.5));
    if (!refl.rt){
      refl.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
      waterU.tRefl.value = refl.rt.texture;
    } else if (refl.rt.width !== w || refl.rt.height !== h) refl.rt.setSize(w, h);
    waterU.uTexel.value.set(1 / w, 1 / h);

    camera.updateMatrixWorld();
    rCamPos.setFromMatrixPosition(camera.matrixWorld);
    if (rCamPos.y <= rP.y + 0.05) { waterU.uReflOn.value = 0; return; }
    rView.subVectors(rP, rCamPos).reflect(rN).negate().add(rP);
    rRot.extractRotation(camera.matrixWorld);
    rLook.set(0, 0, -1).applyMatrix4(rRot).add(rCamPos);
    rTarget.subVectors(rP, rLook).reflect(rN).negate().add(rP);
    var vc = refl.cam;
    vc.position.copy(rView);
    vc.up.set(0, 1, 0).applyMatrix4(rRot).reflect(rN);
    vc.lookAt(rTarget);
    vc.near = camera.near; vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    var tm = waterU.uReflMat.value;
    tm.set(0.5, 0, 0, 0.5,  0, 0.5, 0, 0.5,  0, 0, 0.5, 0.5,  0, 0, 0, 1);
    tm.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    /* oblique near plane clipping at the water (Lengyel), as three's Reflector does */
    rPlane.setFromNormalAndCoplanarPoint(rN, rP).applyMatrix4(vc.matrixWorldInverse);
    rClip.set(rPlane.normal.x, rPlane.normal.y, rPlane.normal.z, rPlane.constant);
    var e = vc.projectionMatrix.elements;
    rQ.x = (Math.sign(rClip.x) + e[8]) / e[0];
    rQ.y = (Math.sign(rClip.y) + e[9]) / e[5];
    rQ.z = -1.0;
    rQ.w = (1.0 + e[10]) / e[14];
    rClip.multiplyScalar(2.0 / rClip.dot(rQ));
    e[2] = rClip.x; e[6] = rClip.y; e[10] = rClip.z + 1.0; e[14] = rClip.w;

    refl.meshes.forEach(function(m){ m.visible = false; });
    var oldRT = renderer.getRenderTarget(), oldSAU = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(refl.rt);
    renderer.clear();
    renderer.render(scene, vc);
    renderer.setRenderTarget(oldRT);
    renderer.shadowMap.autoUpdate = oldSAU;
    refl.meshes.forEach(function(m){ m.visible = true; });
    waterU.uReflOn.value = 1;
  }
  BB.updaters.push(function(t){ waterU.uTime.value = t; skyU.uTime.value = t; });

  /* night: skyline windows glow from their own window texture (only if materials.js has not given them one) */
  if (M.bld && M.bld.map && !M.bld.emissiveMap){
    M.bld.emissiveMap = M.bld.map; M.bld.emissive = new THREE.Color(0xffd9a0); M.bld.emissiveIntensity = 0;
  }

  /* ================= 5. post: MSAA HDR target, gentle bloom, vignette + grain ================= */
  var composer = null, bloom = null, grade = null, lastW = 0, lastH = 0, vsz = new THREE.Vector2();
  try {
    var rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new THREE.EffectComposer(renderer, rt);
    composer.addPass(new THREE.RenderPass(scene, camera));
    bloom = new THREE.UnrealBloomPass(new THREE.Vector2(512, 512), 0.2, 0.55, 3.0);
    composer.addPass(bloom);
    composer.addPass(new THREE.OutputPass());
    grade = new THREE.ShaderPass({
      uniforms: { tDiffuse: { value: null }, uVig: { value: 0.22 }, uGrain: { value: 0.018 }, uSeed: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform sampler2D tDiffuse; uniform float uVig, uGrain, uSeed; varying vec2 vUv;',
        'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }',
        'void main(){',
        '  vec4 c = texture2D(tDiffuse, vUv);',
        '  vec2 q = vUv - 0.5; q.x *= 1.3;',
        '  c.rgb *= 1.0 - uVig * smoothstep(0.2, 0.85, dot(q, q) * 2.0);',
        '  c.rgb += (h(gl_FragCoord.xy) - 0.5) * uGrain;',
        '  gl_FragColor = c;',
        '}'].join('\n')
    });
    composer.addPass(grade);
  } catch(e){ composer = null; }
  if (composer){
    BB.render = function(){
      renderer.getSize(vsz);
      if (vsz.x !== lastW || vsz.y !== lastH){
        lastW = vsz.x; lastH = vsz.y;
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(lastW, lastH);
      }
      if (!BB.Q.shot) grade.uniforms.uSeed.value = (grade.uniforms.uSeed.value + 0.618) % 10;
      BB.shadowFollow();
      renderReflection();
      composer.render();
    };
  } else {
    BB.render = function(){ BB.shadowFollow(); renderReflection(); renderer.render(scene, camera); };
  }

  /* ================= 6. presets ================= */
  function dirFrom(azDeg, elDeg){
    /* azimuth measured in the x/z plane from +x toward -z (Manhattan side) */
    var a = azDeg * Math.PI / 180, e = elDeg * Math.PI / 180;
    return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e));
  }
  var C = function(r, g, b){ return [r, g, b]; };
  var PRESETS = BB.PRESETS = {
    day: {
      sunAz: -22, sunEl: 42, sun: C(1.0, 0.94, 0.85), sunI: 5.2, disc: 18, discSize: 0.99993, glow: 0.3, sunPow: 10,
      zenith: C(0.030, 0.100, 0.40), horizon: C(0.40, 0.52, 0.68), ground: C(0.05, 0.07, 0.08), skyPow: 0.55, horizW: 0.16,
      fog: C(0.52, 0.60, 0.72), fogSun: C(0.80, 0.80, 0.78), fogD: 0.00012, hazeH: 70, hazeMul: 1.7, haze: 0.085,
      cloud: 0.78, cloudA: 1.0, cloudLit: C(1.25, 1.24, 1.22), cloudShade: C(0.50, 0.55, 0.66), stars: 0, belt: C(0, 0, 0),
      hemiSky: 0xbcd4f0, hemiGround: 0x2a3034, hemiI: 0.24, envI: 0.45,
      water: 0x44504c, waterEnv: 0.0, waterRough: 0.22, reflI: 0.50, reflTint: C(0.80, 0.86, 0.92), reflBlur: 0.012, reflDist: 0.08, waveAmp: 0.30,
      expo: 0.70, lamp: 0, windows: 0, flood: 0, bloomS: 0.10, bloomT: 4.0, bloomR: 0.5
    },
    dusk: {
      wet: 0.4,
      sunAz: -38, sunEl: 4, sun: C(1.0, 0.58, 0.30), sunI: 2.6, disc: 12, discSize: 0.9999, glow: 1.4, sunPow: 6,
      zenith: C(0.05, 0.10, 0.26), horizon: C(0.26, 0.29, 0.40), ground: C(0.03, 0.03, 0.04),
      fog: C(0.22, 0.24, 0.31), fogSun: C(1.10, 0.58, 0.28), fogD: 0.00013, hazeH: 55, hazeMul: 2.0, haze: 0.07,
      cloud: 0.5, cloudLit: C(0.95, 0.55, 0.50), cloudShade: C(0.20, 0.17, 0.25), stars: 0, belt: C(0.17, 0.08, 0.10),
      hemiSky: 0x8a90b8, hemiGround: 0x1a1a20, hemiI: 0.2, envI: 0.9,
      water: 0x1c2218, waterEnv: 0.0, waterRough: 0.21, reflI: 0.56, reflTint: C(0.85, 0.9, 0.8), reflBlur: 0.012, reflDist: 0.08, waveAmp: 0.28,
      expo: 1.0, lamp: 1.8, windows: 0.5, flood: 3500, bloomS: 0.18, bloomT: 3.0, bloomR: 0.5
    },
    night: {
      wet: 0.5,
      sunAz: -60, sunEl: 38, sun: C(0.62, 0.72, 0.95), sunI: 0.3, disc: 6, discSize: 0.99995, glow: 0.05, sunPow: 12,
      zenith: C(0.004, 0.009, 0.026), horizon: C(0.060, 0.050, 0.052), ground: C(0.008, 0.008, 0.010),
      fog: C(0.040, 0.040, 0.050), fogSun: C(0.05, 0.06, 0.08), fogD: 0.00016, hazeH: 60, hazeMul: 2.0, haze: 0.12,
      cloud: 0.35, cloudLit: C(0.06, 0.05, 0.05), cloudShade: C(0.025, 0.025, 0.03), stars: 0.35, belt: C(0, 0, 0),
      hemiSky: 0x3a4a6a, hemiGround: 0x16120e, hemiI: 0.22, envI: 1.0,
      water: 0x080c0a, waterEnv: 0.0, waterRough: 0.19, reflI: 0.70, reflBlur: 0.012, reflDist: 0.085, waveAmp: 0.28,
      expo: 1.55, lamp: 5.0, windows: 1.3, flood: 11000, bloomS: 0.18, bloomT: 2.1, bloomR: 0.45
    }
  };
  function setC(col, a){ col.setRGB(a[0], a[1], a[2]); }
  /* round 4: applySky(p, skyDir, lightDir, opt) drives everything from one parameter set p (a preset, or the
     blend sky.js computes from the real sun and the weather). skyDir: sun direction for the sky dome, disc and
     haze lobe; lightDir: the shadow casting light (the sun by day, the moon light by night). opt.env false skips
     the PMREM rebuild (sky.js rebuilds it at most a few times a second while time runs). */
  var lastEnvKey = '';
  BB.applySky = function(p, skyDir, lightDir, opt){
    opt = opt || {};
    sunDir.copy(skyDir).normalize();
    waterU.uGlitDir.value.copy(sunDir); setC(waterU.uGlitCol.value, p.sun);
    waterU.uGlit.value = Math.min(1, Math.max(0, sunDir.y * 6 + 0.25)) * Math.min(1, Math.max(0, (1.5 - p.cloud) / 0.6)) * (p.disc > 0 ? 1 : 0) * (p.sunI > 0 ? 1 : 0);
    sun.position.copy(lightDir).normalize().multiplyScalar(2000).add(sun.target.position);
    setC(sun.color, p.sun); sun.intensity = p.sunI;
    hemi.color.setRGB(p.hemiSky[0], p.hemiSky[1], p.hemiSky[2]); hemi.groundColor.setRGB(p.hemiGround[0], p.hemiGround[1], p.hemiGround[2]); hemi.intensity = p.hemiI;

    setC(skyU.uZenith.value, p.zenith); setC(skyU.uHorizon.value, p.horizon); setC(skyU.uGround.value, p.ground);
    setC(skyU.uFogColor.value, p.fog); setC(skyU.uFogSunColor.value, p.fogSun);
    skyU.uSunDir.value.copy(sunDir); setC(skyU.uSunColor.value, p.sun);
    skyU.uSunGlow.value = p.glow; skyU.uSunPow.value = p.sunPow; skyU.uDisc.value = p.disc; skyU.uDiscSize.value = p.discSize;
    setC(skyU.uCloudLit.value, p.cloudLit); setC(skyU.uCloudShade.value, p.cloudShade); setC(skyU.uBelt.value, p.belt || [0,0,0]);
    skyU.uCloud.value = p.cloud; skyU.uStars.value = p.stars; skyU.uHaze.value = p.haze;
    skyU.uSkyPow.value = p.skyPow || 0.42; skyU.uHorizW.value = p.horizW || 0.35; skyU.uCloudA.value = p.cloudA == null ? 1 : p.cloudA;

    setC(scene.fog.color, p.fog); scene.fog.density = p.fogD;
    var fs = FOGU.bbFogSun.value; fs.x = sunDir.x; fs.y = sunDir.y; fs.z = sunDir.z;
    var fc = FOGU.bbFogSunColor.value; fc.r = p.fogSun[0]; fc.g = p.fogSun[1]; fc.b = p.fogSun[2];
    var fp = FOGU.bbFogParams.value; fp.x = p.hazeH; fp.y = p.hazeMul; fp.z = p.sunPow; fp.w = 1;
    var ev = FOGU.bbEnv.value; ev.x = p.snow || 0; ev.y = p.wet || 0;

    scene.environmentIntensity = p.envI;
    if (opt.env !== false) rebuildEnv();

    M.water.color.setRGB(p.water[0], p.water[1], p.water[2]); M.water.envMapIntensity = p.waterEnv; M.water.roughness = p.waterRough;
    waterU.uReflI.value = p.reflI; waterU.uReflBlur.value = p.reflBlur; waterU.uReflDist.value = p.reflDist; waterU.uWaveAmp.value = p.waveAmp;
    setC(waterU.uReflTint.value, p.reflTint || [1, 1, 1]);
    renderer.toneMapping = BB.TM || THREE.NeutralToneMapping;
    renderer.toneMappingExposure = p.expo * (BB.TM_GAIN || 1);
    if (M.lampGlow) M.lampGlow.emissiveIntensity = p.lamp;
    if (M.bld && M.bld.emissiveMap === M.bld.map) M.bld.emissiveIntensity = p.windows;
    floods.forEach(function(s){ s.intensity = p.flood; });
    if (bloom){ bloom.strength = p.bloomS; bloom.threshold = p.bloomT; bloom.radius = p.bloomR; }
    BB.sky = p;
  };
  /* hex colours in the preset tables become rgb triples so sky.js can blend every field */
  function hexRGB(h){ var c = new THREE.Color(h); return [c.r, c.g, c.b]; }
  Object.keys(PRESETS).forEach(function(k){
    var p = PRESETS[k];
    ['hemiSky', 'hemiGround', 'water'].forEach(function(f){ if (typeof p[f] === 'number') p[f] = hexRGB(p[f]); });
    p.belt = p.belt || [0, 0, 0]; p.reflTint = p.reflTint || [1, 1, 1];
    p.skyPow = p.skyPow || 0.42; p.horizW = p.horizW || 0.35; p.cloudA = p.cloudA == null ? 1 : p.cloudA;
    p.snow = 0; p.wet = p.wet || 0;   /* dusk and night carry a damp sheen by default (audit 2026-12-19) */
  });
  BB.dirFrom = dirFrom;
  /* the fixed looks (used when sky.js is absent); sky.js replaces BB.setPreset with real sun times */
  BB.setPresetLook = BB.setPreset = function(name){
    var p = PRESETS[name]; if (!p) return;
    BB.preset = name;
    var d = dirFrom(p.sunAz, p.sunEl);
    BB.applySky(p, d, d);
  };

  BB.L = { sun: sun, hemi: hemi, floods: floods, dome: dome, composer: composer, sunDir: sunDir, sky: skyU, fog: FOGU };
})();
