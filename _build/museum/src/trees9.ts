/* TREES, round 9 (2026-12-23). The kit is built by blender/build_tree_kit_r9.py into assets/museum/trees9: three different
   trees a species, each a bark mesh and a list of leafy twigs in random order.

   What this file does with them:
   . a twig is a flat card with 20 to 60 real leaves on it. It keeps its own size whatever the tree's size, turns its face
     to you, folds away when it would be seen edge on, and is lit by a normal bent out of its clump, so a bough shades as
     one rounded thing and never as cardboard.
   . leaves let the sun through: a crown between you and the sun glows yellow green.
   . distance: the first n twigs of the list are a fair thinning of the whole tree. Far trees draw fewer, larger twigs,
     and each twig shrinks away by itself, so there is no swap to see.
   . shadows come from one caster per tree form that the picture never draws, so they do not change as you walk.
   . the cut out keeps the same amount of leaf in every mip, so far trees neither thin nor clot. */
import * as T from 'three';
import { markShared } from './kit';

export type Tree9 = { x: number; y: number; z: number; h: number; r: number; seed: number; leaf: number; bare: boolean; kind: string };
type Form = { H: number; R: number; cb: number; r: number; n: number; thin: [number, number][]; ni: number; bark: T.BufferGeometry; leaf: T.BufferGeometry; twig: () => T.BufferGeometry };
export type Planting = { scene: T.Scene; dynamic: Set<T.Object3D>; high: boolean; ticks: ((t: number, dt: number) => void)[]; visitor: T.Vector3; reduced: boolean };

const ROOT = 'assets/museum/trees9/', CUT = 0.45, WIND = { value: 0 }, EYE = { value: new T.Vector3(0, 1.6, 0) };
const EXPORT = typeof location !== 'undefined' && /[?&]export/.test(location.search);
const hash = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- loading ---------- */
const forms = new Map<string, Promise<Form[]>>(), pics = new Map<string, Promise<T.Texture>>();
function once<K, V>(m: Map<K, Promise<V>>, k: K, f: () => Promise<V>) { let p = m.get(k); if (!p) { p = f(); m.set(k, p); p.catch(() => m.delete(k)); } return p; }

