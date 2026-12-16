#!/usr/bin/env python3
"""wall.html: "See it on your wall". A collector picks one of their N3W YORKERS, a print size and a frame,
and places it on a real wall in AR on their phone. Desktop gets the 3D preview, a QR code that opens the
exact same choice on a phone, and a 2D mockup to scale against an 84 in sofa.

Nothing is prebuilt. The GLB is made in the browser with three.js (GLTFExporter, binary) from the same
origin thumb or the 3840 px IPFS master, in real metres, standing upright facing +Z with its back at z=0,
which is what model-viewer ar-placement="wall" expects. model-viewer makes the USDZ for iOS Quick Look
itself because there is no ios-src. Scene Viewer on Android cannot fetch a blob: URL, so webxr goes first.

Data: api/c/<wallet>.json (one per collector, built by build_collectors.py) and api/c/index.json
(address to ENS). Single piece deep links carry their own data in the hash, so data.js is never loaded:
  wall.html#<wallet or ENS>&p=<tok, or k<tok> for Keystone>&size=36&frame=oak&mat=1
  wall.html#n=<id>&th=<thumb path>&ar=<w/h>&t=<title>&size=36&frame=black
"""
import json, os
from page_shell import shell, cfg

HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
URL = cfg()["siteUrl"]

MV = "https://cdn.jsdelivr.net/npm/@google/model-viewer@4.3.1/dist/model-viewer.min.js"
THREE = "https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js"
ADDONS = "https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/"

# The shop's own sizes and finishes (the same file build_prints.py turns into assets/prints.js), so what stands on
# the wall in AR is exactly what the order buys. Prices and variant ids are read live from prints.js in the page,
# so setting that file to draft pulls every buy button here too.
SHOP = json.load(open(os.path.join(HERE, "api", "ny_print_variants.json")))
SIZES = SHOP["sizes"]
FIN_KEYS = {"Giclee Fine-Art Print": ("giclee", "fine art paper"), "Canvas Gallery Wrap": ("canvas", "canvas wrap"),
            "Wood Print": ("wood", "wood"), "MetalPrint": ("metal", "metal"), "Acrylic Face-Mount": ("acrylic", "acrylic")}
FINS = [[FIN_KEYS[f][0], f, FIN_KEYS[f][1]] for f in SHOP["formats"]]
FRAMES = [("black", "Black gallery frame"), ("oak", "White oak"), ("gold", "Gold leaf"), ("none", "No frame, canvas wrap")]

FRAMES = [("none", "No frame"), ("black", "Black"), ("white", "White"), ("oak", "White oak"), ("walnut", "Walnut"), ("gold", "Gold leaf"), ("silver", "Silver leaf")]
ar_frames = "".join(f'<button type="button" class="warchip" data-frame="{k}" aria-pressed="false"><i class="sw sw-{k}"></i>{t}</button>' for k, t in FRAMES)
ar_fins = "".join(f'<button type="button" class="warchip" data-fi="{i}" aria-pressed="false">{f[2].capitalize()}</button>' for i, f in enumerate(FINS))
chips_frame = "".join(f'<button type="button" class="wchip" data-frame="{k}" aria-pressed="false"><i class="sw sw-{k}"></i>{t}</button>' for k, t in FRAMES)

body = f"""
<section class="wrap" style="padding-top:64px;padding-bottom:6px">
  <div class="kicker" style="color:var(--acid)">On your wall</div>
  <h1 class="h-xl" style="margin-top:14px;max-width:1000px">See it on your wall.</h1>
  <p class="lede" style="margin-top:16px;max-width:780px">Pick a N3W YORKER, pick a size and a finish from the shop, and point your phone at a wall. The print shows up at its true size, and you can add it to your cart without leaving the camera. No phone handy? Put it in a photo of your room instead, measured against something on the wall.</p>
</section>

<section class="wrap" id="wPick" style="padding-top:26px">
  <form class="wfind" id="wFind" autocomplete="off">
    <label for="wAddr" class="wlab">Your wallet or ENS</label>
    <div class="wrow"><input id="wAddr" name="addr" type="text" spellcheck="false" placeholder="0x... or name.eth" autocapitalize="off"><button class="btn" type="submit">Show my N3W YORKERS</button></div>
    <p class="wmsg" id="wMsg" role="status"></p>
  </form>
  <div class="wgrid" id="wGrid"></div>
</section>

<section class="wrap" id="wStage" style="padding-top:22px;padding-bottom:20px" hidden>
  <div class="wstage">
    <div class="wview">
      <model-viewer id="mv" ar ar-modes="webxr scene-viewer quick-look" ar-placement="wall" ar-scale="auto" camera-controls
        shadow-intensity="0.6" environment-image="neutral" camera-orbit="-12deg 84deg auto" interaction-prompt="none" alt="A framed N3W YORKER, in 3D">
        <button slot="ar-button" class="btn warbtn" type="button">See it on your wall</button>
        <a class="btn pink warorder" id="wArOrder" target="_blank" rel="noopener" hidden></a>
        <div class="warpick" id="wArPick"><div class="warrow" id="wArPfRow" hidden></div><div class="warrow" id="wArFrameRow">{ar_frames}</div><div class="warrow">{ar_fins}</div></div>
        <div class="wbusy" id="wBusy" slot="progress-bar">Framing it</div>
      </model-viewer>
    </div>
    <div class="wctl">
      <div class="wpiece"><div class="wno" id="wNo"></div><h2 id="wT"></h2><a id="wRec" class="wrec" hidden>Open the record</a></div>
      <div class="wlab">Size</div>
      <div class="wchips" id="wSizes"></div>
      <div class="wlab">Finish</div>
      <div class="wchips" id="wFins"></div>
      <div id="wPfRow" hidden>
        <div class="wlab">Printed frame <span class="wlabnote">printed on the sheet around the picture, so none of it is cut</span></div>
        <div class="wpf" id="wPf"></div>
        <div class="wchips wpfmat" id="wPfMat" hidden></div>
        <button type="button" class="wmore" id="wPfMore" aria-expanded="false">Every printed frame</button>
        <div class="wpfall" id="wPfAll" hidden></div>
      </div>
      <div id="wFrameRow">
        <div class="wlab">Wood or metal frame <span class="wlabnote">for the look on your wall, the order is the print</span></div>
        <div class="wchips" id="wFrames">{chips_frame}</div>
        <label class="wmat"><input type="checkbox" id="wMat"> White mat</label>
      </div>
      <p class="wdims" id="wDims"></p>
      <div class="wbuy" id="wBuy" hidden><output id="wPrice"></output><a class="btn pink" id="wOrder" target="_blank" rel="noopener">ADD TO CART AT THE SHOP</a></div>
      <button type="button" class="btn ghost wphoto" id="wPhoto">YOUR ROOM, FROM A PHOTO</button>
      <p class="wnote" id="wNote" hidden></p>
      <div class="wqr" id="wQr" hidden>
        <canvas id="wQrC" width="232" height="232" aria-label="QR code for this exact piece, size and frame"></canvas>
        <div><b>Open on your phone</b><p>Scan it with your camera. It opens this piece at this size in this frame, ready to put on your wall.</p><button type="button" class="btn ghost" id="wCopy">Copy link</button></div>
      </div>
      <p class="wsale" id="wSale"></p>
    </div>
  </div>
</section>

<section class="wrap" id="wScale" style="padding-top:18px;padding-bottom:90px" hidden>
  <div class="wlab">To scale, over an 84 in sofa</div>
  <div class="wroom" id="wRoom"></div>
</section>
"""

