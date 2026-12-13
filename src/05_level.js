/* level.js: which chapter this page is, and an adapter for scenes that were not built like the Seaport.
   The game talks to one object, window.BB (scene, camera, controls, renderer, G groups, updaters, setPreset, eggs).
   The Seaport and the Bridge are built on it. The Stock Exchange is built on window.NY with the same parts under
   other names, so this file dresses NY up as BB. A new scene needs its own few lines here and a world file. */
window.NYO = window.NYO || {};
(function(){
  NYO.LEVEL = window.NYO_LEVEL || (window.NY && !window.BB ? 'wall' : 'seaport');
  NYO.levelUrl = function(id){
    var site = window.NYO_MODE === 'site';
    return (site ? '/online/' : '/') + (id === 'seaport' ? '' : id);
  };
  if (!window.NY || window.BB) return;
  var NY = window.NY, LIGHT = { day: 'Day', dusk: 'Dusk', night: 'Night' };
  /* the page's own interface (cameras, tape, plate, labels) is not the game's: put it away */
  [].slice.call(document.body.children).forEach(function(el){
    if (el.tagName === 'SCRIPT' || el.id === 'view' || (el.querySelector && el.querySelector('#view'))) return;
    el.style.display = 'none';
  });
  window.BB = {
    scene: NY.scene, camera: NY.camera, controls: NY.controls, renderer: NY.renderer, G: NY.G, eggs: [], LITE: !!NY.mobile,
    L: { composer: NY.composer },
    /* NY calls its updaters (dt, t); the game's are (t, dt) */
    updaters: { push: function(fn){ NY.updaters.push(function(dt, t){ fn(t, dt); }); } },
    setPreset: function(n){ try { NY.setLight(LIGHT[n] || 'Dusk'); } catch(e){} }
  };
  /* ready when the textures are in and the plaza sculptures have arrived, so the bake sees them; 15 s at most */
  var calm = 0, ticks = 0;
  (function wait(){
    ticks++;
    var sc = NY.sculptures || [], got = sc.length > 0 && sc.every(function(s){ return s.g && s.g.children.length > 1; });
    calm = NY.pending <= 0 ? calm + 1 : 0;
    if ((calm > 15 && got) || ticks > 150){ window.__BB_READY = true; return; }
    setTimeout(wait, 100);
  })();
})();
