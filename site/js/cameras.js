/* cameras.js: the 3 locked cameras every render uses, plus the default view, plus the orbit guard.
   OWNER: CAMERA AND COMPOSITION agent. Each camera: position, target, fov (vertical, degrees).
   river = classic river side three quarter view, both towers and cable sag in profile (DEFAULT).
   tower = tower closeup showing the two pointed arches.
   profile = straight side profile showing cable sag.
   promenade = deck level view along the raised promenade toward the Manhattan tower (optional, ?cam=promenade).
   Each is matched to refs/1_river, 2_tower, 4_profile, 3_promenade (sources in refs/SOURCES.md).
   river is shot from the +x side, mirrored from photo 1: near tower is Brooklyn (z=+243). Round 3 (verify/camsweep.mjs
   grid + verify/archopen.mjs ray scores): from the water or a pier (eye under ~20 m) the raised promenade can never
   show, because the inner truss tops (48.5) stand above the promenade rails (47.6), and the side span lattice crosses
   both arches. So the default is a Brooklyn Bridge Park waterfront rooftop at 48 m, on the back quay of the Main Street
   cove (68, 48, 462), 17 degrees off the bridge axis and 230 m from the near tower: high enough to look down into the
   side span between the trusses (promenade timber, lamps, traffic), low enough that both pointed openings sit against
   open sky, with the far tower clear to the right and the main and side span cables sagging in profile.
   Round 4 (verify/viewcheck.mjs, 64 candidates 56 to 66 m): the 7.7 m outer trusses hide the main span walkway from
   anything under about 58 m, so the river camera rose to 59 m at (55, 59, 435), 16 degrees off axis and 200 m out:
   main span promenade 0.70 visible (was 0), side span 0.93, the same sky through both arches as before.
   dumbo = from the water upstream of the bridge: Jane's Carousel, Empire Stores and the Brooklyn approach. */