css = r"""
.wlab{font-family:var(--mono);font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--slate);margin:20px 0 10px}
.wfind .wlab{margin-top:0}
.wrow{display:flex;gap:10px;flex-wrap:wrap}
.wrow input{flex:1 1 280px;min-width:0;background:var(--card);border:1px solid var(--divider);color:var(--cloud);font-family:var(--mono);font-size:14px;padding:14px 16px;border-radius:var(--r)}
.wrow input:focus{outline:2px solid var(--blue);outline-offset:1px}
.wmsg{min-height:1.4em;margin:10px 0 0;color:var(--slate);font-size:14px}
.wgrid{display:flex;align-items:flex-start;gap:10px;margin-top:6px;overflow-x:auto;padding:4px 2px 12px;scroll-snap-type:x proximity;scrollbar-width:thin}
.wgrid button{display:block;flex:0 0 132px;scroll-snap-align:start;background:var(--card);border:1px solid var(--divider);border-radius:10px;padding:0;overflow:hidden;cursor:pointer;text-align:left;color:var(--cloud)}
.wgrid button[aria-pressed=true]{border-color:var(--acid);box-shadow:0 0 0 1px var(--acid)}
.wgrid button:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.wgrid img{display:block;width:100%;aspect-ratio:1;object-fit:cover;background:var(--card2)}
.wgrid span{display:block;padding:8px 10px 10px;font-family:var(--mono);font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--slate)}
.wgrid span b{display:block;font-family:var(--sans);font-size:12.5px;letter-spacing:0;text-transform:none;color:var(--cloud);font-weight:500;margin-top:3px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.wstage{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:28px;align-items:start}
.wview{position:relative;border:1px solid var(--divider);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#2a2f3a 0%,#14171d 70%)}
#mv{display:block;width:100%;height:clamp(300px,40vw,580px);--poster-color:transparent;background:transparent}
.warbtn{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:var(--acid);border-color:var(--acid);color:var(--ink);white-space:nowrap}
.warbtn:hover{transform:translateX(-50%) translateY(-1px)}
.wbusy{position:absolute;left:14px;top:12px;font-family:var(--mono);font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--slate);opacity:0;transition:opacity .2s}
.wbusy.on{opacity:1}
.wpiece .wno{font-family:var(--mono);font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--acid)}
.wpiece h2{font-family:var(--serif);font-weight:500;font-size:28px;line-height:1.15;margin:8px 0 6px}
.wrec{font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--cyan)}
.wchips{display:flex;flex-wrap:wrap;gap:8px}
.wchip{display:inline-flex;align-items:center;gap:8px;background:transparent;border:1px solid var(--divider);color:var(--cloud);font-family:var(--sans);font-size:13.5px;padding:9px 13px;border-radius:999px;cursor:pointer}
.wchip span{font-family:var(--mono);font-size:10px;color:var(--slate)}
.wchip[aria-pressed=true]{background:var(--cloud);border-color:var(--cloud);color:var(--ink)}
.wchip[aria-pressed=true] span{color:#56606c}
.wchip:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.sw{width:14px;height:14px;border-radius:3px;display:inline-block;border:1px solid rgba(255,255,255,.25)}
.sw-black{background:#151515}.sw-white{background:#F2F0EA}.sw-walnut{background:linear-gradient(90deg,#6b4a32,#4f3322,#6e4b31)}.sw-silver{background:linear-gradient(135deg,#eef0f2,#9aa0a6,#dfe2e5)}.sw-oak{background:linear-gradient(90deg,#c9a274,#b48a5c,#cfa97c)}.sw-gold{background:linear-gradient(135deg,#f1d27a,#b88a2e,#e8c768)}.sw-none{background:#EDEBE6}
.wmat{display:flex;align-items:center;gap:9px;margin-top:16px;font-size:14px;color:var(--cloud);cursor:pointer}
.wmat input{width:18px;height:18px;accent-color:var(--acid)}
.wmat.off{opacity:.4;cursor:default}
.wdims{font-family:var(--mono);font-size:12px;line-height:1.7;color:var(--slate);margin:16px 0 0}
.wdims b{color:var(--cloud);font-weight:500}
.wnote{margin:14px 0 0;padding:12px 14px;border:1px solid var(--divider);border-radius:var(--r);font-size:14px;color:var(--cloud);background:var(--card)}
.wqr{display:flex;gap:16px;align-items:center;margin-top:20px;padding:14px;border:1px solid var(--divider);border-radius:12px;background:var(--card)}
.wqr canvas{width:116px;height:116px;border-radius:6px;background:#fff;flex:none}
.wqr b{font-family:var(--serif);font-weight:500;font-size:19px}
.wqr p{margin:6px 0 10px;font-size:13.5px;color:var(--slate);line-height:1.45}
.wqr .btn{padding:10px 16px;font-size:11px}
.wsale{margin:14px 0 0;font-size:13px;color:var(--slate);line-height:1.5}
.wlabnote{text-transform:none;letter-spacing:0;font-family:var(--sans);font-size:12px;margin-left:6px}
.wbuy{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:18px}
.wbuy output{font-family:var(--redacted,var(--mono));font-size:22px;color:var(--cloud)}
.wphoto{margin-top:14px}
.warorder{display:none;position:absolute;left:50%;top:max(18px,env(safe-area-inset-top));transform:translateX(-50%);white-space:nowrap;z-index:2}
model-viewer[ar-status="session-started"] .warorder:not([hidden]){display:inline-flex}
.warpick{display:none;position:absolute;left:0;right:0;bottom:max(14px,env(safe-area-inset-bottom));flex-direction:column;gap:6px;padding:0 10px;z-index:2}
model-viewer[ar-status="session-started"] .warpick{display:flex}
.warrow{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
.warrow[hidden]{display:none}
.warchip{flex:none;display:inline-flex;align-items:center;gap:6px;font:13px var(--sans);padding:9px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(8,13,22,.72);color:#fff;backdrop-filter:blur(6px)}
.warchip[aria-pressed=true]{background:#fff;color:#0b1018}
.wctl,.wview{min-width:0}
#wPfRow[hidden],.wpfmat[hidden],.wpfall[hidden]{display:none}
.wpf{display:flex;gap:8px;overflow-x:auto;max-width:100%;padding:2px 2px 8px;scrollbar-width:thin}
.wpfall{display:flex;flex-direction:column;gap:4px;margin-top:6px}
.wpfall .wpf{flex-wrap:wrap;overflow:visible}
.wpfh{font-family:var(--mono);font-size:9.5px;letter-spacing:.18em;text-transform:uppercase;color:var(--slate);margin:10px 0 4px}
.wpfc{flex:none;width:86px;background:var(--card);border:1px solid var(--divider);border-radius:9px;padding:0;overflow:hidden;cursor:pointer;color:var(--cloud);text-align:left}
.wpfc img,.wpfc i{display:block;width:100%;height:52px;object-fit:cover;background:#EDEBE6}
.wpfc i{display:grid;place-items:center;font:600 10px var(--mono);letter-spacing:.14em;color:#56606c;font-style:normal}
.wpfc span{display:block;padding:5px 7px 7px;font-size:11px;line-height:1.25;min-height:2.5em}
.wpfc[aria-pressed=true]{border-color:var(--acid);box-shadow:0 0 0 1px var(--acid)}
.wpfc[disabled]{opacity:.38;cursor:default}
.wpfc:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.wpfmat{margin-top:6px}.wpfmat .wchip{padding:7px 11px;font-size:12.5px}
.wmore{margin-top:8px;background:none;border:0;padding:4px 0;color:var(--cyan);font-family:var(--mono);font-size:11px;letter-spacing:.16em;text-transform:uppercase;cursor:pointer}
.warchip img{width:30px;height:20px;object-fit:cover;border-radius:3px}
.wroom{border:1px solid var(--divider);border-radius:12px;overflow:hidden;background:#E9E4DA}
.wroom svg{display:block;width:100%;height:auto}
@media (max-width:860px){.wstage{grid-template-columns:1fr;gap:18px}.wpiece h2{font-size:23px}#mv{height:clamp(300px,78vw,520px)}}
@media (max-width:520px){.wgrid{gap:8px}.wgrid button{flex-basis:96px}.wgrid span{display:none}.wqr canvas{width:96px;height:96px}}
"""

head = f"""<script type="importmap">{{"imports":{{"three":"{THREE}","three/addons/":"{ADDONS}"}}}}</script>
<script type="module" src="{MV}"></script>
<script src="assets/qrcode.min.js"></script>
<script src="assets/prints.js"></script><script src="assets/piece_prints.js"></script><script src="assets/roomview.js" defer></script><script src="assets/frames/printed.js"></script>"""

