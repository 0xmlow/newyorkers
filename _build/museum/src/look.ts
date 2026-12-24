/* look.ts — THE LOOK for every room at once (2026-11-23).

   What the museum had: standard materials, ACES, a shadow casting sun, GTAO,
   bloom, SMAA. What gave it away: every room, a marble rotunda or a subway
   platform, reflected the same three photographed city skies, so polished
   floors, glass, gilt frames and brass showed a street that is not there and
   never the room they stand in. The work on MEME ISLAND and the Gary tower
   taught that the passes which change every frame (light, reflections, grade)
   are the ones people notice; single features are not.

   1. A room probe. Once the room has loaded, a cube camera at eye height
      photographs the room itself, with the real city sky behind any opening,
      and that becomes the room's reflections and ambient light. Its brightness
      is measured and matched to the light the room had before, so no room goes
      dark or washes out because its walls are black or white.
   2. Finish. Every texture gets full anisotropic filtering, so floors and
      long walls stay sharp at grazing angles instead of smearing, and large
      floors that were already somewhat smooth get a little polish so they pick
      up the room.
   3. Grade. A last pass in display space: a soft vignette, a gentle contrast
      curve, warm highlights and cool shadows, and a fine grain that keeps the
      flat colour fields from banding. The calm lens, nothing that reads as a
      filter.

   High path only. `?look=0` restores the old look in full; `?look=probe`,
   `?look=finish`, `?look=grade` switch on one piece alone for comparison. */
import * as T from 'three';
import { ROOM, WEAR_ON, clearRoom, cloneWorn } from './wear';

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const MODE = params.get('look');
export const LOOK = {
  probe: MODE === null || MODE === '1' || MODE === 'probe',
  finish: MODE === null || MODE === '1' || MODE === 'finish',
  grade: MODE === null || MODE === '1' || MODE === 'grade',
};

/* ---------- 1. the room probe ---------- */
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/* average radiance seen by a small cube camera at `at`, in linear units */
function measure(renderer: T.WebGLRenderer, scene: T.Scene, at: T.Vector3): number {
  const rt = new T.WebGLCubeRenderTarget(16, { type: T.HalfFloatType });
  const cam = new T.CubeCamera(0.1, 1200, rt);
  cam.position.copy(at);
  cam.update(renderer, scene);
  const px = new Uint16Array(16 * 16 * 4);
  let sum = 0;
  for (let f = 0; f < 6; f++) {
    renderer.readRenderTargetPixels(rt as unknown as T.WebGLRenderTarget, 0, 0, 16, 16, px, f);
    for (let i = 0; i < px.length; i += 4) {
      const v = lum(T.DataUtils.fromHalfFloat(px[i]), T.DataUtils.fromHalfFloat(px[i + 1]), T.DataUtils.fromHalfFloat(px[i + 2]));
      if (Number.isFinite(v)) sum += Math.min(v, 50);
    }
  }
  rt.dispose();
  return sum / (6 * 16 * 16);
}

/* Round 9: where the walls are. One tiny look round with a material that writes how far everything is: each side of the room is where most of
   that face lands. A room counts as closed when nearly everything it sees sideways and overhead is within reach; a street does not. */
