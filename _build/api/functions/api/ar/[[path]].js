/* GET /api/ar/...usdz  ->  a real AR Quick Look file, made to the size asked for.
 *
 * Why this exists: Safari can open the USDZ that model-viewer builds in the page from a blob: URL, but Chrome,
 * Firefox and the other iPhone browsers cannot. They need a real https URL that ends in .usdz. So the page hands
 * them one of these, and Safari gets the same file, which keeps every iPhone on one path.
 *
 *   /api/ar/s/<ID>-<inches>.usdz        a sculpture, standing <inches> tall. The packed file in
 *                                   /assets/sculptures/usdz/<ID>.usdz is one metre tall with its front to +Z
 *                                   (built by _build/sculptures_usdz/); this wraps it in a root layer that scales it.
 *   /api/ar/print.usdz?th=assets/t/<k>.jpg&ar=1.776&w=20&h=16&fin=giclee&frame=black&mat=0
 *                                   a print at the shop size in inches (w, h of the sheet), built from scratch:
 *                                   the sheet, the picture on it whole, and the frame or the finish's edge.
 *
 * A USDZ is an uncompressed zip whose files start on 64 byte boundaries, and whose first file is the root layer.
 * Nothing is stored; the answer is the same for the same URL, so it is cached.
 */
const IN = 0.0254;

/* ---------- zip, stored, 64 byte aligned ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {          // files: [{ name, data: Uint8Array, crc? }]
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = f.crc != null ? f.crc : crc32(f.data);
    let pad = (64 - ((off + 30 + name.length) % 64)) % 64; if (pad > 0 && pad < 4) pad += 64;   // an extra field needs 4 bytes of header
    const lh = new DataView(new ArrayBuffer(30 + name.length + pad));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, f.data.length, true); lh.setUint32(22, f.data.length, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, pad, true);
    new Uint8Array(lh.buffer).set(name, 30);
    if (pad) { lh.setUint16(30 + name.length, 0x1986, true); lh.setUint16(32 + name.length, pad - 4, true); }
    const cd = new DataView(new ArrayBuffer(46 + name.length));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint32(16, crc, true);
    cd.setUint32(20, f.data.length, true); cd.setUint32(24, f.data.length, true); cd.setUint16(28, name.length, true);
    cd.setUint32(42, off, true); new Uint8Array(cd.buffer).set(name, 46);
    parts.push(new Uint8Array(lh.buffer), f.data); central.push(new Uint8Array(cd.buffer));
    off += lh.byteLength + f.data.length;
  }
  const cdSize = central.reduce((a, c) => a + c.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)]);
}
function unzip(buf) {           // stored entries only, which is all a USDZ may hold
  const u = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder(), out = [];
  let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const crc = dv.getUint32(p + 16, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true);
    const xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    if (dv.getUint16(p + 10, true) !== 0) throw new Error('compressed entry');
    const name = dec.decode(u.subarray(p + 46, p + 46 + nl));
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
    out.push({ name, crc, data: u.subarray(start, start + size) });
    p += 46 + nl + xl + cl;
  }
  return out;
}
const usdz = (blob, maxAge) => new Response(blob, { headers: { 'content-type': 'model/vnd.usdz+zip', 'cache-control': 'public, max-age=' + maxAge, 'access-control-allow-origin': '*' } });
const bad = (m, s = 400) => new Response(m, { status: s, headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });
const f6 = (x) => (Math.round(x * 1e6) / 1e6).toString();

/* ---------- a sculpture at a height ---------- */
async function sculpture(ctx, id, inches) {
  const r = await ctx.env.ASSETS.fetch(new URL('/assets/sculptures/usdz/' + id + '.usdz', ctx.request.url));
  if (!r.ok) return bad('no such sculpture', 404);
  const files = unzip(await r.arrayBuffer());
  const inner = files[0].name, s = f6(inches * IN);
  const root = `#usda 1.0
(
    defaultPrim = "Sculpture"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "Sculpture" (
    kind = "component"
)
{
    double3 xformOp:scale = (${s}, ${s}, ${s})
    uniform token[] xformOpOrder = ["xformOp:scale"]

    def Xform "Model" (
        prepend references = @${inner}@
    )
    {
    }
}
`;
  return usdz(zip([{ name: 'sculpture.usda', data: new TextEncoder().encode(root) }, ...files]), 86400);
}

