"use strict";
/* MOSH LAB film renderer: the app's effects.js shaders applied to video frames.
   job = {w, h, seed, quality, frames:[{in, out, t, reset?, chain:[{id, params}]}]}
   t is seconds; shaders read u_t = t, so effects with a speed param re-roll
   their cells every frame when spd >= fps. reset clears the feedback buffer
   (u_prev) so a new window does not inherit the last one. */
const fs = require('fs');
const { ipcRenderer } = require('electron');
const log = m => ipcRenderer.send('log', m);
const fatal = m => ipcRenderer.send('fatal', m);
function strHash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function hexToRgb(h){const n=parseInt(h.slice(1),16);return[((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}

const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl', {preserveDrawingBuffer:true});
if(!gl) fatal('WebGL is not available');
const VS = `attribute vec2 a_pos; varying vec2 v_uv;
void main(){ v_uv = a_pos*0.5+0.5; gl_Position = vec4(a_pos,0.0,1.0); }`;
function compile(type, src){ const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function makeProgram(frag){ const p=gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, PRELUDE+frag)); gl.linkProgram(p);
  if(!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
const programs = {};
function prog(id){ if(!(id in programs)){ const d=EFFECTS.find(e=>e.id===id); if(!d) throw new Error('no effect '+id); programs[id]=makeProgram(d.frag); } return programs[id]; }
const copyProg = makeProgram(`void main(){ gl_FragColor = texture2D(u_tex, v_uv); }`);
const ucache = new Map();
function uloc(p, n){ let m=ucache.get(p); if(!m){ m=new Map(); ucache.set(p,m); } if(!m.has(n)) m.set(n, gl.getUniformLocation(p,n)); return m.get(n); }
function makeTex(w,h){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null); return t; }
function makeFBO(w,h){ const tex=makeTex(w,h), fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null); return {tex,fb,w,h}; }

let W=4, H=4, work, prevA, prevB, srcTex=null, seedF=0;
function drawPass(p, srcT, target){
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
  gl.viewport(0,0,W,H); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  const loc = gl.getAttribLocation(p,'a_pos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcT); gl.uniform1i(uloc(p,'u_tex'),0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, prevA.tex); gl.uniform1i(uloc(p,'u_prev'),1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, prevA.tex); gl.uniform1i(uloc(p,'u_ov'),2);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
function upload(img){
  if(!srcTex) srcTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, srcTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
}
function render(fr){
  let src = srcTex, pp = 0;
  for(const e of fr.chain){
    const def = EFFECTS.find(d=>d.id===e.id), p = prog(e.id);
    gl.useProgram(p);
    gl.uniform2f(uloc(p,'u_res'), W, H); gl.uniform1f(uloc(p,'u_t'), fr.t); gl.uniform1f(uloc(p,'u_seed'), seedF);
    for(const pd of def.params){
      const v = (e.params && pd.k in e.params) ? e.params[pd.k] : pd.def;
      if(pd.type==='color'){ const c=hexToRgb(v); gl.uniform3f(uloc(p,'p_'+pd.k),c[0],c[1],c[2]); }
      else gl.uniform1f(uloc(p,'p_'+pd.k), +v);
    }
    drawPass(p, src, work[pp]); src = work[pp].tex; pp = 1-pp;
  }
  drawPass(copyProg, src, null);
  drawPass(copyProg, src, prevB);
  const t = prevA; prevA = prevB; prevB = t;
}
function loadImage(p){ return new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i);
  i.onerror=()=>rej(new Error('load failed '+p)); i.src='file://'+encodeURI(p).replace(/#/g,'%23'); }); }
const out2d = document.createElement('canvas'); const octx = out2d.getContext('2d');
function writeJPEG(path, q){
  const buf = new Uint8Array(W*H*4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,buf);
  const id = octx.createImageData(W,H);
  for(let y=0;y<H;y++) id.data.set(buf.subarray((H-1-y)*W*4,(H-y)*W*4), y*W*4);
  octx.putImageData(id,0,0);
  fs.writeFileSync(path, Buffer.from(out2d.toDataURL('image/jpeg', q).split(',')[1], 'base64'));
}
async function main(){
  const job = JSON.parse(fs.readFileSync(new URLSearchParams(location.search).get('job'),'utf8'));
  W = job.w; H = job.h; canvas.width = W; canvas.height = H; out2d.width = W; out2d.height = H;
  work = [makeFBO(W,H), makeFBO(W,H)]; prevA = makeFBO(W,H); prevB = makeFBO(W,H);
  seedF = (strHash(job.seed||'MLOW-FILM')%10000)/100;
  const t0 = Date.now(); let n = 0;
  for(const fr of job.frames){
    const img = await loadImage(fr.in);
    upload(img);
    if(fr.reset){ drawPass(copyProg, srcTex, prevA); }   /* feedback starts from this frame, not the last window */
    render(fr);
    writeJPEG(fr.out, job.quality || 0.95);
    if(++n % 24 === 0) log(`${n}/${job.frames.length} frames`);
    await new Promise(r=>setTimeout(r,0));
  }
  ipcRenderer.send('done', `${n} frames in ${((Date.now()-t0)/1000).toFixed(1)}s`);
}
window.addEventListener('load', ()=>{ main().catch(e=>fatal(e.stack||String(e))); });