function loadForms(sp: string) {
  return once(forms, sp, async () => {
    const res = await fetch(`${ROOT}${sp}.bin`); if (!res.ok) throw new Error('tree ' + sp + ' ' + res.status);
    const buf = await res.arrayBuffer(), dv = new DataView(buf), jl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))), o = 8 + jl;
    return (head.trees as Record<string, number>[]).map((t) => {
      const bark = new T.BufferGeometry(), at = (a: ArrayLike<number> & ArrayBufferView, n: number, norm = false) => new T.BufferAttribute(a as unknown as T.TypedArray, n, norm);
      bark.setAttribute('position', at(new Float32Array(buf, o + t.pos, t.nv * 3), 3)); bark.setAttribute('normal', at(new Int8Array(buf, o + t.nor, t.nv * 4), 4, true)); bark.setAttribute('uv', at(new Float32Array(buf, o + t.uv, t.nv * 2), 2));
      bark.setIndex(at(t.wide ? new Uint32Array(buf, o + t.idx, t.ni) : new Uint16Array(buf, o + t.idx, t.ni), 1));
      /* round 10: the trunk opens into its roots, in ridges, over the last half metre */
      if (sp !== 'palm') { const P = bark.attributes.position.array as Float32Array, Q = bark.attributes.normal.array as Int8Array, ph = t.H * 7; for (let i = 0; i < t.nv; i++) { const y = P[i * 3 + 1], x = P[i * 3], z = P[i * 3 + 2], l = Math.hypot(x, z); if (y > 0.9 || l > t.r * 2.6) continue; const an = Math.atan2(z, x), ridge = 0.5 + 0.5 * Math.sin(an * 5 + ph) * Math.cos(an * 2 - ph), f = Math.exp(-Math.max(0, y) / 0.16) * (0.22 + 0.85 * ridge * ridge); P[i * 3] = x * (1 + f); P[i * 3 + 2] = z * (1 + f); Q[i * 4 + 1] = Math.min(127, Q[i * 4 + 1] + f * 90); } }
      const n = t.n, foot = new Float32Array(buf, o + t.foot, n * 4), al = new Int8Array(buf, o + t.al, n * 4), ac = new Int8Array(buf, o + t.ac, n * 4), tn = new Int8Array(buf, o + t.tn, n * 4), tag = new Uint8Array(buf, o + t.tag, n * 4);
      /* each card is trimmed to the leaves on it: the empty part of a card costs as much to draw as the leaves do */
      const build = (crop?: number[][]) => {
      const pos = new Float32Array(n * 12), nor = new Int8Array(n * 16), uv = new Float32Array(n * 8), aAl = new Int8Array(n * 16), aAc = new Int8Array(n * 16), aE = new Float32Array(n * 16), idx = new Uint32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const s = foot[i * 4 + 3], c = crop?.[tag[i * 4 + 1]] ?? [-0.5, 0.5, -0.5, 0.5, 0, 1], tx = tag[i * 4 + 1] % 2, ty = tag[i * 4 + 1] >> 1;
        for (let k = 0; k < 4; k++) {
          const j = i * 4 + k, ex = c[[0, 1, 3, 2][k]], ey = k > 1 ? c[5] : c[4];
          for (let a = 0; a < 3; a++) { pos[j * 3 + a] = foot[i * 4 + a] + s * (al[i * 4 + a] * ey + ac[i * 4 + a] * ex) / 127; aAl[j * 4 + a] = al[i * 4 + a]; aAc[j * 4 + a] = ac[i * 4 + a]; nor[j * 4 + a] = tn[i * 4 + a]; }
          aAl[j * 4 + 3] = tn[i * 4 + 3]; aAc[j * 4 + 3] = tag[i * 4] >> 1;   // light reaching the twig, and its place between dark green and yellow green
          aE[j * 4] = ex; aE[j * 4 + 1] = ey; aE[j * 4 + 2] = (i + 0.5) / n; aE[j * 4 + 3] = s; uv[j * 2] = (tx + ex + 0.5) * 0.5; uv[j * 2 + 1] = (ty + 1 - ey) * 0.5;
        }
        idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
      }
      const leaf = new T.BufferGeometry(); leaf.setAttribute('position', at(pos, 3)); leaf.setAttribute('normal', at(nor, 4, true)); leaf.setAttribute('uv', at(uv, 2)); leaf.setAttribute('aAl', at(aAl, 4, true)); leaf.setAttribute('aAc', at(aAc, 4, true)); leaf.setAttribute('aE', at(aE, 4)); leaf.setIndex(at(idx, 1));
      return leaf; };
      return { H: t.H, R: t.R, cb: t.cb, r: t.r, n, ni: t.ni, thin: t.thin as unknown as [number, number][], bark, leaf: build(head.crop as number[][]), twig: build };
    });
  });
}
const loadImage = (url: string) => new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('no ' + url)); im.src = url; });