/* ---------- a print, built from boxes ---------- */
function boxMesh(name, mat, x0, y0, z0, x1, y1, z1) {
  const P = []; for (let i = 0; i < 8; i++) P.push(`(${f6(i & 1 ? x1 : x0)}, ${f6(i & 2 ? y1 : y0)}, ${f6(i & 4 ? z1 : z0)})`);
  return `    def Mesh "${name}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        float3[] extent = [(${f6(x0)}, ${f6(y0)}, ${f6(z0)}), (${f6(x1)}, ${f6(y1)}, ${f6(z1)})]
        int[] faceVertexCounts = [4, 4, 4, 4, 4, 4]
        int[] faceVertexIndices = [4, 5, 7, 6, 0, 2, 3, 1, 1, 3, 7, 5, 0, 4, 6, 2, 2, 6, 7, 3, 0, 1, 5, 4]
        point3f[] points = [${P.join(', ')}]
        uniform token subdivisionScheme = "none"
        rel material:binding = </Print/Looks/${mat}>
    }
`;
}
function material(name, rgb, rough, metal, opacity) {
  return `        def Material "${name}"
        {
            token outputs:surface.connect = </Print/Looks/${name}/S.outputs:surface>
            def Shader "S"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor = (${rgb.map((v) => f6(Math.pow(v / 255, 2.2))).join(', ')})
                float inputs:roughness = ${rough}
                float inputs:metallic = ${metal}
                float inputs:opacity = ${opacity == null ? 1 : opacity}
                token outputs:surface
            }
        }
`;
}
const HEX = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
// the same frame finishes as FRAME_LOOK on /wall (colour, roughness, metal)
const FRAME = { black: ['141414', 0.55, 0], white: ['F2F0EA', 0.6, 0], oak: ['C3A076', 0.72, 0], walnut: ['5C3D27', 0.6, 0], gold: ['C9A24A', 0.32, 1], silver: ['C8CCD0', 0.3, 1] };
const DEPTH = { giclee: 0.04, canvas: 1.5, wood: 0.75, metal: 0.75, acrylic: 0.75 };

/* ---------- printed frames (assets/frames, from the print sizes work), as textured quads ----------
   The same layouts as assets/frames/printed.js: a nine slice for the NYC, illusion and piece frames (the window
   stays the art's shape at any sheet ratio), a mitred moulding round a mat, or a finished pop out sheet. */