const FAR = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `varying vec3 vP;
#include <common>
void main(){vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
p=modelMatrix*p;vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`, fragmentShader: 'varying vec3 vP;void main(){gl_FragColor=vec4(vP,1.);}' });
function findWalls(renderer: T.WebGLRenderer, scene: T.Scene, at: T.Vector3) {
  const N = 24, rt = new T.WebGLCubeRenderTarget(N, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), cam = new T.CubeCamera(0.1, 160, rt), px = new Uint16Array(N * N * 4), bg = scene.background, env = scene.environment;
  const hits: number[][] = [[], [], [], [], [], []], miss = [0, 0, 0, 0, 0, 0], p = new T.Vector3();
  scene.background = null; scene.overrideMaterial = FAR; cam.position.copy(at); const cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0, 0);
  try {
    cam.update(renderer, scene);
    for (let f = 0; f < 6; f++) { renderer.readRenderTargetPixels(rt as unknown as T.WebGLRenderTarget, 0, 0, N, N, px, f);
      for (let i = 0; i < N * N; i++) { const c = i % N, r = Math.floor(i / N); if (c < 4 || c >= N - 4 || r < 4 || r >= N - 4) continue; if (px[i * 4 + 3] === 0) { miss[f]++; continue; }
        p.set(T.DataUtils.fromHalfFloat(px[i * 4]), T.DataUtils.fromHalfFloat(px[i * 4 + 1]), T.DataUtils.fromHalfFloat(px[i * 4 + 2])).sub(at); const ax = Math.abs(p.x) > Math.abs(p.y) && Math.abs(p.x) > Math.abs(p.z) ? 0 : Math.abs(p.y) > Math.abs(p.z) ? 1 : 2, v = p.getComponent(ax); hits[ax * 2 + (v > 0 ? 1 : 0)].push(v); } }
  } finally { scene.overrideMaterial = null; scene.background = bg; scene.environment = env; renderer.setClearColor(cc, ca); rt.dispose(); }
  const lost = miss.reduce((a, b) => a + b, 0) / (6 * (N - 8) * (N - 8)), end = hits.map((h) => { if (h.length < 12) return NaN; h.sort((a, b) => Math.abs(a) - Math.abs(b)); return h[Math.floor(h.length * 0.8)]; });
  const shut = lost < 0.12 && end.every((v) => Number.isFinite(v)) && end[1] - end[0] < 110 && end[5] - end[4] < 140 && end[3] < 46;
  if (shut) { ROOM.uBmin.value.set(at.x + end[0], at.y + end[2], at.z + end[4]); ROOM.uBmax.value.set(at.x + end[1], at.y + end[3], at.z + end[5]); }
  (globalThis as { __walls?: unknown }).__walls = { shut, lost, end };
  return shut;
}

const means = new WeakMap<T.Texture, number>();
export class Probe {
  private pmrem: T.PMREMGenerator;
  private rt: T.WebGLRenderTarget | null = null;
  private live = true; private looked = false; private shut = false;
  constructor(private renderer: T.WebGLRenderer, private scene: T.Scene) {
    this.pmrem = new T.PMREMGenerator(renderer);
  }
  /* `sky` is the photographed sky the room already lights with (an equirect texture), used behind openings;
     `ref` is the environment and intensity the room had, so the probe can be matched to it */
  bake(at: T.Vector3, sky: T.Texture | null, refEnv: T.Texture | null, refIntensity: number) {
    if (!this.live) return;
    const s = this.scene;
    const hidden: T.Object3D[] = [];
    /* glints, markers and the sky dome stay out of the photograph; the dome is replaced by the real sky */
    s.traverse((o) => {
      if (!o.visible) return;
      const big = (o as T.Mesh).geometry?.boundingSphere?.radius ?? 0;
      /* lettering lying on a floor reads as upside down words in a skylight */
      const mt = (o as T.Mesh).material as T.MeshBasicMaterial | undefined, decal = !!mt && !Array.isArray(mt) && mt.isMeshBasicMaterial && mt.polygonOffset && mt.transparent && !mt.depthWrite;
      if ((o as T.Sprite).isSprite || decal || o.userData.noProbe || ((o as T.Mesh).isMesh && o.renderOrder === -10 && big > 500)) { o.visible = false; hidden.push(o); }
    });
    ROOM.uBox.value = 0;   // the photograph itself is taken without the correction it feeds
    const bg = s.background, env = s.environment, ei = s.environmentIntensity, fog = s.fog;
    const sm = this.renderer.shadowMap, au = sm.autoUpdate;
    let target = 0, seen = 0, pm: T.WebGLRenderTarget, crt: T.WebGLCubeRenderTarget | null = null, done = false;
    /* a photograph that fails must not leave the room without its fog, its glints or its light */
    try {
      if (sky) { s.background = sky; s.backgroundIntensity = 1; }
      s.fog = null;
      /* the room as it is now lit by the old environment: what the probe should match */
      s.environment = refEnv; s.environmentIntensity = refIntensity;
      target = refEnv ? Math.max(1e-4, this.avgEnv(refEnv) * refIntensity) : 0;
      /* one photograph does both jobs: its mips give the average, so the room is not drawn six more times to be measured,
         and the shadows it needs are the ones already there */
      crt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
      sm.autoUpdate = false;
      const cam = new T.CubeCamera(0.1, 1200, crt);
      cam.position.copy(at);
      cam.update(this.renderer, s);
      sm.autoUpdate = au;
      if (WEAR_ON) { if (!this.looked) { this.looked = true; this.shut = findWalls(this.renderer, s, at); } ROOM.uPpos.value.copy(at); ROOM.uBox.value = this.shut ? 1 : 0; }
      seen = this.avgCube(crt.texture);
      pm = this.pmrem.fromCubemap(crt.texture);
      done = true;
    } finally {
      crt?.dispose(); sm.autoUpdate = au; s.background = bg; s.fog = fog;
      for (const o of hidden) o.visible = true;
      if (!done) { s.environment = env; s.environmentIntensity = ei; }
    }
    this.rt?.dispose();
    this.rt = pm;
    s.environment = pm.texture;
    /* what a surface sees from the probe is the room's own radiance; scale it so the ambient level matches
       what the old environment gave (target), clamped so a black box or a white box stays within reason */
    const k = target > 0 && seen > 0 ? target / seen : 1;
    s.environmentIntensity = Math.min(3.5, Math.max(0.35, k));
    void env; void ei;
  }
  private avgCube(tex: T.Texture): number { const t = new T.Scene(); t.background = tex; return measure(this.renderer, t, new T.Vector3()); }
  /* mean radiance of a PMREM environment, from its smallest mip, read through a tiny cube render */
  private avgEnv(tex: T.Texture): number {
    const had = means.get(tex); if (had !== undefined) return had;
    const tmp = new T.Scene();
    tmp.background = tex;
    tmp.backgroundBlurriness = 1;
    const v = measure(this.renderer, tmp, new T.Vector3()); means.set(tex, v); return v;
  }
  dispose() {
    this.live = false; clearRoom();
    this.rt?.dispose();
    this.pmrem.dispose();
  }
}