js = r"""<script type="module">
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const B = window.NY_BASE || '', IN = 0.0254, MAXTEX = 2048;
const $ = (id) => document.getElementById(id);
const mv = $('mv'), grid = $('wGrid'), msg = $('wMsg');
const SIZES = __SIZES__, FINS = __FINS__, FRAMES = ['none', 'black', 'white', 'oak', 'walnut', 'gold', 'silver'];
const FRAME_NAME = { black: 'black frame', white: 'white frame', oak: 'white oak frame', walnut: 'walnut frame', gold: 'gold leaf frame', silver: 'silver leaf frame', none: 'no frame' };
// Frame finishes, shared by the 3D model, the room photo and the sofa drawing. Wood ones get a grain texture.
const FRAME_LOOK = { black: { c: '#141414', r: 0.55, m: 0, lip: '#050505' }, white: { c: '#F2F0EA', r: 0.6, m: 0, lip: '#D6D2C8' },
  oak: { c: '#C3A076', grain: '#C7A57B', r: 0.72, m: 0, lip: '#A98558' }, walnut: { c: '#5C3D27', grain: '#5E3E28', r: 0.6, m: 0, lip: '#3E2818' },
  gold: { c: '#C9A24A', r: 0.32, m: 1, lip: '#8E6E2A' }, silver: { c: '#C8CCD0', r: 0.3, m: 1, lip: '#8F9499' } };
const framable = (f) => f === 'giclee' || f === 'canvas';   // paper in a frame, or canvas in a floater frame
const SHOP = window.NY_PRINTS && window.NY_PRINTS.status === 'live' ? window.NY_PRINTS : null;
const PP = window.NY_PIECE_PRINTS && window.NY_PIECE_PRINTS.status === 'live' ? window.NY_PIECE_PRINTS : null;
const S = { who: '', pieces: [], piece: null, si: Math.max(0, SIZES.indexOf('16 x 20 in')), fi: 0, frame: 'black', mat: false, single: false, pf: null, pfs: null };
// pf: the printed frame { id, mat, float } or null; pfs: this piece's suggestions from NYFrames.forPiece
const fin = () => FINS[S.fi][0];
const artCache = new Map();
let buildSeq = 0, liveUrl = null, staleUrl = null, mvReady = false;

/* ---------- hash: the one source of the page's state ---------- */
function readHash() {
  const h = location.hash.slice(1), o = { who: '' };
  h.split('&').forEach((part) => {
    if (!part) return;
    const i = part.indexOf('=');
    if (i < 0) { o.who = decodeURIComponent(part); return; }
    o[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1).replace(/\+/g, ' '));
  });
  return o;
}
function pkey(p) { return (p.c === 'keystone' ? 'k' : '') + p.tok; }
function writeHash() {
  const e = encodeURIComponent, parts = [];
  if (S.single && S.piece) {
    const p = S.piece;
    parts.push('n=' + e(p.id || p.n || ''), 'th=' + e(p.th || ''), 'ar=' + (+p.ar || 1).toFixed(3), 't=' + e(p.t || ''));
    if (p.big) parts.push('big=' + e(p.big));
  } else if (S.who) {
    parts.push(e(S.who));
    if (S.piece) parts.push('p=' + pkey(S.piece));
  }
  if (S.piece) {
    parts.push('size=' + SIZES[S.si].replace(/ in$/, '').replace(/ /g, ''), 'fin=' + fin());
    if (S.pf) { parts.push('pf=' + S.pf.id); if (S.pf.mat && S.pf.mat !== 'w') parts.push('pm=' + S.pf.mat); if (S.pf.float) parts.push('pfl=1'); }
    if (framable(fin())) { parts.push('frame=' + S.frame); if (fin() === 'giclee' && S.mat && S.frame !== 'none') parts.push('mat=1'); }
  }
  try { history.replaceState(null, '', location.pathname + location.search + (parts.length ? '#' + parts.join('&') : '')); } catch (err) {}
  drawQr();
}

/* ---------- collectors ---------- */
async function getJson(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return r.json(); }
async function resolveWho(v) {
  v = (v || '').trim().toLowerCase();
  if (/^0x[0-9a-f]{40}$/.test(v)) return v;
  if (!v) return null;
  const idx = await getJson(B + 'api/c/index.json');
  for (const a in idx) if ((idx[a] || '').toLowerCase() === v) return a;
  return null;
}
async function loadCollector(v, want) {
  msg.textContent = 'Looking you up.';
  let addr = null, d = null;
  try { addr = await resolveWho(v); if (addr) d = await getJson(B + 'api/c/' + addr + '.json'); } catch (err) { d = null; }
  if (!d) { msg.textContent = 'We could not find N3W YORKERS for ' + v + ' yet. Check the address, or try the 0x wallet instead of the name.'; grid.innerHTML = ''; return; }
  S.single = false; S.who = d.ens || d.a; S.pieces = (d.pieces || []).filter((p) => p.th || p.big);
  $('wAddr').value = S.who;
  const n = S.pieces.length;
  msg.textContent = n ? (n === 1 ? 'One N3W YORKER on your wall list. Here it is.' : n + ' N3W YORKERS. Pick the one you want to see on your wall.') : 'That wallet holds no N3W YORKERS we can frame yet.';
  drawGrid();
  if (!n) return;
  let p = want ? S.pieces.find((x) => pkey(x) === want || String(x.tok) === want) : null;
  pick(p || S.pieces[0], !!p);
}
function drawGrid() {
  grid.innerHTML = '';
  S.pieces.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.dataset.k = pkey(p);
    b.innerHTML = '<img loading="lazy" decoding="async" alt=""><span></span>';
    b.querySelector('img').src = p.th ? B + p.th : p.big;
    const sp = b.querySelector('span');
    sp.textContent = label(p); const t = document.createElement('b'); t.textContent = p.t || ''; sp.appendChild(t);
    b.addEventListener('click', () => pick(p, true));
    grid.appendChild(b);
  });
}
function label(p) {
  const num = p.n != null ? 'NO. ' + String(p.n).padStart(4, '0') : (p.id ? 'NO. ' + p.id : '');
  return (p.c === 'keystone' ? 'Keystone ' : '') + num;
}

/* ---------- choosing ---------- */
function pick(p, scroll) {
  S.piece = p;
  grid.querySelectorAll('button').forEach((b) => {
    const on = b.dataset.k === pkey(p); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on && !scroll) grid.scrollLeft = Math.max(0, b.offsetLeft - grid.offsetLeft - 8);
  });
  $('wStage').hidden = false; $('wScale').hidden = false;
  $('wNo').textContent = label(p) || 'N3W YORKERS';
  $('wT').textContent = p.t || 'A N3W YORKER';
  mv.alt = (p.t || 'A N3W YORKER') + ', framed, in 3D';
  const rec = $('wRec');
  if (p.id) { rec.hidden = false; rec.href = B + 'census.html#n=' + encodeURIComponent(p.id); } else rec.hidden = true;
  if (S.pfFor !== pkey(p)) { S.pfFor = pkey(p); S.pfs = null; if (!S.pfKeep) S.pf = null; S.pfKeep = false; loadPf(p); }
  refresh();
  if (scroll) $('wStage').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('wSizes').innerHTML = SIZES.map((s, i) => '<button type="button" class="wchip" data-si="' + i + '" aria-pressed="false">' + s + '<span></span></button>').join('');
$('wFins').innerHTML = FINS.map((f, i) => '<button type="button" class="wchip" data-fi="' + i + '" aria-pressed="false"><i class="sw sw-f' + f[0] + '"></i>' + f[2].replace(/^./, (c) => c.toUpperCase()) + '</button>').join('');
function price(si, fi) { const v = SHOP && SHOP.variants[SIZES[si] + '|' + FINS[fi == null ? S.fi : fi][1]]; return v ? '$' + v.price.toLocaleString('en-US') : ''; }
function setChips() {
  document.querySelectorAll('#wSizes .wchip').forEach((b) => {
    const i = +b.dataset.si, [a, c] = sizeIn(i);
    b.setAttribute('aria-pressed', i === S.si ? 'true' : 'false');
    b.querySelector('span').textContent = price(i) || Math.round(a * 2.54) + ' x ' + Math.round(c * 2.54) + ' cm';
  });
  document.querySelectorAll('#wFins .wchip').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.fi === S.fi ? 'true' : 'false'));
  document.querySelectorAll('#wFrames .wchip').forEach((b) => b.setAttribute('aria-pressed', b.dataset.frame === S.frame ? 'true' : 'false'));
  $('wFrameRow').hidden = !framable(fin());
  const m = $('wMat'); m.checked = S.mat && S.frame !== 'none' && fin() === 'giclee'; m.disabled = S.frame === 'none';
  m.parentElement.hidden = fin() !== 'giclee';
  m.parentElement.classList.toggle('off', S.frame === 'none');
  document.querySelectorAll('#wArFrames [data-frame]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.frame === S.frame ? 'true' : 'false'));
  document.querySelectorAll('#wArFrames [data-fi]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.fi === S.fi ? 'true' : 'false'));
  $('wArFrameRow').hidden = !framable(fin());
  drawPf();
}
function refresh() { setChips(); if (!S.piece) return; writeHash(); drawDims(); drawBuy(); drawRoom(); build(); }
$('wSizes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-si]'); if (!b) return;
  S.si = +b.dataset.si;
  const f = S.pf && window.NYFrames && NYFrames.get(S.pf.id);
  if (f && f.kind === 'pop' && !POP_OK()) { S.pf = null; S.pf = pfDefault(); if (window.NY && NY.toast) NY.toast('Pop outs are made for 2:3 sheets, so this size gets the frame made from this piece.'); }
  if (!S.pf && !bleeds()) S.pf = pfDefault();
  refresh();
});
// Inside AR on Android (WebXR) the picker sits over the camera: tap a frame or a finish and the piece on the wall
// is rebuilt in place, so the same wall can be tried in black, walnut or gold without leaving the room.
$('wArPick').addEventListener('click', (e) => {
  const f = e.target.closest('[data-frame]'), n = e.target.closest('[data-fi]'), q = e.target.closest('[data-pf]');
  if (q) { e.stopPropagation(); if (!q.disabled) setPf(q.dataset.pf); return; }
  if (f) S.frame = f.dataset.frame; else if (n) S.fi = +n.dataset.fi; else return;
  e.stopPropagation(); refresh();
});
$('wFins').addEventListener('click', (e) => { const b = e.target.closest('[data-fi]'); if (b) { S.fi = +b.dataset.fi; refresh(); } });
document.querySelectorAll('#wFrames .wchip').forEach((b) => b.addEventListener('click', () => { S.frame = b.dataset.frame; refresh(); }));
$('wMat').addEventListener('change', (e) => { S.mat = e.target.checked; refresh(); });
$('wFind').addEventListener('submit', (e) => { e.preventDefault(); const v = $('wAddr').value.trim(); if (v) loadCollector(v, null); });

/* ---------- printed frames: the print sizes work (assets/frames), three of each kind picked for every piece ---------- */
// Kinds: pop (things climb out of this piece over the frame, a finished 2:3 sheet), elem (a frame made from this
// piece), slice (the NYC and illusion frames, any piece) and mould (a plain moulding round a museum mat).
const PF_MAT = { w: 'White mat', c: 'Cream mat', b: 'Black mat', k: 'Charcoal mat' };
const sheetRatio = (si) => { const [a, c] = sizeIn(si == null ? S.si : si); return c / a; };
const POP_OK = (si) => Math.abs(sheetRatio(si) - 1.5) < 0.02;          // the pop outs are made at 30 x 20
function pfOk() {
  const f = S.pf && window.NYFrames && NYFrames.get(S.pf.id);
  if (!f || !S.piece || (+S.piece.ar || 1) < 1.2) return false;      // the frames are made around a landscape window
  if (f.piece && f.piece !== S.piece.n) return false;
  return f.kind !== 'pop' || POP_OK();
}
function loadPf(p) {
  if (!window.NYFrames || p.n == null || (+p.ar || 1) < 1.2) { drawPf(); return; }
  NYFrames.forPiece(p.n).then((x) => { if (S.piece === p) { S.pfs = x; if (!S.pf) S.pf = pfDefault(); drawPf(); refresh(); } }, () => {});
}
// MLow 2026-12-15: a print is full bleed or in a printed frame, never the picture floating on white. Every piece is
// 16:9 and no shop size is, so a piece always opens in its own frame: the pop out on a 2:3 sheet, else the frame
// grown from it, else its first New York or illusion frame, else its moulding.
function pfDefault() {
  const x = S.pfs; if (!x) return null;
  if (x.pop && POP_OK()) return { id: x.pop.id };
  if (x.elem && x.elem[0]) return { id: x.elem[0].id };
  if (x.slice && x.slice[0]) return { id: x.slice[0] };
  if (x.mould && x.mould[0]) return { id: x.mould[0][0], mat: x.mould[0][1], float: x.mould[0][2] };
  return null;
}
const bleeds = () => S.piece && Math.abs(sheetRatio() - (+S.piece.ar || 1)) < 0.03;   // the sheet is the picture's shape
function pfName(sel) { const f = sel && window.NYFrames && NYFrames.get(sel.id); return f ? f.name + (f.kind === 'mould' ? ', ' + (sel.float ? 'floated on linen' : PF_MAT[sel.mat || 'w'].toLowerCase()) : '') : ''; }
function pfChip(sel, cls) {
  const f = sel ? NYFrames.get(sel.id) : null, on = sel ? !!(S.pf && S.pf.id === sel.id && (f.kind !== 'mould' || (S.pf.mat === sel.mat && !!S.pf.float === !!sel.float))) : !S.pf;
  const off = f && f.kind === 'pop' && !POP_OK();
  const enc = sel ? sel.id + (f.kind === 'mould' ? ':' + (sel.mat || 'w') + (sel.float ? 'f' : '') : '') : '';
  const sub = !f ? 'No printed frame' : f.kind === 'mould' ? f.name + (sel.float ? ', float' : '') : f.name;
  const img = f ? '<img loading="lazy" alt="" src="' + NYFrames.thumb(f.id) + '">' : '<i>NONE</i>';
  if (cls === 'warchip') return '<button type="button" class="warchip" data-pf="' + enc + '" aria-pressed="' + on + '">' + (f ? img : '') + (f ? f.name : 'No printed frame') + '</button>';
  return '<button type="button" class="wpfc" data-pf="' + enc + '" aria-pressed="' + on + '"' + (off ? ' title="Made for a 2:3 sheet: picking it moves you to the nearest one (8 x 12, 16 x 24, 20 x 30, 40 x 60, 48 x 72)"' : '') + '>' + img + '<span>' + sub + '</span></button>';
}
function pfSuggest() {
  const x = S.pfs; if (!x) return [];
  const out = [];
  if (x.pop) out.push({ id: x.pop.id });
  x.elem.forEach((e) => out.push({ id: e.id }));
  x.slice.forEach((id) => out.push({ id }));
  x.mould.forEach((m) => out.push({ id: m[0], mat: m[1], float: m[2] }));
  return out;
}
function drawPf() {
  const row = $('wPfRow'), ok = !!(window.NYFrames && S.piece && S.pfs && (+S.piece.ar || 1) >= 1.2);
  row.hidden = !ok; $('wArPfRow').hidden = !ok;
  if (!ok) return;
  const sug = pfSuggest();
  // "No printed frame" only where the sheet is the picture's own shape, so leaving the frame off is full bleed
  $('wPf').innerHTML = (bleeds() ? pfChip(null) : '') + sug.map((x) => pfChip(x)).join('');
  $('wArPfRow').innerHTML = (bleeds() ? pfChip(null, 'warchip') : '') + sug.map((x) => pfChip(x, 'warchip')).join('');
  const f = S.pf && NYFrames.get(S.pf.id), mm = $('wPfMat');
  mm.hidden = !(f && f.kind === 'mould');
  if (!mm.hidden) mm.innerHTML = Object.keys(PF_MAT).map((k) => '<button type="button" class="wchip" data-pm="' + k + '" aria-pressed="' + (!S.pf.float && S.pf.mat === k) + '">' + PF_MAT[k] + '</button>').join('')
    + '<button type="button" class="wchip" data-pm="f" aria-pressed="' + !!S.pf.float + '">Floated on linen</button>';
  if (!$('wPfAll').hidden) drawPfAll();
  pfThumbs();
}
// each chip shows this piece inside that frame, drawn small in the page (a 3:2 sheet), one at a time
const thumbCache = new Map();
function pfThumbs() {
  const p = S.piece; if (!p) return;
  getArt(p).then((art) => {
    let small = thumbCache.get(pkey(p));
    if (!small) { small = document.createElement('canvas'); const k = 360 / Math.max(art.width, art.height); small.width = Math.round(art.width * k); small.height = Math.round(art.height * k); small.getContext('2d').drawImage(art, 0, 0, small.width, small.height); thumbCache.set(pkey(p), small); }
    const jobs = [...document.querySelectorAll('#wPfRow [data-pf], #wArPfRow [data-pf]')].filter((b) => b.dataset.pf && b.querySelector('img'));
    let chain = Promise.resolve();
    jobs.forEach((b) => {
      const key = pkey(p) + '|' + b.dataset.pf, im = b.querySelector('img');
      if (thumbCache.has(key)) { im.src = thumbCache.get(key); return; }
      const [id, m] = b.dataset.pf.split(':'), sel = { id, mat: m ? m[0] : 'w', float: !!(m && m[1] === 'f') };
      if (NYFrames.get(id).kind === 'pop') return;
      chain = chain.then(() => S.piece === p && NYFrames.face(small, 3, 2, sel, 180).then((c) => { const u = c.toDataURL('image/jpeg', 0.8); thumbCache.set(key, u); im.src = u; })).catch(() => {});
    });
  }, () => {});
}
function drawPfAll() {
  const c = NYFrames.all, n = String(S.piece.n), g = (h, list) => list.length ? '<div class="wpfh">' + h + '</div><div class="wpf">' + list.map((x) => pfChip(x)).join('') + '</div>' : '';
  const mine = (c.pop[n] ? [{ id: c.pop[n].id }] : []).concat((c.elem[n] || []).map((e) => ({ id: e.id })));
  $('wPfAll').innerHTML = g('Made from this piece', mine) + g('New York', c.slice.filter((f) => f.fam === 'nyc').map((f) => ({ id: f.id })))
    + g('Illusions', c.slice.filter((f) => f.fam !== 'nyc').map((f) => ({ id: f.id }))) + g('Mouldings, on a white mat', c.mould.map((f) => ({ id: f.id, mat: 'w' })));
}
function setPf(enc) {
  if (!enc) S.pf = null;
  else { const [id, m] = enc.split(':'); S.pf = { id, mat: m ? m[0] : 'w', float: !!(m && m[1] === 'f') }; }
  const f = S.pf && NYFrames.get(S.pf.id);
  if (f && f.kind === 'pop' && !POP_OK()) {      // a pop out needs a 2:3 sheet: move to the nearest one
    let best = S.si, gap = 1e9; SIZES.forEach((x, i) => { if (POP_OK(i)) { const d = Math.abs(sizeIn(i)[1] - sizeIn(S.si)[1]); if (d < gap) { gap = d; best = i; } } }); S.si = best;
  }
  refresh();
}
$('wPf').addEventListener('click', (e) => { const b = e.target.closest('[data-pf]'); if (b && !b.disabled) setPf(b.dataset.pf); });
$('wPfAll').addEventListener('click', (e) => { const b = e.target.closest('[data-pf]'); if (b && !b.disabled) setPf(b.dataset.pf); });
$('wPfMat').addEventListener('click', (e) => { const b = e.target.closest('[data-pm]'); if (!b || !S.pf) return; if (b.dataset.pm === 'f') S.pf.float = true; else { S.pf.mat = b.dataset.pm; S.pf.float = false; } refresh(); });
$('wPfMore').addEventListener('click', () => { const a = $('wPfAll'); a.hidden = !a.hidden; $('wPfMore').setAttribute('aria-expanded', String(!a.hidden)); $('wPfMore').textContent = a.hidden ? 'Every printed frame' : 'Fewer frames'; if (!a.hidden) drawPfAll(); });

/* ---------- dimensions, in inches, shared by the 3D build and the 2D room ---------- */
// The print is exactly the shop size (short and long edge), turned to the picture's orientation.
function sizeIn(i) { const m = SIZES[i].match(/([\d.]+)\s*x\s*([\d.]+)/); return [Math.min(+m[1], +m[2]), Math.max(+m[1], +m[2])]; }
const DEPTH = { giclee: 0.04, canvas: 1.5, wood: 0.75, metal: 0.75, acrylic: 0.75 };   // inches off the wall
function dims(si) {
  const [sh, L] = sizeIn(si == null ? S.si : si), ar = +S.piece.ar || 1;
  const w = ar >= 1 ? L : sh, h = ar >= 1 ? sh : L;
  const f = fin(), framed = framable(f) && S.frame !== 'none';
  const Lm = L * IN;
  const fw = framed ? Math.min(0.06, Math.max(0.025, 0.02 + Lm * 0.022)) / IN : 0;      // face width
  // depth: a paper frame scales with the size; a floater frame stands 0.25 in proud of the 1.5 in canvas
  const fd = framed ? (f === 'canvas' ? DEPTH.canvas + 0.25 : (0.035 + Lm * 0.01) / IN) : DEPTH[f];
  // border inside the frame: the white mat on paper, the shadow gap around a floated canvas
  const m = framed ? (f === 'canvas' ? 0.3 : S.mat ? Math.min(0.11, Math.max(0.05, Lm * 0.07)) / IN : 0) : 0;
  return { w, h, fw, fd, m, ow: w + 2 * m + 2 * fw, oh: h + 2 * m + 2 * fw, framed, fin: f };
}
// How the picture sits on the sheet. The sheet is the shop size; the picture goes on it whole, centred on white.
// How a 16:9 picture meets a 4:5 or 2:3 sheet is being settled with the lab: when it is, this is the one place to change.
function fitArt(src, w, h) {
  const k = MAXTEX / Math.max(w, h), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const s = Math.min(c.width / src.width, c.height / src.height), dw = src.width * s, dh = src.height * s;
  g.drawImage(src, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
  return c;
}
// A printed frame (assets/frames/printed.js, from the print sizes work) draws the whole sheet: frame, mat and picture.
function sheetFace(src, d) {
  if (S.pf && window.NYFrames && pfOk()) return NYFrames.face(src, d.w, d.h, S.pf).catch(() => fitArt(src, d.w, d.h));
  return Promise.resolve(fitArt(src, d.w, d.h));
}
function artRect(d) { const ar = +S.piece.ar || 1, s = Math.min(d.w / ar, d.h); return { w: s * ar, h: s }; }
const fmt = (x) => { const r = Math.round(x * 10) / 10; return String(r % 1 ? r : Math.round(r)); };
const HANG = { giclee: 'Flat on the wall', canvas: 'Stretched on bars, 1.5 in deep', wood: 'A wood panel, 0.75 in deep', metal: 'Floats 0.75 in off the wall', acrylic: 'Floats 0.75 in off the wall' };
function drawDims() {
  const d = dims(), a = artRect(d);
  let t = '<b>' + fmt(d.w) + ' x ' + fmt(d.h) + ' in</b>, ' + fmt(d.w * 2.54) + ' x ' + fmt(d.h * 2.54) + ' cm, ' + FINS[S.fi][2];
  if (!(S.pf && pfOk()) && (Math.abs(a.w - d.w) > 0.2 || Math.abs(a.h - d.h) > 0.2)) t += '<br>The picture is ' + fmt(a.w) + ' x ' + fmt(a.h) + ' in on it';
  if (d.framed) t += '<br>About <b>' + fmt(d.ow) + ' x ' + fmt(d.oh) + ' in</b> on the wall in a ' + (d.fin === 'canvas' ? FRAME_NAME[S.frame].replace(' frame', ' floater frame') : FRAME_NAME[S.frame] + (d.m ? ' with a white mat' : ''));
  else t += '<br>' + HANG[d.fin];
  if (S.pf && pfOk()) t += '<br>Printed frame: <b>' + pfName(S.pf) + '</b>, printed on the sheet with the picture whole inside it';
  t += '<br>In AR it opens at this true size. Pinch to try it bigger or smaller; on iPhone the percent it shows is against this size.';
  $('wDims').innerHTML = t;
}

/* ---------- ordering: the same cart link as the piece page, with the piece number on the line ---------- */
function order(si) {
  const p = S.piece;
  if (!SHOP || !p || p.c === 'keystone' || p.n == null) return null;
  const num = String(p.n);
  if (PP && PP.no && PP.no.indexOf(+num) >= 0) return null;     // never sold as a print
  if (PP && PP.n && PP.n[num]) return { own: true, href: (PP.shop || SHOP.shop) + '/products/' + encodeURIComponent(PP.n[num]), label: 'COLLECT IT AT THE SHOP' };
  const v = SHOP.variants[SIZES[si == null ? S.si : si] + '|' + FINS[S.fi][1]];
  if (!v) return null;
  // /cart/add carries a real line item property; the /cart/{id}:{qty} permalink returns 422 for it. Do not swap it.
  return { price: v.price, href: SHOP.shop + '/cart/add?id=' + v.id + '&quantity=1&properties%5BPiece%5D=' + encodeURIComponent('NO. ' + num.padStart(4, '0') + ' ' + (p.t || ''))
             + (S.pf && pfOk() ? '&properties%5BPrinted%20frame%5D=' + encodeURIComponent(S.pf.id.toUpperCase() + ' ' + pfName(S.pf)) : ''),
           label: 'ADD TO CART, $' + v.price.toLocaleString('en-US') };
}
function drawBuy() {
  const o = order(), b = $('wBuy'), a = $('wArOrder');
  b.hidden = !o; a.hidden = !o;
  if (o) {
    $('wPrice').textContent = o.price ? '$' + o.price.toLocaleString('en-US') : '';
    $('wOrder').href = o.href; $('wOrder').textContent = o.own ? 'COLLECT IT AT THE SHOP' : 'ADD TO CART AT THE SHOP';
    a.href = o.href; a.textContent = o.label;
  }
  $('wSale').textContent = o ? (o.own ? 'This piece has its own listing at the shop, where you pick the size again.' : 'Printed to order and signed. The piece number travels with the order, so the lab prints the right one. A print does not include a token. In AR on your phone the cart button sits at the top of the camera view.')
    : (SHOP ? 'This one is not offered as a print. You can still see it on your wall.' : 'Prints are not on sale right now. This page is for seeing.');
}

/* ---------- the artwork image: the IPFS master if it answers in 6 s, else the same origin thumb ---------- */
function loadImg(src, cors) {
  return new Promise((res, rej) => {
    const im = new Image();
    if (cors) im.crossOrigin = 'anonymous';
    im.onload = () => res(im); im.onerror = () => rej(new Error('image ' + src));
    im.src = src;
  });
}
function toCanvas(im) {
  const k = Math.min(1, MAXTEX / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  c.getContext('2d').getImageData(0, 0, 1, 1);     // throws now if tainted, not later inside the exporter
  return c;
}
function getArt(p) {
  const key = pkey(p) + '|' + (p.big || p.th);
  if (artCache.has(key)) return artCache.get(key);
  const thumb = () => p.th ? loadImg(B + p.th, false).then(toCanvas) : Promise.reject(new Error('no image'));
  let job;
  if (p.big) {
    const big = loadImg(p.big, true).then(toCanvas);
    let timedOut = false;
    const timer = new Promise((res, rej) => setTimeout(() => { timedOut = true; rej(new Error('slow')); }, 6000));
    job = Promise.race([big, timer]).catch(() => thumb());
    // the master arrived after we gave up on it: keep it, and rebuild if this piece is still showing
    big.then((c) => { if (timedOut) { artCache.set(key, Promise.resolve(c)); if (S.piece === p) build(); } }, () => {});
  } else job = thumb();
  artCache.set(key, job);
  job.catch(() => artCache.delete(key));
  return job;
}

/* ---------- materials ---------- */
function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const texCache = {};
function grain(along, base) {      // wood: the base colour with darker rays, grain running along the bar
  const key = along + base;
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'), long = 1024, short = 128;
  c.width = along === 'x' ? long : short; c.height = along === 'x' ? short : long;
  const g = c.getContext('2d'), r = rand(along === 'x' ? 7 : 11);
  g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 90; i++) {
    const p = r() * short, wdt = 0.5 + r() * 2.2, a = 0.05 + r() * 0.16;
    g.fillStyle = r() > 0.5 ? 'rgba(120,84,48,' + a + ')' : 'rgba(236,214,180,' + a + ')';
    if (along === 'x') g.fillRect(0, p, long, wdt); else g.fillRect(p, 0, wdt, long);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.mimeType = 'image/jpeg';
  return (texCache[key] = t);
}
function frameMats(kind) {
  const L = FRAME_LOOK[kind] || FRAME_LOOK.black;
  if (L.grain) return {
    x: new THREE.MeshStandardMaterial({ map: grain('x', L.grain), roughness: L.r, metalness: 0, name: kind }),
    y: new THREE.MeshStandardMaterial({ map: grain('y', L.grain), roughness: L.r, metalness: 0, name: kind }) };
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.c), roughness: L.r, metalness: L.m, name: kind + ' frame' });
  return { x: m, y: m };
}
function addFrame(root, W, H, fw, fd) {
  const F = frameMats(S.frame);
  root.add(box(W + 2 * fw, fw, fd, F.x, 0, H / 2 + fw / 2, fd / 2, 'frame top'));
  root.add(box(W + 2 * fw, fw, fd, F.x, 0, -H / 2 - fw / 2, fd / 2, 'frame bottom'));
  root.add(box(fw, H, fd, F.y, -W / 2 - fw / 2, 0, fd / 2, 'frame left'));
  root.add(box(fw, H, fd, F.y, W / 2 + fw / 2, 0, fd / 2, 'frame right'));
  // a hairline rebate just inside the frame face, so the corners read as joined bars and not one block
  const lipD = Math.min(0.008, fd * 0.2), lipW = Math.min(0.006, fw * 0.18);
  const lip = new THREE.MeshStandardMaterial({ color: new THREE.Color((FRAME_LOOK[S.frame] || FRAME_LOOK.black).lip), roughness: 0.6, metalness: (FRAME_LOOK[S.frame] || {}).m || 0, name: 'rebate' });
  const zl = fd - lipD / 2 - 0.002;
  root.add(box(W, lipW, lipD, lip, 0, H / 2 - lipW / 2, zl, 'rebate top'));
  root.add(box(W, lipW, lipD, lip, 0, -H / 2 + lipW / 2, zl, 'rebate bottom'));
  root.add(box(lipW, H - 2 * lipW, lipD, lip, -W / 2 + lipW / 2, 0, zl, 'rebate left'));
  root.add(box(lipW, H - 2 * lipW, lipD, lip, W / 2 - lipW / 2, 0, zl, 'rebate right'));
}

/* ---------- the GLB: metres, upright, facing +Z, back at z = 0 ---------- */
function box(w, h, d, mat, x, y, z, name) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.name = name; return m;
}
function makeScene(sheet) {
  const d = dims(), u = IN;
  const w = d.w * u, h = d.h * u, fw = d.fw * u, fd = d.fd * u, m = d.m * u;
  const art = new THREE.CanvasTexture(sheet);
  art.colorSpace = THREE.SRGBColorSpace; art.userData.mimeType = 'image/jpeg';
  const face = new THREE.MeshStandardMaterial({ map: art, roughness: 0.85, metalness: 0, name: 'artwork' });
  const canvasSide = new THREE.MeshStandardMaterial({ color: 0xEDEBE6, roughness: 0.95, metalness: 0, name: 'canvas' });
  const back = new THREE.MeshStandardMaterial({ color: 0x8C8274, roughness: 1, metalness: 0, name: 'backing' });
  const root = new THREE.Group(); root.name = 'N3W YORKERS on your wall';
  if (d.fin === 'canvas') {   // box faces are +x, -x, +y, -y, +z, -z
    const cd = DEPTH.canvas * u;
    root.add(box(w, h, cd, [canvasSide, canvasSide, canvasSide, canvasSide, face, back], 0, 0, cd / 2, 'canvas wrap'));
    if (d.framed) {   // floater frame: the canvas sits in a tray with a dark shadow gap all round
      const gapM = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9, metalness: 0, name: 'shadow gap' });
      root.add(box(w + 2 * m, h + 2 * m, 0.004, gapM, 0, 0, 0.002, 'tray'));
      addFrame(root, w + 2 * m, h + 2 * m, fw, fd);
    }
    return root;
  }
  if (d.fin === 'wood') {
    const side = new THREE.MeshStandardMaterial({ color: 0xB8946A, roughness: 0.8, metalness: 0, name: 'wood edge' });
    root.add(box(w, h, fd, [side, side, side, side, face, back], 0, 0, fd / 2, 'wood panel'));
    return root;
  }
  if (d.fin === 'metal' || d.fin === 'acrylic') {   // a thin plate on a hidden black hanger, floating off the wall
    const ac = d.fin === 'acrylic', t = (ac ? 0.25 : 0.045) * u, hang = fd - t;
    const gloss = new THREE.MeshStandardMaterial({ map: art, roughness: ac ? 0.06 : 0.28, metalness: ac ? 0 : 0.15, name: ac ? 'acrylic face' : 'metal face' });
    const edge = new THREE.MeshStandardMaterial({ color: ac ? 0xDCE6E8 : 0xC9CDD0, roughness: ac ? 0.05 : 0.35, metalness: ac ? 0 : 0.6, name: ac ? 'acrylic edge' : 'metal edge' });
    const hb = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.7, metalness: 0, name: 'hanger' });
    root.add(box(w * 0.7, h * 0.7, hang, hb, 0, 0, hang / 2, 'hanger'));
    root.add(box(w, h, t, [edge, edge, edge, edge, gloss, edge], 0, 0, hang + t / 2, ac ? 'acrylic' : 'metal'));
    return root;
  }
  if (!d.framed) {   // fine art paper, flat on the wall
    root.add(box(w, h, Math.max(0.001, fd), [canvasSide, canvasSide, canvasSide, canvasSide, face, back], 0, 0, fd / 2, 'paper'));
    return root;
  }
  const W = w + 2 * m, H = h + 2 * m;
  addFrame(root, W, H, fw, fd);
  // the print sits a little behind the frame face; the mat on top of it; a board closes the back
  const zArt = fd - 0.014;
  root.add(box(w, h, 0.003, [canvasSide, canvasSide, canvasSide, canvasSide, face, back], 0, 0, zArt, 'print'));
  if (m > 0) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xF6F4EE, roughness: 0.95, metalness: 0, name: 'mat' });
    const zm = zArt + 0.003;
    root.add(box(W, m, 0.003, mat, 0, h / 2 + m / 2, zm, 'mat top'));
    root.add(box(W, m, 0.003, mat, 0, -h / 2 - m / 2, zm, 'mat bottom'));
    root.add(box(m, h, 0.003, mat, -w / 2 - m / 2, 0, zm, 'mat left'));
    root.add(box(m, h, 0.003, mat, w / 2 + m / 2, 0, zm, 'mat right'));
  }
  root.add(box(W + 2 * fw, H + 2 * fw, 0.004, back, 0, 0, 0.002, 'backing board'));
  return root;
}
async function build() {
  if (!S.piece) return;
  const seq = ++buildSeq, busy = $('wBusy');
  busy.textContent = 'Framing it'; busy.classList.add('on');
  let canvas;
  try { canvas = await getArt(S.piece); }
  catch (err) { if (seq === buildSeq) { busy.textContent = 'This picture would not load. Try another.'; } return; }
  if (seq !== buildSeq) return;
  const face = await sheetFace(canvas, dims());
  if (seq !== buildSeq) return;
  setRoomFace(face);
  const scene = new THREE.Scene(); scene.add(makeScene(face));   // face: the whole sheet, the picture fitted to it (and its printed frame)
  let glb;
  try { glb = await new GLTFExporter().parseAsync(scene, { binary: true, maxTextureSize: MAXTEX }); }
  catch (err) { console.error(err); if (seq === buildSeq) busy.textContent = 'Could not build the 3D frame on this device.'; return; }
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  if (seq !== buildSeq) return;
  const url = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
  if (staleUrl) URL.revokeObjectURL(staleUrl);
  staleUrl = liveUrl; liveUrl = url;
  // Every iPhone browser gets a real https .usdz built by functions/api/ar (Chrome, Firefox and the rest cannot open the
  // blob: one model-viewer makes in the page). Only pictures the site serves itself can be sent there.
  const th = S.piece.th || '', d = dims();
  if (/^assets\/[a-z0-9_\-\/]+\.jpe?g$/i.test(th)) {
    const qs = new URLSearchParams({ th, ar: (+S.piece.ar || 1).toFixed(3), w: fmt(d.w), h: fmt(d.h), fin: d.fin, frame: d.framed ? S.frame : 'none', mat: d.fin === 'giclee' && d.m ? '1' : '0' });
    if (S.pf && pfOk()) { qs.set('pf', S.pf.id); if (S.pf.mat && S.pf.mat !== 'w') qs.set('pm', S.pf.mat); if (S.pf.float) qs.set('pfl', '1'); }
    mv.setAttribute('ios-src', '/api/ar/print.usdz?' + qs + qlBanner());
  } else mv.removeAttribute('ios-src');
  mv.src = url + qlBanner();
}
// iPhone: AR Quick Look draws a banner with a button under the piece when the model URL carries these. model-viewer
// copies the src fragment onto the USDZ it makes, and fires quick-look-button-tapped when the button is pressed.
function qlBanner() {
  const o = order(); if (!o) return '';
  const e = encodeURIComponent, d = dims();
  return '#callToAction=' + e(o.own ? 'Collect it' : 'Add to cart') + '&checkoutTitle=' + e('NO. ' + String(S.piece.n).padStart(4, '0') + ' ' + (S.piece.t || ''))
    + '&checkoutSubtitle=' + e(fmt(d.w) + ' x ' + fmt(d.h) + ' in, ' + FINS[S.fi][2]) + (o.price ? '&price=' + e('$' + o.price.toLocaleString('en-US')) : '');
}
mv.addEventListener('load', () => {
  $('wBusy').classList.remove('on');
  if (staleUrl) { URL.revokeObjectURL(staleUrl); staleUrl = null; }
  mvReady = true; arState();
});
mv.addEventListener('quick-look-button-tapped', () => { const o = order(); if (o) location.href = o.href; });
// Your room, from a photo: the same sizes and the same cart, drawn into the visitor's own picture.
function roomFace(src, d) {
  const k = 1600 / Math.max(d.ow, d.oh), c = document.createElement('canvas');
  c.width = Math.round(d.ow * k); c.height = Math.round(d.oh * k);
  const g = c.getContext('2d');
  g.fillStyle = d.framed ? FRAME_LOOK[S.frame].c : '#fff'; g.fillRect(0, 0, c.width, c.height);
  if (d.m) { g.fillStyle = d.fin === 'canvas' ? '#0c0c0c' : '#F6F4EE'; g.fillRect(d.fw * k, d.fw * k, (d.w + 2 * d.m) * k, (d.h + 2 * d.m) * k); }
  g.drawImage(src, (d.fw + d.m) * k, (d.fw + d.m) * k, d.w * k, d.h * k);   // src: the sheet face from sheetFace
  return c;
}
$('wPhoto').addEventListener('click', () => {
  if (!S.piece || !window.NYRoom) return;
  NYRoom.open({
    title: (S.piece.n != null ? 'NO. ' + String(S.piece.n).padStart(4, '0') + ' ' : '') + (S.piece.t || ''),
    kind: 'print', option: S.si,
    options: SIZES.map((s, i) => { const d = dims(i); return { label: s, sub: price(i), wIn: d.ow, hIn: d.oh }; }),
    face: (i) => getArt(S.piece).then((c) => sheetFace(c, dims(i)).then((f) => roomFace(f, dims(i)))),
    order: (i) => order(i),
    onOption: (i) => { S.si = i; refresh(); }
  });
});
mv.addEventListener('error', (e) => { $('wBusy').textContent = 'The 3D view did not load.'; console.error('model-viewer', e.detail); });

/* ---------- AR, or the phone hand off ---------- */
const coarse = matchMedia('(pointer:coarse)').matches;
function arState() {
  const can = mvReady && mv.canActivateAR, note = $('wNote');
  $('wQr').hidden = can || coarse;
  if (can) { note.hidden = true; return; }
  if (coarse && mvReady) {
    note.hidden = false;
    note.textContent = 'This browser cannot open the wall view. On iPhone or iPad, open this page in Safari. On Android, use Chrome with Google Play Services for AR installed.';
  } else note.hidden = true;
  drawQr();
}
function drawQr() {
  const c = $('wQrC'); if (!c || $('wQr').hidden) return;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  if (typeof qrcode !== 'function') { $('wQr').hidden = true; return; }
  let q;
  try { q = qrcode(0, 'M'); q.addData(location.href); q.make(); } catch (err) { $('wQr').hidden = true; return; }
  const n = q.getModuleCount(), px = Math.floor(c.width / (n + 8)), off = Math.floor((c.width - px * n) / 2);
  g.fillStyle = '#080D16';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect(off + x * px, off + y * px, px, px);
}
$('wCopy').addEventListener('click', () => {
  const done = () => { if (window.NY && NY.toast) NY.toast('Link copied.'); };
  if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, () => {});
});

/* ---------- the room, to scale: inches, y up from the floor ---------- */
let roomFaceUrl = '';
function setRoomFace(face) {
  if (!(S.pf && pfOk())) { roomFaceUrl = ''; } else {
    const c = document.createElement('canvas'), k = 640 / Math.max(face.width, face.height);
    c.width = Math.round(face.width * k); c.height = Math.round(face.height * k);
    c.getContext('2d').drawImage(face, 0, 0, c.width, c.height); roomFaceUrl = c.toDataURL('image/jpeg', 0.82);
  }
  const im = document.getElementById('wRoomImg');
  if (im) { im.setAttribute('href', roomFaceUrl || (S.piece.th ? B + S.piece.th : (S.piece.big || ''))); im.setAttribute('preserveAspectRatio', roomFaceUrl ? 'none' : 'xMidYMid meet'); }
}
function drawRoom() {
  const d = dims(), SOFA_W = 84, SOFA_H = 33, GAP = 9;
  const cy = Math.max(57, SOFA_H + GAP + d.oh / 2);
  const VH = Math.max(104, cy + d.oh / 2 + 14), VW = Math.max(150, d.ow + 56, VH * 1.8);
  const Y = (y) => VH - y, cx = VW / 2, x0 = cx - d.ow / 2, top = Y(cy + d.oh / 2);
  const fill = d.framed ? FRAME_LOOK[S.frame].c : { giclee: '#fff', canvas: '#EDEBE6', wood: '#B8946A', metal: '#C9CDD0', acrylic: '#E6EEF0' }[d.fin];
  const sx = cx - SOFA_W / 2, sofa = '#3E4B57', sofaD = '#33404B';
  const th = S.piece.th ? B + S.piece.th : (S.piece.big || '');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  let s = '<svg viewBox="0 0 ' + VW + ' ' + VH + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc((S.piece.t || 'The piece') + ' at ' + SIZES[S.si] + ' over an 84 inch sofa') + '">';
  s += '<defs><filter id="wsh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.4" flood-color="#000" flood-opacity=".28"/></filter>';
  s += '<linearGradient id="wwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EFEBE3"/><stop offset="1" stop-color="#E2DCD0"/></linearGradient></defs>';
  s += '<rect width="' + VW + '" height="' + VH + '" fill="url(#wwall)"/>';
  s += '<rect x="0" y="' + Y(4.5) + '" width="' + VW + '" height="4.5" fill="#D6CFC2"/>';
  // the piece
  s += '<g filter="url(#wsh)"><rect x="' + x0 + '" y="' + top + '" width="' + d.ow + '" height="' + d.oh + '" fill="' + fill + '"/></g>';
  if (d.m) s += '<rect x="' + (x0 + d.fw) + '" y="' + (top + d.fw) + '" width="' + (d.w + 2 * d.m) + '" height="' + (d.h + 2 * d.m) + '" fill="#F6F4EE"/>';
  s += '<rect x="' + (x0 + d.fw + d.m) + '" y="' + (top + d.fw + d.m) + '" width="' + d.w + '" height="' + d.h + '" fill="#fff"/>';
  s += '<image id="wRoomImg" href="' + esc(roomFaceUrl || th) + '" x="' + (x0 + d.fw + d.m) + '" y="' + (top + d.fw + d.m) + '" width="' + d.w + '" height="' + d.h + '" preserveAspectRatio="' + (roomFaceUrl ? 'none' : 'xMidYMid meet') + '"/>';
  // the sofa: legs, base, seat, back, arms
  s += '<g fill="' + sofaD + '"><rect x="' + (sx + 5) + '" y="' + Y(4) + '" width="2" height="4"/><rect x="' + (sx + SOFA_W - 7) + '" y="' + Y(4) + '" width="2" height="4"/></g>';
  s += '<rect x="' + sx + '" y="' + Y(17) + '" width="' + SOFA_W + '" height="13" rx="2" fill="' + sofa + '"/>';
  s += '<rect x="' + (sx + 5) + '" y="' + Y(SOFA_H) + '" width="' + (SOFA_W - 10) + '" height="' + (SOFA_H - 16) + '" rx="3" fill="' + sofaD + '"/>';
  s += '<line x1="' + cx + '" y1="' + Y(SOFA_H - 1) + '" x2="' + cx + '" y2="' + Y(18) + '" stroke="' + sofa + '" stroke-width=".5"/>';
  s += '<rect x="' + (sx - 1) + '" y="' + Y(25) + '" width="7" height="21" rx="3" fill="' + sofa + '"/><rect x="' + (sx + SOFA_W - 6) + '" y="' + Y(25) + '" width="7" height="21" rx="3" fill="' + sofa + '"/>';
  // a dimension line over the piece
  const dy = top - 4;
  s += '<g stroke="#6B6458" stroke-width=".35"><line x1="' + x0 + '" y1="' + dy + '" x2="' + (x0 + d.ow) + '" y2="' + dy + '"/><line x1="' + x0 + '" y1="' + (dy - 1.2) + '" x2="' + x0 + '" y2="' + (dy + 1.2) + '"/><line x1="' + (x0 + d.ow) + '" y1="' + (dy - 1.2) + '" x2="' + (x0 + d.ow) + '" y2="' + (dy + 1.2) + '"/></g>';
  s += '<text x="' + cx + '" y="' + (dy - 2) + '" text-anchor="middle" font-size="3.2" fill="#4C463D" style="font-family:var(--mono);letter-spacing:.1em">' + fmt(d.ow) + ' IN</text>';
  s += '<text x="' + cx + '" y="' + (Y(7.5)) + '" text-anchor="middle" font-size="2.6" fill="#AEB8C2" style="font-family:var(--mono);letter-spacing:.1em">84 IN SOFA</text>';
  $('wRoom').innerHTML = s + '</svg>';
}

/* ---------- start ---------- */
function start() {
  const o = readHash();
  const sz = String(o.size || '');
  if (/^[\d.]+x[\d.]+$/.test(sz)) { const i = SIZES.findIndex((s) => s.replace(/ in$/, '').replace(/ /g, '') === sz); if (i >= 0) S.si = i; }
  else if (+sz > 0) {   // an older link gave the long edge alone: take the shop size nearest to it
    let best = S.si, gap = 1e9; SIZES.forEach((s, i) => { const g = Math.abs(sizeIn(i)[1] - +sz); if (g < gap) { gap = g; best = i; } }); S.si = best;
  }
  const fi = FINS.findIndex((f) => f[0] === o.fin); if (fi >= 0) S.fi = fi;
  else if (o.frame === 'none') S.fi = Math.max(0, FINS.findIndex((f) => f[0] === 'canvas'));   // the old "no frame" was a canvas wrap
  if (FRAMES.indexOf(o.frame) >= 0 && (o.frame !== 'none' || fi >= 0)) S.frame = o.frame;   // a bare old frame=none meant canvas, above
  S.mat = o.mat === '1';
  if (/^[a-z]\d{2,4}$/.test(o.pf || '')) { S.pf = { id: o.pf, mat: /^[wcbk]$/.test(o.pm || '') ? o.pm : 'w', float: o.pfl === '1' }; S.pfKeep = true; } else S.pf = null;
  setChips();
  if (o.n || o.th) {
    S.single = true; S.who = ''; S.pieces = [];
    grid.innerHTML = ''; msg.textContent = 'Have more N3W YORKERS? Enter your wallet to pick from all of them.';
    const ar = parseFloat(o.ar);
    pick({ c: 'census', tok: o.n || 'x', n: /^\d+$/.test(o.n || '') ? +o.n : null, id: o.n || null, t: o.t || '', th: o.th || null, big: /^https:\/\//.test(o.big || '') ? o.big : null, ar: ar > 0 && ar < 20 ? ar : 1 }, false);
  } else if (o.who) {
    $('wAddr').value = o.who;
    loadCollector(o.who, o.p || null);
  }
  arState();
}
window.addEventListener('hashchange', start);     // replaceState never fires this, so only a typed or pasted hash does
start();
</script>"""