function quad(name, mat, x0, y0, x1, y1, z, uv) {     // uv: [u0, v0, u1, v1], v up
  return `    def Mesh "${name}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        float3[] extent = [(${f6(x0)}, ${f6(y0)}, ${f6(z)}), (${f6(x1)}, ${f6(y1)}, ${f6(z)})]
        int[] faceVertexCounts = [4]
        int[] faceVertexIndices = [0, 1, 2, 3]
        point3f[] points = [(${f6(x0)}, ${f6(y0)}, ${f6(z)}), (${f6(x1)}, ${f6(y0)}, ${f6(z)}), (${f6(x1)}, ${f6(y1)}, ${f6(z)}), (${f6(x0)}, ${f6(y1)}, ${f6(z)})]
        texCoord2f[] primvars:st = [(${f6(uv[0])}, ${f6(uv[1])}), (${f6(uv[2])}, ${f6(uv[1])}), (${f6(uv[2])}, ${f6(uv[3])}), (${f6(uv[0])}, ${f6(uv[3])})] (
            interpolation = "vertex"
        )
        uniform token subdivisionScheme = "none"
        rel material:binding = </Print/Looks/${mat}>
    }
`;
}
function poly(name, mat, pts, uvs, z) {               // a convex four sided face, its own uv per corner
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return `    def Mesh "${name}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        float3[] extent = [(${f6(Math.min(...xs))}, ${f6(Math.min(...ys))}, ${f6(z)}), (${f6(Math.max(...xs))}, ${f6(Math.max(...ys))}, ${f6(z)})]
        int[] faceVertexCounts = [4]
        int[] faceVertexIndices = [0, 1, 2, 3]
        point3f[] points = [${pts.map((p) => `(${f6(p[0])}, ${f6(p[1])}, ${f6(z)})`).join(', ')}]
        texCoord2f[] primvars:st = [${uvs.map((u) => `(${f6(u[0])}, ${f6(u[1])})`).join(', ')}] (
            interpolation = "vertex"
        )
        uniform token subdivisionScheme = "none"
        rel material:binding = </Print/Looks/${mat}>
    }
`;
}
function texMat(name, file, opts) {
  const o = opts || {}, alpha = !!o.alpha, wrap = o.wrap || 'clamp', k = o.scale == null ? 1 : o.scale;
  return `        def Material "${name}"
        {
            token outputs:surface.connect = </Print/Looks/${name}/S.outputs:surface>
            def Shader "S"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor.connect = </Print/Looks/${name}/T.outputs:rgb>
${alpha ? `                float inputs:opacity.connect = </Print/Looks/${name}/T.outputs:a>
                float inputs:opacityThreshold = 0.5
` : ''}                float inputs:roughness = ${o.rough == null ? 0.85 : o.rough}
                float inputs:metallic = ${o.metal || 0}
                token outputs:surface
            }
            def Shader "R"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 outputs:result
            }
            def Shader "T"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @${file}@
                float2 inputs:st.connect = </Print/Looks/${name}/R.outputs:result>
                token inputs:sourceColorSpace = "sRGB"
                token inputs:wrapS = "${wrap}"
                token inputs:wrapT = "clamp"
${k !== 1 ? `                float4 inputs:scale = (${k}, ${k}, ${k}, 1)
` : ''}                float3 outputs:rgb
${alpha ? '                float outputs:a\n' : ''}            }
        }
`;
}
const PF_MAT = { w: [244, 241, 233], c: [236, 228, 210], b: [22, 21, 20], k: [52, 51, 49] };
const PF_CORE = { w: [252, 250, 244], c: [250, 246, 236], b: [18, 18, 17], k: [238, 236, 230] };
const faceIn = (L) => L <= 20 ? 0.75 : L <= 30 ? 1.0 : L <= 48 ? 1.25 : 1.5;
let FRAMES = null;
async function framesJson(ctx) {
  if (FRAMES) return FRAMES;
  const r = await ctx.env.ASSETS.fetch(new URL('/assets/frames/frames.json', ctx.request.url));
  if (!r.ok) throw new Error('frames');
  const c = await r.json(), by = {};
  c.slice.forEach((f) => { by[f.id] = { ...f, kind: 'slice' }; });
  Object.keys(c.elem).forEach((n) => c.elem[n].forEach((f) => { by[f.id] = { ...f, kind: 'slice', piece: +n }; }));
  c.mould.forEach((f) => { by[f.id] = { ...f, kind: 'mould' }; });
  Object.keys(c.pop).forEach((n) => { by[c.pop[n].id] = { ...c.pop[n], kind: 'pop', piece: +n }; });
  return (FRAMES = by);
}
// UVs that cover a w x h box with an image of ratio ir (centred crop), v up
function coverUV(w, h, ir) { const br = w / h; if (br > ir) { const t = ir / br; return [0, (1 - t) / 2, 1, (1 + t) / 2]; } const t = br / ir; return [(1 - t) / 2, 0, (1 + t) / 2, 1]; }
async function printedFace(ctx, f, sel, artBytes, artAr, hw, hh, z) {
  const files = [], W = hw * 2, H = hh * 2, step = 0.0005;
  let looks = '', meshes = '';
  const get = async (path) => { const r = await ctx.env.ASSETS.fetch(new URL('/assets/frames/' + path, ctx.request.url)); if (!r.ok) throw new Error(path); return new Uint8Array(await r.arrayBuffer()); };
  if (f.kind === 'pop') {
    files.push({ name: 'pop.jpg', data: await get(f.id + '.jpg') });
    looks += texMat('PfPop', 'pop.jpg');
    meshes += quad('PfSheet', 'PfPop', -hw, -hh, hw, hh, z, coverUV(W, H, 1.5));
    return { looks, meshes, files };
  }
  looks += texMat('PfArt', 'art.jpg');
  if (f.kind === 'slice') {
    files.push({ name: 'frame.png', data: await get(f.id + '.png') });
    looks += texMat('PfFrame', 'frame.png', { alpha: true });
    // compose.fit, as in printed.js sliceBands, in sheet metres from the top left
    const sw = f.w, sh = f.h, x0 = f.r[0] * sw, y0 = f.r[1] * sh, x1 = f.r[2] * sw, y1 = f.r[3] * sh, ww = x1 - x0, wh = y1 - y0, ART = 16 / 9;
    let tw = ww / sw * W, th = tw / ART;
    if (th > H * 0.9) { th = H * (wh / sh); tw = th * ART; }
    if (tw > W * 0.96) { tw = W * (ww / sw); th = tw / ART; }
    const ls = x0 / Math.max(x0 + (sw - x1), 1), ts = y0 / Math.max(y0 + (sh - y1), 1), wa = (W - tw) * ls, ha = (H - th) * ts;
    const SX = [0, x0 / sw, x1 / sw, 1], SY = [0, y0 / sh, y1 / sh, 1], DX = [0, wa, wa + tw, W], DY = [0, ha, ha + th, H];
    const X = (x) => -hw + x, Y = (y) => hh - y;
    meshes += quad('PfPicture', 'PfArt', X(DX[1]), Y(DY[2]), X(DX[2]), Y(DY[1]), z, coverUV(tw, th, artAr));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if (i === 1 && j === 1 && !f.irr) continue;                  // the window itself is empty in a plain frame
      meshes += quad('PfFrame' + i + j, 'PfFrame', X(DX[i]), Y(DY[j + 1]), X(DX[i + 1]), Y(DY[j]), z + step, [SX[i], 1 - SY[j + 1], SX[i + 1], 1 - SY[j]]);
    }
    return { looks, meshes, files };
  }
  // a moulding: mat (or linen), the picture, then four mitred rails of the strip
  files.push({ name: 'strip.jpg', data: await get(f.id + '.jpg') });
  const L = Math.max(W, H) / IN, fp = faceIn(L) * IN, iw = W - 2 * fp, ih = H - 2 * fp, ART = artAr;
  const mat = PF_MAT[sel.mat] ? sel.mat : 'w';
  let aw, ah, l, t;
  if (!sel.float) {
    const side = Math.max(0.9, Math.min(W, H) / IN * 0.085) * IN;
    aw = iw - 2 * side; ah = aw / ART;
    if (ah > ih - 2 * side * 1.1) { ah = ih - 2 * side * 1.1; aw = ah * ART; }
    l = fp + (iw - aw) / 2; t = fp + (ih - ah) * 0.46;
    const bev = 0.125 * IN;
    looks += material('PfMat', PF_MAT[mat], 0.95, 0) + material('PfCore', PF_CORE[mat], 0.95, 0);
    meshes += quad('PfMatBoard', 'PfMat', -hw, -hh, hw, hh, z, [0, 0, 1, 1]);
    meshes += quad('PfBevel', 'PfCore', -hw + l - bev, hh - t - ah - bev, -hw + l + aw + bev, hh - t + bev, z + step, [0, 0, 1, 1]);
  } else {
    const gap = Math.max(0.75, Math.min(W, H) / IN * 0.07) * IN;
    aw = Math.min(iw - 2 * gap, (ih - 2 * gap) * ART); ah = aw / ART; l = fp + (iw - aw) / 2; t = fp + (ih - ah) / 2;
    looks += material('PfMat', mat === 'b' ? [28, 27, 26] : [214, 208, 196], 1, 0) + material('PfShade', [60, 54, 48], 1, 0);
    meshes += quad('PfLinen', 'PfMat', -hw, -hh, hw, hh, z, [0, 0, 1, 1]);
    const o = 0.06 * IN;
    meshes += quad('PfShadow', 'PfShade', -hw + l + o, hh - t - ah - o * 1.6, -hw + l + aw + o, hh - t - o * 1.6, z + step, [0, 0, 1, 1]);
  }
  meshes += quad('PfPicture', 'PfArt', -hw + l, hh - t - ah, -hw + l + aw, hh - t, z + 2 * step, coverUV(aw, ah, artAr));
  // rails: outer edge v = 1 (the strip's top), inner edge v = 0; u runs along the length in strip lengths
  const per = fp * f.len;
  looks += texMat('PfRail', 'strip.jpg', { wrap: 'mirror', rough: 0.5 }) + texMat('PfRailDim', 'strip.jpg', { wrap: 'mirror', rough: 0.5, scale: 0.9 });
  const zr = z + 3 * step, A = [-hw, hh], Bp = [hw, hh], C = [hw, -hh], D = [-hw, -hh];
  const ia = [-hw + fp, hh - fp], ib = [hw - fp, hh - fp], ic = [hw - fp, -hh + fp], id = [-hw + fp, -hh + fp];
  meshes += poly('PfRailTop', 'PfRail', [ia, ib, Bp, A], [[fp / per, 0], [(W - fp) / per, 0], [W / per, 1], [0, 1]], zr);
  meshes += poly('PfRailBottom', 'PfRailDim', [D, C, ic, id], [[0, 1], [W / per, 1], [(W - fp) / per, 0], [fp / per, 0]], zr);
  meshes += poly('PfRailLeft', 'PfRail', [D, id, ia, A], [[0, 1], [fp / per, 0], [(H - fp) / per, 0], [H / per, 1]], zr);
  meshes += poly('PfRailRight', 'PfRailDim', [ic, C, Bp, ib], [[fp / per, 0], [0, 1], [H / per, 1], [(H - fp) / per, 0]], zr);
  return { looks, meshes, files };
}

