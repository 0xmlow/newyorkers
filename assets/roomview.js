/* N3W YORKERS: put a piece into a photo of your own room, at true size.
   Shared by /wall (prints, at the shop's sizes) and /sculptures (the 3D pieces, at a height per series).

   The photo never leaves the device. Scale comes from the visitor: they drag two dots to the ends of something whose
   size they know, on the same wall (or floor) where the piece will go, and say how long it is. Pixels per inch at that
   depth follow, and the piece is drawn at exactly its size in those pixels. Nothing is guessed from the photo, so the
   one rule the page states is the one rule that matters: measure where the piece will be.

   NYRoom.open({
     title:    'NO. 0556 Katz's Delicatessen',
     kind:     'print' | 'sculpture',
     options:  [{ label: '16 x 20 in', sub: '$495', wIn, hIn }...] for a print, or omitted for a sculpture,
     option:   index of the option to start on,
     face:     async (option) => canvas or image, the print face at that option's proportions,
     image:    sculpture cutout url (transparent PNG or WebP, any padding),
     heightIn: sculpture height in inches; a slider lets the visitor change it,
     order:    (option) => ({ label, href }) or null,
     onOption: (index) => {}   called when the size changes, so the page can follow
   })
*/
(function () {
  if (window.NYRoom) return;
  var CSS = "\
.nyr{position:fixed;inset:0;z-index:2147483640;background:#080d16;color:#ece8dd;display:flex;flex-direction:column;font-family:var(--sans,system-ui)}\
.nyr[hidden],.nyr [hidden]{display:none!important}\
.nyr-h{display:flex;align-items:center;gap:12px;padding:12px 16px;padding-top:max(12px,env(safe-area-inset-top));border-bottom:1px solid rgba(236,232,221,.12)}\
.nyr-h b{flex:1;font-size:15px;font-weight:600;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\
.nyr-x{all:unset;cursor:pointer;font:600 12px/1 var(--redacted,var(--mono,monospace));letter-spacing:.06em;padding:10px 14px;border-radius:999px;border:1px solid rgba(236,232,221,.25)}\
.nyr-s{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#05080e;touch-action:none}\
.nyr-s canvas{max-width:100%;max-height:100%;display:block}\
.nyr-pick{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;padding:24px;max-width:460px}\
.nyr-pick p{margin:0;color:#b9c3cc;font-size:15px;line-height:1.5}\
.nyr-pick label{cursor:pointer}\
.nyr-pick input{position:absolute;width:1px;height:1px;opacity:0}\
.nyr-b{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;font:600 12px/1 var(--redacted,var(--mono,monospace));letter-spacing:.06em;padding:13px 18px;border-radius:999px;border:1px solid rgba(236,232,221,.25);color:#ece8dd;text-align:center}\
.nyr-b.go{background:#ecc981;border-color:#ecc981;color:#0b1018}\
.nyr-b.buy{background:linear-gradient(135deg,#f08fb0,#dc6f57);border-color:transparent;color:#0b1018;text-decoration:none}\
.nyr-b[disabled]{opacity:.4;cursor:default}\
.nyr-c{padding:12px 14px;padding-bottom:max(14px,env(safe-area-inset-bottom));border-top:1px solid rgba(236,232,221,.12);display:flex;flex-direction:column;gap:10px;max-height:46vh;overflow:auto}\
.nyr-t{margin:0;font-size:14px;line-height:1.45;color:#ece8dd}\
.nyr-t small{display:block;color:#8fa0ad;font-size:12.5px;margin-top:3px}\
.nyr-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}\
.nyr-chip{all:unset;cursor:pointer;font-size:12.5px;padding:8px 11px;border-radius:999px;border:1px solid rgba(236,232,221,.22);color:#ece8dd;white-space:nowrap}\
.nyr-chip[aria-pressed=true]{background:#ece8dd;color:#0b1018;border-color:#ece8dd}\
.nyr-chip i{font-style:normal;opacity:.6;margin-left:5px}\
.nyr-in{display:inline-flex;align-items:center;gap:6px;font-size:13px}\
.nyr-in input{width:74px;font:15px var(--sans,system-ui);padding:8px 10px;border-radius:10px;border:1px solid rgba(236,232,221,.25);background:#121a26;color:#ece8dd}\
.nyr-in select{font:14px var(--sans,system-ui);padding:8px;border-radius:10px;border:1px solid rgba(236,232,221,.25);background:#121a26;color:#ece8dd}\
.nyr-range{flex:1;min-width:140px;accent-color:#ecc981}\
@media (min-width:900px){.nyr-c{flex-direction:row;flex-wrap:wrap;align-items:center;max-height:none}.nyr-c .nyr-t{flex:1 1 320px}}";

  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  var REFS = [
    ['Door, height', 80], ['Door, width', 32], ['Light switch plate', 4.5], ['Outlet plate', 4.5],
    ['Ceiling, 8 ft', 96], ['Letter paper, long side', 11], ['Dollar bill', 6.14]
  ];
  var el, cv, g, S;

  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(x) { var r = Math.round(x * 10) / 10; return String(r % 1 ? r : Math.round(r)); }

  function build() {
    el = h('div', 'nyr'); el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Your room, to scale');
    el.innerHTML = '<div class="nyr-h"><b class="nyr-title"></b><button type="button" class="nyr-x">CLOSE ✕</button></div>' +
      '<div class="nyr-s"></div><div class="nyr-c"></div>';
    document.body.appendChild(el);
    el.querySelector('.nyr-x').onclick = close;
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && el && !el.hidden) close(); });
  }
  function close() { el.hidden = true; document.documentElement.style.overflow = ''; }

  /* ---------- step 1: the photo ---------- */
  function stepPhoto() {
    var s = el.querySelector('.nyr-s'), c = el.querySelector('.nyr-c');
    s.innerHTML = ''; c.innerHTML = '';
    var box = h('div', 'nyr-pick',
      '<p>Take a photo of the wall or the corner where it would go, straight on, or pick one you already have. The photo stays on your device.</p>' +
      '<label class="nyr-b go">TAKE OR CHOOSE A PHOTO<input type="file" accept="image/*"></label>');
    s.appendChild(box);
    c.innerHTML = '<p class="nyr-t">Next you will mark something you know the size of, a door or a light switch, so the piece comes out at its real size.</p>';
    box.querySelector('input').onchange = function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () { S.photo = im; S.ppi = 0; S.line = null; S.pos = null; stepMeasure(); };
      im.onerror = function () { c.innerHTML = '<p class="nyr-t">That photo would not open. Try a JPEG or a PNG.</p>'; };
      im.src = url;
    };
  }

  /* ---------- the canvas: photo pixels, capped so phones keep up ---------- */
  function setupCanvas() {
    var s = el.querySelector('.nyr-s'); s.innerHTML = '';
    var k = Math.min(1, 2200 / Math.max(S.photo.naturalWidth, S.photo.naturalHeight));
    cv = document.createElement('canvas'); cv.width = Math.round(S.photo.naturalWidth * k); cv.height = Math.round(S.photo.naturalHeight * k);
    g = cv.getContext('2d'); s.appendChild(cv);
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  function toPx(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
  function cssScale() { var r = cv.getBoundingClientRect(); return cv.width / Math.max(1, r.width); }

  /* ---------- step 2: the measuring line ---------- */
  function stepMeasure() {
    S.mode = 'measure';
    setupCanvas();
    if (!S.line) S.line = { a: { x: cv.width * 0.3, y: cv.height * 0.55 }, b: { x: cv.width * 0.7, y: cv.height * 0.55 } };
    var c = el.querySelector('.nyr-c');
    var where = S.kind === 'sculpture' ? 'at the same distance as the spot where it will stand, like the door behind that spot' : 'on the same wall where the piece will go';
    c.innerHTML = '<p class="nyr-t">Drag the two dots to the ends of something you know, <b>' + where + '</b>.<small>Scale is exact at that distance. Something nearer or further away will be off.</small></p>' +
      '<div class="nyr-row nyr-refs">' + REFS.map(function (r, i) { return '<button type="button" class="nyr-chip" data-i="' + i + '">' + esc(r[0]) + '<i>' + fmt(r[1]) + ' in</i></button>'; }).join('') + '</div>' +
      '<div class="nyr-row"><span class="nyr-in">or it is <input type="number" inputmode="decimal" min="0.5" step="0.1" class="nyr-len"> <select class="nyr-unit"><option value="1">in</option><option value="0.3937">cm</option></select></span>' +
      '<button type="button" class="nyr-b go nyr-set" disabled>SET THE SCALE</button></div>';
    var len = c.querySelector('.nyr-len'), set = c.querySelector('.nyr-set'), unit = c.querySelector('.nyr-unit');
    function ok() { set.disabled = !(+len.value > 0); }
    c.querySelectorAll('.nyr-chip').forEach(function (b) {
      b.onclick = function () { c.querySelectorAll('.nyr-chip').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); len.value = REFS[+b.dataset.i][1]; unit.value = '1'; ok(); };
    });
    len.oninput = function () { c.querySelectorAll('.nyr-chip').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); ok(); };
    set.onclick = function () {
      var inches = +len.value * +unit.value, L = Math.hypot(S.line.b.x - S.line.a.x, S.line.b.y - S.line.a.y);
      if (!(inches > 0) || L < 8) return;
      S.ppi = L / inches; S.refIn = inches;
      if (!S.pos) S.pos = { x: (S.line.a.x + S.line.b.x) / 2, y: S.kind === 'sculpture' ? Math.max(S.line.a.y, S.line.b.y) : (S.line.a.y + S.line.b.y) / 2 };
      stepPlace();
    };
    draw();
  }

  /* ---------- step 3: the piece, at size ---------- */
  function stepPlace() {
    S.mode = 'place';
    var c = el.querySelector('.nyr-c'), o = S.opts;
    var sizes = S.kind === 'print' && o.options ? '<div class="nyr-row">' + o.options.map(function (x, i) {
      return '<button type="button" class="nyr-chip" data-o="' + i + '" aria-pressed="' + (i === S.opt) + '">' + esc(x.label) + (x.sub ? '<i>' + esc(x.sub) + '</i>' : '') + '</button>'; }).join('') + '</div>' : '';
    var slider = S.kind === 'sculpture' ? '<div class="nyr-row"><span class="nyr-in">Height</span><input type="range" class="nyr-range" min="4" max="120" step="1" value="' + Math.round(S.hIn) + '"><span class="nyr-in nyr-hv"></span></div>' : '';
    c.innerHTML = '<p class="nyr-t nyr-dims"></p>' + sizes + slider +
      '<div class="nyr-row"><button type="button" class="nyr-b nyr-re">MEASURE AGAIN</button><button type="button" class="nyr-b nyr-save">SAVE THE PICTURE</button><a class="nyr-b buy nyr-buy" target="_blank" rel="noopener" hidden></a></div>';
    c.querySelector('.nyr-re').onclick = function () { stepMeasure(); };
    c.querySelector('.nyr-save').onclick = save;
    c.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { setOption(+b.dataset.o); }; });
    var r = c.querySelector('.nyr-range'); if (r) r.oninput = function () { S.hIn = +r.value; texts(); draw(); };
    texts(); loadPiece();
  }
  function setOption(i) {
    S.opt = i;
    el.querySelectorAll('[data-o]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.o === i ? 'true' : 'false'); });
    if (S.opts.onOption) S.opts.onOption(i);
    texts(); loadPiece();
  }
  function size() {   // inches
    if (S.kind === 'print') { var x = S.opts.options[S.opt]; return { w: x.wIn, h: x.hIn }; }
    var ar = S.art ? S.art.width / S.art.height : 1; return { w: S.hIn * ar, h: S.hIn };
  }
  function texts() {
    var d = size(), c = el.querySelector('.nyr-c'), t = c.querySelector('.nyr-dims');
    if (t) t.innerHTML = (S.kind === 'print' ? '<b>' + fmt(d.w) + ' x ' + fmt(d.h) + ' in</b> on your wall, ' + fmt(d.w * 2.54) + ' x ' + fmt(d.h * 2.54) + ' cm.'
      : '<b>' + fmt(d.h) + ' in tall</b>, ' + fmt(d.h * 2.54) + ' cm, standing where you put it.') +
      '<small>Drag it into place. Measured against ' + fmt(S.refIn) + ' in' + (S.kind === 'sculpture' ? ' at that distance.' : ' on that wall.') + '</small>';
    var hv = c.querySelector('.nyr-hv'); if (hv) hv.textContent = fmt(S.hIn) + ' in, ' + fmt(S.hIn * 2.54) + ' cm';
    var b = c.querySelector('.nyr-buy'), o = S.opts.order ? S.opts.order(S.opt) : null;
    if (b) { b.hidden = !o; if (o) { b.href = o.href; b.textContent = o.label; } }
  }
  function loadPiece() {
    var seq = (S.seq = (S.seq || 0) + 1);
    if (S.kind === 'print') {
      Promise.resolve(S.opts.face(S.opt)).then(function (c) { if (seq === S.seq) { S.art = c; draw(); } });
    } else if (!S.art) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () { S.art = trim(im); texts(); draw(); };
      im.src = S.opts.image;
    } else draw();
  }
  function trim(im) {   // crop a cutout to its visible pixels, so the height is the sculpture's and not the padding's
    var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    var x = c.getContext('2d'); x.drawImage(im, 0, 0);
    var d = x.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (var y = 0; y < c.height; y++) for (var i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 16) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return c;
    var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
  }

  /* ---------- drawing ---------- */
  function rect() {   // the piece in canvas pixels: prints centred on pos, sculptures standing on it
    var d = size(), w = d.w * S.ppi, hh = d.h * S.ppi;
    return S.kind === 'print' ? { x: S.pos.x - w / 2, y: S.pos.y - hh / 2, w: w, h: hh } : { x: S.pos.x - w / 2, y: S.pos.y - hh, w: w, h: hh };
  }
  function draw(final) {
    if (!g) return;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(S.photo, 0, 0, cv.width, cv.height);
    var k = cssScale();
    if (S.mode === 'measure') {
      var a = S.line.a, b = S.line.b;
      g.lineWidth = 3 * k; g.strokeStyle = '#ecc981'; g.setLineDash([10 * k, 6 * k]);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
      [a, b].forEach(function (p) { g.beginPath(); g.arc(p.x, p.y, 13 * k, 0, 7); g.fillStyle = 'rgba(236,201,129,.35)'; g.fill(); g.lineWidth = 3 * k; g.stroke(); g.beginPath(); g.arc(p.x, p.y, 3 * k, 0, 7); g.fillStyle = '#ecc981'; g.fill(); });
      return;
    }
    if (!S.art) return;
    var r = rect();
    g.save();
    if (S.kind === 'print') {
      g.shadowColor = 'rgba(0,0,0,.38)'; g.shadowBlur = Math.max(6, r.w * 0.025); g.shadowOffsetY = Math.max(3, r.w * 0.012);
      g.fillStyle = '#fff'; g.fillRect(r.x, r.y, r.w, r.h); g.shadowColor = 'transparent';
      g.drawImage(S.art, r.x, r.y, r.w, r.h);
    } else {
      // a soft contact shadow on the floor, then the cutout
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(S.pos.x, S.pos.y, r.w * 0.46, Math.max(3, r.w * 0.07), 0, 0, 7); g.filter = 'blur(' + Math.max(2, r.w * 0.03) + 'px)'; g.fill(); g.filter = 'none';
      g.drawImage(S.art, r.x, r.y, r.w, r.h);
    }
    g.restore();
    if (!final) { g.lineWidth = 1.5 * k; g.strokeStyle = 'rgba(236,201,129,.7)'; g.setLineDash([6 * k, 5 * k]); g.strokeRect(r.x, r.y, r.w, r.h); g.setLineDash([]); }
  }

  /* ---------- pointer ---------- */
  var drag = null;
  function down(e) {
    var p = toPx(e), k = cssScale(); cv.setPointerCapture(e.pointerId);
    if (S.mode === 'measure') {
      var da = Math.hypot(p.x - S.line.a.x, p.y - S.line.a.y), db = Math.hypot(p.x - S.line.b.x, p.y - S.line.b.y);
      drag = da < db ? 'a' : 'b'; if (Math.min(da, db) > 60 * k) { S.line[drag].x = p.x; S.line[drag].y = p.y; draw(); }
    } else if (S.mode === 'place') { drag = { dx: S.pos.x - p.x, dy: S.pos.y - p.y }; }
  }
  function move(e) {
    if (!drag) return; var p = toPx(e);
    if (S.mode === 'measure') { S.line[drag].x = p.x; S.line[drag].y = p.y; }
    else { S.pos.x = p.x + drag.dx; S.pos.y = p.y + drag.dy; }
    draw();
  }
  function up() { drag = null; }

  function save() {
    draw(true);
    cv.toBlob(function (b) {
      draw();
      if (!b) return;
      var name = (S.opts.title || 'n3w-yorkers').replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '') + '-in-my-room.jpg';
      var f = typeof File === 'function' ? new File([b], name, { type: 'image/jpeg' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: S.opts.title }).catch(function () {}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }, 'image/jpeg', 0.9);
  }

  window.NYRoom = {
    open: function (opts) {
      if (!el) build();
      var keep = S && S.photo ? { photo: S.photo, line: S.line, ppi: S.ppi, refIn: S.refIn } : null;
      S = { opts: opts, kind: opts.kind || 'print', opt: opts.option || 0, hIn: opts.heightIn || 24, art: null };
      el.querySelector('.nyr-title').textContent = opts.title || 'Your room';
      el.hidden = false; document.documentElement.style.overflow = 'hidden';
      if (keep && keep.ppi) {   // the same room again: keep the photo and its scale
        S.photo = keep.photo; S.line = keep.line; S.ppi = keep.ppi; S.refIn = keep.refIn;
        setupCanvas(); S.pos = { x: (S.line.a.x + S.line.b.x) / 2, y: S.kind === 'sculpture' ? Math.max(S.line.a.y, S.line.b.y) : (S.line.a.y + S.line.b.y) / 2 };
        stepPlace();
      } else stepPhoto();
    },
    setOption: function (i) { if (S && el && !el.hidden && S.kind === 'print') setOption(i); }
  };
})();
