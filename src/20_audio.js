/* N3W YORKERS ONLINE: sound module (20_audio.js)
   South Street Seaport. Piers, tall ships, the East River, cobbles, the FDR overhead.
   Every sound is synthesized at runtime with the Web Audio API: no files, no fetches, no libraries.
   Public API lives on NYO.audio. Every call is safe before start() and never throws. */
(function () {
  'use strict';

  var W = (typeof window !== 'undefined') ? window : this;
  W.NYO = W.NYO || {};
  var NYO = W.NYO;
  var DOC = (typeof document !== 'undefined') ? document : null;

  var MASTER_LEVEL = 0.5;
  var TICK_MS = 250;

  /* ---------- state ---------- */
  var ctx = null;
  var built = false;
  var master = null, comp = null, sfx = null, bed = null, bedLP = null;
  var noiseW = null, noiseP = null, noiseB = null;
  var L = {};            // persistent bed nodes
  var cache = {};        // last target per bed param, so world() does not spam events
  var next = {};         // next due time per random one shot
  var timer = null;
  var mood = 'day';
  var wState = { water: 0, traffic: 0, indoor: 0 };
  var lastStepPitch = 1;
  var talkCount = 0;

  var muted = false;
  try { muted = !!(W.localStorage && W.localStorage.getItem('nyo.mute') === '1'); } catch (e) { muted = false; }

  /* Mood table. Ranges are seconds between events; null means never. */
  var MOODS = {
    day:   { city: 1.00, lp: 9000, bed: 1.00, gull: [5, 13],  gullVol: 1.0,  bell: [45, 110], fog: null,     buoy: null },
    dusk:  { city: 0.75, lp: 4200, bed: 0.85, gull: [14, 32], gullVol: 0.75, bell: [40, 100], fog: null,     buoy: [30, 70] },
    night: { city: 0.45, lp: 2600, bed: 0.65, gull: null,     gullVol: 0,    bell: [70, 160], fog: [35, 80], buoy: [10, 26] }
  };
  var R_LAP = [0.9, 3.2], R_CREAK = [4, 11], R_WHOOSH = [2.5, 7];

  /* ---------- small helpers ---------- */
  function noop() {}
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp01(v) { v = +v; return v > 0 ? (v < 1 ? v : 1) : 0; }
  function now() { return ctx.currentTime; }
  function live() { return built && !muted && ctx && ctx.state !== 'closed'; }
  function quiet(p) { if (p && typeof p.then === 'function' && p.catch) p.catch(noop); }

  function prng(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashSeed(s) {
    var str = String(s), h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* Smooth bed parameter move, skipped when the target barely changed. */
  function setP(key, p, v, tc) {
    var old = cache[key];
    if (old !== undefined && Math.abs(old - v) < Math.max(0.0005, Math.abs(old) * 0.01)) return;
    cache[key] = v;
    var t = now();
    try { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); } catch (e) { noop(); }
  }

  /* Click free envelope: short linear attack, exponential decay, then true zero. */
  function env(g, t, a, peak, d) {
    var p = g.gain;
    peak = Math.max(peak, 0.0002);
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.exponentialRampToValueAtTime(0.0001, t + a + d);
    p.linearRampToValueAtTime(0, t + a + d + 0.02);
  }

  function out(node, pan, dest) {
    var d = dest || sfx;
    if (pan && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(p); p.connect(d);
    } else {
      node.connect(d);
    }
  }

  function filt(type, f, q) {
    var b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f;
    if (q) b.Q.value = q;
    return b;
  }

  /* One enveloped oscillator voice. o: {f2, glide, lp, pan, dest, detune} */
  function tone(f, t, a, d, vol, type, o) {
    o = o || {};
    var osc = ctx.createOscillator(), g = ctx.createGain(), head = osc;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || (a + d)));
    if (o.detune) osc.detune.value = o.detune;
    if (o.lp) { var fl = filt('lowpass', o.lp, 0.7); osc.connect(fl); head = fl; }
    head.connect(g);
    env(g, t, a, vol, d);
    out(g, o.pan, o.dest);
    osc.start(t); osc.stop(t + a + d + 0.06);
  }

  /* One enveloped burst from a shared noise buffer. o: {f2, glide, pan, dest} */
  function burst(buf, t, a, d, vol, ftype, f, q, o) {
    o = o || {};
    var s = ctx.createBufferSource(), fl = filt(ftype, f, q), g = ctx.createGain();
    s.buffer = buf;
    fl.frequency.setValueAtTime(f, t);
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || (a + d)));
    s.connect(fl); fl.connect(g);
    env(g, t, a, vol, d);
    out(g, o.pan, o.dest);
    s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.06);
  }

  /* Inharmonic struck bell. */
  var BELL = [[1, 1], [2.0, 0.45], [2.76, 0.3], [5.4, 0.12], [0.5, 0.22]];
  function bell(f, t, vol, decay, pan) {
    for (var i = 0; i < BELL.length; i++) {
      var r = BELL[i][0];
      tone(f * r, t, 0.004, decay * (r > 2 ? 0.45 : 1), vol * BELL[i][1], 'sine', { pan: pan });
    }
  }

  /* ---------- noise buffers (computed once) ---------- */
  function makeNoise() {
    var sr = ctx.sampleRate || 44100, n = Math.floor(sr * 2), i;
    noiseW = ctx.createBuffer(1, n, sr);
    noiseP = ctx.createBuffer(1, n, sr);
    noiseB = ctx.createBuffer(1, n, sr);
    var w = noiseW.getChannelData(0), p = noiseP.getChannelData(0), b = noiseB.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (i = 0; i < n; i++) {
      var x = Math.random() * 2 - 1;
      w[i] = x;
      // pink, Paul Kellet's refined filter
      b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759;
      b2 = 0.96900 * b2 + x * 0.1538520; b3 = 0.86650 * b3 + x * 0.3104856;
      b4 = 0.55000 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.0168980;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
      b6 = x * 0.115926;
      // brown, leaky integrator
      last = (last + 0.02 * x) / 1.02;
      b[i] = last * 3.5;
    }
    // soften the loop seam so looping beds never tick
    var fade = Math.min(2048, n >> 3);
    for (i = 0; i < fade; i++) {
      var k = i / fade;
      p[n - 1 - i] *= k; b[n - 1 - i] *= k; p[i] *= k; b[i] *= k;
    }
  }

  /* ---------- graph ---------- */
  function build() {
    makeNoise();

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3;
    comp.attack.value = 0.008; comp.release.value = 0.25;
    comp.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_LEVEL;
    master.connect(comp);

    sfx = ctx.createGain(); sfx.gain.value = 1; sfx.connect(master);

    bedLP = filt('lowpass', MOODS[mood].lp, 0.5); bedLP.connect(master);
    bed = ctx.createGain(); bed.gain.value = MOODS[mood].bed; bed.connect(bedLP);

    // Two looping sources feed every bed (13 persistent bed nodes in total).
    L.brown = ctx.createBufferSource(); L.brown.buffer = noiseB; L.brown.loop = true;
    L.pink = ctx.createBufferSource(); L.pink.buffer = noiseP; L.pink.loop = true;

    // Water wash: brown noise, low passed, gain and brightness swelling on a slow LFO.
    L.waterF = filt('lowpass', 500, 0.4);
    L.waterG = ctx.createGain(); L.waterG.gain.value = 0;
    L.lfo1 = ctx.createOscillator(); L.lfo1.frequency.value = 0.11;
    L.lfo1d = ctx.createGain(); L.lfo1d.gain.value = 0;
    L.lfo1f = ctx.createGain(); L.lfo1f.gain.value = 180;
    L.brown.connect(L.waterF); L.waterF.connect(L.waterG); L.waterG.connect(bed);
    L.lfo1.connect(L.lfo1d); L.lfo1d.connect(L.waterG.gain);
    L.lfo1.connect(L.lfo1f); L.lfo1f.connect(L.waterF.frequency);

    // Traffic rumble: same brown noise, much lower, with a slower drifting cutoff.
    L.trafF = filt('lowpass', 150, 0.7);
    L.trafG = ctx.createGain(); L.trafG.gain.value = 0;
    L.lfo2 = ctx.createOscillator(); L.lfo2.frequency.value = 0.047;
    L.lfo2d = ctx.createGain(); L.lfo2d.gain.value = 55;
    L.brown.connect(L.trafF); L.trafF.connect(L.trafG); L.trafG.connect(bed);
    L.lfo2.connect(L.lfo2d); L.lfo2d.connect(L.trafF.frequency);

    // City air: pink noise, wide band in the low mids.
    L.cityF = filt('bandpass', 420, 0.5);
    L.cityG = ctx.createGain(); L.cityG.gain.value = 0;
    L.pink.connect(L.cityF); L.cityF.connect(L.cityG); L.cityG.connect(bed);

    var t = now();
    L.brown.start(t); L.pink.start(t, 0.73); L.lfo1.start(t); L.lfo2.start(t);

    // iOS unlock: a one sample silent buffer started inside the gesture.
    try {
      var s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
      s.connect(ctx.destination); s.start(t);
    } catch (e) { noop(); }
  }

  function applyWorld(tc) {
    if (!built) return;
    tc = tc || 0.35;
    var m = MOODS[mood];
    var w = wState.water, tr = wState.traffic, ind = wState.indoor;
    var wv = w * 0.16 * (1 - 0.55 * ind);
    setP('wg', L.waterG.gain, wv, tc);
    setP('wd', L.lfo1d.gain, wv * 0.45, tc);
    setP('wf', L.waterF.frequency, 340 + 380 * w * (1 - 0.5 * ind), tc);
    setP('tg', L.trafG.gain, tr * 0.2 * (1 - 0.2 * ind), tc);
    setP('cg', L.cityG.gain, (0.03 + 0.025 * (1 - w)) * m.city * (1 - 0.5 * ind), tc);
    setP('lp', bedLP.frequency, Math.max(900, m.lp * (1 - 0.6 * ind)), tc);
    setP('bg', bed.gain, m.bed, tc);
  }

  /* ---------- random one shots ---------- */
  function gull(t, pan, vol, base) {
    var d = rnd(0.28, 0.5);
    var car = ctx.createOscillator(), mod = ctx.createOscillator(), md = ctx.createGain();
    var bp = filt('bandpass', base * 1.4, 2.5), g = ctx.createGain();
    car.type = 'triangle';
    mod.frequency.value = rnd(28, 46);
    md.gain.value = base * 0.06;
    mod.connect(md); md.connect(car.frequency);
    car.frequency.setValueAtTime(base * 0.75, t);
    car.frequency.linearRampToValueAtTime(base * 1.15, t + d * 0.25);
    car.frequency.exponentialRampToValueAtTime(base * 0.62, t + d);
    car.connect(bp); bp.connect(g);
    var p = g.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(vol, t + 0.03);
    p.linearRampToValueAtTime(vol * 0.7, t + d * 0.6);
    p.exponentialRampToValueAtTime(0.0001, t + d + 0.06);
    p.linearRampToValueAtTime(0, t + d + 0.08);
    out(g, pan);
    car.start(t); mod.start(t); car.stop(t + d + 0.12); mod.stop(t + d + 0.12);
  }
  function gullSeries(t) {
    var m = MOODS[mood];
    var n = 1 + Math.floor(Math.random() * 3), pan = rnd(-0.8, 0.8), base = rnd(1100, 1600);
    var vol = rnd(0.018, 0.03) * m.gullVol * (1 - 0.6 * wState.indoor);
    for (var i = 0; i < n; i++) {
      gull(t + i * rnd(0.35, 0.55), pan + rnd(-0.1, 0.1), vol * (1 - i * 0.12), base * rnd(0.95, 1.05));
    }
    if (Math.random() < 0.3) gull(t + rnd(1.2, 2.2), -pan * 0.8, vol * 0.5, base * rnd(0.85, 1.15));
  }

  function shipBell(t) {
    var f = rnd(560, 640), pan = rnd(-0.7, 0.7), v = 0.03 * (0.4 + 0.6 * wState.water) * (1 - 0.5 * wState.indoor);
    bell(f, t, v, 2.2, pan);
    bell(f, t + 0.42, v * 0.9, 2.2, pan); // ship bells strike in pairs
  }

  function buoyBell(t) {
    var f = rnd(820, 980), pan = rnd(-0.9, 0.9), v = 0.011 * (0.5 + 0.5 * wState.water);
    bell(f, t, v, 1.6, pan);
    if (Math.random() < 0.5) bell(f * 1.01, t + rnd(0.6, 1.4), v * 0.7, 1.6, pan);
  }

  function foghorn(t, again) {
    var f = rnd(78, 92), dur = rnd(2.2, 3.2), pan = rnd(-0.5, 0.5), v = 0.05 * (1 - 0.4 * wState.indoor);
    var lp = filt('lowpass', 340, 1), g = ctx.createGain();
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'sawtooth';
    o1.frequency.value = f; o2.frequency.value = f * 1.007;
    o1.connect(lp); o2.connect(lp); lp.connect(g);
    var p = g.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(v, t + 0.7);
    p.setValueAtTime(v, t + dur);
    p.exponentialRampToValueAtTime(0.0001, t + dur + 1.6);
    p.linearRampToValueAtTime(0, t + dur + 1.65);
    out(g, pan);
    o1.start(t); o2.start(t); o1.stop(t + dur + 1.7); o2.stop(t + dur + 1.7);
    if (!again && Math.random() < 0.3) foghorn(t + dur + rnd(2.5, 4), true);
  }

  function lap(t) {
    var w = wState.water * (1 - 0.5 * wState.indoor);
    burst(noiseB, t, rnd(0.08, 0.2), rnd(0.3, 0.7), w * rnd(0.03, 0.06), 'lowpass', rnd(350, 800), 0.8,
      { pan: rnd(-0.6, 0.6), f2: rnd(200, 340) });
  }

  function creak(t) {
    var w = wState.water, pan = rnd(-0.7, 0.7), i;
    if (Math.random() < 0.45) {
      // dry timber ticks
      var n = 2 + Math.floor(Math.random() * 2), tt = t;
      for (i = 0; i < n; i++) {
        tone(rnd(300, 520), tt, 0.002, 0.04, 0.02 * w, 'triangle', { pan: pan });
        tt += rnd(0.08, 0.22);
      }
      return;
    }
    // rope creak: a slow click train ringing through a narrow band
    var d = rnd(0.35, 0.9);
    var osc = ctx.createOscillator(), bp = filt('bandpass', rnd(700, 1300), 7), g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(rnd(18, 30), t);
    osc.frequency.linearRampToValueAtTime(rnd(35, 60), t + d);
    osc.connect(bp); bp.connect(g);
    env(g, t, 0.08, 0.022 * w, d);
    out(g, pan);
    osc.start(t); osc.stop(t + d + 0.2);
  }

  function whoosh(t) {
    var tr = wState.traffic, d = rnd(1.1, 2.0), dir = Math.random() < 0.5 ? -1 : 1;
    var v = 0.05 * tr * (1 - 0.3 * wState.indoor);
    var s = ctx.createBufferSource(), bp = filt('bandpass', 350, 0.9), g = ctx.createGain();
    s.buffer = noiseW;
    bp.frequency.setValueAtTime(350, t);
    bp.frequency.exponentialRampToValueAtTime(rnd(900, 1300), t + d * 0.5);
    bp.frequency.exponentialRampToValueAtTime(380, t + d);
    s.connect(bp); bp.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + d * 0.5);
    g.gain.linearRampToValueAtTime(0, t + d);
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.setValueAtTime(-0.8 * dir, t);
      p.pan.linearRampToValueAtTime(0.8 * dir, t + d);
      g.connect(p); p.connect(sfx);
    } else {
      g.connect(sfx);
    }
    s.start(t, Math.random()); s.stop(t + d + 0.05);
  }

  /* Returns true when the event keyed by key is due; reschedules it. */
  function due(key, range, t, mult) {
    if (!range) { next[key] = 0; return false; }
    mult = mult || 1;
    if (!next[key]) { next[key] = t + rnd(range[0] * 0.4, range[1]) * mult; return false; }
    if (t < next[key]) return false;
    next[key] = t + rnd(range[0], range[1]) * mult;
    return true;
  }

  function tick() {
    try {
      if (!live() || ctx.state === 'suspended') return;
      var t = now(), m = MOODS[mood], s = t + 0.05;
      var w = wState.water, tr = wState.traffic;
      if (due('gull', m.gull, t, 1.3 - 0.5 * w) && wState.indoor < 0.8) gullSeries(s);
      if (due('bell', m.bell, t) && w > 0.15) shipBell(s);
      if (due('fog', m.fog, t)) foghorn(s);
      if (due('buoy', m.buoy, t) && w > 0.2) buoyBell(s);
      if (due('lap', w > 0.15 ? R_LAP : null, t, 1.6 - w)) lap(s);
      if (due('creak', w > 0.25 ? R_CREAK : null, t)) creak(s);
      if (due('whoosh', tr > 0.2 ? R_WHOOSH : null, t, 1.4 - tr)) whoosh(s);
    } catch (e) { noop(); }
  }

  function startTimer() {
    if (timer || (DOC && DOC.hidden)) return;
    timer = setInterval(tick, TICK_MS);
  }
  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function onVisibility() {
    try {
      if (!ctx) return;
      if (DOC && DOC.hidden) {
        stopTimer();
        quiet(ctx.suspend && ctx.suspend());
      } else {
        quiet(ctx.resume && ctx.resume());
        next = {};
        startTimer();
      }
    } catch (e) { noop(); }
  }
  try { if (DOC && DOC.addEventListener) DOC.addEventListener('visibilitychange', onVisibility); } catch (e) { noop(); }

  /* ---------- footsteps ---------- */
  function stepCore(surface, v) {
    var t = now() + 0.005, p = rnd(0.92, 1.08), pan = rnd(-0.06, 0.06);
    if (Math.abs(p - lastStepPitch) < 0.025) p += (p > 1 ? -0.05 : 0.05);
    lastStepPitch = p;
    v *= rnd(0.85, 1.08);
    if (surface === 'stone') {
      // short bright scuff on cobbles
      burst(noiseW, t, 0.002, rnd(0.035, 0.055), 0.11 * v, 'bandpass', 2300 * p, 1.2, { pan: pan, f2: 1700 * p });
      burst(noiseP, t + 0.004, 0.003, 0.03, 0.05 * v, 'highpass', 4200 * p, 0.7, { pan: pan });
      tone(190 * p, t, 0.002, 0.03, 0.06 * v, 'sine', { f2: 120 * p, pan: pan });
    } else {
      // hollow plank: low thud, resonant body, a little knock
      tone(118 * p, t, 0.003, 0.11, 0.2 * v, 'sine', { f2: 68 * p, pan: pan });
      burst(noiseB, t, 0.002, 0.09, 0.3 * v, 'bandpass', 260 * p, 3, { pan: pan });
      burst(noiseW, t, 0.001, 0.025, 0.05 * v, 'lowpass', 1800 * p, 0.7, { pan: pan });
      tone(rnd(340, 420) * p, t + 0.004, 0.001, 0.035, 0.05 * v, 'triangle', { pan: pan });
    }
  }

  /* ---------- UI ---------- */
  var C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, G4 = 392.0, G6 = 1567.98;
  function ui(kind) {
    var t = now() + 0.005;
    switch (kind) {
      case 'blip':
        tone(rnd(860, 900), t, 0.003, 0.05, 0.06, 'sine');
        break;
      case 'open':
        tone(C5, t, 0.005, 0.12, 0.07, 'triangle');
        tone(G5, t + 0.06, 0.005, 0.16, 0.07, 'triangle');
        break;
      case 'close':
        tone(E5, t, 0.005, 0.1, 0.06, 'triangle');
        tone(440, t + 0.06, 0.005, 0.14, 0.06, 'triangle');
        break;
      case 'pickup':
        tone(C6, t, 0.004, 0.18, 0.09, 'triangle');
        tone(C6 * 2, t, 0.004, 0.12, 0.02, 'sine');
        tone(G6, t + 0.08, 0.004, 0.38, 0.09, 'triangle');
        tone(G6 * 2, t + 0.08, 0.004, 0.25, 0.018, 'sine');
        break;
      case 'stamp':
        burst(noiseB, t, 0.002, 0.09, 0.24, 'lowpass', 520, 1);
        tone(110, t, 0.002, 0.13, 0.2, 'sine', { f2: 55 });
        tone(260, t, 0.001, 0.04, 0.06, 'triangle');
        bell(1760, t + 0.07, 0.035, 0.75, 0);
        break;
      case 'quest':
        tone(C5, t, 0.005, 0.1, 0.08, 'triangle');
        tone(E5, t + 0.09, 0.005, 0.1, 0.08, 'triangle');
        tone(G5, t + 0.18, 0.005, 0.36, 0.09, 'triangle');
        break;
      case 'done': {
        var notes = [G4, C5, E5, G5, C6], at = [0, 0.1, 0.2, 0.3, 0.42];
        for (var i = 0; i < 4; i++) tone(notes[i], t + at[i], 0.006, 0.16, 0.13, 'triangle', { lp: 3200 });
        tone(C6, t + 0.42, 0.008, 0.8, 0.15, 'triangle', { lp: 3200 });
        tone(C5, t + 0.42, 0.04, 0.8, 0.04, 'sine');
        tone(E5, t + 0.42, 0.04, 0.8, 0.035, 'sine');
        tone(G5, t + 0.42, 0.04, 0.8, 0.03, 'sine');
        break;
      }
      case 'deny':
        tone(233.08, t, 0.005, 0.09, 0.07, 'square', { lp: 900 });
        tone(196.0, t + 0.1, 0.005, 0.14, 0.07, 'square', { lp: 900 });
        break;
      default:
        tone(880, t, 0.003, 0.05, 0.05, 'sine');
    }
  }

  /* ---------- talk burble ---------- */
  function talk(seed) {
    var h = hashSeed(seed == null ? 0 : seed);
    var base = 170 + ((h % 1000) / 1000) * 260;          // 170 to 430 Hz per character
    var spread = 1.08 + (((h >>> 10) % 100) / 100) * 0.25;
    var bright = 1200 + ((h >>> 17) % 100) * 14;
    var wave = ((h >>> 24) & 1) ? 'triangle' : 'sine';
    talkCount = (talkCount + 1) | 0;
    var r = prng(h ^ Math.imul(talkCount, 2654435761));
    var n = 4 + Math.floor(r() * 4), t = now() + 0.01;
    for (var i = 0; i < n; i++) {
      var d = 0.055 + r() * 0.05;
      var f = base * Math.pow(spread, r() * 2 - 1);
      var fall = (i === n - 1) ? 0.82 : (0.9 + r() * 0.25);
      tone(f, t, 0.012, d, 0.045, wave, { f2: f * fall, lp: bright });
      t += d + 0.025 + r() * 0.03;
    }
  }

  /* ---------- public API ---------- */
  var api = {
    muted: muted,

    start: function () {
      try {
        if (!ctx) {
          var AC = W.AudioContext || W.webkitAudioContext;
          if (!AC) return false;
          ctx = new AC();
        }
        if (ctx.state === 'suspended' && !(DOC && DOC.hidden)) quiet(ctx.resume && ctx.resume());
        if (!built) {
          build();
          built = true;
          applyWorld(0.05);
        }
        startTimer();
        return true;
      } catch (e) { return false; }
    },

    setMute: function (b) {
      try {
        muted = !!b;
        api.muted = muted;
        try { if (W.localStorage) W.localStorage.setItem('nyo.mute', muted ? '1' : '0'); } catch (e2) { noop(); }
        if (built) {
          var t = now();
          master.gain.cancelScheduledValues(t);
          master.gain.setTargetAtTime(muted ? 0 : MASTER_LEVEL, t, 0.05);
        }
      } catch (e) { noop(); }
    },

    setMood: function (name) {
      try {
        if (!MOODS[name] || name === mood) return;
        mood = name;
        next.gull = 0; next.fog = 0; next.buoy = 0; next.bell = 0;
        applyWorld(2.0);
      } catch (e) { noop(); }
    },

    world: function (o) {
      try {
        if (!o) return;
        if (o.water != null) wState.water = clamp01(o.water);
        if (o.traffic != null) wState.traffic = clamp01(o.traffic);
        if (o.indoor != null) wState.indoor = clamp01(o.indoor);
        applyWorld(0.35);
      } catch (e) { noop(); }
    },

    step: function (surface, run) {
      try { if (live()) stepCore(surface === 'stone' ? 'stone' : 'wood', run ? 1.25 : 1); } catch (e) { noop(); }
    },

    jump: function () {
      try {
        if (!live()) return;
        var t = now() + 0.005;
        burst(noiseW, t, 0.02, 0.12, 0.035, 'bandpass', 600, 1, { f2: 1500 });
        tone(rnd(150, 175), t, 0.004, 0.06, 0.05, 'sine', { f2: 240 });
      } catch (e) { noop(); }
    },

    land: function (surface) {
      try {
        if (!live()) return;
        stepCore(surface === 'stone' ? 'stone' : 'wood', 1.35);
        tone(rnd(70, 82), now() + 0.006, 0.004, 0.14, 0.12, 'sine', { f2: 45 });
      } catch (e) { noop(); }
    },

    ui: function (kind) {
      try { if (live()) ui(kind); } catch (e) { noop(); }
    },

    /* jetpack and flight: one looping noise bed, level 0 to 1 */
    jet: function (v) {
      try {
        if (!live()) return;
        if (!L.jet) {
          if (!(v > 0)) return;
          var s = ctx.createBufferSource(); s.buffer = noiseW; s.loop = true;
          var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.6;
          var g = ctx.createGain(); g.gain.value = 0;
          s.connect(f); f.connect(g); g.connect(sfx); s.start();
          L.jet = { g: g, f: f };
        }
        L.jet.g.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) * 0.15, ctx.currentTime, 0.08);
        L.jet.f.frequency.setTargetAtTime(360 + v * 520, ctx.currentTime, 0.1);
      } catch (e) { noop(); }
    },

    boost: function () {
      try {
        if (!live()) return;
        var t = now() + 0.005;
        burst(noiseW, t, 0.01, 0.35, 0.16, 'bandpass', 500, 0.8, { f2: 2600 });
        tone(140, t, 0.005, 0.3, 0.09, 'sawtooth', { f2: 520 });
      } catch (e) { noop(); }
    },

    splash: function () {
      try {
        if (!live()) return;
        var t = now() + 0.005;
        burst(noiseW, t, 0.005, 0.5, 0.22, 'lowpass', 2400, 0.7, { f2: 500 });
        burst(noiseP, t + 0.05, 0.02, 0.7, 0.1, 'highpass', 3000, 0.6);
      } catch (e) { noop(); }
    },

    talk: function (seed) {
      try { if (live()) talk(seed); } catch (e) { noop(); }
    }
  };

  NYO.audio = api;
})();