(function(){
  "use strict";
  var BB = window.BB;
  BB.CAMS = {
    river:     { pos: [55, 59, 435],  target: [-14, 55, 110], fov: 40 },
    dumbo:     { pos: [-95, 26, 228], target: [-105, 14, 400], fov: 50 },
    tower:     { pos: [0, 47, -180],  target: [0, 72, -243],  fov: 45 },
    profile:   { pos: [640, 24, 260], target: [0, -8, 10],    fov: 30 },
    promenade: { pos: [0, 48, -75],   target: [0, 57, -243],  fov: 25 }
  };
  var CORE_MAX_POLAR = Math.PI * 0.52;
  var hold = 0;            /* seconds since the last setCam; the auto orbit tour waits a beat on the locked view */
  var dragging = false;
  BB.setCam = function(name){
    var c = BB.CAMS[name] || BB.CAMS.river;
    BB.camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    BB.controls.target.set(c.target[0], c.target[1], c.target[2]);
    BB.camera.fov = c.fov; BB.camera.updateProjectionMatrix();
    /* core.js caps OrbitControls at maxPolarAngle 0.52 PI (3.6 deg of upward pitch), which silently
       lifted every low, looking up camera (river from the water, tower from the promenade).
       Widen the cap just enough for the locked camera, never narrower than core's. */
    var dx = c.pos[0] - c.target[0], dy = c.pos[1] - c.target[1], dz = c.pos[2] - c.target[2];
    var polar = Math.acos(dy / Math.sqrt(dx*dx + dy*dy + dz*dz));
    BB.controls.minPolarAngle = 0;
    BB.controls.maxPolarAngle = Math.max(CORE_MAX_POLAR, polar + 0.03);
    hold = 0;
    BB.controls.update();
  };

  /* ============ ORBIT GUARD ============
     Interactive only (never in ?shot=1, so the locked cameras and setCam are untouched).
     1 always: camera above y = 8, outside the tower blocks (caisson to saddle) and the deck slab.
     2 while auto orbit is on (after 5 s on a locked view, not while dragging): ease the orbit into a tour that
       circles the bridge centre at a sensible height: target (0, 48, 0), radius at least 560 (clears the
       anchorages at z = +-523), polar 0.30 to 0.47 PI, i.e. 40 to 300 m up, never under the deck. */
  BB.orbitGuard = function(elapsed, dt){
    if (BB.Q.shot) return;
    var cam = BB.camera, ctl = BB.controls, p = cam.position, t = ctl.target;
    hold += dt;
    if (ctl.autoRotate && !dragging && hold > 5){
      var k = 1 - Math.exp(-dt * 0.35);
      t.x += (0 - t.x) * k; t.y += (48 - t.y) * k; t.z += (0 - t.z) * k;
      var ox = p.x - t.x, oy = p.y - t.y, oz = p.z - t.z;
      var r = Math.sqrt(ox*ox + oy*oy + oz*oz) || 1, polar = Math.acos(oy / r), az = Math.atan2(ox, oz);
      var rGoal = Math.max(r, 560), pGoal = Math.min(Math.max(polar, Math.PI * 0.30), Math.PI * 0.47);
      r += (rGoal - r) * k; polar += (pGoal - polar) * k;
      p.set(t.x + r * Math.sin(polar) * Math.sin(az), t.y + r * Math.cos(polar), t.z + r * Math.sin(polar) * Math.cos(az));
      ctl.maxPolarAngle += (CORE_MAX_POLAR - ctl.maxPolarAngle) * k;   /* back to core's cap once the tour is up */
    }
    /* hard limits, every frame */
    if (p.y < 8) p.y = 8;
    var ax = Math.abs(p.x);
    for (var s = -1; s <= 1; s += 2){                         /* towers: 50 x 30 caissons up to the saddles */
      var dz = p.z - s * 243;
      if (ax < 27 && Math.abs(dz) < 17 && p.y < 88){
        var outX = 27 - ax, outZ = 17 - Math.abs(dz), outY = 88 - p.y;
        if (outY <= outX && outY <= outZ) p.y = 88;
        else if (outX <= outZ) p.x = (p.x < 0 ? -1 : 1) * 27;
        else p.z = s * 243 + (dz < 0 ? -17 : 17);
      }
    }
    var dy0 = BB.deckY ? BB.deckY(p.z) : 41;                  /* deck slab, trusses and promenade */
    if (Math.abs(p.x) < 15 && Math.abs(p.z) < 917 && p.y > dy0 - 4 && p.y < dy0 + 9){
      if (p.y - (dy0 - 4) < 4) p.y = dy0 - 4;                 /* just under it: stay under */
      else p.y = dy0 + 9;
    }
  };

  /* ============ CAMERA FLIGHTS (round 5, from Neon) ============
     Interactive only: the view buttons fly to a locked camera over 1.6 s (ease in out on position, target and fov)
     instead of cutting. Shot mode and ?cam= still use setCam, so renders stay exact. */
  var flight = null;
  BB.flyCam = function(name){
    var c = BB.CAMS[name]; if (!c) return;
    if (BB.Q.shot){ BB.setCam(name); return; }
    BB.controls.autoRotate = false;
    var ob = document.getElementById('orbitBtn'); if (ob) ob.setAttribute('aria-pressed', 'false');
    flight = { name: name, t: 0, dur: 1.6,
      p0: BB.camera.position.clone(), t0: BB.controls.target.clone(), f0: BB.camera.fov,
      p1: new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]), t1: new THREE.Vector3(c.target[0], c.target[1], c.target[2]), f1: c.fov };
    /* lift the path over the deck when flying between low views so it never passes through the trusses */
    var mid = flight.p0.clone().lerp(flight.p1, 0.5); flight.lift = Math.max(0, 70 - mid.y) * (flight.p0.distanceTo(flight.p1) > 150 ? 1 : 0);
    BB.controls.minPolarAngle = 0; BB.controls.maxPolarAngle = Math.PI * 0.6;
    document.querySelectorAll('[data-view]').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.view === name)); });
  };
  BB.flying = function(){ return !!flight; };
  if (!BB.Q.shot && BB.updaters){
    BB.updaters.push(function(t, dt){
      if (!flight) return;
      flight.t += dt; var k = Math.min(1, flight.t / flight.dur), e = k < 0.5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2;
      BB.camera.position.lerpVectors(flight.p0, flight.p1, e); BB.camera.position.y += flight.lift * Math.sin(Math.PI * e);
      BB.controls.target.lerpVectors(flight.t0, flight.t1, e);
      BB.camera.fov = flight.f0 + (flight.f1 - flight.f0) * e; BB.camera.updateProjectionMatrix();
      if (k >= 1){ var n = flight.name; flight = null; BB.setCam(n); }
    });
  }

  if (!BB.Q.shot && BB.updaters){
    BB.updaters.push(BB.orbitGuard);
    BB.controls.addEventListener('start', function(){ dragging = true; });
    BB.controls.addEventListener('end', function(){ dragging = false; hold = 0; });
  }
})();
