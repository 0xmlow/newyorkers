/* props.js: photoscanned street and pier furniture as glTF models (Poly Haven, CC0; assets/models/PROVENANCE.json).
   OWNER: Neon (scene and surface).
   BB.prop(id, x, y, z, ry, o) places a model at once as an empty group and fills it when the file arrives, so
   callers never wait. o: { s: scale, pick: RegExp of node names to keep (several models ship a clean and an aged
   variant side by side), group, centre: true to recentre the picked nodes on the origin }. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE, G = BB.G;
  var loader = new THREE.GLTFLoader(), cache = {};
  var group = new THREE.Group(); group.name = 'props'; BB.scene.add(group);
  BB.G.props = group;
  var diet = window.MeshDiet ? window.MeshDiet.ready : Promise.resolve();
  function load(id){
    if (cache[id]) return cache[id];
    BB.pending++;
    cache[id] = new Promise(function(res){
      loader.load('assets/models/' + id + '/' + id + '.gltf', function(g){ diet.then(function(){
        /* round 6: scanned hydrants and lamps came at 20,000 triangles each; the street reads the same at a third */
        if (window.MeshDiet) MeshDiet.tree(g.scene, BB.LITE ? 1800 : 7000, BB.LITE ? 0.02 : 0.004);
        g.scene.traverse(function(o){
          if (!o.isMesh) return;
          o.castShadow = true; o.receiveShadow = true;
          var m = o.material; if (m && m.map) m.map.anisotropy = 8;
          if (m && m.transparent && /glass/i.test(o.name)) { m.depthWrite = false; }
        });
        BB.pending--; res(g.scene);
      }); }, undefined, function(){ BB.pending--; BB.fail('model missing: ' + id); res(null); });
    });
    return cache[id];
  }
  BB.prop = function(id, x, y, z, ry, o){
    o = o || {};
    var holder = new THREE.Group(); holder.name = 'prop:' + id;
    holder.position.set(x, y, z); holder.rotation.y = ry || 0; holder.scale.setScalar(o.s || 1);
    (o.group || group).add(holder);
    load(id).then(function(src){
      if (!src) return;
      var c = src.clone(true);
      if (o.pick){
        var keep = [];
        c.traverse(function(n){ if (n.isMesh && o.pick.test(n.name)) keep.push(n); });
        c.traverse(function(n){ if (n.isMesh && keep.indexOf(n) < 0) n.visible = false; });
        if (o.centre && keep.length){
          var b = new THREE.Box3(); keep.forEach(function(k){ b.expandByObject(k); });
          var cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; c.position.set(-cx, -b.min.y, -cz);
        }
      }
      holder.add(c);
      if (o.onLoad) o.onLoad(holder);
    });
    return holder;
  };
  var P = BB.prop, h = BB.hash;

  /* ============ Schermerhorn Row and Fulton Street ============ */
  /* whiskey barrel planters flank the shop doors along the Row (as in the 2010 photograph); in December they hold
     clipped evergreens. Granite block seats sit out in the Belgian block. */
  var soil = new THREE.MeshStandardMaterial({ color: 0x241b14, roughness: 1 });
  var green = new THREE.MeshStandardMaterial({ color: 0x23361f, roughness: 0.95 });
  var bushGeo = new THREE.IcosahedronGeometry(0.34, 2);
  (function(){ var p = bushGeo.attributes.position; for (var i = 0; i < p.count; i++){ var v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(0.85 + 0.3 * h(i, 3)); v.y *= 1.15; p.setXYZ(i, v.x, v.y, v.z); } bushGeo.computeVertexNormals(); })();
  function barrelPlanter(x, z, k){
    P('wine_barrel_01', x, 0, z, h(k, 1) * 6.28, { pick: /^wine_barrel_01(_base)?$/, s: 0.95 });
    BB.put(soil, new THREE.CylinderGeometry(0.31, 0.31, 0.04, 18), BB.mat4(x, 0.74, z, 0), group, { noShadow: true });
    BB.put(green, bushGeo, BB.mat4(x, 1.06, z, h(k, 2) * 6.28), group);
  }
  var nb = 0;
  (BB.frontages || []).forEach(function(f, i){
    if (!f.main || f.L < 4) return;
    var ux = (f.b[0] - f.a[0]) / f.L, uz = (f.b[1] - f.a[1]) / f.L;
    var mid = f.L / 2;
    [-1, 1].forEach(function(sd){
      if (h(i, sd + 5) < 0.35) return;
      var s = mid + sd * 1.25, x = f.a[0] + ux * s + f.n[0] * 0.75, z = f.a[1] + uz * s + f.n[1] * 0.75;
      barrelPlanter(x, z, nb++);
    });
  });
  var seat = BB.boxGeo(1.9, 0.46, 0.62);
  [[21.5, -78], [21.8, -60], [22.1, -42], [22.4, -27]].forEach(function(q, i){
    BB.put(BB.MAT.lintel || BB.MAT.granite, seat, BB.mat4(q[0], 0.23, q[1], 0.02 * (i % 2)), group);
  });

  /* fire hydrants at the Row's corners and on Front Street (the clean, painted variant of the scan) */
  [[18.6, -89.2, 0.3], [16.9, -9.6, 1.9], [-28.2, -90.0, 0.2], [37.6, -66.0, 1.6]].forEach(function(q){
    P('fire_hydrant', q[0], 0, q[1], q[2], { pick: /^fire_hydrant(_cap_0[123]|_chain)?$/, centre: true });
  });
  /* litter bins beside every third street lamp on land, the city's ribbed steel cans */
  (BB.lamps || []).forEach(function(L, i){
    if (i % 3 || !BB.onLand(L[0], L[2]) || BB.inBuilding(L[0] + 0.9, L[2])) return;
    P('metal_trash_can', L[0] + 0.75, 0, L[2] + 0.2, h(i, 4) * 6.28, { pick: /^metal_trash_can(_lid|_handle_left|_handle_right)?$/, centre: true, s: 1.05 });
  });

  /* ============ Pier 16 ============ */
  /* life rings on the rail posts of both long edges, facing the water */
  var p16 = BB.P16;
  for (var z = 56; z < 186; z += 32){
    P('lifebuoy', -32.35, 1.0, z, -Math.PI / 2, {});
    P('lifebuoy', -5.45, 1.0, z + 14, Math.PI / 2, {});
  }
  /* park benches wherever piers.js asked for one; Seaport lantern heads on every post */
  var BENCH = /^(crossbar|legs_double|legs_single|suspended_support_01|back_support_[rl]|arm_rest_0[12]|seat|seat_back)$/;
  (BB.benchSpots || []).forEach(function(q){ P('modular_street_seating', q[0], 0, q[1], q[2] + Math.PI, { pick: BENCH, centre: true }); });
  (BB.lampHeads || []).forEach(function(q){ P('street_lamp_02', q[0], q[1], q[2], q[3], {}); });
  /* working gear by the museum shed: barrels, crates, a coil of line */
  [[-13.2, 0, 98.4, 0.3, 'wine_barrel_01'], [-12.4, 0, 99.1, 1.2, 'wine_barrel_01'], [-13.0, 0, 100.1, 2.0, 'barrel_03']].forEach(function(q){ P(q[4], q[0], q[1], q[2], q[3]); });
  P('old_military_crate', -11.6, 0, 102.2, 0.15, { pick: /_a$/, centre: true });
  P('old_military_crate', -11.7, 0.31, 102.3, 0.05, { pick: /_b$/, centre: true });

  /* ============ under the FDR ============ */
  /* utility cabinets and security lights at the bents nearest Fulton Street */
  [[52, 6, 0.9], [8, -4, 2.2], [-34, -16, 1.1]].forEach(function(q, i){
    if (!BB.onLand(q[0], q[1])) return;
    P(i % 2 ? 'utility_box_01' : 'power_box_01', q[0], i % 2 ? 0 : 1.3, q[1], q[2], {});
  });
})();
