"use strict";
/* MOSH LAB zones: glitch part of the piece instead of all of it.
   A zone is a soft selection in frame space, kept per source image. Each effect in the rack lands on the
   whole frame, inside the zone or outside it (its chip in the rack), or one master switch sends the whole
   chain inside or outside. render() in app.js asks regionFor(effect) and, when it answers, blends the
   effect's output back over its input through the zone.
   A plate is any image, GIF or video loaded beside the source (The Noise Project loops by Patrick Amadon
   are the reason this exists; they are CC0). The NOISE PLATE effect reads it, and it can gate the zone,
   so the glitch only shows where the plate is bright.
   Loaded after app.js and shares its top level names (gl, state, images, makeProgram, drawPass ...). */
(function(){
const Z = {on:true, all:0, feather:4, tol:30, brush:36, show:false, tool:'', gate:0, thr:0.5, soft:0.15, rate:1};
const KEY = 'moshlab_zones_v1';
const MAXSIDE = 640;

/* ---------- the mask ---------- */
let mw = 4, mh = 4, M = new Uint8Array(16), has = false, dirty = true, srcKey = '';
let srcPix = null, vidMask = null;
const mcv = document.createElement('canvas'), mctx = mcv.getContext('2d');
const fcv = document.createElement('canvas'), fctx = fcv.getContext('2d');
const scv = document.createElement('canvas'), sctx = scv.getContext('2d', {willReadFrequently:true});
const maskTex = makeTex(4,4);

function holder(){ return (srcKind==='image' && images[curImage]) ? images[curImage] : null; }
function curSourceEl(){ return srcKind==='image' ? (images[curImage] && images[curImage].img) : vidEl; }
function countHas(){ has = false; for(let i=0;i<M.length;i++) if(M[i]>8){ has = true; break; } }
function touch(){ dirty = true; countHas(); const h = holder(); if(h) h.zone = {mw, mh, M}; else vidMask = {mw, mh, M}; status(); }
function syncSource(){
  const key = srcKind+':'+curImage+':'+srcW+'x'+srcH;
  if(key === srcKey) return;
  srcKey = key; srcPix = null;
  const s = Math.min(1, MAXSIDE/Math.max(srcW, srcH, 1));
  const w = Math.max(4, Math.round(srcW*s)), h = Math.max(4, Math.round(srcH*s));
  const kept = holder() ? holder().zone : vidMask;
  if(kept && kept.mw===w && kept.mh===h){ mw = w; mh = h; M = kept.M; }
  else { mw = w; mh = h; M = new Uint8Array(w*h); }
  dirty = true; countHas(); status();
}
function grabSrc(){
  syncSource();
  const el = curSourceEl();
  if(!el) return false;
  scv.width = mw; scv.height = mh;
  try{ sctx.drawImage(el, 0, 0, mw, mh); srcPix = sctx.getImageData(0, 0, mw, mh).data; return true; }
  catch(e){ toast('cannot read this source for a smart select'); srcPix = null; return false; }
}
function syncTex(){
  if(!dirty) return;
  dirty = false;
  mcv.width = mw; mcv.height = mh;
  const id = mctx.createImageData(mw, mh), d = id.data;
  for(let i=0;i<M.length;i++){ const v = M[i], j = i*4; d[j] = d[j+1] = d[j+2] = v; d[j+3] = 255; }
  mctx.putImageData(id, 0, 0);
  fcv.width = mw; fcv.height = mh;
  fctx.filter = Z.feather > 0 ? 'blur('+Z.feather+'px)' : 'none';
  fctx.drawImage(mcv, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, maskTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fcv);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
}

/* ---------- smart selections ---------- */
function dist2(i, r, g, b){ const dr = srcPix[i]-r, dg = srcPix[i+1]-g, db = srcPix[i+2]-b; return dr*dr*0.9 + dg*dg*1.4 + db*db*0.7; }
function seedColor(x, y){
  // the mean of a 3x3 patch, so one stray pixel does not decide the whole selection
  let r = 0, g = 0, b = 0, n = 0;
  for(let dy=-1; dy<=1; dy++) for(let dx=-1; dx<=1; dx++){
    const xx = x+dx, yy = y+dy; if(xx<0||yy<0||xx>=mw||yy>=mh) continue;
    const i = (yy*mw+xx)*4; r += srcPix[i]; g += srcPix[i+1]; b += srcPix[i+2]; n++;
  }
  return [r/n, g/n, b/n];
}
/* wand: grows from the click through touching pixels of a like colour, and stops at edges */
function wand(u, v, sub){
  if(!grabSrc()) return;
  const x0 = Math.min(mw-1, Math.max(0, (u*mw)|0)), y0 = Math.min(mh-1, Math.max(0, (v*mh)|0));
  const [r, g, b] = seedColor(x0, y0);
  const T = Z.tol*Z.tol*3, val = sub ? 0 : 255;
  const seen = new Uint8Array(mw*mh), stack = new Int32Array(mw*mh);
  let sp = 0; stack[sp++] = y0*mw+x0; seen[y0*mw+x0] = 1;
  while(sp){
    const p = stack[--sp]; M[p] = val;
    const x = p % mw, y = (p/mw)|0;
    if(x>0     && !seen[p-1]  && dist2((p-1)*4, r,g,b)  < T){ seen[p-1] = 1;  stack[sp++] = p-1; }
    if(x<mw-1  && !seen[p+1]  && dist2((p+1)*4, r,g,b)  < T){ seen[p+1] = 1;  stack[sp++] = p+1; }
    if(y>0     && !seen[p-mw] && dist2((p-mw)*4, r,g,b) < T){ seen[p-mw] = 1; stack[sp++] = p-mw; }
    if(y<mh-1  && !seen[p+mw] && dist2((p+mw)*4, r,g,b) < T){ seen[p+mw] = 1; stack[sp++] = p+mw; }
  }
  touch();
}
/* tone: every pixel of a like colour, wherever it is */
function tone(u, v, sub){
  if(!grabSrc()) return;
  const x0 = Math.min(mw-1, Math.max(0, (u*mw)|0)), y0 = Math.min(mh-1, Math.max(0, (v*mh)|0));
  const [r, g, b] = seedColor(x0, y0);
  const T = Z.tol*Z.tol*3, val = sub ? 0 : 255;
  for(let p=0; p<mw*mh; p++) if(dist2(p*4, r,g,b) < T) M[p] = val;
  touch();
}
/* subject: learn the background from the frame's border, flood it in from the edges, keep what is left */
function subject(){
  if(!grabSrc()) return;
  const N = mw*mh, ring = Math.max(2, Math.round(Math.min(mw, mh)*0.035));
  const bins = new Map();
  let total = 0;
  for(let y=0; y<mh; y++) for(let x=0; x<mw; x++){
    if(x>=ring && x<mw-ring && y>=ring && y<mh-ring) continue;
    const i = (y*mw+x)*4, k = (srcPix[i]>>4)<<8 | (srcPix[i+1]>>4)<<4 | (srcPix[i+2]>>4);
    let b = bins.get(k); if(!b){ b = [0,0,0,0]; bins.set(k, b); }
    b[0] += srcPix[i]; b[1] += srcPix[i+1]; b[2] += srcPix[i+2]; b[3]++; total++;
  }
  const pal = []; let cover = 0;
  for(const b of Array.from(bins.values()).sort((a,c)=>c[3]-a[3])){
    if(cover > total*0.92 || pal.length >= 16) break;
    pal.push([b[0]/b[3], b[1]/b[3], b[2]/b[3]]); cover += b[3];
  }
  const D = new Float32Array(N); const hist = new Uint32Array(256);
  for(let p=0; p<N; p++){
    let best = 1e12;
    for(const c of pal){ const d = dist2(p*4, c[0], c[1], c[2]); if(d < best) best = d; }
    const dd = Math.min(255, Math.sqrt(best/3)); D[p] = dd; hist[dd|0]++;
  }
  // Otsu on the distance map, floored so a flat background is not split in two
  let sum = 0; for(let i=0;i<256;i++) sum += i*hist[i];
  let wB = 0, sB = 0, bestV = -1, thr = 24;
  for(let i=0;i<256;i++){
    wB += hist[i]; if(!wB) continue; const wF = N-wB; if(!wF) break;
    sB += i*hist[i]; const mB = sB/wB, mF = (sum-sB)/wF, vv = wB*wF*(mB-mF)*(mB-mF);
    if(vv > bestV){ bestV = vv; thr = i; }
  }
  thr = Math.max(12, Math.min(thr, 90)) * (0.6 + Z.tol/75);
  const bg = new Uint8Array(N), stack = new Int32Array(N); let sp = 0;
  const push = p=>{ if(!bg[p] && D[p] < thr){ bg[p] = 1; stack[sp++] = p; } };
  for(let x=0; x<mw; x++){ push(x); push((mh-1)*mw+x); }
  for(let y=0; y<mh; y++){ push(y*mw); push(y*mw+mw-1); }
  while(sp){
    const p = stack[--sp], x = p % mw, y = (p/mw)|0;
    if(x>0) push(p-1); if(x<mw-1) push(p+1); if(y>0) push(p-mw); if(y<mh-1) push(p+mw);
  }
  // keep the big pieces of what is left, drop the crumbs
  const lab = new Int32Array(N); const sizes = [0]; let nl = 0;
  for(let s=0; s<N; s++){
    if(bg[s] || lab[s]) continue;
    nl++; let n = 0; sp = 0; stack[sp++] = s; lab[s] = nl;
    while(sp){
      const p = stack[--sp], x = p % mw, y = (p/mw)|0; n++;
      if(x>0 && !bg[p-1] && !lab[p-1]){ lab[p-1] = nl; stack[sp++] = p-1; }
      if(x<mw-1 && !bg[p+1] && !lab[p+1]){ lab[p+1] = nl; stack[sp++] = p+1; }
      if(y>0 && !bg[p-mw] && !lab[p-mw]){ lab[p-mw] = nl; stack[sp++] = p-mw; }
      if(y<mh-1 && !bg[p+mw] && !lab[p+mw]){ lab[p+mw] = nl; stack[sp++] = p+mw; }
    }
    sizes.push(n);
  }
  const big = Math.max(0, ...sizes), keep = Math.max(big*0.08, N*0.002);
  let picked = 0;
  for(let p=0; p<N; p++){ const on = lab[p] && sizes[lab[p]] >= keep; M[p] = on ? 255 : 0; if(on) picked++; }
  touch();
  const pct = Math.round(picked/N*100);
  if(pct < 2 || pct > 96) toast('🎯 no clear subject here ('+pct+'%). try the wand, or load a mask');
  else toast('🎯 subject: '+pct+'% of the frame. wand and brush refine it');
}
function stamp(x, y, r, val){
  const x0 = Math.max(0, Math.floor(x-r)), x1 = Math.min(mw-1, Math.ceil(x+r));
  const y0 = Math.max(0, Math.floor(y-r)), y1 = Math.min(mh-1, Math.ceil(y+r));
  for(let yy=y0; yy<=y1; yy++) for(let xx=x0; xx<=x1; xx++) if((xx-x)*(xx-x)+(yy-y)*(yy-y) <= r*r) M[yy*mw+xx] = val;
}
function stroke(u0, v0, u1, v1, sub){
  const r = Math.max(1, Z.brush*mw/1000), val = sub ? 0 : 255;
  const ax = u0*mw, ay = v0*mh, bx = u1*mw, by = v1*mh;
  const n = Math.max(1, Math.ceil(Math.hypot(bx-ax, by-ay)/Math.max(1, r*0.4)));
  for(let k=0; k<=n; k++) stamp(ax+(bx-ax)*k/n, ay+(by-ay)*k/n, r, val);
  dirty = true; if(!sub) has = true;
}
function shape(base, u0, v0, u1, v1, oval, sub){
  M.set(base);
  const xa = Math.min(u0,u1)*mw, xb = Math.max(u0,u1)*mw, ya = Math.min(v0,v1)*mh, yb = Math.max(v0,v1)*mh;
  const cx = (xa+xb)/2, cy = (ya+yb)/2, rx = Math.max(0.5,(xb-xa)/2), ry = Math.max(0.5,(yb-ya)/2), val = sub ? 0 : 255;
  for(let y=Math.max(0,Math.floor(ya)); y<=Math.min(mh-1,Math.ceil(yb)); y++)
    for(let x=Math.max(0,Math.floor(xa)); x<=Math.min(mw-1,Math.ceil(xb)); x++){
      if(oval){ const dx = (x-cx)/rx, dy = (y-cy)/ry; if(dx*dx+dy*dy > 1) continue; }
      M[y*mw+x] = val;
    }
  dirty = true; if(!sub) has = true;
}
function invert(){ syncSource(); for(let i=0;i<M.length;i++) M[i] = 255-M[i]; touch(); }
function clear(){ syncSource(); M.fill(0); touch(); }
function loadMaskImage(img){
  syncSource();
  scv.width = mw; scv.height = mh; sctx.clearRect(0,0,mw,mh); sctx.drawImage(img, 0, 0, mw, mh);
  const d = sctx.getImageData(0, 0, mw, mh).data;
  // a cut out (transparent background) reads by alpha, a black and white mask by brightness
  let alphaVaries = false; for(let i=3;i<d.length;i+=4) if(d[i] < 250){ alphaVaries = true; break; }
  for(let p=0; p<mw*mh; p++){ const i = p*4; M[p] = alphaVaries ? d[i+3] : Math.round(d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114); }
  srcPix = null; touch(); toast('zone loaded from mask ⬇');
}
function saveMask(){
  syncSource(); dirty = true; syncTex();
  fcv.toBlob(b=>{ if(b) dl(b, 'moshlab-zone.png'); }, 'image/png');
}

/* ---------- plates ---------- */
const plateTex = gl.createTexture();
const plates = [];          // {name, file}
let plate = {kind:'builtin', frames:null, el:null, cur:-1, name:'built in static'};
function uploadPlate(el){
  gl.bindTexture(gl.TEXTURE_2D, plateTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
function builtinFrames(){
  // six frames of block static, so NOISE PLATE and the plate gate work before any file is loaded
  const out = [], rng = mulberry32(317);
  for(let f=0; f<6; f++){
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0,0,256,256);
    for(let i=0;i<420;i++){
      const w = [2,4,8,16,32,96][(rng()*6)|0], h = [1,2,4,8,16][(rng()*5)|0], g = (rng()*255)|0;
      x.fillStyle = rng() < 0.18 ? 'rgb('+((rng()*255)|0)+','+((rng()*255)|0)+','+((rng()*255)|0)+')' : 'rgb('+g+','+g+','+g+')';
      x.fillRect((rng()*256)|0, (rng()*256)|0, w, h);
    }
    out.push(c);
  }
  return out;
}
function freePlate(){
  if(plate.frames) for(const f of plate.frames) if(f.close) f.close();
  if(plate.el && plate.el.pause){ plate.el.pause(); plate.el.removeAttribute('src'); }
}
function useBuiltin(){ noiseId = ''; markNoise(); freePlate(); plate = {kind:'builtin', frames:builtinFrames(), el:null, cur:-1, name:'built in static'}; }
async function usePlate(i){
  const p = plates[i]; if(!p) return;
  const f = p.file, url = URL.createObjectURL(f);
  try{
    if(f.type.startsWith('video/')){
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.src = url;
      await v.play();
      freePlate(); noiseId = ''; plate = {kind:'video', frames:null, el:v, cur:-1, name:p.name};
    } else if(f.type === 'image/gif' && window.ImageDecoder){
      const dec = new ImageDecoder({data: await f.arrayBuffer(), type: f.type});
      await dec.tracks.ready;
      const total = dec.tracks.selectedTrack.frameCount, want = Math.min(total, 72), frames = [];
      for(let k=0; k<want; k++){
        const r = await dec.decode({frameIndex: Math.floor(k*total/want)});
        const im = r.image, s = Math.min(1, 512/Math.max(im.displayWidth, im.displayHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(2, Math.round(im.displayWidth*s)); c.height = Math.max(2, Math.round(im.displayHeight*s));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close();
        frames.push(c);
        if(k%8===0) toast('📡 reading plate '+(k+1)+'/'+want, 600);
      }
      dec.close();
      freePlate(); plate = {kind:'frames', frames, el:null, cur:-1, name:p.name};
    } else if(f.type === 'image/gif' && window.MOSHLAB && MOSHLAB.readGif && await MOSHLAB.readGif(f, {maxDim:512, maxFrames:72, budget:19e6, quiet:true}).then(g=>{
        if(!g) return false;
        freePlate(); plate = {kind:'frames', frames:g.frames, el:null, cur:-1, name:p.name}; return true; }).catch(()=>false)){
      /* read by the app's own GIF reader */
    } else {
      const img = new Image();
      await new Promise((ok, no)=>{ img.onload = ok; img.onerror = no; img.src = url; });
      freePlate(); plate = {kind:'frames', frames:[img], el:null, cur:-1, name:p.name};
    }
    if(plate.name === p.name){ noiseId = ''; markNoise(); save(); }
    toast('📡 plate: '+p.name+(plate.frames && plate.frames.length>1 ? ' · '+plate.frames.length+' frames' : ''));
  }catch(e){ console.warn('plate failed', e); toast('could not read that plate'); }
  status();
}
/* The Noise Project, bundled: a grid of the loops, each one JPEG sheet of frames fetched when it is picked */
let noiseId = '';
function buildNoiseGrid(){
  const N = window.NOISE, g = $('noisegrid'); if(!N || !g) return;
  g.innerHTML = '';
  const rows = Math.ceil(N.plates.length/N.thumbCols);
  N.plates.forEach((p, i)=>{
    const b = document.createElement('button');
    b.dataset.id = p.id; b.title = p.name+' · '+N.credit;
    b.style.backgroundImage = 'url(noise/thumbs.jpg)';
    b.style.backgroundSize = (N.thumbCols*100)+'% '+(rows*100)+'%';
    b.style.backgroundPosition = ((i%N.thumbCols)/(N.thumbCols-1)*100)+'% '+(rows>1 ? Math.floor(i/N.thumbCols)/(rows-1)*100 : 0)+'%';
    const s = document.createElement('span'); s.textContent = p.name; b.append(s);
    b.onclick = ()=>useNoise(p.id, true);
    g.append(b);
  });
}
function markNoise(){
  for(const b of document.querySelectorAll('#noisegrid button')) b.classList.toggle('on', b.dataset.id === noiseId);
  const p = window.NOISE && window.NOISE.plates.find(x=>x.id===noiseId), el = $('noisenow');
  if(el) el.innerHTML = p ? 'now playing: <b>'+p.name+'</b> by Patrick Amadon ('+p.n+' frames). Tune it in the NOISE PLATE effect on the left.' : 'nothing picked yet: the plate is built in static.';
}
async function useNoise(id, byHand){
  const N = window.NOISE, p = N && N.plates.find(x=>x.id===id); if(!p) return;
  const btn = document.querySelector('#noisegrid button[data-id="'+id+'"]');
  if(btn) btn.classList.add('busy');
  try{
    const img = new Image();
    await new Promise((ok, no)=>{ img.onload = ok; img.onerror = no; img.src = 'noise/'+id+'.jpg'; });
    const frames = [], px = N.px;
    for(let k=0; k<p.n; k++){
      const c = document.createElement('canvas'); c.width = px; c.height = px;
      c.getContext('2d').drawImage(img, (k%p.cols)*px, Math.floor(k/p.cols)*px, px, px, 0, 0, px, px);
      frames.push(c);
    }
    freePlate(); plate = {kind:'frames', frames, el:null, cur:-1, name:p.name+' (Amadon)'};
    noiseId = id; $('zplates').value = -1;
    if(byHand){
      const e = state.chain.find(x=>x.id==='plate');
      if(e && !e.on){ e.on = true; buildFxList(); }
      toast('📡 '+p.name+' by Patrick Amadon'+(e ? ' · NOISE PLATE is on' : ''), 2600);
    }
    save();
  }catch(err){ console.warn('noise plate failed', err); if(byHand) toast('could not load that plate'); }
  if(btn) btn.classList.remove('busy');
  markNoise(); status();
}
function addPlates(files){
  const list = Array.from(files).filter(f=>f.type.startsWith('image/') || f.type.startsWith('video/'));
  if(!list.length) return;
  const first = plates.length;
  for(const f of list) plates.push({name:f.name, file:f});
  const sel = $('zplates'); sel.innerHTML = '';
  const o0 = document.createElement('option'); o0.value = -1; o0.textContent = 'built in static'; sel.append(o0);
  plates.forEach((p,i)=>{ const o = document.createElement('option'); o.value = i; o.textContent = p.name; sel.append(o); });
  sel.value = first; usePlate(first);
}
function tickPlate(ph){
  if(plate.kind === 'video'){ if(plate.el.readyState >= 2) uploadPlate(plate.el); return; }
  const n = plate.frames.length;
  const idx = n > 1 ? Math.floor(ph*n*Math.max(1, Z.rate)) % n : 0;
  if(idx !== plate.cur){ plate.cur = idx; uploadPlate(plate.frames[idx]); }
}

/* ---------- gl ---------- */
const mixProg = makeProgram(`
uniform sampler2D u_a; uniform sampler2D u_mask;
uniform float u_inv, u_gate, u_thr, u_soft, u_has;
void main(){
  vec4 fx = texture2D(u_tex, v_uv), a = texture2D(u_a, v_uv);
  float z = mix(1.0, texture2D(u_mask, v_uv).r, u_has);
  float g = smoothstep(u_thr-u_soft, u_thr+u_soft+0.001, lum(texture2D(u_plate, v_uv).rgb));
  float m;
  if(u_gate > 0.5 && u_gate < 1.5) m = mix(g, 1.0-g, u_inv);
  else { m = mix(z, 1.0-z, u_inv); if(u_gate > 1.5) m *= g; }
  gl_FragColor = mix(a, fx, m);
}`);
const showProg = makeProgram(`
uniform sampler2D u_mask;
void main(){
  vec4 c = texture2D(u_tex, v_uv);
  float m = texture2D(u_mask, v_uv).r;
  c.rgb = mix(c.rgb*0.4, c.rgb, m);
  float e = clamp(4.0*m*(1.0-m), 0.0, 1.0);
  c.rgb = mix(c.rgb, vec3(1.0, 0.18, 0.39), e*0.9);
  gl_FragColor = c;
}`);
function tick(ph){ syncSource(); syncTex(); tickPlate(ph); }
function regionFor(e){
  if(!Z.on) return 0;
  const r = Z.all || e.region || 0;
  if(!r) return 0;
  if(!has && Z.gate === 0) return 0;
  return r;
}
function mix(fxTex, origTex, target, region){
  gl.useProgram(mixProg);
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, origTex);
  gl.uniform1i(uloc(mixProg,'u_a'), 4);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, maskTex);
  gl.uniform1i(uloc(mixProg,'u_mask'), 5);
  const inv = region === 2 ? 1 : 0;
  gl.uniform1f(uloc(mixProg,'u_inv'), (has || Z.gate === 1) ? inv : 0);
  gl.uniform1f(uloc(mixProg,'u_gate'), Z.gate);
  gl.uniform1f(uloc(mixProg,'u_thr'), Z.thr);
  gl.uniform1f(uloc(mixProg,'u_soft'), Z.soft);
  gl.uniform1f(uloc(mixProg,'u_has'), has ? 1 : 0);
  drawPass(mixProg, fxTex, target);
}
function showing(){ return has && (Z.show || !!Z.tool); }
function drawShow(srcT){
  gl.useProgram(showProg);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, maskTex);
  gl.uniform1i(uloc(showProg,'u_mask'), 5);
  drawPass(showProg, srcT, null);
}

/* ---------- pointer tools ---------- */
let drag = null, erase = false;
function uvOf(ev){
  const r = canvas.getBoundingClientRect();
  return [Math.min(1, Math.max(0, (ev.clientX-r.left)/r.width)), Math.min(1, Math.max(0, (ev.clientY-r.top)/r.height))];
}
canvas.addEventListener('pointerdown', ev=>{
  if(!Z.tool) return;
  ev.preventDefault(); syncSource();
  const [u, v] = uvOf(ev), sub = ev.altKey || erase;
  if(Z.tool === 'wand') return wand(u, v, sub);
  if(Z.tool === 'tone') return tone(u, v, sub);
  try{ canvas.setPointerCapture(ev.pointerId); }catch(_){}
  drag = {u, v, sub, base: M.slice()};
  if(Z.tool === 'brush') stroke(u, v, u, v, sub);
});
canvas.addEventListener('pointermove', ev=>{
  if(!drag) return;
  const [u, v] = uvOf(ev);
  if(Z.tool === 'brush'){ stroke(drag.u, drag.v, u, v, drag.sub); drag.u = u; drag.v = v; }
  else shape(drag.base, drag.u, drag.v, u, v, Z.tool === 'oval', drag.sub);
});
const endDrag = ()=>{ if(drag){ drag = null; touch(); } };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* ---------- ui ---------- */
const TOOLS = {zwand:'wand', zbrush:'brush', zbox:'box', zoval:'oval', ztone:'tone'};
function setTool(t){
  Z.tool = Z.tool === t ? '' : t;
  for(const id in TOOLS) $(id).classList.toggle('ghost-on', TOOLS[id] === Z.tool);
  canvas.style.cursor = Z.tool ? 'crosshair' : '';
  canvas.style.touchAction = Z.tool ? 'none' : '';
  const tips = {wand:'🪄 click an object to select it. again adds; ➖ ERASE or alt removes',
    tone:'🌗 click a colour to select it everywhere. ➖ ERASE or alt removes it',
    brush:'🖌 paint the zone. ➖ ERASE or alt erases', box:'▭ drag a box. ➖ ERASE or alt cuts one out', oval:'◯ drag an oval. ➖ ERASE or alt cuts one out'};
  if(Z.tool) toast(tips[Z.tool], 2600);
}
function status(){
  const el = $('zstatus'); if(!el) return;
  let n = 0; for(let i=0;i<M.length;i++) if(M[i] > 127) n++;
  const pct = M.length ? Math.round(n/M.length*100) : 0;
  const zoned = state.chain.filter(e=>e.on && (Z.all || e.region)).length;
  el.textContent = (has ? 'selection covers '+pct+'% of the frame' : 'no selection yet: effects land on the whole frame')
    + (has || Z.gate ? ' · '+zoned+' effect'+(zoned===1?'':'s')+' zoned' : '') + ' · plate: '+plate.name;
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(serialize())); }catch(e){}
}
function serialize(){ return {on:Z.on, all:Z.all, feather:Z.feather, tol:Z.tol, brush:Z.brush, gate:Z.gate, thr:Z.thr, soft:Z.soft, rate:Z.rate, noise:noiseId}; }
function hydrate(s){
  if(!s) return;
  for(const k of ['all','feather','tol','brush','gate','thr','soft','rate']) if(typeof s[k] === 'number') Z[k] = s[k];
  if(typeof s.on === 'boolean') Z.on = s.on;
  if(typeof s.noise === 'string' && s.noise && s.noise !== noiseId) useNoise(s.noise, false);
  paint();
}
function paint(){
  $('zall').value = Z.all; $('zgate').value = Z.gate;
  for(const [id, k, dp] of [['ztol','tol',0],['zbrush_px','brush',0],['zfeather','feather',0],['zthr','thr',2],['zsoft','soft',2],['zrate','rate',0]]){
    $(id).value = Z[k]; $(id+'v').textContent = (+Z[k]).toFixed(dp);
  }
  $('zon').classList.toggle('ghost-on', Z.on); $('zon').textContent = Z.on ? 'ZONES ON' : 'ZONES OFF';
  $('zshow').classList.toggle('ghost-on', Z.show);
  dirty = true; status();
}
function wire(){
  for(const id in TOOLS) $(id).onclick = ()=>setTool(TOOLS[id]);
  $('zsubject').onclick = subject;
  $('zerase').onclick = ()=>{ erase = !erase; $('zerase').classList.toggle('ghost-on', erase); toast(erase ? '➖ the tools now remove from the zone' : 'the tools add to the zone'); };
  $('zinvert').onclick = invert;
  $('zclear').onclick = ()=>{ clear(); toast('zone cleared'); };
  $('zshow').onclick = ()=>{ Z.show = !Z.show; paint(); };
  $('zon').onclick = ()=>{ Z.on = !Z.on; paint(); save(); };
  $('zall').onchange = ()=>{ Z.all = +$('zall').value; status(); save(); };
  $('zgate').onchange = ()=>{ Z.gate = +$('zgate').value; status(); save(); };
  for(const [id, k, dp] of [['ztol','tol',0],['zbrush_px','brush',0],['zfeather','feather',0],['zthr','thr',2],['zsoft','soft',2],['zrate','rate',0]]){
    $(id).oninput = ()=>{ Z[k] = +$(id).value; $(id+'v').textContent = (+Z[k]).toFixed(dp); dirty = true; save(); };
  }
  $('zload').onclick = ()=>$('zfile').click();
  $('zfile').onchange = e=>{
    const f = e.target.files[0]; if(!f) return;
    const img = new Image(); img.onload = ()=>loadMaskImage(img); img.src = URL.createObjectURL(f); e.target.value = '';
  };
  $('zsave').onclick = saveMask;
  buildNoiseGrid(); markNoise();
  $('zplatebtn').onclick = ()=>$('zplatefile').click();
  $('zplatefile').onchange = e=>{ addPlates(e.target.files); e.target.value = ''; };
  $('zplates').onchange = ()=>{ const i = +$('zplates').value; if(i < 0){ useBuiltin(); status(); } else usePlate(i); };
  window.addEventListener('keydown', e=>{
    if(e.target.tagName==='INPUT' || e.target.tagName==='SELECT' || e.metaKey || e.ctrlKey) return;
    if(e.key==='w'||e.key==='W') setTool('wand');
    if(e.key==='b'||e.key==='B') setTool('brush');
    if(e.key==='Escape' && Z.tool) setTool(Z.tool);
  });
}

useBuiltin();
wire();
try{ hydrate(window.__zonesPending || JSON.parse(localStorage.getItem(KEY)||'null')); }catch(e){}
paint();

window.ZONES = {Z, tick, regionFor, mix, showing, drawShow, plateTex:()=>plateTex, serialize, hydrate, status,
  subject, wand, tone, invert, clear, loadMaskImage, addPlates, hasZone:()=>has,
  /* headless and tests: hand in a mask as a flat array at any size */
  setMask(w, h, data){ syncSource(); const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), id = x.createImageData(w, h);
    for(let i=0;i<w*h;i++){ id.data[i*4] = id.data[i*4+1] = id.data[i*4+2] = data[i]; id.data[i*4+3] = 255; }
    x.putImageData(id, 0, 0); scv.width = mw; scv.height = mh; sctx.drawImage(c, 0, 0, mw, mh);
    const d = sctx.getImageData(0, 0, mw, mh).data; for(let p=0;p<mw*mh;p++) M[p] = d[p*4]; srcPix = null; touch(); },
  maskSize:()=>[mw, mh]};
})();