async function print(ctx, q) {
  const th = q.get('th') || '', ar = +q.get('ar'), W = +q.get('w'), H = +q.get('h');
  const fin = q.get('fin') || 'giclee', frame = q.get('frame') || 'none', mat = q.get('mat') === '1';
  const pfId = q.get('pf') || '', pm = q.get('pm') || 'w', pfl = q.get('pfl') === '1';
  if (pfId && (!/^[a-z]\d{2,4}$/.test(pfId) || !/^[wcbk]$/.test(pm))) return bad('pf');
  if (!/^assets\/[a-z0-9_\-\/]+\.jpe?g$/i.test(th) || th.includes('..')) return bad('th');
  if (!(ar > 0.1 && ar < 10) || !(W >= 4 && W <= 96) || !(H >= 4 && H <= 96) || !(fin in DEPTH)) return bad('size');
  const img = await ctx.env.ASSETS.fetch(new URL('/' + th, ctx.request.url));
  if (!img.ok) return bad('no such picture', 404);
  const art = new Uint8Array(await img.arrayBuffer());

  // the same numbers as dims() on /wall, in inches, then metres
  const L = Math.max(W, H), Lm = L * IN, framed = (fin === 'giclee' || fin === 'canvas') && frame in FRAME;
  const fw = framed ? Math.min(0.06, Math.max(0.025, 0.02 + Lm * 0.022)) : 0;
  const fd = framed ? (fin === 'canvas' ? (DEPTH.canvas + 0.25) * IN : 0.035 + Lm * 0.01) : DEPTH[fin] * IN;
  const m = framed ? (fin === 'canvas' ? 0.3 * IN : mat ? Math.min(0.11, Math.max(0.05, Lm * 0.07)) : 0) : 0;
  const frameBars = (Wm, Hm, d) => {
    const [c, r, me] = FRAME[frame];
    looks += material('Frame', HEX(c), r, me);
    meshes += boxMesh('FrameTop', 'Frame', -Wm - fw, Hm, 0, Wm + fw, Hm + fw, d) + boxMesh('FrameBottom', 'Frame', -Wm - fw, -Hm - fw, 0, Wm + fw, -Hm, d)
      + boxMesh('FrameLeft', 'Frame', -Wm - fw, -Hm, 0, -Wm, Hm, d) + boxMesh('FrameRight', 'Frame', Wm, -Hm, 0, Wm + fw, Hm, d);
  };
  const w = W * IN, h = H * IN, hw = w / 2, hh = h / 2;
  const s = Math.min(w / ar, h), aw = s * ar / 2, ah = s / 2;          // the picture, whole, centred on the sheet
  let looks = material('Sheet', [255, 255, 255], 0.85, 0), meshes = '', front;
  if (fin === 'canvas') {
    const cd = DEPTH.canvas * IN;
    looks += material('Edge', [237, 235, 230], 0.95, 0);
    meshes += boxMesh('Canvas', 'Edge', -hw, -hh, 0, hw, hh, cd); front = cd;
    if (framed) { looks += material('Gap', [12, 12, 12], 0.9, 0); meshes += boxMesh('Tray', 'Gap', -hw - m, -hh - m, 0, hw + m, hh + m, 0.004); frameBars(hw + m, hh + m, fd); }
  } else if (fin === 'wood') {
    looks += material('Edge', [184, 148, 106], 0.8, 0);
    meshes += boxMesh('Panel', 'Edge', -hw, -hh, 0, hw, hh, fd); front = fd;
  } else if (fin === 'metal' || fin === 'acrylic') {
    const ac = fin === 'acrylic', t = (ac ? 0.25 : 0.045) * IN, hang = fd - t;
    looks += material('Hanger', [17, 17, 17], 0.7, 0) + material('Edge', ac ? [220, 230, 232] : [201, 205, 208], ac ? 0.05 : 0.35, ac ? 0 : 0.6);
    meshes += boxMesh('Hanger', 'Hanger', -hw * 0.7, -hh * 0.7, 0, hw * 0.7, hh * 0.7, hang) + boxMesh('Plate', 'Edge', -hw, -hh, hang, hw, hh, fd); front = fd;
  } else if (!framed) {
    meshes += boxMesh('Paper', 'Sheet', -hw, -hh, 0, hw, hh, fd); front = fd;
  } else {
    const Wm = hw + m, Hm = hh + m;
    looks += material('Backing', [140, 130, 116], 1, 0) + (m ? material('Mat', [246, 244, 238], 0.95, 0) : '');
    frameBars(Wm, Hm, fd);
    meshes += boxMesh('Backing', 'Backing', -Wm, -Hm, 0, Wm, Hm, 0.004);
    const zArt = fd - 0.014;
    if (m) meshes += boxMesh('Mat', 'Mat', -Wm, -Hm, zArt - 0.003, Wm, Hm, zArt);
    meshes += boxMesh('Paper', 'Sheet', -hw, -hh, zArt, hw, hh, zArt + 0.001); front = zArt + 0.001;
  }
  let extra = [];
  const pfr = pfId ? (await framesJson(ctx))[pfId] : null;
  if (pfId && !pfr) return bad('no such frame', 404);
  if (pfr) {
    const got = await printedFace(ctx, pfr, { mat: pm, float: pfl }, art, ar, hw, hh, front + 0.0004);
    looks += got.looks; meshes += got.meshes; extra = got.files;
  } else {
  const z = f6(front + 0.0004);
  looks += `        def Material "Art"
        {
            token outputs:surface.connect = </Print/Looks/Art/S.outputs:surface>
            def Shader "S"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor.connect = </Print/Looks/Art/T.outputs:rgb>
                float inputs:roughness = ${fin === 'acrylic' ? 0.06 : fin === 'metal' ? 0.28 : 0.85}
                float inputs:metallic = 0
                token outputs:surface
            }
            def Shader "R"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 outputs:result
            }
            def Shader "T"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @art.jpg@
                float2 inputs:st.connect = </Print/Looks/Art/R.outputs:result>
                token inputs:sourceColorSpace = "sRGB"
                token inputs:wrapS = "clamp"
                token inputs:wrapT = "clamp"
                float3 outputs:rgb
            }
        }
`;
  meshes += `    def Mesh "Picture" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        float3[] extent = [(${f6(-aw)}, ${f6(-ah)}, ${z}), (${f6(aw)}, ${f6(ah)}, ${z})]
        int[] faceVertexCounts = [4]
        int[] faceVertexIndices = [0, 1, 2, 3]
        point3f[] points = [(${f6(-aw)}, ${f6(-ah)}, ${z}), (${f6(aw)}, ${f6(-ah)}, ${z}), (${f6(aw)}, ${f6(ah)}, ${z}), (${f6(-aw)}, ${f6(ah)}, ${z})]
        texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1)] (
            interpolation = "vertex"
        )
        uniform token subdivisionScheme = "none"
        rel material:binding = </Print/Looks/Art>
    }
`;
  }
  // the colours above are sRGB numbers; UsdPreviewSurface wants linear, hence the 2.2 in material()
  const usda = `#usda 1.0
(
    defaultPrim = "Print"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "Print" (
    kind = "component"
)
{
    token preliminary:anchoring:type = "plane"
    token preliminary:planeAnchoring:alignment = "vertical"

    def Scope "Looks"
    {
${looks}    }

${meshes}}
`;
  return usdz(zip([{ name: 'print.usda', data: new TextEncoder().encode(usda) }, { name: 'art.jpg', data: art }, ...extra]), 3600);
}

export async function onRequestGet(ctx) {
  const url = new URL(ctx.request.url), path = url.pathname.replace(/^\/api\/ar\//, '');
  try {
    let m = path.match(/^s\/([A-Z]{1,3}\d{2,4})-(\d{1,3})\.usdz$/);
    if (m) { const h = +m[2]; if (h < 4 || h > 120) return bad('height'); return await sculpture(ctx, m[1], h); }
    if (path === 'print.usdz') return await print(ctx, url.searchParams);
    return bad('not found', 404);
  } catch (e) {
    return bad('could not build it', 500);
  }
}