js = js.replace("__SIZES__", json.dumps(SIZES)).replace("__FINS__", json.dumps(FINS))
css += ".sw-fgiclee{background:#fff}.sw-fcanvas{background:#EDEBE6}.sw-fwood{background:linear-gradient(90deg,#c9a274,#b48a5c)}.sw-fmetal{background:linear-gradient(135deg,#e3e6e8,#9aa0a6)}.sw-facrylic{background:linear-gradient(135deg,#f4fbfc,#bcd3d8)}"
page = shell(title="See it on your wall · N3W YORKERS by MLow",
             description="Pick a N3W YORKER, choose a shop size and finish, see it at true size on your wall in AR on your phone and add it to your cart from inside AR. Or put it into a photo of your own room, to scale.",
             body=body, path="wall.html", active=None, extra_head=head, extra_css=css, scripts_after=js,
             keywords=["N3W YORKERS", "MLow", "AR", "see it on your wall", "framed art preview", "New York City art"],
             jsonld={"@context": "https://schema.org", "@type": "WebPage", "name": "See it on your wall", "url": URL + "/wall.html",
                     "description": "Place a N3W YORKERS piece by MLow on your own wall in augmented reality, at true size and in the frame you choose.",
                     "creator": {"@type": "Person", "name": "MLow"}, "isPartOf": {"@id": URL + "/#collection"}})
open(os.path.join(SITE, "wall.html"), "w", encoding="utf-8").write(page)
print("wall.html: written")