/* colour on top, cut out below; mips are averaged by leaf only, and each mip's cut is rescaled to hold the leaf area of the first */
export function leafTexture(url: string, high: boolean) {
  return once(pics, url + high, async () => {
    const im = await loadImage(url), W = im.width, c = document.createElement('canvas'); c.width = W; c.height = im.height;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, W, im.height).data;
    let d = new Uint8Array(W * W * 4), w = W; const N = W * W;
    for (let i = 0; i < N; i++) { d[i * 4] = px[i * 4]; d[i * 4 + 1] = px[i * 4 + 1]; d[i * 4 + 2] = px[i * 4 + 2]; d[i * 4 + 3] = px[(i + N) * 4]; }
    if (EXPORT) { const id = g.createImageData(W, W); id.data.set(d); c.height = W; g.putImageData(id, 0, 0); const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; return markShared(t); }
    let cov = 0; for (let i = 0; i < N; i++) if (d[i * 4 + 3] > CUT * 255) cov++; cov /= N;
    const raw: Uint8Array[] = [d]; const mips: { data: Uint8Array; width: number; height: number }[] = [{ data: d, width: w, height: w }];
    while (w > 1) {
      const h = w >> 1, e = new Uint8Array(h * h * 4), s = raw[raw.length - 1];
      for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { let r = 0, gg = 0, b = 0, a = 0, k = 0; for (let q = 0; q < 4; q++) { const j = ((y * 2 + (q >> 1)) * w + x * 2 + (q & 1)) * 4, v = s[j + 3] + 1; r += s[j] * v; gg += s[j + 1] * v; b += s[j + 2] * v; a += s[j + 3]; k += v; } const i = (y * h + x) * 4; e[i] = r / k; e[i + 1] = gg / k; e[i + 2] = b / k; e[i + 3] = a / 4; }
      if (h > 16) crisp(e, h);
      raw.push(e); const hist = new Uint32Array(256); for (let i = 0; i < h * h; i++) hist[e[i * 4 + 3]]++;
      let t = 255, n = 0; while (t > 1 && n + hist[t] < cov * h * h) n += hist[t--];
      const k = Math.min(6, (CUT * 255) / Math.max(1, t)), out = Uint8Array.from(e); for (let i = 0; i < h * h; i++) out[i * 4 + 3] = Math.min(255, e[i * 4 + 3] * k);
      mips.push({ data: out, width: h, height: h }); w = h;
    }
    if (!high) mips.shift();
    const t = new T.DataTexture(mips[0].data, mips[0].width, mips[0].height); t.mipmaps = mips as unknown as T.DataTexture['mipmaps']; t.generateMipmaps = false; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
    return markShared(t);
  });
}
/* averaging washes the light and shade between leaves out of the small mips; put a little back against each spot's own surroundings */
function crisp(e: Uint8Array, h: number) {
  const s = Uint8Array.from(e);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < h - 1; x++) { const i = (y * h + x) * 4; for (let c = 0; c < 4; c++) { const m = (s[i - 4 + c] + s[i + 4 + c] + s[i - h * 4 + c] + s[i + h * 4 + c]) / 4; e[i + c] = Math.max(0, Math.min(255, s[i + c] + (s[i + c] - m) * (c === 3 ? 0.9 : 0.7))); } }
}
function barkTexture(url: string, srgb: boolean) {
  return once(pics, url, async () => { const t = new T.Texture(await loadImage(url)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return markShared(t); });
}

/* ---------- the shaders ---------- */
/* trunk, bough and twig bend by the same amount at the same height, so a leaf never leaves its wood */
const SWAY = `uniform float uWind;
vec3 sway(vec3 p, vec3 at) { float h = max(p.y - 1.5, 0.), a = at.x * .37 + at.z * .21; return vec3(sin(uWind * 1.1 + a + h * .22) * .0009 * h * h * .55, 0., cos(uWind * .9 + a * 1.3 + h * .2) * .0007 * h * h * .55); }
`;
const TWIG = SWAY + `uniform vec3 uEye;attribute vec4 aAl,aAc,aE;varying vec2 vTw;
vec3 twig(vec3 p) {
  mat4 im = modelMatrix * instanceMatrix; float sc = max(length(im[1].xyz), .01), dist = distance(im[3].xyz + vec3(0., sc * 6., 0.), uEye);
  vec3 foot = p - (aAl.xyz * aE.y + aAc.xyz * aE.x) * aE.w;
#ifdef HEDGE
  dist = distance(foot, uEye) * 1.6;
#endif
#ifdef TWIG_CAST
  float kd = TWIG_CAST;
#else
  float kd = max(pow(min(1., 18. / max(dist, 1.)), 1.15), .06);
#endif
  float ks = clamp(pow(sc, .4), .3, 1.), keep = kd * ks * .8, on = clamp((keep * 1.16 - aE.z) / (.16 * keep), 0., 1.);
  float size = aE.w * clamp(sc / sqrt(ks), .32, mix(1.12, 1.5, smoothstep(9., 26., dist))) * pow(kd, -.43) * on / sc;
  vec3 al = aAl.xyz, ac = aAc.xyz; float w = 1.;
#ifndef TWIG_CAST
  vec3 wn = normalize(mat3(im) * cross(ac, al)), to = normalize(uEye - (im * vec4(foot + al * size * .5, 1.)).xyz); float f = dot(wn, to);
  w = (f < 0. ? -1. : 1.) * smoothstep(.02, .26, abs(f));   // edge on it folds away; past that it shows its other face
#endif
  float ph = aE.z * 91. + im[3].x; al += aE.y * vec3(sin(uWind * 2.3 + ph), sin(uWind * 3.1 + ph * 1.7) * .8, cos(uWind * 2.7 + ph)) * .035;
  return foot + sway(foot * sc, im[3].xyz) / sc + (al * aE.y + ac * aE.x * w) * size;
}
`;
const LIT = `
varying vec2 vTw;uniform vec3 uRef;uniform float uThin;
void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  IncidentLight L = directLight; L.color *= .45 + .55 * vTw.x;
  RE_Direct_Physical( L, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  /* a leaf is thin: the sun behind it comes through, warmer and greener than it went in, most of all looking up at the sun */
  float back = saturate(.35 - .65 * dot(geometryNormal, L.direction)), at = pow(saturate(dot(-geometryViewDir, L.direction)), 5.);
  reflectedLight.directDiffuse += L.color * material.diffuseColor * THRU * (back * .34 + at * .55) * uThin * RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf
`;
const REF = { value: new T.Color(0x3f6b3e) };
function leafMaterial(map: T.Texture, thin: number, own: boolean, petal = false) {
  const m = new T.MeshStandardMaterial({ map, alphaTest: CUT, side: T.DoubleSide, roughness: 0.62, metalness: 0 }); m.envMapIntensity = 0.75;
  if (EXPORT) return m;
  const u = { value: thin };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = WIND; sh.uniforms.uEye = EYE; sh.uniforms.uRef = REF; sh.uniforms.uThin = u;
    sh.vertexShader = TWIG + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = twig(position); vTw = vec2(aAl.w, aAc.w);').replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 { mat4 sm = directionalShadowMatrix[0]; vDirectionalShadowCoord[0].z -= length(vec3(sm[0][2], sm[1][2], sm[2][2])) * SOFT; }   // a twig never shades itself: the shadow it takes is from what stands this far nearer the sun
#endif`).replace('#include <common>', '#include <common>\n#define SOFT ' + (thin === 0.6 ? '.12' : '.45'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + LIT)
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D( map, vMapUv, -.5 );')   // the frame settles over eight jittered pictures, so it can carry a finer mip
      .replace('#include <color_fragment>', `{ float hu = vTw.y; diffuseColor.rgb *= mix(SHADE * .6 + .55, 1.1, vTw.x) * mix(HUE_A, HUE_B, hu);
#ifdef USE_INSTANCING_COLOR
        vec3 vc = vColor.rgb, k = vec3(.2126, .7152, .0722); float lum = dot(diffuseColor.rgb, k), tl = max(dot(vc, k), .01), rl = dot(uRef, k);
        vec3 other = mix(vec3(tl), vc, .82) * lum / tl, near = diffuseColor.rgb * clamp(mix(vec3(1.), (vc / tl) / (uRef / rl), .3), .8, 1.25) * clamp(pow(tl / rl, .35), .82, 1.18);
        diffuseColor.rgb = mix(other, near, clamp((vc.g - max(vc.r, vc.b)) / max(vc.g, .02) * 4., 0., 1.));
#endif
      }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= mix(SHADE, 1.05, vTw.x); reflectedLight.indirectSpecular *= vTw.x * vTw.x * .8;');
    sh.fragmentShader = (petal ? '#define THRU vec3(1.5, 1.3, 1.36)\n#define SHADE .85\n' : '#define THRU vec3(1.1, 1.15, .55)\n#define SHADE .3\n') + (own ? '#define HUE_A vec3(.95, .96, 1.)\n#define HUE_B vec3(1.04, 1.02, .98)\n' : '#define HUE_A vec3(.86, .95, 1.)\n#define HUE_B vec3(1.14, 1.05, .9)\n') + sh.fragmentShader;
    if (own) sh.fragmentShader = sh.fragmentShader.replace('#ifdef USE_INSTANCING_COLOR', '#if 0');
  };
  m.customProgramCacheKey = () => 'twig9' + (own ? 'o' : '') + (petal ? 'p' : '');
  return m;
}
function barkMaterial(map: T.Texture, normalMap: T.Texture) {
  const m = new T.MeshStandardMaterial({ map, normalMap, roughness: 0.93, metalness: 0 }); m.normalScale.set(1.3, 1.3); m.envMapIntensity = 0.7;
  if (EXPORT) return m;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = SWAY + 'varying vec3 vBk;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 im = modelMatrix * instanceMatrix; float sc = max(length(im[1].xyz), .01); vBk = vec3(position.y * sc, im[3].xz); transformed += sway(position * sc, im[3].xyz) / sc; }`);
    /* the foot is damp and dirty, the wood inside the crown stands in its shade */
    sh.fragmentShader = 'varying vec3 vBk;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.5, 1., smoothstep(-.02, .55, vBk.x)) * mix(vec3(1.), vec3(.86, .92, .78), smoothstep(1.6, .1, vBk.x) * .7) * (.92 + .16 * fract(sin(dot(vBk.yz, vec2(12.9, 78.2))) * 4375.5));');
  };
  m.customProgramCacheKey = () => 'bark9';
  return m;
}
function castMaterial(map: T.Texture | null) {
  const m = new T.MeshDepthMaterial(map ? { map, alphaTest: CUT, side: T.DoubleSide } : {});
  if (map) { m.defines = { TWIG_CAST: '.3' }; m.onBeforeCompile = (sh) => { sh.uniforms.uWind = WIND; sh.uniforms.uEye = EYE; sh.vertexShader = TWIG + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = twig(position); vTw = vec2(0.);'); }; m.customProgramCacheKey = () => 'cast9'; }
  return m;
}

/* the same triangles, fewer of them: a geometry that shares every buffer and only draws the start of the list */
function part(g: T.BufferGeometry, count: number) { const o = new T.BufferGeometry(); for (const k of Object.keys(g.attributes)) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setDrawRange(0, count); return o; }
const NEAR = [0, 24, 58], keepAt = (d: number) => Math.max(Math.pow(Math.min(1, 18 / Math.max(d, 1)), 1.15), 0.06);

/* a coat of twigs over a hedge or a shrub, in the room's own space (planting9.ts lays them out) */
export type Card = { foot: number[]; al: number[]; ac: number[]; nor: number[]; size: number; light: number; hue: number; col: T.Color };
export function twigMesh(cards: Card[], map: T.Texture, high: boolean) {
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(hash(i, 3, 9) * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  const n = cards.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), aAl = new Float32Array(n * 16), aAc = new Float32Array(n * 16), aE = new Float32Array(n * 16), idx = new Uint32Array(n * 6);
  cards.forEach((c, i) => {
    const t = Math.floor(hash(i, 5, 1) * 4), tx = t % 2, ty = t >> 1;
    for (let k = 0; k < 4; k++) { const j = i * 4 + k, ex = k === 1 || k === 2 ? 0.5 : -0.5, ey = k > 1 ? 1 : 0; for (let a = 0; a < 3; a++) pos[j * 3 + a] = c.foot[a] + c.size * (c.al[a] * ey + c.ac[a] * ex); nor.set(c.nor, j * 3); aAl.set([...c.al, c.light], j * 4); aAc.set([...c.ac, c.hue], j * 4); aE.set([ex, ey, (i + 0.5) / n, c.size], j * 4); uv.set([(tx + ex + 0.5) * 0.5, (ty + 1 - ey) * 0.5], j * 2); }
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aAl', new T.BufferAttribute(aAl, 4)); g.setAttribute('aAc', new T.BufferAttribute(aAc, 4)); g.setAttribute('aE', new T.BufferAttribute(aE, 4)); g.setIndex(new T.BufferAttribute(idx, 1));
  const m = leafMaterial(map, 0.6, false), key = m.customProgramCacheKey(); m.defines = { ...m.defines, HEDGE: '' }; m.customProgramCacheKey = () => key + 'h';
  const im = new T.InstancedMesh(g, m, 1); im.setMatrixAt(0, new T.Matrix4()); im.setColorAt(0, cards[0].col); im.frustumCulled = false; im.receiveShadow = high; im.castShadow = false; im.userData.leaf = im.userData.noVel = im.userData.keepShadow = true; return im;
}

/* ---------- planting ---------- */
export async function plantTrees(k: Planting, sp: string, jobs: Tree9[], alive: () => boolean) {
  if (typeof window === 'undefined') return null;   // the room checks run in node, with nothing to draw on
  const F = await loadForms(sp);   // first, and alone: the room is still asking for trees when this is called
  const bareAll = sp !== 'pine' && sp !== 'palm' && jobs.every((j) => j.bare), bareAny = sp !== 'pine' && sp !== 'palm' && jobs.some((j) => j.bare);
  const [leafT, twigT, bc, bn] = await Promise.all([bareAll ? null : leafTexture(`${ROOT}${sp}_leaf.webp`, k.high), bareAny ? leafTexture(`${ROOT}twigs_leaf.webp`, k.high) : null, barkTexture(`${ROOT}${sp}_bark.webp`, true), barkTexture(`${ROOT}${sp}_barkn.webp`, false)]);
  if (!alive()) return null;
  const own = sp === 'cherry' || sp === 'palm', bark = barkMaterial(bc, bn), leafM = leafT && leafMaterial(leafT, sp === 'pine' ? 0.25 : 1, own, sp === 'cherry'), twigM = twigT && leafMaterial(twigT, 0, true);
  type G = { at: T.Matrix4[]; pos: T.Vector3[]; rad: number[]; tint: T.Color[]; lod: T.InstancedMesh[][]; was: string };
  const groups: G[] = [], c = new T.Color(), feet: { x: number; y: number; z: number; r: number; bare: boolean }[] = [];
  const max = F.map((f) => f.n);
  for (let v = 0; v < F.length; v++) for (const bare of [false, true]) {
    const f = F[v], mine = jobs.filter((j) => (sp !== 'pine' && sp !== 'palm' && j.bare) === bare && Math.floor(hash(j.x, j.z, j.seed) * 997) % F.length === v);
    if (!mine.length) continue;
    const g: G = { at: [], pos: [], rad: [], tint: [], lod: [], was: '' }, up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), q2 = new T.Quaternion();
    for (const j of mine) {
      const a = hash(j.x, j.seed, j.z + 3), b = hash(j.z, j.x, j.seed + 7), e = hash(j.seed, j.z, j.x + 11);
      const target = (sp === 'palm' ? j.h + j.r * 0.4 : j.h + j.r * 1.3) * (0.94 + 0.12 * b), sy = target / f.H, sx = Math.min(1.3 * sy, Math.max(0.78 * sy, (1.22 * j.r) / f.R));
      q.setFromAxisAngle(up, a * Math.PI * 2); q2.setFromAxisAngle(new T.Vector3(Math.cos(e * 6.28), 0, Math.sin(e * 6.28)), b * 0.045);
      g.at.push(new T.Matrix4().compose(new T.Vector3(j.x, j.y, j.z), q2.multiply(q), new T.Vector3(sx, sy, sx))); g.pos.push(new T.Vector3(j.x, j.y, j.z)); g.rad.push(Math.max(f.R * sx * 1.3, target * 0.3));
      const w = 0.93 + 0.14 * a; g.tint.push(c.set(j.leaf).clone().multiply(new T.Color(w * (0.97 + 0.08 * e), w, w * (1.03 - 0.08 * e)))); feet.push({ x: j.x, y: j.y, z: j.z, r: f.r * sx, bare });
    }
    const leafG = bare ? f.twig() : f.leaf, mat = bare ? twigM! : leafM!, n = mine.length;
    const put = (geo: T.BufferGeometry, m: T.Material, leafy: boolean) => { const im = new T.InstancedMesh(geo, m, n); im.frustumCulled = false; im.receiveShadow = k.high; im.castShadow = false; im.userData.leaf = leafy; im.userData.noVel = true; if (leafy && !own && !bare) im.setColorAt(0, c.set(0xffffff)); k.scene.add(im); k.dynamic.add(im); return im; };
    /* a small tree keeps its leaves the size of leaves, so it needs fewer twigs: what the largest here can use */
    const sc = Math.max(...g.at.map((m) => Math.hypot(m.elements[4], m.elements[5], m.elements[6]))), ks = Math.min(1, Math.max(0.3, Math.pow(sc, 0.4)));
    const twigs = (d: number) => Math.min(max[v], Math.ceil(max[v] * keepAt(d) * ks * 0.93)) * 6, span = EXPORT ? [0] : k.high ? NEAR : [16, 46];
    span.forEach((d, i) => g.lod.push([put(part(f.bark, i === 0 && k.high ? f.ni : Math.min(...f.thin.filter((t) => t[0] === (i > 1 || !k.high ? 0.06 : 0.03)).map((t) => t[1]))), bark, false), put(part(leafG, EXPORT ? max[v] * 6 : twigs(Math.max(0, d - 4))), mat, true)]));
    if (k.high) for (const [, im] of g.lod.slice(1)) im.userData.noAO = true;   // past 24 metres the soft shading between leaves is already in the leaves
    if (k.high && !EXPORT) {
      /* the shadow: every tree near enough to matter, drawn into the sun's map only */
      const cast = g.at.filter((_, i) => Math.hypot(g.pos[i].x, g.pos[i].z + 20) < 95);
      if (cast.length) for (const [geo, m, dm] of [[part(leafG, Math.min(max[v], Math.ceil(max[v] * 0.3 * ks * 0.93)) * 6), mat, castMaterial(mat.map)], [part(f.bark, f.thin[1][1]), bark, castMaterial(null)]] as const) {
        const im = new T.InstancedMesh(geo, m, cast.length); cast.forEach((a, i) => im.setMatrixAt(i, a)); im.computeBoundingSphere(); im.frustumCulled = false; im.castShadow = true; im.receiveShadow = false; im.userData.leaf = true; im.userData.noVel = im.userData.noAO = im.userData.keepShadow = true; im.customDepthMaterial = dm;
        const N = cast.length; im.count = 0; im.onBeforeRender = () => { im.count = 0; }; im.onBeforeShadow = () => { im.count = N; }; im.onAfterShadow = () => { im.count = 0; };
        k.scene.add(im); k.dynamic.add(im);
      }
    }
    groups.push(g);
  }
  /* near, middle, far, and behind you: sorted before each picture, sent to the card only when the list changes */
  const eye = new T.Vector3(), dir = new T.Vector3(); let born = -1;
  const sort = (cam: T.PerspectiveCamera | null) => {
    let half = 9; EYE.value.copy(eye);
    if (cam && born > 0 && performance.now() - born > 5000) { cam.getWorldDirection(dir); if (Math.abs(dir.y) < 0.62) { half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect) / Math.max(0.5, Math.sqrt(1 - dir.y * dir.y) - Math.abs(dir.y) * 0.5)) + 0.16; } const l = Math.hypot(dir.x, dir.z) || 1; dir.x /= l; dir.z /= l; }
    for (const g of groups) {
      const sets: number[][] = g.lod.map(() => []);
      for (let i = 0; i < g.at.length; i++) {
        const p = g.pos[i], dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz), seen = d * (k.scene.userData.treesFar ?? 1);
        if (half < 1.5 && d > g.rad[i] * 1.5) { const an = Math.acos(Math.min(1, Math.max(-1, (dx * dir.x + dz * dir.z) / d))); if (an > half + Math.asin(Math.min(1, (g.rad[i] * 1.3) / d))) continue; }
        sets[g.lod.length === 3 ? (seen < NEAR[1] ? 0 : seen < NEAR[2] ? 1 : 2) : g.lod.length === 2 && seen > 46 ? 1 : 0].push(i);
      }
      const now = sets.map((s) => s.join()).join('|'); if (now === g.was) continue; g.was = now;
      sets.forEach((s, l) => { for (const im of g.lod[l]) { s.forEach((i, n) => { im.setMatrixAt(n, g.at[i]); if (im.instanceColor) im.setColorAt(n, g.tint[i]); }); im.count = s.length; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } });
    }
  };
  eye.copy(k.visitor); sort(null);
  if (!EXPORT) {
    const prev = k.scene.onBeforeRender;
    k.scene.onBeforeRender = function (this: T.Scene, ...a: Parameters<typeof prev>) {
      prev.apply(this, a); const cam = a[2] as T.PerspectiveCamera; if (!cam.isPerspectiveCamera || cam.fov === 90 && cam.aspect === 1) return;
      const main = (window as unknown as { __museum?: { camera?: T.Camera } }).__museum?.camera; if (main && main !== cam) return;
      if (born < 0) born = performance.now(); eye.setFromMatrixPosition(cam.matrixWorld); sort(cam);
    };
    if (!k.reduced) k.ticks.push((t) => { WIND.value = t; });
  }
  return feet;
}
