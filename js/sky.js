/* sky.js (Seaport): the real sun over the Seaport (from the Brooklyn Bridge build, re-sited), seasons and weather.
   OWNER: coordinator. Loads after lighting.js (needs BB.applySky, BB.PRESETS) and before app.js.

   Sun: NOAA solar position (Meeus) for the main span centre, 40.70565 N, 73.99642 W, from a New York local
   date and time (DST from the browser's tz database). Accurate to about 0.01 degree in angle and under a
   minute for sunrise and sunset (refraction and the solar disc: 90.833 degree zenith).
   Scene axes: +z points along the bridge toward Brooklyn, compass bearing 136.3 degrees (OpenStreetMap way
   46177152, Manhattan end to Brooklyn end); +x points downstream, bearing 226.3 (the harbour side, where the
   Financial District sits in this scene); -x upstream toward DUMBO and the Manhattan Bridge.
   So a sun at compass azimuth A and elevation e lies along x = sin(A - 136.3) cos e, y = sin e, z = cos(A - 136.3) cos e.

   The look: lighting.js's day, dusk and night presets are anchors at sun elevations, blended field by field,
   then the weather changes clouds, haze, light and wetness. Day, Dusk and Night buttons jump to real times on
   the chosen date (10:20, when December sun runs down Fulton Street; 12 minutes before sunset, sunset plus 3 h).

   URL: ?date=2026-07-04&time=20:30&weather=rain   (weather: fair, clear, cloudy, rain, snow, fog)
   Exposes BB.clock { y, m, d, minutes, hour, dow, utc }, BB.sun { az, el, sunrise, sunset, noon },
   BB.season { name, leaf, autumn, spring, doy }, BB.weather, BB.setWhen(y, m, d, minutes), BB.setWeather(w),
   BB.onSeason (places.js sets it), BB.skyTick for the clock. */
