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
    brick_wall_001: 1.7, red_brick_03: 1.0, brick_4: 0.5, brick_wall_006: 1.7, cobblestone_floor_03: 2.4, large_grey_tiles: 3.0,
    weathered_planks: 2.0, corrugated_iron: 1.12, roof_slates_02: 3.0, rusty_painted_metal: 2.2, old_wood_floor: 3.0, asphalt_02: 3.0,
    concrete_wall_004: 2.0, granite_wall: 1.9, brick_wall_09: 2.01, cobblestone_01: 2.4, concrete_pavement_02: 1.8, leafy_grass: 2.0, fabric_pattern_05: 0.5, green_metal_rust: 1.0, rough_wood: 0.5, painted_metal_shutter: 2.0,
    blue_metal_plate: 2.5, granite_tile_03: 1.802, square_cobblestone: 2.0, concrete_pavement: 1.8
  };
  BB.TEXSIZE = SIZE;
  var cache = {};
  function load(file, srgb){
    if (cache[file]) return cache[file];
    BB.pending++;
    var t = loader.load((BB.LITE && !/^water/.test(file) ? 'tex/1k/' : 'tex/') + file, function(){ BB.pending--; }, undefined, function(){ BB.pending--; BB.fail('texture missing: ' + file); });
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
  M.cobble = BB.pbr('square_cobblestone', { metal: 0, tint: 0xc4c2be, normalScale: 1.25 });   /* 25 x 15 cm setts in courses (audit: the old set read as 0.5 m squares) */
  /* NYC sidewalk: 5 ft scored concrete flags; the scan's flags are 0.9 m, so tile it 1.7x to land near 1.5 m */
  M.paving = BB.pbr('concrete_pavement', { metal: 0, tint: 0xc6c4c0, scale: 1.7, env: 0.45, rough: 0.92 });   /* audit 2: the esplanade clipped to white looking sunward */
  M.deck = BB.pbr('weathered_planks', { metal: 0, tint: 0xd2c8b8, env: 0.45, rough: 0.9 });
  M.shipDeck = BB.pbr('old_wood_floor', { metal: 0, tint: 0xd8c4a8, scale: 0.7 });
  M.tin = BB.pbr('corrugated_iron', { tint: 0xe2e6e2, metal: 0, env: 1.0 });   /* painted: a dielectric, not bare metal */
  M.slate = BB.pbr('roof_slates_02', { metal: 0, tint: 0xd4dae0, normalScale: 1.2, rough: 0.78, env: 1.9 });   /* grey blue slate: the old tint read as a black slab (audit fix 3) */
  M.leadRoof = new THREE.MeshStandardMaterial({ color: 0x5e6266, roughness: 0.6, metalness: 0.3 });
  M.clayPot = new THREE.MeshStandardMaterial({ color: 0x8c5a40, roughness: 0.85, metalness: 0 });
  M.asphalt = BB.pbr('asphalt_02', { metal: 0, tint: 0x8e8e8e });
  M.concrete = BB.pbr('concrete_wall_004', { metal: 0, tint: 0xcfcac2 });
  /* dressed grey granite (kerbs, seats, plinths): fine speckle, joints tiled out of sight. The old granite_wall scan was a
     stacked brown stone wall and read as timber at street distance (audit) */
  M.granite = BB.pbr('granite_tile_03', { metal: 0, tint: 0xcfd0d0, scale: 2.2, normalScale: 0.6 });
  M.grass = BB.pbr('leafy_grass', { metal: 0, tint: 0x9a9070 });          /* December: dormant, browned */
  M.timber = BB.pbr('rough_wood', { metal: 0, tint: 0x8a7a68, scale: 4 });
  M.ironGreen = BB.pbr('green_metal_rust', { tint: 0x3c4a40 });
  /* painted steel: the scanned blue painted plate set's relief and roughness, recoloured. Plate (hulls, girders) keeps the
     2.5 m plate seams; smooth paint (trim, cast iron, shopfront woodwork) tiles the same set small and faint so it reads flat.
     The old source, rusty_painted_metal, is corrugated sheet and made every hull and girder look ribbed (audit fix 1). */
  function paint(c, rough, smooth){
    var m = BB.pbr('blue_metal_plate', { tint: c, noDiff: true, metal: 0, normalScale: smooth ? 0.12 : 0.55, scale: smooth ? 0.25 : 1, ao: smooth ? 0.4 : 0.8 });
    m.roughness = rough || 0.75; return m;
  }
  M.paint = paint;
  M.paintSmooth = function(c, rough){ return paint(c, rough, true); };
  M.hullBlack = paint(0x16181a, 0.55);
  M.hullWhite = paint(0xe4e2dc, 0.5);
  M.hullBoot = paint(0x7a2018, 0.7);
  M.ambroseRed = paint(0x9c1c16, 0.55);
  M.trimCream = paint(0xe6dcc4, 0.55, true);   /* storefront woodwork, painted */
  M.trimDark = paint(0x23272a, 0.5, true);
  M.trimWhite = paint(0xf0ede4, 0.5, true);
  M.sail = BB.pbr('fabric_pattern_05', { noDiff: true, tint: 0xe6dcc6, metal: 0, scale: 2 });
  M.canvas = function(c){ return BB.pbr('fabric_pattern_05', { noDiff: true, tint: c, metal: 0, scale: 1.5 }); };
  M.spar = BB.pbr('rough_wood', { metal: 0, tint: 0xc09a68, scale: 3 });
  M.steel = new THREE.MeshStandardMaterial({ color: 0x6a6e72, roughness: 0.45, metalness: 0.85 });
  M.stainless = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.22, metalness: 1.0 });
  M.blackIron = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.55, metalness: 0.6 });
  M.brass = new THREE.MeshStandardMaterial({ color: 0x9c8462, roughness: 0.34, metalness: 1.0 });   /* weathered brass, desaturated: no mustard */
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
  M.sash = paint(0xeee9df, 0.45, true);
  M.sashDark = paint(0x30302c, 0.5, true);
  M.lintel = BB.pbr('granite_tile_03', { metal: 0, tint: 0xb8b2aa, scale: 3, normalScale: 0.4 });   /* dressed brownstone and granite lintels: fine grain, no joints at this scale */
  M.brownstone = BB.pbr('granite_tile_03', { metal: 0, tint: 0x8a6a58, scale: 1.5 });
  /* cast iron fronts are painted smooth (the shutter scan's horizontal ribs read as roller shutters, audit fix 1) */
  M.castIron = paint(0xd9d0bd, 0.5, true);
  M.lawnSlope = M.grass;
})();
