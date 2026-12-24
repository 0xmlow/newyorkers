/* wear.ts: how a surface sits in a room (round 9, 2026-12-23). What made the rooms look generated was mostly evenness: one roughness and
   one colour across a whole wall, box edges as sharp as a drawing, the same wood at two sizes side by side, lamps that burned a round hole
   into the nearest plaster, and corners as bright as the middle of the floor. All of it is shared, so all of it is fixed here:

     wear()        one shader patch for every surface the kit makes: tone of a scan held to its own mean, slow drift of colour and polish,
                   grime at the foot of walls, corners that darken, reflections taken from where the point stands instead of the start,
                   and instanced copies measured in metres like everything else
     bevelBox()    a box with its edges eased a few millimetres, so an edge catches the light as real joinery does
     projectMetre() texture coordinates in metres: per face (no smears on curves), round a column by its girth, along the grain of a board
     tameLamps()   warm lamps held to 2700 to 3200 K as a camera set for the room sees them
     the lamp falloff itself: a fixture has a size, so light stops climbing as you near it */
import * as T from 'three';
import { mulberry } from './textures';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const WEAR_ON = Q.get('wear') !== '0';

/* three works out the whole of a lamp's light at every pixel even where the lamp cannot reach. A lamp that adds nothing is now passed over,
   which pays for everything else in this file. */