(function(){
  "use strict";
  var BB = window.BB, THREE = window.THREE;
  var LAT = 40.70611, LON = -74.00333, BEARING = 50, TZ = 'America/New_York';   /* Seaport: +x bearing 50, +z bearing 140 */
  var R2D = 180 / Math.PI, D2R = Math.PI / 180;
  var qs = new URLSearchParams(location.search);

  /* ============ time zone helpers ============ */
  var fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
  function nyParts(ms){
    var o = {}; fmt.formatToParts(new Date(ms)).forEach(function(p){ o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, minutes: (+o.hour) * 60 + (+o.minute) + (+o.second) / 60,
             dow: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(o.weekday) };
  }
  function nyToUTC(y, m, d, minutes){
    var t = Date.UTC(y, m - 1, d, 0, 0) + minutes * 60000 + 5 * 3600000;
    for (var i = 0; i < 3; i++){
      var p = nyParts(t);
      var have = Date.UTC(p.y, p.m - 1, p.d) / 60000 + p.minutes, want = Date.UTC(y, m - 1, d) / 60000 + minutes;
      if (Math.abs(have - want) < 0.01) break;
      t += (want - have) * 60000;
    }
    return t;
  }
  function hhmm(min){ min = ((Math.round(min) % 1440) + 1440) % 1440; var h = Math.floor(min / 60), mm = min % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; }

  /* ============ NOAA solar position ============ */
  function solarCore(ms){
    var jd = ms / 86400000 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
    var Mm = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var Mr = Mm * D2R;
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
    var om = (125.04 - 1934.136 * T) * D2R;
    var lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * D2R;
    var eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
    var eps = (eps0 + 0.00256 * Math.cos(om)) * D2R;
    var decl = Math.asin(Math.sin(eps) * Math.sin(lam));
    var yy = Math.pow(Math.tan(eps / 2), 2), L0r = L0 * D2R;
    var eot = 4 * R2D * (yy * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * yy * Math.sin(Mr) * Math.cos(2 * L0r)
              - 0.5 * yy * yy * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
    return { decl: decl, eot: eot };
  }
  function sunAt(ms){
    var c = solarCore(ms), d = new Date(ms);
    var utcMin = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / 60000;
    var tst = ((utcMin + c.eot + 4 * LON) % 1440 + 1440) % 1440;
    var ha = (tst / 4 - 180) * D2R, lat = LAT * D2R;
    var cz = Math.sin(lat) * Math.sin(c.decl) + Math.cos(lat) * Math.cos(c.decl) * Math.cos(ha);
    cz = Math.max(-1, Math.min(1, cz));
    var el = 90 - Math.acos(cz) * R2D;
    var az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(c.decl) * Math.cos(lat)) * R2D + 180 + 360) % 360;
    /* atmospheric refraction (NOAA) */
    var ref = 0;
    if (el > 85) ref = 0;
    else if (el > 5){ var te = Math.tan(el * D2R); ref = 58.1 / te - 0.07 / Math.pow(te, 3) + 0.000086 / Math.pow(te, 5); }
    else if (el > -0.575) ref = 1735 + el * (-518.2 + el * (103.4 + el * (-12.79 + el * 0.711)));
    else ref = -20.772 / Math.tan(el * D2R);
    return { az: az, el: el + ref / 3600 };
  }
  /* sunrise, solar noon, sunset in New York local minutes for a local date (two passes for accuracy) */
  function sunTimes(y, m, d){
    var base = Date.UTC(y, m - 1, d);
    function at(minUTC){ return solarCore(base + minUTC * 60000); }
    var noon = 720 - 4 * LON - at(720 - 4 * LON).eot;
    noon = 720 - 4 * LON - at(noon).eot;
    function edge(sign){
      var t = noon;
      for (var i = 0; i < 2; i++){
        var c = at(t), lat = LAT * D2R;
        var x = Math.cos(90.833 * D2R) / (Math.cos(lat) * Math.cos(c.decl)) - Math.tan(lat) * Math.tan(c.decl);
        if (x < -1 || x > 1) return null;
        var H = Math.acos(x) * R2D;
        t = 720 - 4 * LON - c.eot + sign * 4 * H;   /* rise: sign -1, noon minus 4 min per degree of hour angle */
      }
      return t;
    }
    function toLocal(minUTC){ return minUTC == null ? null : nyParts(base + minUTC * 60000).minutes; }
    return { rise: toLocal(edge(-1)), noon: toLocal(noon), set: toLocal(edge(1)) };
  }
  BB.solar = { sunAt: sunAt, sunTimes: sunTimes, nyToUTC: nyToUTC, nyParts: nyParts };
  /* compass azimuth A: x (bearing 50) = cos(A - 50), z (bearing 140) = sin(A - 50); a correct right handed map, not mirrored */
  function sceneDir(az, el, out){
    var a = (az - BEARING) * D2R, e = el * D2R;
    return (out || new THREE.Vector3()).set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
  }
  BB.sceneDir = sceneDir;

  /* ============ seasons (New York deciduous calendar) ============ */
  function seasonFor(y, m, d){
    var doy = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
    function ramp(a, b){ return Math.max(0, Math.min(1, (doy - a) / (b - a))); }
    /* leaf out 10 Apr (100) to 12 May (132); colour from 1 Oct (274) peaking 1 Nov (305); bare by 25 Nov (329) */
    var leaf = ramp(100, 132) * (1 - ramp(300, 329));
    var autumn = ramp(270, 305) * (1 - ramp(325, 335));
    var spring = ramp(95, 112) * (1 - ramp(130, 150));
    var name = doy < 80 || doy >= 355 ? 'Winter' : doy < 172 ? 'Spring' : doy < 266 ? 'Summer' : 'Autumn';
    return { name: name, doy: doy, leaf: leaf, autumn: autumn, spring: spring, winter: 1 - Math.max(leaf, autumn * 0.6) };
  }

  /* ============ blending ============ */
  var P = BB.PRESETS;
  function mix(a, b, t){
    var o = {};
    for (var k in a){
      var va = a[k], vb = b[k] == null ? va : b[k];
      if (Array.isArray(va)) o[k] = [va[0] + (vb[0] - va[0]) * t, va[1] + (vb[1] - va[1]) * t, va[2] + (vb[2] - va[2]) * t];
      else if (typeof va === 'number') o[k] = va + (vb - va) * t;
      else o[k] = t < 0.5 ? va : vb;
    }
    return o;
  }
  /* anchors by sun elevation (degrees) */
  var civil = mix(P.dusk, P.night, 0.45); civil.sunI = 0.12; civil.disc = 0; civil.glow = 0.9; civil.lamp = 6; civil.windows = 0.9;
  var high = mix(P.dusk, P.day, 0.55);
  var ANCH = [[-12, P.night], [-4.5, civil], [2.5, P.dusk], [12, high], [32, P.day]];
  function lookForEl(el){
    if (el <= ANCH[0][0]) return mix(ANCH[0][1], ANCH[0][1], 0);
    for (var i = 0; i < ANCH.length - 1; i++){
      if (el <= ANCH[i + 1][0]){
        var t = (el - ANCH[i][0]) / (ANCH[i + 1][0] - ANCH[i][0]);
        t = t * t * (3 - 2 * t);
        return mix(ANCH[i][1], ANCH[i + 1][1], t);
      }
    }
    return mix(P.day, P.day, 0);
  }
  function grey(a, k){ var l = a[0] * 0.3 + a[1] * 0.55 + a[2] * 0.15; return [a[0] + (l - a[0]) * k, a[1] + (l - a[1]) * k, a[2] + (l - a[2]) * k]; }
  function scale(a, k){ return [a[0] * k, a[1] * k, a[2] * k]; }
  var WEATHERS = ['fair', 'clear', 'cloudy', 'rain', 'snow', 'fog'];
  function applyWeather(p, w, day){
    if (w === 'clear'){ p.cloud = Math.min(p.cloud, 0.25); p.fogD *= 0.8; return p; }
    if (w === 'fair') return p;
    var over = w === 'cloudy' || w === 'rain' || w === 'snow';
    if (over){
      var bright = w === 'rain' ? 0.62 : w === 'snow' ? 0.95 : 0.8;
      p.cloud = w === 'cloudy' ? 1.45 : 1.75; p.cloudA = 1;   /* over 1 lowers the cloud threshold: a closed deck */
      var cl = 0.55 + 0.75 * day;
      p.cloudLit = scale(grey(p.cloudLit, 0.85), bright * (0.45 + 0.4 * day));
      p.cloudShade = scale(grey(p.cloudShade, 0.8), bright * 0.9);
      p.zenith = scale(grey(p.zenith, 0.85), bright * (0.6 + 0.9 * day) * cl / cl);
      p.horizon = scale(grey(p.horizon, 0.75), bright);
      p.fog = scale(grey(p.fog, 0.7), bright);
      p.fogSun = grey(p.fogSun, 0.8);
      p.sunI *= 0.16; p.disc = 0; p.glow *= 0.15; p.belt = [0, 0, 0];
      p.hemiI = p.hemiI * 2.6 + 0.12 * day; p.hemiSky = grey(p.hemiSky, 0.7);
      p.fogD *= w === 'cloudy' ? 1.8 : w === 'rain' ? 4.5 : 5.5;
      p.hazeMul *= 1.4; p.haze = Math.max(p.haze, 0.1);
      p.reflI *= 0.75; p.reflBlur *= w === 'rain' ? 2.6 : 1.5; p.waveAmp *= w === 'rain' ? 1.6 : 1.15;
      p.stars = 0; p.expo *= 1.08;
      if (w === 'rain'){ p.wet = 1; p.water = scale(p.water, 0.85); }
      if (w === 'snow'){ p.snow = 1; p.wet = 0.35; }
    }
    if (w === 'fog'){
      p.fogD *= 16; p.hazeH *= 0.6; p.hazeMul *= 1.2; p.sunI *= 0.35; p.disc *= 0.25; p.glow *= 0.5;
      p.fog = grey(p.fog, 0.6); p.horizon = grey(p.horizon, 0.6); p.hemiI *= 1.8; p.stars = 0; p.wet = 0.3;
    }
    return p;
  }

  /* ============ state ============ */
  var now = { y: 2026, m: 12, d: 11 };   /* the scene is the Seaport as it stands on 11 December 2026 (handoff); Live uses today */
  var state = { y: now.y, m: now.m, d: now.d, minutes: 17 * 60, weather: 'fair', live: false, lapse: 0 };
  var qd = (qs.get('date') || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (qd){ state.y = +qd[1]; state.m = +qd[2]; state.d = +qd[3]; }
  var qt = (qs.get('time') || '').match(/^(\d{1,2}):(\d{2})$/);
  var timeFromUrl = !!qt;
  if (qt) state.minutes = (+qt[1]) * 60 + (+qt[2]);
  if (WEATHERS.indexOf(qs.get('weather')) >= 0) state.weather = qs.get('weather');
  if (qs.get('live') === '1') state.live = true;
  BB.weather = state.weather;

  var sunV = new THREE.Vector3(), lightV = new THREE.Vector3(), moonV = BB.dirFrom(P.night.sunAz, P.night.sunEl);
  var lastEnvAt = -1, lastEnvKey = '', times = null, timesKey = '';
  function update(force){
    var key = state.y + '-' + state.m + '-' + state.d;
    if (key !== timesKey){ times = sunTimes(state.y, state.m, state.d); timesKey = key; BB.season = seasonFor(state.y, state.m, state.d); if (BB.onSeason) BB.onSeason(BB.season, state.weather); }
    var utc = nyToUTC(state.y, state.m, state.d, state.minutes);
    var s = sunAt(utc);
    var dow = new Date(Date.UTC(state.y, state.m - 1, state.d)).getUTCDay();
    BB.clock = { y: state.y, m: state.m, d: state.d, minutes: state.minutes, hour: state.minutes / 60, dow: dow, utc: utc };
    BB.sun = { az: s.az, el: s.el, sunrise: times.rise, sunset: times.set, noon: times.noon };
    var day = Math.max(0, Math.min(1, (s.el + 4) / 20));
    var p = applyWeather(lookForEl(s.el), state.weather, day);
    sceneDir(s.az, s.el, sunV);
    /* shadows: the sun while it is up (never grazing under 3 degrees), the moon light preset after dusk */
    if (s.el > -3) sceneDir(s.az, Math.max(s.el, 3), lightV); else lightV.copy(moonV);
    var envKey = state.weather + '|' + Math.round(s.el * 2) + '|' + Math.round(s.az / 3);
    var t = performance.now();
    var doEnv = force || (envKey !== lastEnvKey && t - lastEnvAt > 250);
    BB.applySky(p, sunV, lightV, { env: doEnv });
    if (doEnv){ lastEnvKey = envKey; lastEnvAt = t; }
    precip.set(state.weather, p);
    ui();
  }
  BB.setWhen = function(y, m, d, minutes){
    state.y = y; state.m = m; state.d = d; state.minutes = ((minutes % 1440) + 1440) % 1440; state.live = false; update(true);
  };
  BB.setWeather = function(w){ if (WEATHERS.indexOf(w) < 0) return; state.weather = BB.weather = w; if (BB.onSeason) BB.onSeason(BB.season, w); update(true); };
  /* Day, Dusk and Night now mean real times on the chosen date */
  BB.setPreset = function(name){
    if (!P[name]) return;
    var t = sunTimes(state.y, state.m, state.d);
    state.minutes = name === 'day' ? 10 * 60 + 20 : name === 'dusk' ? (t.set || 17 * 60) - 12 : (t.set || 17 * 60) + 180;
    state.live = false; state.lapse = 0;
    BB.preset = name;
    update(true);
  };

  /* ============ precipitation: rain streaks and snow flakes in a box that follows the camera ============ */
  var precip = (function(){
    var BOX = 140, HALF = BOX / 2;
    var NR = 6000, NS = 7000;
    var rand = function(){ return Math.random(); };
    /* rain: line segments, slanted by the wind */
    var rp = new Float32Array(NR * 6), rBase = new Float32Array(NR * 3);
    for (var i = 0; i < NR; i++){ rBase[i*3] = rand() * BOX; rBase[i*3+1] = rand() * BOX; rBase[i*3+2] = rand() * BOX; }
    var rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    var rm = new THREE.LineBasicMaterial({ color: 0xaab4c0, transparent: true, opacity: 0.15, depthWrite: false, fog: true });
    var rain = new THREE.LineSegments(rg, rm); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 5;
    /* snow: soft round points */
    var sp = new Float32Array(NS * 3), sBase = new Float32Array(NS * 4);
    for (var j = 0; j < NS; j++){ sBase[j*4] = rand() * BOX; sBase[j*4+1] = rand() * BOX; sBase[j*4+2] = rand() * BOX; sBase[j*4+3] = rand() * 6.283; }
    var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    var c = document.createElement('canvas'); c.width = c.height = 32;
    var cx = c.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
    var smat = new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, color: 0xf2f5fa, fog: true, sizeAttenuation: true });
    var snow = new THREE.Points(sg, smat); snow.frustumCulled = false; snow.visible = false; snow.renderOrder = 5;
    BB.scene.add(rain); BB.scene.add(snow);
    var fall = 0, kind = 'fair', wind = { x: 1.6, z: 0.7 };
    function wrap(v, o){ v = (v - o) % BOX; if (v < 0) v += BOX; return v + o; }
    function frame(t){
      var cp = BB.camera.position, ox = cp.x - HALF, oy = cp.y - HALF, oz = cp.z - HALF;
      if (rain.visible){
        var drop = 1.7;
        for (var i = 0; i < NR; i++){
          var x = wrap(rBase[i*3] + wind.x * fall * 0.12, ox), y = wrap(rBase[i*3+1] - fall * 9.0, oy), z = wrap(rBase[i*3+2] + wind.z * fall * 0.12, oz);
          if (y < 0.3) y += BOX;
          var k = i * 6;
          rp[k] = x; rp[k+1] = y; rp[k+2] = z;
          rp[k+3] = x + wind.x * 0.18; rp[k+4] = y + drop; rp[k+5] = z + wind.z * 0.18;
        }
        rg.attributes.position.needsUpdate = true;
      }
      if (snow.visible){
        for (var j = 0; j < NS; j++){
          var ph = sBase[j*4+3];
          var sx = wrap(sBase[j*4] + fall * 0.35 + Math.sin(t * 0.7 + ph) * 0.8, ox);
          var sy = wrap(sBase[j*4+1] - fall * 1.1, oy);
          var sz = wrap(sBase[j*4+2] + fall * 0.15 + Math.cos(t * 0.5 + ph) * 0.8, oz);
          if (sy < 0.3) sy += BOX;
          sp[j*3] = sx; sp[j*3+1] = sy; sp[j*3+2] = sz;
        }
        sg.attributes.position.needsUpdate = true;
      }
    }
    BB.updaters.push(function(t, dt){ fall += BB.Q.shot ? 0 : dt; if (kind === 'rain' || kind === 'snow') frame(t); });
    return {
      set: function(w, p){
        if (w !== kind){ kind = w; rain.visible = w === 'rain'; snow.visible = w === 'snow'; frame(0); }
        /* streaks catch the sky light: brighter by day, faint at night */
        var lum = Math.min(1, 0.25 + p.hemiI * 1.2);
        rm.color.setRGB(0.55 * lum + 0.12, 0.6 * lum + 0.12, 0.66 * lum + 0.14);
        smat.color.setRGB(0.8 * lum + 0.2, 0.82 * lum + 0.2, 0.86 * lum + 0.2);
      }
    };
  })();

  /* ============ the clock: live (real New York time), time lapse, or held ============ */
  var lastLive = 0;
  BB.updaters.push(function(t, dt){
    if (BB.Q.shot) return;
    if (state.live){
      if (t - lastLive > 5 || lastLive === 0){ lastLive = t || 0.001; var n = nyParts(Date.now()); state.y = n.y; state.m = n.m; state.d = n.d; state.minutes = n.minutes; update(false); }
    } else if (state.lapse){
      state.minutes += dt * state.lapse;            /* lapse: minutes of sky per real second */
      if (state.minutes >= 1440){
        state.minutes -= 1440;
        var nd = new Date(Date.UTC(state.y, state.m - 1, state.d + 1));
        state.y = nd.getUTCFullYear(); state.m = nd.getUTCMonth() + 1; state.d = nd.getUTCDate();
      }
      update(false);
    }
  });

  /* ============ controls ============ */
  var el = function(id){ return document.getElementById(id); };
  var dateIn = el('skyDate'), timeIn = el('skyTime'), timeOut = el('skyTimeOut'), info = el('skyInfo');
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function ui(){
    if (!dateIn) return;
    var ds = state.y + '-' + pad(state.m) + '-' + pad(state.d);
    if (document.activeElement !== dateIn) dateIn.value = ds;
    if (document.activeElement !== timeIn) timeIn.value = Math.round(state.minutes);
    timeOut.textContent = hhmm(state.minutes);
    var s = BB.sun;
    info.innerHTML = '<span>sunrise</span> ' + (s.sunrise == null ? 'none' : hhmm(s.sunrise)) +
      ' <span>sunset</span> ' + (s.sunset == null ? 'none' : hhmm(s.sunset)) +
      ' <span>sun</span> az ' + s.az.toFixed(1) + '° el ' + s.el.toFixed(1) + '°' +
      ' <span>season</span> ' + BB.season.name;
    document.querySelectorAll('[data-weather]').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.weather === state.weather)); });
    var lb = el('skyLive'); if (lb) lb.setAttribute('aria-pressed', String(state.live));
    var pb = el('skyLapse'); if (pb){ pb.setAttribute('aria-pressed', String(!!state.lapse)); pb.textContent = state.lapse ? 'Pause' : 'Time lapse'; }
    document.querySelectorAll('[data-light]').forEach(function(x){
      var on = !state.live && !state.lapse && x.dataset.light === BB.preset && BB.presetMinutes === Math.round(state.minutes);
      x.setAttribute('aria-pressed', String(on));
    });
  }
  if (dateIn){
    dateIn.addEventListener('change', function(){
      var m = dateIn.value.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return;
      state.y = +m[1]; state.m = +m[2]; state.d = +m[3]; state.live = false; update(true);
    });
    timeIn.addEventListener('input', function(){ state.minutes = +timeIn.value; state.live = false; state.lapse = 0; update(false); });
    timeIn.addEventListener('change', function(){ update(true); });
    document.querySelectorAll('[data-weather]').forEach(function(b){ b.addEventListener('click', function(){ BB.setWeather(b.dataset.weather); }); });
    el('skyLive').addEventListener('click', function(){ state.live = !state.live; state.lapse = 0; lastLive = 0; if (state.live){ var n = nyParts(Date.now()); state.y = n.y; state.m = n.m; state.d = n.d; state.minutes = n.minutes; } update(true); });
    el('skyLapse').addEventListener('click', function(){ state.lapse = state.lapse ? 0 : 6; state.live = false; update(true); });
  }
  /* remember which minute each preset button maps to, so its pressed state follows the slider */
  var origSet = BB.setPreset;
  BB.setPreset = function(name){ origSet(name); BB.presetMinutes = Math.round(state.minutes); ui(); };
  /* first look: URL time if given, else app.js calls BB.setPreset(preset or dusk) */
  BB.skyStart = function(preset){
    if (state.live){ var n = nyParts(Date.now()); state.y = n.y; state.m = n.m; state.d = n.d; state.minutes = n.minutes; update(true); return; }
    if (timeFromUrl){ update(true); return; }
    BB.setPreset(preset || 'dusk');
  };
})();
