/* tex.js: photographed PBR texture sets and the shared material library.
   OWNER: Neon (scene and surface).
   Every hero surface uses a photoscanned CC0 set from Poly Haven (tex/SOURCES.md): albedo, OpenGL normal, and ARM
   (ambient occlusion in R, roughness in G, metalness in B, which is three.js's own channel layout).
   Geometry carries UVs in metres; each set is tiled at its scanned real world size (SIZE, metres per tile). */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, renderer = BB.renderer;
  var loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  var SIZE = {
    brick_wall_001: 3.0, red_brick_03: 1.0, brick_4: 0.5, brick_wall_006: 3.0, cobblestone_floor_03: 2.4, large_grey_tiles: 3.0,
    weathered_planks: 2.0, corrugated_iron: 1.12, roof_slates_02: 3.0, rusty_painted_metal: 2.2, old_wood_floor: 3.0, asphalt_02: 3.0,
    concrete_wall_004: 2.0, granite_wall: 1.9, brick_wall_09: 2.01, cobblestone_01: 2.4, concrete_pavement_02: 1.8, leafy_grass: 2.0, fabric_pattern_05: 0.5, green_metal_rust: 1.0, rough_wood: 0.5, painted_metal_shutter: 2.0
  };
  BB.TEXSIZE = SIZE;
  var cache = {};
  function load(file, srgb){
    if (cache[file]) return cache[file];
    BB.pending++;
    var t = loader.load('tex/' + file, function(){ BB.pending--; }, undefined, function(){ BB.pending--; BB.fail('texture missing: ' + file); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return (cache[file] = t);
  }
  /* a material from a set. o: { tint, rough (multiplier), metal, scale (extra tiling), noDiff, normalScale, env } */
  BB.pbr = function(id, o){
    o = o || {};
    var s = 1 / ((SIZE[id] || 1) * (o.scale || 1));
    function rep(t){ t = t.clone(); t.repeat.set(s, s); t.needsUpdate = true; return t; }
    var p = {
      color: new THREE.Color(o.tint == null ? 0xffffff : o.tint),
      normalMap: rep(load(id + '_nor.jpg')), normalScale: new THREE.Vector2(o.normalScale || 1, o.normalScale || 1),
      roughness: o.rough == null ? 1 : o.rough, metalness: o.metal == null ? 1 : o.metal,
      envMapIntensity: o.env == null ? 1 : o.env
    };
    var arm = rep(load(id + '_arm.jpg'));
    p.aoMap = arm; p.roughnessMap = arm; p.metalnessMap = arm; p.aoMapIntensity = o.ao == null ? 1 : o.ao;
    if (o.metal === 0){ p.metalnessMap = null; p.metalness = 0; }
    if (!o.noDiff) p.map = rep(load(id + '_diff.jpg', true));
    var m = new THREE.MeshStandardMaterial(p);
    m.name = id;
    if (o.side) m.side = o.side;
    return m;
  };
  BB.waterNormal = function(){ var t = load('water_normals.jpg'); return t; };

  /* ============ the library ============ */
  var M = BB.MAT = {};
  /* Schermerhorn Row and the old brick fabric: three scanned bricks, each tinted per building so no two of the
     twelve warehouses share a tone (row.js picks a tint per lot) */
  M.brickA = function(t){ return BB.pbr('brick_wall_001', { tint: t, metal: 0 }); };
  M.brickB = function(t){ return BB.pbr('red_brick_03', { tint: t, metal: 0 }); };
  M.brickC = function(t){ return BB.pbr('brick_4', { tint: t, metal: 0 }); };
  M.brickD = function(t){ return BB.pbr('brick_wall_006', { tint: t, metal: 0 }); };
  /* the Row itself: soft salmon common brick with thin mortar, matched to the 2010 Commons photograph (refs/) */
  M.brickRow = function(t){ return BB.pbr('brick_wall_09', { tint: t, metal: 0 }); };
  /* Belgian block: rectangular granite setts in courses, as on Fulton, Front and the slips */
  M.cobble = BB.pbr('cobblestone_01', { metal: 0, tint: 0xd6d2cc, normalScale: 1.3 });
  M.paving = BB.pbr('concrete_pavement_02', { metal: 0, tint: 0xdedad4 });
  M.deck = BB.pbr('weathered_planks', { metal: 0, tint: 0xe6dccb });
  M.shipDeck = BB.pbr('old_wood_floor', { metal: 0, tint: 0xd8c4a8, scale: 0.7 });
  M.tin = BB.pbr('corrugated_iron', { tint: 0xe2e6e2, metal: 0, env: 1.0 });   /* painted: a dielectric, not bare metal */
  M.slate = BB.pbr('roof_slates_02', { metal: 0, tint: 0x9aa0a6 });
  M.hullRed = BB.pbr('rusty_painted_metal', { metal: 0, tint: 0xd8d8d8 });
  M.asphalt = BB.pbr('asphalt_02', { metal: 0, tint: 0x8e8e8e });
  M.concrete = BB.pbr('concrete_wall_004', { metal: 0, tint: 0xcfcac2 });
  M.granite = BB.pbr('granite_wall', { metal: 0, tint: 0xd2ccc4 });
  M.grass = BB.pbr('leafy_grass', { metal: 0, tint: 0x9a9070 });          /* December: dormant, browned */
  M.timber = BB.pbr('rough_wood', { metal: 0, tint: 0x8a7a68, scale: 4 });
  M.ironGreen = BB.pbr('green_metal_rust', { tint: 0x3c4a40 });
  M.shutter = BB.pbr('painted_metal_shutter', { tint: 0x8a8d90 });
  /* painted surfaces share the rusty painted metal relief (scanned), recoloured */
  function paint(c, rough){ var m = BB.pbr('rusty_painted_metal', { tint: c, noDiff: true, metal: 0, normalScale: 0.35 }); m.roughness = rough || 0.75; return m; }
  M.paint = paint;
  M.hullBlack = paint(0x16181a, 0.55);
  M.hullWhite = paint(0xe4e2dc, 0.5);
  M.hullBoot = paint(0x7a2018, 0.7);
  M.ambroseRed = paint(0x9c1c16, 0.55);
  M.trimCream = paint(0xe6dcc4, 0.55);   /* storefront woodwork, painted */
  M.trimDark = paint(0x23272a, 0.5);
  M.trimWhite = paint(0xf0ede4, 0.5);
  M.sail = BB.pbr('fabric_pattern_05', { noDiff: true, tint: 0xe6dcc6, metal: 0, scale: 2 });
  M.canvas = function(c){ return BB.pbr('fabric_pattern_05', { noDiff: true, tint: c, metal: 0, scale: 1.5 }); };
  M.spar = BB.pbr('rough_wood', { metal: 0, tint: 0xc09a68, scale: 3 });
  M.steel = new THREE.MeshStandardMaterial({ color: 0x6a6e72, roughness: 0.45, metalness: 0.85 });
  M.stainless = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.22, metalness: 1.0 });
  M.blackIron = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.55, metalness: 0.6 });
  M.brass = new THREE.MeshStandardMaterial({ color: 0xb08d45, roughness: 0.3, metalness: 1.0 });
  M.rope = new THREE.MeshStandardMaterial({ color: 0x2a241c, roughness: 0.9, metalness: 0 });
  M.ropeTan = new THREE.MeshStandardMaterial({ color: 0x8a7656, roughness: 0.95, metalness: 0 });
  M.tar = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.6, metalness: 0 });
  M.rubber = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.85, metalness: 0 });
  /* glass: dark, reflective; interiors are separate emissive planes set back behind it */
  M.glass = new THREE.MeshStandardMaterial({ color: 0x0c1014, roughness: 0.04, metalness: 0.9, envMapIntensity: 1.4 });
  M.glassTower = new THREE.MeshStandardMaterial({ color: 0x1a2430, roughness: 0.08, metalness: 0.85, envMapIntensity: 1.2 });
  M.lampGlow = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc98a, emissiveIntensity: 0, roughness: 0.4 });
  M.lampGlow.defines = { BB_NOSNOW: '' };
  M.mullion = new THREE.MeshStandardMaterial({ color: 0x2e3236, roughness: 0.4, metalness: 0.8 });
  M.sash = paint(0xeee9df, 0.45);
  M.sashDark = paint(0x30302c, 0.5);
  M.lintel = BB.pbr('granite_wall', { metal: 0, tint: 0xa89c8c, scale: 2.5, normalScale: 0.5 });   /* dressed stone: fine grain, no coursing at this scale */
  M.brownstone = BB.pbr('granite_wall', { metal: 0, tint: 0x8a6a58, scale: 0.6 });
  M.castIron = BB.pbr('painted_metal_shutter', { tint: 0xd9d0bd, metal: 0, scale: 2, normalScale: 0.5 });
  M.lawnSlope = M.grass;
})();