if (WEAR_ON) { const C = T.ShaderChunk as unknown as Record<string, string>; C.lights_fragment_begin = C.lights_fragment_begin.replace(/RE_Direct\( directLight, geometry/g, 'if ( directLight.visible ) RE_Direct( directLight, geometry'); }
/* ---------- a lamp has a size ---------- */
/* three treats a lamp as a point, so a wall thirty centimetres away gets a hundred times the light of the floor. Real fixtures are shades,
   globes and tubes. The size follows the reach the room gave the lamp: a desk lamp stays small, a ceiling fitting is about a metre. */
if (WEAR_ON) {
  const C = T.ShaderChunk as unknown as Record<string, string>, was = 'float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );';
  if (C.lights_pars_begin.includes(was)) C.lights_pars_begin = C.lights_pars_begin.replace(was, 'float lampR2 = cutoffDistance > 0.0 ? clamp( cutoffDistance * cutoffDistance * 0.008, 0.08, 1.2 ) : 1.2;\n\tfloat distanceFalloff = 1.08 * pow( lightDistance * lightDistance + lampR2, -0.5 * decayExponent );');
}

/* ---------- roads (round 9, second pass) ---------- */
/* A New York street is dry, grey and patched, with damp in the gutter and a few puddles; every street was one even wet mirror. Worked out from where
   the point lies in the world, and how far it is from the kerb (aRoad: the point on the road's own plan and half its size, set by kit.batch).
   The same sum runs in the surface pass, so the screen reflections agree. Returns roughness, how much of the dry colour is left, and the puddle. */
export const ROAD_GLSL = `varying vec4 vRoad;uniform float uWet;
float rHash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 roadAt(vec2 w){vec4 A=texture2D(tGrain,w/62.),B=texture2D(tGrain,w/14.3+.37),C=texture2D(tGrain,w/2.7);
float has=step(.5,vRoad.z),wide=step(vRoad.z,vRoad.w),side=mix(99.,mix(vRoad.w-abs(vRoad.y),vRoad.z-abs(vRoad.x),wide),has),al=mix(w.y,mix(vRoad.x,vRoad.y,wide),has);
float n=A.b*.68+B.b*.32,gut=1.-smoothstep(.1,1.7,side);
float damp=smoothstep(.60,.72,n+gut*.17+uWet*.34+(C.b-.5)*.1),pud=smoothstep(.735,.752,n+gut*.10+uWet*.13+(C.b-.5)*.03);
/* cut and filled squares, tar poured along cracks, oil where cars stand */
vec2 cell=vec2(al/12.,mix(w.x,side,has)/3.6),ci=floor(cell),cf=fract(cell)*vec2(12.,3.6);float h=rHash(ci+7.);vec2 lo=vec2(1.+h*3.,.35),hi=lo+vec2(2.+fract(h*17.)*5.,1.5+fract(h*41.)*1.3);
vec2 q=min(cf-lo,hi-cf);float sq=min(q.x,q.y),patchy=step(.74,h)*smoothstep(-.03,.03,sq),seam=step(.74,h)*(1.-smoothstep(.02,.07,abs(sq)));
float tar=max(seam,(1.-smoothstep(.004,.014,abs(B.b-.5)))*smoothstep(.52,.56,A.r+(A.b-.5)*.5)*.9);
vec2 oc=vec2(al/5.8,0.);float oh=rHash(vec2(floor(oc.x),step(0.,mix(vRoad.y,vRoad.x,wide))*5.+3.));vec2 od=vec2((fract(oc.x)-.5)*5.8+(oh-.5)*2.,side-1.9-(oh-.5)*.5);float oil=has*step(.45,oh)*(1.-smoothstep(.12,.5+oh*.2,length(od)+(C.b-.5)*.5));
/* round 10: silt and dead leaves along the kerb, the darker polished lines where tyres run, a cast iron grate in the gutter and a cover in the lane */
float grime=has*(1.-smoothstep(.06,.5+(B.b-.5)*.9,side))*(.55+.45*C.b);
float lane=mod(side-2.35,3.2)-1.6,tyre=has*step(2.35,side)*exp(-pow((abs(lane)-.78)/.24,2.))*(.6+.8*(A.b-.2));
float px=min(.2,fwidth(side)+.008),dh=rHash(vec2(floor(al/31.),oh>-1.?step(0.,mix(vRoad.y,vRoad.x,wide))*3.+11.:0.));vec2 dp=vec2((fract(al/31.)-.5)*31.+(dh-.5)*18.,side-.34);
float din=has*step(.25,dh)*(1.-smoothstep(-px,px,max(abs(dp.x)-.46,abs(dp.y)-.29))),slot=din*(1.-smoothstep(-px,px,max(abs(abs(dp.y)-.13)-.095,abs(mod(dp.x+.03,.12)-.06)-.032)))*(1.-smoothstep(.02,.07,px));
float mh=rHash(vec2(floor(al/19.),floor((side-2.35)/3.2)+23.));vec2 mp=vec2((fract(al/19.)-.5)*19.+(mh-.5)*9.,lane+(fract(mh*31.)-.5)*.7);float ml=length(mp),mpx=fwidth(ml)+.006,mhole=has*step(2.4,side)*step(.7,mh),lid=mhole*(1.-smoothstep(.38-mpx,.38+mpx,ml)),rim=mhole*(1.-smoothstep(.02,.02+mpx*1.5,abs(ml-.4)));
float cast_=max(din,lid),stud=lid*(1.-smoothstep(.02,.06,mpx))*step(.5,fract(mp.x*9.))*step(.5,fract(mp.y*9.));
float r=mix(.86+(C.b-.5)*.16-patchy*.05-tyre*.1,.36,damp);r=mix(r,.46,tar*.8);r=mix(r,.42,oil*.7);r=mix(r,.055,pud);r=mix(r,.5,cast_);
float c=(1.+(A.b-.5)*.35+(C.b-.5)*.12)*mix(1.,.72,patchy)*mix(1.,.36,tar)*mix(1.,.5,oil)*mix(1.,.6,damp)*mix(1.,.6,pud)*(1.-.42*grime)*(1.-.13*tyre);c=mix(c,.62+.25*stud,cast_);c*=(1.-.9*slot)*(1.-.75*rim);return vec3(r,c,pud*(1.-cast_));}
`;
const isRoad = (m: T.Material) => WEAR_ON && !!m.userData.road;
export const ROAD_NAME = /(?:[aA]sph(?:alt)?[A-Z]?(?:_\d+)?|[-/: ]road|[a-z]Road|street[HT]|hlStreet)(?:[-:.][^_]*)?$/;
/* before a road is merged: every corner keeps its place on the road's own plan */
export function roadPlan(g: T.BufferGeometry, box: { width: number; depth: number } | null) {
  const p = g.attributes.position, a = new Float32Array(p.count * 4); if (box) for (let i = 0; i < p.count; i++) a.set([p.getX(i), p.getZ(i), box.width / 2, box.depth / 2], i * 4); g.setAttribute('aRoad', new T.BufferAttribute(a, 4));
}
/* a kerb: long, low, square in section, standing at the pavement's edge */
export const kerbLike = (b: { width: number; height: number; depth: number }, y: number) => { const w = Math.min(b.width, b.depth), l = Math.max(b.width, b.depth); return w >= 0.12 && w <= 0.45 && b.height >= 0.12 && b.height <= 0.45 && l > 5 && Math.abs(y) < 0.3; };

/* ---------- road paint (round 10) ---------- */
/* thermoplastic on a New York street is dirty and half gone: grey where tyres cross it, flaked down to the asphalt in patches, cracked with the road under it.
   Every line and crossing in the museum was one clean white slab. A painted bar is told by its shape: thin, plain, pale or yellow, lying on the street. */
const painted = new WeakMap<T.Material, T.Material>();
export function asPaint(m: T.Material, box: { width: number; height: number; depth: number }, y: number): T.Material | null {
  const s = m as T.MeshStandardMaterial; if (!WEAR_ON || !s.isMeshStandardMaterial || s.map || s.transparent || s.metalness > 0.4 || box.height > 0.05 || Math.abs(y) > 0.45 || s.userData.road || s.emissiveIntensity * Math.max(s.emissive.r, s.emissive.g, s.emissive.b) > 0.02) return null;
  const n = Math.min(box.width, box.depth), l = Math.max(box.width, box.depth); if (n < 0.06 || n > 1.3 || l < 1.2) return null;
  const c = s.color, hi = Math.max(c.r, c.g, c.b), lo = Math.min(c.r, c.g, c.b); if (hi < 0.42 || (c.b > c.r * 1.1) || (lo / hi < 0.5 && !(c.g > c.r * 0.3 && c.b < c.g))) return null;
  let q = painted.get(m); if (q) return q;
  const p = cloneWorn(s), was = p.onBeforeCompile, key = p.customProgramCacheKey.bind(p); p.userData = { ...p.userData, paint: 1 }; p.roughness = 0.78;
  p.onBeforeCompile = function (this: T.Material, sh, r) {
    was.call(this, sh, r); const g = sh.fragmentShader.includes('uniform sampler2D tGrain'); if (!g) sh.uniforms.tGrain = { value: grainMap() };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vPaint;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvPaint = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${g ? '' : 'uniform sampler2D tGrain;\n'}varying vec3 vPaint;\nvoid main() {`).replace('#include <color_fragment>', `#include <color_fragment>
{ vec4 a = texture2D(tGrain, vPaint.xz / 5.3 + .21), b = texture2D(tGrain, vPaint.xz / .83), c = texture2D(tGrain, vPaint.xz / 23.);
float worn = a.b * .5 + b.b * .3 + c.b * .2; float px = clamp(length(fwidth(vPaint.xz)) * 2., .0, .25); if (worn > mix(.6, .66, px * 4.)) discard;
diffuseColor.rgb *= mix(vec3(1.), vec3(.74, .73, .70), clamp(.25 + (a.b - .35) * 1.9, 0., 1.)) * (.84 + .2 * b.b); diffuseColor.rgb *= 1. - .45 * smoothstep(.54, .6, worn); }`);
  };
  p.customProgramCacheKey = () => key() + '|paint10'; painted.set(m, p); return p;
}

/* ---------- the grain picture (was in kit.ts) ---------- */
let grainTex: T.DataTexture | null = null;
export function grainMap() {
  if (grainTex) return grainTex;
  const N = 256, h = new Float32Array(N * N), rnd = mulberry(77);
  for (const [cells, amp] of [[8, 0.5], [24, 0.28], [64, 0.16], [128, 0.1]]) { const g = Float32Array.from({ length: cells * cells }, () => rnd()), at = (x: number, y: number) => g[((y + cells) % cells) * cells + ((x + cells) % cells)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); h[y * N + x] += amp * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t); } }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]; d[i * 4] = 128 + Math.max(-127, Math.min(127, dx * 620)); d[i * 4 + 1] = 128 + Math.max(-127, Math.min(127, dy * 620)); d[i * 4 + 2] = Math.min(255, h[i] * 255); d[i * 4 + 3] = 255; }
  grainTex = new T.DataTexture(d, N, N); grainTex.wrapS = grainTex.wrapT = T.RepeatWrapping; grainTex.magFilter = T.LinearFilter; grainTex.minFilter = T.LinearMipmapLinearFilter; grainTex.generateMipmaps = true; grainTex.anisotropy = 1; grainTex.needsUpdate = true;
  return grainTex;
}

/* ---------- the room as a box, measured once by look.ts ---------- */
export const ROOM = { uBox: { value: 0 }, uBmin: { value: new T.Vector3() }, uBmax: { value: new T.Vector3() }, uPpos: { value: new T.Vector3() } };
export function clearRoom() { ROOM.uBox.value = 0; }

/* some scans carry more stain, stripe or colour noise than a kept room has: how much to keep of its [colour noise, contrast, overall cast] */
const TONE: [RegExp, number, number, number][] = [[/white_plaster_rough/, 0.1, 0.3, 0.7], [/white_plaster|white_stucco|stucco/, 0.35, 0.5, 1], [/dark_wood|\/oak_c|\/wood_c|rosewood/, 0.45, 0.5, 0.42], [/oysterbar\/hpave/, 0.4, 0.8, 0.3], [/palmcourt\/(plaster|caen|floor)/, 0.5, 0.8, 0.35], [/(frick|metgreathall|grand)\/(marble|white_sand|caen|floor)/, 0.6, 0.8, 0.45], [/library\/(herringbone|oak)/, 0.7, 0.8, 0.72], [/plastered_wall_c/, 0.4, 0.6, 0.5], [/quatrefoil/, 0.5, 0.8, 0.62], [/red_plaster/, 0.6, 0.7, 0.78], [/velour_velvet/, 0.8, 0.8, 0.8], [/wood_floor_deck|old_wooden_floor/, 0.5, 0.7, 0.8], [/marble_01|lime_c/, 0.6, 0.7, 0.75], [/surfaces\/brick/, 0.55, 0.95, 1], [/surfaces\/(ashlar|concrete|pavers|cobble)/, 0.55, 0.9, 1], [/surfaces\/patina/, 0.7, 0.8, 1]];
function toneOf(m: T.MeshStandardMaterial): number[] {
  const src = (m.map?.image as HTMLImageElement | undefined)?.src ?? '', own = m.userData.tone as number[] | undefined; if (own) return own;
  for (const [re, ...a] of TONE) if (re.test(src)) return a;
  /* a coloured scan under a coloured tint is dyed twice, which is why reds and browns came out orange: the stronger the tint, the less of the scan's own cast is kept */
  const c = m.color, hi = Math.max(c.r, c.g, c.b), s = hi > 1e-4 ? (hi - Math.min(c.r, c.g, c.b)) / hi : 0, k = Math.min(1, Math.max(0, (s - 0.3) / 0.4));
  return [1, 1, 1 - 0.6 * k];
}

const V_PARS = 'varying vec3 vWq,vWn,vWw;\n#ifdef W_ROAD\nattribute vec4 aRoad;varying vec4 vRoad;\n#endif\n#ifdef USE_INSTANCING\nattribute float aOwn;\n#endif\nuniform float uDens;\n#ifdef USE_MAP\nuniform sampler2D map;flat varying vec3 vMean;\n#endif\n';
/* metres in the object's own space, so nothing swims on a thing that moves; every instance starts at another place in the picture */
const V_UV = `mat4 wearM = modelMatrix;
#ifdef USE_INSTANCING
wearM = wearM * instanceMatrix;
#endif
vec3 wearS = vec3(length(wearM[0].xyz), length(wearM[1].xyz), length(wearM[2].xyz)); vWq = position * wearS; vWn = normal / max(wearS, vec3(1e-4)); vWw = (wearM * vec4(position, 1.)).xyz;
#ifdef W_ROAD
vRoad = aRoad;
#endif
#include <uv_vertex>
#ifdef USE_MAP
vMean = max(textureLod(map, vec2(.5), 12.).rgb, vec3(1e-3)); /* the mean of the whole picture: once a corner, not once a pixel */
#endif
#ifdef USE_INSTANCING
float wearI = float(gl_InstanceID);
vWq += fract(vec3(.7548, .5698, .3247) * wearI) * 7.;
if (uDens > 0. && (aOwn < .5 || aOwn > 1.5)) { vec3 wearA = abs(vWn); vec2 wearU = (wearA.y >= wearA.x && wearA.y >= wearA.z ? vWq.xz : wearA.x >= wearA.z ? vWq.zy : vWq.xy) * uDens; if (aOwn > 1.5) wearU = uv + fract(vec2(.7548, .5698) * wearI);
#ifdef USE_MAP
vMapUv = (mapTransform * vec3(wearU, 1.)).xy;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv = (normalMapTransform * vec3(wearU, 1.)).xy;
#endif
#ifdef USE_ROUGHNESSMAP
vRoughnessMapUv = (roughnessMapTransform * vec3(wearU, 1.)).xy;
#endif
}
#endif`;
const F_PARS = `#ifdef USE_MAP
flat varying vec3 vMean;
#endif
varying vec3 vWq,vWn,vWw;uniform sampler2D tGrain;uniform vec3 uTone;uniform float uBox;uniform vec3 uBmin,uBmax,uPpos;
/* light has a harder time reaching a corner: how open the room is from here, worked out from the walls themselves */
float wearOpen(vec3 n){if(uBox<.5)return 1.;vec3 a=vWw-uBmin,b=uBmax-vWw;if(min(min(min(a.x,a.y),a.z),min(min(b.x,b.y),b.z))<-.6)return 1.;a=max(a,0.);b=max(b,0.);vec3 w=1.-abs(n);
vec3 k=(1.-w*.45/(1.+a*(1.1+a*.5)))*(1.-w*.45/(1.+b*(1.1+b*.5)));return k.x*k.y*k.z;}
`;
const F_MAP = `#ifdef USE_MAP
vec4 sampledDiffuseColor = texture2D(map, vMapUv);
if (uTone.x + uTone.y + uTone.z < 2.99) { vec3 wM = vMean; const vec3 wL = vec3(.2126, .7152, .0722); float wl = max(dot(sampledDiffuseColor.rgb, wL), 1e-4), wm = dot(wM, wL);
vec3 wh = mix(mix(vec3(1.), wM / wm, uTone.z), sampledDiffuseColor.rgb / wl, uTone.x * mix(uTone.z, 1., .5)); sampledDiffuseColor.rgb = max(wh * wm * mix(1., wl / wm, uTone.y), 0.); }
diffuseColor *= sampledDiffuseColor;
#endif`;
const F_ROUGH = (plain: boolean) => `#include <roughnessmap_fragment>
vec3 gN = abs(normalize(vWn + 1e-5)); vec2 gUv = gN.y > gN.x && gN.y > gN.z ? vWq.xz : gN.x > gN.z ? vWq.zy : vWq.xy;
vec4 gB = texture2D(tGrain, gUv * .083 + .4);
${plain ? `vec4 gA = texture2D(tGrain, gUv * mix(vec2(1.7), vec2(.6, 7.), metalness)); roughnessFactor *= .82 + .36 * gA.b; diffuseColor.rgb *= .97 + .06 * gA.b;` : ``}
{ float dr = gB.b - .5, fine = ${plain ? 'gA.b - .5' : 'gB.r - .50196'}; roughnessFactor = clamp(roughnessFactor + dr * .16 + fine * ${plain ? '.06' : '.14'}, .04, 1.);
diffuseColor.rgb *= (1. + dr * .12) * mix(vec3(1.), vec3(1.035, 1., .955), clamp(dr * 2.4, -1., 1.));
/* the bottom of a wall is scuffed and mopped at */
float ft = (1. - smoothstep(.02, .55, vWw.y - (uBox > .5 ? uBmin.y : 0.) + fine * .3)) * step(-.3, vWw.y) * (1. - smoothstep(.4, .8, gN.y)); diffuseColor.rgb *= 1. - .17 * ft; roughnessFactor = min(1., roughnessFactor + .08 * ft);
/* no paint or cloth sends back one pure primary, and nothing sends back more than fresh snow */
float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); float s = (mx - mn) / max(mx, 1e-4); if (s > .8) { float t = .8 + (s - .8) * .45; diffuseColor.rgb = mix(vec3(mx), diffuseColor.rgb, mix(1., t / s, 1. - metalness)); } diffuseColor.rgb *= min(1., .86 / max(mx, 1e-4)); }
#ifdef W_ROAD
vec3 road = vec3(roughnessFactor, 1., 0.); if (gN.y > .7) { road = roadAt(vWw.xz); roughnessFactor = road.x; vec3 rB = diffuse;
#ifdef USE_MAP
rB *= vMean;
#endif
/* dry asphalt worn grey by traffic sends back about nine and a half percent of the light, whatever tint the room gave it */
float rL = dot(rB, vec3(.2126, .7152, .0722)); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722))), diffuseColor.rgb, .4) * clamp(.095 / max(rL, 1e-3), .4, 8.) * road.y; }
#endif`;
const F_NORMAL = `#include <normal_fragment_maps>
{ vec3 gd = dFdx(-vViewPosition), ge = dFdy(-vViewPosition); vec2 gx = dFdx(gUv), gy = dFdy(gUv); vec3 gt = gd * gy.y - ge * gx.y, gb = ge * gx.x - gd * gy.x; float gi = max(dot(gt, gt), dot(gb, gb));
if (gi > 1e-12) { float gk = inversesqrt(gi) * (gx.x * gy.y - gx.y * gy.x < 0. ? -1. : 1.); vec2 gn = (gA.rg - .50196) * mix(.22, .34, metalness) * (gN.y > .7 && vWw.y > 2.4 ? .3 : 1.) * (1. - smoothstep(6., 30., vViewPosition.z)); normal = normalize(normal - (gt * gn.x + gb * gn.y) * gk); } }`;
let ENV = '';
function envChunk() {
  if (ENV) return ENV;
  const s = T.ShaderChunk.envmap_physical_pars_fragment, at = 'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );';
  /* the probe was photographed from the start point: send the ray to the wall it really meets, then look at that spot from the probe */
  return (ENV = s.replace(at, `if (uBox > .5) { vec3 a = vWw - uBmin, b = uBmax - vWw; if (min(min(min(a.x, a.y), a.z), min(min(b.x, b.y), b.z)) > -.3) { vec3 r = reflectVec; r = mix(vec3(-1.), vec3(1.), step(0., r)) * max(abs(r), vec3(1e-4)); vec3 t = max((mix(uBmin, uBmax, step(0., r)) - vWw) / r, 0.), to = vWw + r * min(t.x, min(t.y, t.z)) - uPpos; if (dot(to, to) > 1e-4) reflectVec = normalize(to); } }
			${at}`));
}
const bare = T.Material.prototype.onBeforeCompile;
export function wear(m: T.MeshStandardMaterial) {
  if (!WEAR_ON || m.userData.wear || m.onBeforeCompile !== bare || m.emissiveMap || m.transparent) return m;
  const plain = !m.map && !m.normalMap && !m.roughnessMap && !m.userData.density && !m.bumpMap; m.userData.wear = true;
  const u = { tGrain: { value: grainMap() }, uTone: { value: new T.Vector3(1, 1, 1) }, uDens: { value: (m.userData.density as number) ?? 0 }, uWet: { value: 0 }, ...ROOM };
  const mine = (sh: T.WebGLProgramParametersWithUniforms) => {
    const me = m.userData.wearOf as T.MeshStandardMaterial ?? m; u.uTone.value.fromArray(toneOf(me)); u.uWet.value = (me.userData.wet as number) ?? 0; Object.assign(sh.uniforms, u);
    sh.vertexShader = V_PARS + sh.vertexShader.replace('#include <uv_vertex>', V_UV);
    let f = F_PARS + sh.fragmentShader.replace('#include <map_fragment>', F_MAP).replace('#include <roughnessmap_fragment>', F_ROUGH(plain)).replace('#include <envmap_physical_pars_fragment>', envChunk())
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ float wO = wearOpen(normalize((vec4(normal, 0.) * viewMatrix).xyz)); iblIrradiance *= wO; irradiance *= wO; radiance *= mix(1., wO, .6); }');
    /* a normal of no length turns into a pixel that is not a number, and one of those can put out the whole picture */
    f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (!(dot(normal, normal) > .25)) { normal = vec3(0., 0., 1.); nonPerturbedNormal = normal; }');
    if (plain) f = f.replace('#include <normal_fragment_maps>', F_NORMAL);
    else f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (!(dot(normal, normal) > .25)) normal = nonPerturbedNormal;\n#ifdef W_ROAD\nnormal = normalize(mix(normal, nonPerturbedNormal, road.z * .97) + vec3(0., 0., 1e-5));\n#endif');
    if (isRoad(me)) { const d = '#define W_ROAD\n'; sh.vertexShader = d + sh.vertexShader; f = d + f.replace('uniform sampler2D tGrain;', 'uniform sampler2D tGrain;\n' + ROAD_GLSL).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (gN.y > .7) metalnessFactor = 0.;'); }
    sh.fragmentShader = f;
  };
  m.onBeforeCompile = mine as never;
  m.customProgramCacheKey = () => 'wear' + (plain ? 'P' : 'M') + (isRoad(m.userData.wearOf as T.Material ?? m) ? 'R' : '') + (m.onBeforeCompile === (mine as never) ? '' : m.onBeforeCompile.toString());
  return m;
}
/* a copy that keeps the patch (three drops it) */
export function cloneWorn(m: T.MeshStandardMaterial) {
  const was = !!m.userData.wear, c = m.clone(); delete c.userData.wear; if (was) wear(c); else { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; }
  return c;
}

/* ---------- lamps ---------- */
/* a camera set for a warm room sees a 2700 K lamp as pale amber, never as orange. Neon and signal colours (no longer warm white) keep theirs. */
export function tameLamps(scene: T.Object3D) {
  if (!WEAR_ON) return;
  scene.traverse((o) => {
    const l = o as T.PointLight; if (!(l.isPointLight || (l as unknown as T.SpotLight).isSpotLight) || l.userData.keepColour || l.userData.tamed) return; l.userData.tamed = true;
    const c = l.color; if (!(c.r >= c.g && c.g > c.b) || c.g < c.r * 0.16) return;   // linear: red and pink neon have hardly any green
    const y = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; c.setRGB(c.r, Math.max(c.g, c.r * 0.66), Math.max(c.b, c.r * 0.36));
    c.multiplyScalar(Math.max(0.6, y / (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b)));
  });
}

/* ---------- eased edges ---------- */
/* 44 triangles, not indexed: six flat faces, twelve strips and eight corners whose normals turn from one face to the next */
export function bevelBox(w: number, h: number, d: number, r: number) {
  const H = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [], uv: number[] = [];
  /* the point of the corner (sx, sy, sz) that lies on the face of axis f */
  const P = (s: number[], f: number) => [0, 1, 2].map((a) => s[a] * (a === f ? H[a] : H[a] - r));
  const put = (list: [number[], number][], out: number[]) => {
    const p = list.map(([s, f]) => P(s, f)), a = p[0], b = p[1], c = p[2];
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0, order = list.length === 4 ? (flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) : flip ? [0, 2, 1] : [0, 1, 2];
    for (const i of order) { pos.push(...p[i]); const f = list[i][1]; for (let k = 0; k < 3; k++) nor.push(k === f ? list[i][0][k] : 0); uv.push(0, 0); }
  };
  for (let f = 0; f < 3; f++) { const u = (f + 1) % 3, q = (f + 2) % 3; for (const s of [-1, 1]) { const c = (a: number, b: number) => { const k = [0, 0, 0]; k[f] = s; k[u] = a; k[q] = b; return k; }; put([[c(-1, -1), f], [c(1, -1), f], [c(1, 1), f], [c(-1, 1), f]], c(0, 0)); } }
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, q = (a + 2) % 3; for (const su of [-1, 1]) for (const sq of [-1, 1]) { const c = (e: number) => { const k = [0, 0, 0]; k[a] = e; k[u] = su; k[q] = sq; return k; }; put([[c(-1), u], [c(1), u], [c(1), q], [c(-1), q]], c(0)); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; put([[s, 0], [s, 1], [s, 2]], s); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}
type BoxG = T.BoxGeometry & { parameters: { width: number; height: number; depth: number; widthSegments: number; heightSegments: number; depthSegments: number } };
export const isPlainBox = (g: T.BufferGeometry): g is BoxG => { if (g.type !== 'BoxGeometry') return false; const p = (g as BoxG).parameters, a = g.attributes.position; if (!p || a.count !== 24) return false; return Math.abs(Math.abs(a.getX(0)) - p.width / 2) < 1e-4 && Math.abs(Math.abs(a.getY(0)) - p.height / 2) < 1e-4 && Math.abs(Math.abs(a.getZ(0)) - p.depth / 2) < 1e-4; };
/* joinery, not masonry: something a person could lift or lean on */
export function easeable(w: number, h: number, d: number) { const s = [w, h, d].sort((a, b) => a - b); return s[0] >= 0.024 && s[1] <= 2.6 && s[2] <= 9; }
export const KERB_EASE = 0.03;
export const easeOf = (w: number, h: number, d: number) => Math.min(0.011, Math.max(0.003, Math.min(w, h, d) * 0.12));

/* ---------- metres ---------- */
/* a board: grain runs with its length. Returns the axis (0, 1, 2) or -1 for a floor, a wall or a block with no clear length */
export function grainAxis(w: number, h: number, d: number) { const s = [w, h, d], long = s.indexOf(Math.max(w, h, d)), rest = s.filter((_, i) => i !== long); return Math.max(...rest) <= 1.7 && s[long] > Math.max(...rest) * 1.15 ? long : -1; }
/* `g` is not indexed and still in its own space; `m` is where it goes. `along` is the axis (own space) the grain follows, `gv` whether the picture's
   grain runs up it. World coordinates for what stands square to the room, so neighbouring blocks still join. */
export function projectMetre(g: T.BufferGeometry, m: T.Matrix4, density: number, o: { along?: number; gv?: boolean; seed?: number } = {}) {
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e = new T.Vector3(), f = new T.Vector3(), sc = new T.Vector3().setFromMatrixScale(m);
  const par = (g as unknown as { parameters?: Record<string, number> }).parameters, round = (g.type === 'CylinderGeometry' || g.type === 'LatheGeometry') && !!g.attributes.uv && ((par?.thetaLength ?? par?.phiLength ?? 6.3) > 6.2), old = g.attributes.uv;
  let girth = 0; if (round) { let s = 0; for (let i = 0; i < n; i++) s += Math.hypot(p.getX(i) * sc.x, p.getZ(i) * sc.z); girth = Math.max(1, Math.round((s / n) * Math.PI * 2 * density)); }
  const board = o.along !== undefined && o.along >= 0, off = board ? ((o.seed ?? 0) * 0.618034) % 1 : 0, off2 = board ? ((o.seed ?? 0) * 0.754878) % 1 : 0;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    if (board || round) { a.multiply(sc); b.multiply(sc); c.multiply(sc); } else { a.applyMatrix4(m); b.applyMatrix4(m); c.applyMatrix4(m); }
    f.crossVectors(e.subVectors(b, a), new T.Vector3().subVectors(c, a)); const nx = Math.abs(f.x), ny = Math.abs(f.y), nz = Math.abs(f.z), ax = ny >= nx - 1e-9 && ny >= nz - 1e-9 ? 1 : nx >= nz ? 0 : 2;
    if (round && ny < Math.hypot(nx, nz) * 1.4) { for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = old.getX(i + k) * girth; uv[(i + k) * 2 + 1] = (k ? (k === 1 ? b : c) : a).y * density; } continue; }
    for (let k = 0; k < 3; k++) {
      const q = k ? (k === 1 ? b : c) : a; let u: number, v: number;
      if (board && ax !== o.along) { const al = o.along!, across = 3 - ax - al, L = q.getComponent(al) * density + off2, W = q.getComponent(across) * density + off + ax * 0.37; if (o.gv === false) { u = L; v = W; } else { u = W; v = L; } }
      else { u = (ax === 0 ? q.z : q.x) * density + off; v = (ax === 1 ? q.z : q.y) * density + off2; }
      uv[(i + k) * 2] = u; uv[(i + k) * 2 + 1] = v;
    }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
}