/* ---------- 2. finish ---------- */
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap'] as const;
export function finish(renderer: T.WebGLRenderer, scene: T.Scene) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const box = new T.Box3(), size = new T.Vector3();
  const done = new WeakSet<T.Material>(), users = new Map<T.Material, number>();
  scene.traverse((o) => { const q = (o as T.Mesh).material; if ((o as T.Mesh).isMesh && q && !Array.isArray(q)) users.set(q, (users.get(q) ?? 0) + 1); });
  scene.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!mat || done.has(mat)) continue;
      done.add(mat);
      const r = mat as unknown as Record<string, T.Texture | null>;
      for (const k of TEX_KEYS) {
        const t = r[k];
        if (t && t.anisotropy < aniso) { t.anisotropy = aniso; t.needsUpdate = true; }
      }
    }
    /* floors: big, flat, near the ground. Polish only what was already meant to be smooth-ish;
       grass, carpet, asphalt and earth (rough > 0.8) are left alone */
    if ((m as unknown as T.InstancedMesh).isInstancedMesh || Array.isArray(m.material)) return;
    let mat = m.material as T.MeshStandardMaterial;
    if (!mat?.isMeshStandardMaterial || mat.transparent || mat.userData.lookFloor) return;
    box.setFromObject(m).getSize(size);
    if (size.y < 0.35 && size.x * size.z > 30 && box.max.y < 0.6 && box.min.y > -1.5 && mat.roughness <= 0.8 && mat.metalness < 0.5 && !mat.userData.road) {
      /* round 9: only the floor is polished. The wall or the table that shares its material used to be polished with it */
      if ((users.get(mat) ?? 1) > 1) m.material = mat = cloneWorn(mat);
      mat.userData.lookFloor = true;
      mat.roughness = Math.max(0.12, mat.roughness * 0.78);
      mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, 1.15);
      mat.needsUpdate = true;
    }
  });
}

/* 3. the grade now lives in fx.ts, in the lens pass (round 7) */
