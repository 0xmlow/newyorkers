/* N3W YORKERS printed frames, drawn in the page: the same layouts as PRINT SIZES 2026-12-14 (compose.fit for the
   NYC and illusion frames, premium/frame.py for the mouldings), so /wall, the room photo and the 3D model all show
   the sheet the lab would print. The AR function (functions/api/ar) builds the same layout from geometry.

   NYFrames.ready                        promise: frames.json loaded
   NYFrames.forPiece(n)                  promise: { pop, elem: [], slice: [ids], mould: [[id, mat, float]] }
   NYFrames.face(src, wIn, hIn, sel, px, ar) promise: canvas of the whole sheet, px on the long side (2048);
                                         sel = { id, mat, float } or null; ar = the picture's width / height
                                         (16:9 by default; the mlow.nyc shop passes other series' own ratio)
   NYFrames.get(id), .all                catalogue entries
*/
(function () {
  if (window.NYFrames) return;
  var B = (window.NY_BASE || '') + 'assets/frames/', ART0 = 16 / 9;
  var cat = null, byId = {}, pieces = null, imgs = {};
  var MAT = { w: [244, 241, 233], c: [236, 228, 210], b: [22, 21, 20], k: [52, 51, 49] };
  var CORE = { w: [252, 250, 244], c: [250, 246, 236], b: [18, 18, 17], k: [238, 236, 230] };
  var rgb = function (a, k) { k = k || 1; return 'rgb(' + a.map(function (v) { return Math.min(255, Math.round(v * k)); }).join(',') + ')'; };

  var ready = fetch(B + 'frames.json').then(function (r) { return r.json(); }).then(function (c) {
    cat = c;
    c.slice.forEach(function (f) { f.kind = 'slice'; byId[f.id] = f; });
    Object.keys(c.elem).forEach(function (n) { c.elem[n].forEach(function (f) { f.kind = 'slice'; f.piece = +n; byId[f.id] = f; }); });
    c.mould.forEach(function (f) { f.kind = 'mould'; byId[f.id] = f; });
    Object.keys(c.pop).forEach(function (n) { var f = c.pop[n]; f.kind = 'pop'; f.piece = +n; byId[f.id] = f; });
    return c;
  });
  function load(src) {
    if (!imgs[src]) imgs[src] = new Promise(function (res, rej) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = rej; im.src = src; });
    return imgs[src];
  }
  function forPiece(n) {
    var p = pieces ? Promise.resolve(pieces) : fetch(B + 'pieces.json').then(function (r) { return r.json(); }).then(function (j) { return (pieces = j); });
    return Promise.all([ready, p]).then(function () {
      var s = (pieces[String(n)] || '|').split('|');
      return {
        pop: cat.pop[String(n)] || null,
        elem: cat.elem[String(n)] || [],
        slice: s[0] ? s[0].split(',').filter(function (x) { return byId[x]; }) : [],
        mould: s[1] ? s[1].split(',').map(function (x) { return [x.slice(0, 3), x[3] || 'w', x[4] === 'f']; }) : []
      };
    });
  }

  /* compose.fit: keep the window's share of the width, window exactly 16:9, the spare split like the source's bands */
  function sliceBands(f, W, H, ar) {
    var ART = ar || ART0;
    var sw = f.w, sh = f.h, x0 = f.r[0] * sw, y0 = f.r[1] * sh, x1 = f.r[2] * sw, y1 = f.r[3] * sh, ww = x1 - x0, wh = y1 - y0;
    var tw = ww / sw * W, th = tw / ART;
    if (th > H * 0.9) { th = H * (wh / sh); tw = th * ART; }
    if (tw > W * 0.96) { tw = W * (ww / sw); th = tw / ART; }
    var ls = x0 / Math.max(x0 + (sw - x1), 1), ts = y0 / Math.max(y0 + (sh - y1), 1);
    var wa = (W - tw) * ls, ha = (H - th) * ts;
    return { sx: [0, x0, x1, sw], sy: [0, y0, y1, sh], dx: [0, wa, wa + tw, W], dy: [0, ha, ha + th, H] };
  }
  function cover(g, im, x, y, w, h) {
    var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, s = Math.max(w / iw, h / ih), cw = w / s, chh = h / s;
    g.drawImage(im, (iw - cw) / 2, (ih - chh) / 2, cw, chh, x, y, w, h);
  }
  function faceIn(L) { return L <= 20 ? 0.75 : L <= 30 ? 1.0 : L <= 48 ? 1.25 : 1.5; }   // frame.py face_in

  /* frame.py: one rail, outer edge at local y = 0, the strip tiled with every other tile mirrored */
  function railPattern(g, strip, f) {
    var k = f / strip.height, L = Math.max(1, Math.round(strip.width * k)), c = document.createElement('canvas');
    c.width = 2 * L; c.height = Math.max(1, Math.round(f));
    var x = c.getContext('2d'); x.drawImage(strip, 0, 0, L, c.height);
    x.save(); x.translate(2 * L, 0); x.scale(-1, 1); x.drawImage(strip, 0, 0, L, c.height); x.restore();
    return g.createPattern(c, 'repeat-x');
  }
  function mitred(g, strip, W, H, f) {
    var pat = railPattern(g, strip, f);
    [[1, 0, 0, 1, 0, 0, W, 1.04], [-1, 0, 0, -1, W, H, W, 0.90], [0, -1, 1, 0, 0, H, H, 1.0], [0, 1, -1, 0, W, 0, H, 0.94]].forEach(function (t) {
      var len = t[6];
      g.save(); g.transform(t[0], t[1], t[2], t[3], t[4], t[5]);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.lineTo(len - f, f); g.lineTo(f, f); g.closePath(); g.clip();
      g.fillStyle = pat; g.fillRect(0, 0, len, f);
      if (t[7] !== 1) { g.fillStyle = t[7] < 1 ? 'rgba(0,0,0,' + (1 - t[7]) + ')' : 'rgba(255,255,255,' + (t[7] - 1) + ')'; g.fillRect(0, 0, len, f); }
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = Math.max(1, f / 160); g.beginPath(); g.moveTo(0, 0); g.lineTo(f, f); g.moveTo(len, 0); g.lineTo(len - f, f); g.stroke();
      g.restore();
    });
  }

  function face(src, wIn, hIn, sel, px, ar) {
    var ART = ar || ART0;
    var K = (px || 2048) / Math.max(wIn, hIn), W = Math.round(wIn * K), H = Math.round(hIn * K);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    var f = sel && byId[sel.id];
    if (!f) {   // no printed frame: the whole picture on white
      var s = Math.min(W / src.width, H / src.height), dw = src.width * s, dh = src.height * s;
      g.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
      return Promise.resolve(c);
    }
    if (f.kind === 'pop') return load(B + f.id + '.jpg').then(function (im) { cover(g, im, 0, 0, W, H); return c; });
    if (f.kind === 'slice') return load(B + f.id + '.webp').then(function (im) {
      var b = sliceBands(f, W, H, ART);
      cover(g, src, b.dx[1], b.dy[1], b.dx[2] - b.dx[1], b.dy[2] - b.dy[1]);
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
        var sw = b.sx[i + 1] - b.sx[i], sh = b.sy[j + 1] - b.sy[j], dw2 = b.dx[i + 1] - b.dx[i], dh2 = b.dy[j + 1] - b.dy[j];
        if (sw > 0 && sh > 0 && dw2 > 0 && dh2 > 0) g.drawImage(im, b.sx[i], b.sy[j], sw, sh, b.dx[i], b.dy[j], dw2 + 0.6, dh2 + 0.6);
      }
      return c;
    });
    // a moulding round a museum mat, or a float on linen (frame.py build)
    return load(B + f.id + '.jpg').then(function (strip) {
      var mat = MAT[sel.mat] ? sel.mat : 'w', fl = !!sel.float, ppi = K;
      var fp = faceIn(Math.max(wIn, hIn)) * ppi, iw = W - 2 * fp, ih = H - 2 * fp, aw, ah, L, T;
      if (!fl) {
        var side = Math.max(0.9, Math.min(wIn, hIn) * 0.085) * ppi;
        aw = iw - 2 * side; ah = aw / ART;
        if (ah > ih - 2 * side * 1.1) { ah = ih - 2 * side * 1.1; aw = ah * ART; }
        L = fp + (iw - aw) / 2; T = fp + (ih - ah) * 0.46;
        g.fillStyle = rgb(MAT[mat]); g.fillRect(0, 0, W, H);
        var bev = Math.max(3, 0.125 * ppi), core = CORE[mat];
        g.fillStyle = rgb(core); g.fillRect(L - bev, T - bev, aw + 2 * bev, ah + 2 * bev);
        g.fillStyle = rgb(core, 0.90); g.beginPath(); g.moveTo(L - bev, T - bev); g.lineTo(L + aw + bev, T - bev); g.lineTo(L + aw, T); g.lineTo(L, T); g.fill();
        g.fillStyle = rgb(core, 0.94); g.beginPath(); g.moveTo(L - bev, T - bev); g.lineTo(L, T); g.lineTo(L, T + ah); g.lineTo(L - bev, T + ah + bev); g.fill();
      } else {
        var gap = Math.max(0.75, Math.min(wIn, hIn) * 0.07) * ppi;
        aw = Math.min(iw - 2 * gap, (ih - 2 * gap) * ART); ah = aw / ART; L = fp + (iw - aw) / 2; T = fp + (ih - ah) / 2;
        g.fillStyle = mat === 'b' ? 'rgb(28,27,26)' : 'rgb(214,208,196)'; g.fillRect(0, 0, W, H);
        g.save(); g.shadowColor = 'rgba(10,8,6,.55)'; g.shadowBlur = 0.12 * ppi; g.shadowOffsetX = 0.06 * ppi; g.shadowOffsetY = 0.1 * ppi;
        g.fillStyle = '#000'; g.fillRect(L, T, aw, ah); g.restore();
      }
      g.drawImage(src, L, T, aw, ah);
      // the shade the frame's lip throws inward, heavier top and left
      var sh = 0.22 * ppi;
      var grs = [['top', fp, 0.42], ['left', fp, 0.34], ['bottom', fp, 0.2], ['right', fp, 0.24]];
      grs.forEach(function (x) {
        var gr, a = x[2];
        if (x[0] === 'top') { gr = g.createLinearGradient(0, fp, 0, fp + sh); g.fillStyle = gr; gr.addColorStop(0, 'rgba(8,6,4,' + a + ')'); gr.addColorStop(1, 'rgba(8,6,4,0)'); g.fillRect(fp, fp, W - 2 * fp, sh); }
        if (x[0] === 'left') { gr = g.createLinearGradient(fp, 0, fp + sh, 0); g.fillStyle = gr; gr.addColorStop(0, 'rgba(8,6,4,' + a + ')'); gr.addColorStop(1, 'rgba(8,6,4,0)'); g.fillRect(fp, fp, sh, H - 2 * fp); }
        if (x[0] === 'bottom') { gr = g.createLinearGradient(0, H - fp, 0, H - fp - sh); g.fillStyle = gr; gr.addColorStop(0, 'rgba(8,6,4,' + a + ')'); gr.addColorStop(1, 'rgba(8,6,4,0)'); g.fillRect(fp, H - fp - sh, W - 2 * fp, sh); }
        if (x[0] === 'right') { gr = g.createLinearGradient(W - fp, 0, W - fp - sh, 0); g.fillStyle = gr; gr.addColorStop(0, 'rgba(8,6,4,' + a + ')'); gr.addColorStop(1, 'rgba(8,6,4,0)'); g.fillRect(W - fp - sh, fp, sh, H - 2 * fp); }
      });
      mitred(g, strip, W, H, fp);
      return c;
    });
  }

  window.NYFrames = { ready: ready, forPiece: forPiece, face: face, get: function (id) { return byId[id]; }, get all() { return cat; }, thumb: function (id) { return B + 't/' + id + '.webp'; }, bands: sliceBands, faceIn: faceIn };
})();
