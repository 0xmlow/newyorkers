/* FACADES (round 9, 2026-12-23). One window for the whole city.

   What gave the streets away: every window was a flat panel stuck on a solid wall, every tower wore the same painted
   72 windows at half the real height, and lit panes were flat amber. Now every wall and every window is drawn by one
   shader that works in metres. An opening is cut 16 cm into the masonry (the shader follows the eye into it: returns,
   sash, meeting rail, glass), the glass carries the room's own reflections and more of them at a grazing angle, and
   behind it stands a small room with its own walls, floor, ceiling, furniture, blinds or curtains, and a lamp that some
   apartments switch on at night. Everything is seeded by building, floor and bay, so nothing repeats.

   The numbers travel with the geometry, four vec4s a corner:
     facA  u, v, W, H        metres across and up this face, and the size of the face
     facB  r, g, b, seed     the wall's own colour (linear) and the building's number
     facC  bays, floors, ground height, top band     bays 0 means the whole face is one opening (a card)
     facD  window width, window height, kind + 20 * wall, lit share (+2 when the face stands on the pavement)
   A face with W 0 (an extrusion, a cylinder wall) repeats a standard bay for ever. A mesh that arrives with none of
   them reads its place in the world instead. */
import * as T from 'three';
import type { Kit } from './kit';

export const KIND = { sash1: 0, sash2: 1, sash6: 2, casement: 3, curtain: 4, shop: 5, door: 6, office: 7, blank: 8, roof: 9, shutter: 10, loft: 11, arch: 12 } as const;
export const WALL = { brick: 0, stone: 1, brown: 2, metal: 3, slab: 4 } as const;
/* what X.windows(seed, lit, tint, warm) asks for; unit is scene units in a metre (forced perspective towers) */
export type FacadeSpec = { seed: number; lit: number; tint: number; warm: boolean; glass?: boolean; card?: number; reveal?: number; unit?: number; fix?: { bay: number; fh: number; ww: number; wh: number; kind: number; g0?: number; tb?: number; wall?: number } };
export type Face = { bays: number; floors: number; g0: number; tb: number; ww: number; wh: number; kind: number; wall: number; lit: number; ground?: boolean; rgb: T.Color; seed: number };

const DOM = typeof HTMLImageElement !== 'undefined';
const frac = (x: number) => x - Math.floor(x);
const h1 = (a: number, b = 0) => frac(Math.sin(a * 127.1 + b * 311.7 + 1.3) * 43758.5453);

/* ---------- the shader ---------- */
const HEAD = `
flat varying vec4 vFb, vFc, vFd; varying vec4 vFa; varying vec3 vFw, vFn;
uniform float uFn, uFlit, uFdeep; uniform vec3 uFtint; uniform sampler2D uBrick, uBrickN, uStone; uniform float uFkind;
struct Fac { vec3 col; vec3 em; vec3 n; float ro; float sp; };
/* set by whoever opens a window: the number of the room behind it (offices share one across bays), its lamp, the shop it belongs to, how deep to draw */
float gRm = -1., gLm = -1., gSt = -1., gDeep = 1.;
float fh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(fh(i), fh(i+vec2(1,0)), f.x), mix(fh(i+vec2(0,1)), fh(i+vec2(1,1)), f.x), f.y); }
/* how much of this pixel lies inside a band of half width w round 0 */
float band(float d, float w, float px){ return clamp((w - abs(d)) / max(px, 1e-4) + .5, 0., 1.) * min(1., 2. * w / max(px, 1e-4)); }
float in2(vec2 p, vec2 a, vec2 b, vec2 px){ vec2 e = clamp((p - a) / px + .5, 0., 1.) * clamp((b - p) / px + .5, 0., 1.); return e.x * e.y; }

/* the top of an opening at x: straight, a flat brick arch (11) or a round one (12) */
float facHead(float x, vec2 S, int kind){ if (kind < 11) return S.y; float d = x - S.x * .5; if (kind == 12) { float R = S.x * .5; return S.y - R + sqrt(max(0., R * R - d * d)); } float h = S.x * .15, R = (S.x * S.x * .25 + h * h) / (2. * h); return S.y - R + sqrt(max(0., R * R - d * d)); }
/* offices light up in runs of two to eight bays, never a whole floor: which run this bay is in, and whether it is on */
float facRun(float nx, float ny, float seed, float share, out float id){ float i = floor(nx / 5.), b = 1. + floor(fh(vec2(i + seed, ny + .5)) * 3.99), r = i + step(b, nx - i * 5.); id = r * 3. + ny * 57. + floor(seed * 13.); return step(fh(vec2(r + seed * 3., ny * 7. + 1.)), clamp(share, .25, .42) * mix(.4, 1.6, fh(vec2(ny + 3., seed)))); }
vec3 facHue(float id, int kind){ float a = fh(vec2(id, 3.1)), b = fh(vec2(id, 7.7)); if (kind == 5) return mix(vec3(1.,.74,.5), vec3(1.,.92,.82), a); if (kind == 4 || kind == 7 || kind == 11) return a < .58 ? mix(vec3(1.,.76,.5), vec3(1.,.88,.7), b) : mix(vec3(.72,.86,1.), vec3(.92,.98,1.), b); return mix(mix(vec3(1.,.56,.24), vec3(1.,.77,.5), b), vec3(.5,.66,1.), step(.9, fh(vec2(id, 5.))) * .8); }
/* a wall of shelves: boards, and goods of all widths and heights. ty 0 packets and tins, 1 folded cloth, 2 bottles, 3 jars and boxes */
vec3 facShelf(vec2 p, float id, vec3 back, float ty){
  float gap = ty > .5 && ty < 1.5 ? .36 : .42, r = floor(p.y / gap), y = fract(p.y / gap); if (p.y > 2.5) return back; if (y > .93) return vec3(.2,.13,.08); if (p.y < .1) return vec3(.05,.035,.03);
  if (abs(fract(p.x / 1.15) - .5) > .478) return vec3(.17,.11,.07);
  float n = ty < .5 ? 4.5 + 5. * fh(vec2(r, id)) : ty < 1.5 ? 2.6 : ty < 2.5 ? 10. : 5.5, w = p.x * n, i = floor(w), v = fh(vec2(i, r + id)), x = abs(fract(w) - .5), grp = fh(vec2(floor(i / 3.), r + id + 4.));
  float hgt = ty < .5 ? .42 + .42 * grp : ty < 1.5 ? .2 + .6 * v : ty < 2.5 ? .74 : .45 + .3 * v, half_ = ty > 1.5 && ty < 2.5 ? (y > .48 ? .15 : .36) : .44;
  if (y > hgt || x > half_ || v > .93) return back * (.34 + .2 * y);
  vec3 q = ty < 2.5 && ty > 1.5 ? mix(vec3(.05,.12,.05), vec3(.3,.12,.04), fh(vec2(i + 3., r))) : .5 + .5 * cos(6.283 * (fh(vec2(floor(i / 3.) + 3., r + id)) + vec3(0., .33, .62)));
  q = ty < .5 ? mix(vec3(.55,.5,.42), q * .62, .62) : ty < 1.5 ? mix(vec3(.5), q * .5, .45) : ty < 2.5 ? q : mix(vec3(.42,.32,.2), q * .5, .35);
  if (ty < .5 || ty > 2.5) { float lab = step(.3 * hgt, y) * step(y, .68 * hgt); q = mix(q, vec3(.72,.68,.58), lab * .65); }
  else if (ty < 1.5) q *= .72 + .28 * step(.22, fract(y * 9.)); else q = mix(q, vec3(.6,.55,.42), step(.14, y) * step(y, .36) * .8);
  return q * (1. - .5 * smoothstep(.2, .5, x)) * (.8 + .2 * y / hgt); }
/* the room behind the glass: a box the eye ray is followed into */
void facRoom(vec2 g, vec2 S, vec3 rd, float id, float lamp, int kind, inout Fac F){
  bool shop = kind == 5, big = kind == 4 || kind == 7 || kind == 11; float a = fh(vec2(id, 3.1)), b = fh(vec2(id, 7.7)), c = fh(vec2(id, 11.3)), ty = shop ? floor(fh(vec2(gSt < 0. ? id : gSt, 12.)) * 3.99) : 0.;
  float side = shop ? .3 : .5 + a, dp = shop ? 4.6 : big ? 6. : 2.6 + 2.4 * b;
  vec3 lo = vec3(-side, shop ? -.45 : -.85, 0.), hi = vec3(S.x + side * (1.6 - a), S.y + (shop ? .5 : .55), dp), o = vec3(g, 0.);
  vec3 r = rd + (1. - step(1e-3, abs(rd))) * 1e-3, tt = max((lo - o) / r, (hi - o) / r); float t = min(tt.x, min(tt.y, tt.z)); vec3 h = o + r * t;
  vec3 wall = mix(mix(vec3(.62,.58,.5), vec3(.5,.55,.52), step(.55, a)), mix(vec3(.58,.42,.33), vec3(.36,.42,.5), b), step(.72, c)), k, hue = facHue(id, kind), glow = vec3(0.);
  float shade = 1.;
  if (shop) {
    vec3 fl = ty < .5 || ty > 1.5 && ty < 2.5 ? mix(vec3(.5,.48,.44), vec3(.16,.17,.18), step(.5, fract((floor(h.x / .3) + floor(h.z / .3)) * .5))) : vec3(.3,.19,.11) * (.85 + .3 * fh(vec2(floor(h.x * 8.), 3.)));
    wall = ty < .5 ? vec3(.6,.6,.55) : ty < 1.5 ? vec3(.52,.47,.42) : ty < 2.5 ? mix(vec3(.3,.1,.08), vec3(.1,.2,.17), step(.5, a)) : vec3(.46,.36,.26);
    if (t == tt.y) { k = rd.y > 0. ? vec3(.6) : fl; } else { vec2 u = t == tt.z ? vec2(h.x + 9., h.y - lo.y) : vec2(h.z + 9., h.y - lo.y); k = wall;
      if ((ty < 1.5 || ty > 2.5 || u.y > 1.15)) k = facShelf(u, id + (t == tt.z ? 0. : 5.), wall * .8, ty); else if (u.y < 1.) k = wall * (abs(fract(u.x * 1.6) - .5) < .44 ? .62 : .4); else if (u.y > 1.35 && u.y < 2.05 && abs(fract(u.x * .8) - .5) < .3) k = abs(fract(u.x * .8) - .5) < .26 && u.y > 1.41 && u.y < 1.99 ? mix(vec3(.5,.42,.3), vec3(.16,.24,.26), fnz(u * 5. + id)) : vec3(.04); }
    /* what stands on the floor: a counter with things on it, or a rail of clothes */
    float zc = 1.9 + .9 * b, tc = zc / r.z; vec3 q = o + r * tc; float cy = q.y - lo.y, ctr = lo.x + (hi.x - lo.x) * (.35 + .3 * c), cw = (hi.x - lo.x) * .34;
    if (tc < t && abs(q.x - ctr) < cw) { if (ty > .5 && ty < 1.5) { float gx = q.x * 13., gi = floor(gx), gh = 1.5 - .62 - .3 * fh(vec2(gi, id)); if (cy < 1.5 && cy > gh) { t = tc; h = q; k = mix(vec3(.4), .5 + .5 * cos(6.283 * (fh(vec2(floor(gi / 2.), id)) + vec3(0.,.3,.6))), .45) * (.35 + .5 * abs(sin(gx * 3.14))); } else if (abs(cy - 1.54) < .02 || cy < 1.54 && abs(abs(q.x - ctr) - cw + .03) < .02) { t = tc; h = q; k = vec3(.1); } }
      else if (cy < 1.02) { t = tc; h = q; k = (ty > 1.5 && ty < 2.5 ? vec3(.2,.1,.05) : vec3(.36,.26,.17)) * (abs(fract(q.x * 1.7) - .5) < .45 && cy > .14 ? 1. : .5); if (cy > .96) k = vec3(.5,.47,.42); }
      else { float gi = floor(q.x * 5.), gh = .1 + .3 * fh(vec2(gi, id + 2.)); if (cy < 1.02 + gh && abs(fract(q.x * 5.) - .5) < .36 && fh(vec2(gi, id + 6.)) > .4) { t = tc; h = q; k = mix(vec3(.6,.55,.45), vec3(.4,.14,.08), fh(vec2(gi, id + 8.))); } } }
    else if (rd.y < 0.) { float tq = (lo.y + 1.02 - o.y) / r.y; vec3 e = o + r * tq; if (tq > 0. && tq < t && e.z > zc && e.z < zc + .7 && abs(e.x - ctr) < cw && !(ty > .5 && ty < 1.5)) { t = tq; h = e; k = vec3(.5,.47,.42); } }
    /* lamps on cords */
    float tl = 1.5 / r.z; vec3 e = o + r * tl; if (tl < t && c > .25) { float px_ = abs(fract((e.x - lo.x) / 1.25) - .5) * 1.25, ly = hi.y - .85 - .15 * a; if (e.y > ly && px_ < .008) { k = vec3(.02); h = e; } else { vec2 d = vec2(px_, (e.y - ly) * 1.25); if (dot(d, d) < .0196) { k = vec3(.5); h = e; glow = hue * lamp * 2.2; } } }
  } else if (t == tt.y) { if (rd.y > 0.) k = vec3(.7); else { k = mix(vec3(.24,.14,.08), vec3(.3,.28,.25), step(.6, b)); shade = .8; } }
  else if (t == tt.z) {
    k = wall; float w = hi.x - lo.x, x = (h.x - lo.x) / w, y = h.y - lo.y;
    float dx = abs(x - .2 - .6 * c); if (dx * w < .42 && y < 2.05) k *= .28; else if (abs(x - .75 + .5 * c) * w < .4 && abs(y - 1.55) < .3) k = mix(vec3(.12), vec3(.5,.36,.28), a); else if (y < .5 + .5 * b && fract(x * 1.7 + a) > .4) k = mix(vec3(.13,.1,.09), vec3(.3,.2,.16), c);
  } else k = wall * .85;
  /* corners gather dark */
  vec3 e = min(h - lo, hi - h); float ao = smoothstep(0., .5, e.x + step(e.x, .001) * 9.) * smoothstep(0., .5, e.y + step(e.y, .001) * 9.);
  shade *= .72 + .28 * ao;
  F.col = k * shade * (.02 + .2 * exp(-h.z * .8));
  if (lamp > 0.) {
    vec3 L = vec3(mix(lo.x, hi.x, .3 + .4 * a), shop || big ? hi.y - .1 : hi.y - .5 - .7 * b, dp * .5); float q = dot(h - L, h - L);
    F.em = k * shade * hue * lamp * 1.25 * (.55 + .8 * c) * (.3 + 1.5 / (1. + q * .55)) + glow;
    if (t == tt.y && rd.y > 0. && (big || shop && ty < .5)) F.em += hue * lamp * 1.6 * step(.55, fract(h.z * .55)) * step(abs(fract(h.x * .5) - .5), .16);
  }
}
/* the same room from far off: how bright it is and in what colour, no walls to follow */
void facFlat(vec2 g, vec2 S, float id, float lamp, int kind, inout Fac F){ float c = fh(vec2(id, 11.3)), y = g.y / S.y; F.col = vec3(.034,.032,.03) * (.6 + .8 * y); F.em = facHue(id, kind) * lamp * (.5 + .7 * c) * (kind == 5 ? .34 : .4) * (.55 + .6 * y) * (.8 + .4 * fh(vec2(floor(g.x * 2.), id))); }

void facWall(vec2 p, vec2 px, vec3 base, int wall, float seed, bool low, inout Fac F);
/* one opening, p in metres from its lower left corner */
void facWin(vec2 p, vec2 S, vec3 rd, vec3 l, vec2 px, vec3 wallC, float seed, float id, int kind, float litShare, bool low, inout Fac F){
  if (p.y > facHead(p.x, S, kind)) { facWall(p, px, wallC, 0, seed, low, F); return; }
  float D = kind == 5 ? .22 : kind == 6 ? .3 : kind == 4 ? .03 : .16, sunny = l.z > .03 ? 1. : 0.;
  float t = D / rd.z; vec2 q = p + rd.xy * t; float pal = fh(vec2(floor(seed), 2.)), r1 = fh(vec2(id, 1.)), r2 = fh(vec2(id, 2.)), r3 = fh(vec2(id, 4.));
  vec3 sash = pal < .3 ? vec3(.62,.6,.55) : pal < .52 ? vec3(.022,.024,.026) : pal < .66 ? vec3(.02,.05,.035) : pal < .82 ? vec3(.1,.06,.04) : vec3(.3,.29,.26);
  if (kind == 4) sash = pal < .5 ? vec3(.22,.23,.24) : vec3(.05,.052,.055);
  if (kind == 5) sash = pal < .35 ? vec3(.02) : pal < .55 ? vec3(.02,.05,.035) : pal < .75 ? vec3(.12,.03,.025) : vec3(.3,.3,.3);
  F.em = vec3(0.); F.sp = .04;
  float hq = facHead(clamp(q.x, 0., S.x), S, kind); if (q.x < 0. || q.x > S.x || q.y < 0. || q.y > hq) {
    /* the masonry returns of the opening */
    vec2 tx = vec2(rd.x > 0. ? S.x - p.x : -p.x, rd.y > 0. ? S.y - p.y : -p.y) / (rd.xy + (1. - step(1e-4, abs(rd.xy))) * 1e-4);
    float u = min(abs(tx.x), abs(tx.y)), d = u * rd.z; bool sd = abs(tx.x) < abs(tx.y); if (kind > 10 && q.x > 0. && q.x < S.x && q.y > hq) { sd = false; u = .6 * D / rd.z; d = .6 * D; } vec2 h = p + rd.xy * u;
    F.n = sd ? vec3(-sign(rd.x), 0., .15) : vec3(0., -sign(rd.y), .15); F.ro = .9;
    F.col = wallC * mix(.95, .5, d / D); if (!sd && rd.y < 0.) F.col = mix(wallC, vec3(.42,.39,.33), .6) * mix(1., .6, d / D);
    vec2 ex = h + l.xy / max(l.z, .05) * d; if (sunny > 0. && (ex.x < 0. || ex.x > S.x || ex.y < 0. || ex.y > S.y)) F.col *= .5;
    return;
  }
  vec2 ex = q + l.xy / max(l.z, .05) * D; float sh = sunny * (1. - in2(ex, vec2(0.), S, vec2(.03)));
  float rec = mix(.62, 1., smoothstep(0., .3, S.y - q.y)) * mix(.8, 1., smoothstep(0., .12, min(q.x, S.x - q.x)));   // the head and jambs keep light off the glass
  vec2 e = min(q, vec2(S.x, hq) - q); if (kind == 12 && q.y > S.y - S.x * .5) e.y = min(e.y, S.x * .5 - length(q - vec2(S.x * .5, S.y - S.x * .5))); bool home = kind < 4 || kind == 12; float fw = kind == 4 ? .035 : kind == 5 ? .06 : .055;
  float fr = 1. - clamp((min(e.x, e.y) - fw) / max(px.x, 1e-4) + .5, 0., 1.), lowS = 0.;
  if (kind == 6) {
    /* a door: panels, a glazed light in some, a transom over it */
    float ty = S.y - .42, tr = band(q.y - ty, .035, px.y); vec2 d = vec2(q.x / S.x, q.y / ty); bool dbl = S.x > 1.5; if (dbl) d.x = fract(d.x * 2.);
    vec3 paint = r1 < .25 ? vec3(.018,.02,.022) : r1 < .45 ? vec3(.02,.06,.04) : r1 < .62 ? vec3(.16,.025,.02) : r1 < .8 ? vec3(.12,.06,.03) : vec3(.03,.05,.1);
    if (q.y < ty) {
      vec2 pn = abs(vec2(d.x - .5, fract(d.y * 2.) - .5)); float gz = step(.5, r2) * step(.5, d.y), inn = step(pn.x, .3) * step(pn.y, .36), edge = inn - step(pn.x, .27) * step(pn.y, .335);
      F.col = paint * (1. - .45 * edge) * rec; F.ro = .38; F.n = vec3(0., 0., 1.);
      if (inn - edge > .5 && gz > .5) { F.col = vec3(.02); F.ro = .06; F.sp = .09; F.em = vec3(1.,.66,.36) * .5 * uFn * step(.4, r3); }
      float kb = length((vec2(d.x * S.x / (dbl ? 2. : 1.), q.y) - vec2(.14, 1.02))); if (kb < .035) { F.col = vec3(.5,.36,.14); F.ro = .25; F.sp = .5; }
      F.col = mix(F.col, F.col * .5, sh); if (fr > .5) F.col = paint * .8 * rec; return;
    }
    fr = max(fr, tr);
  } else if (kind == 5) {
    float n = max(1., floor(S.x / 1.6 + .5)), bx = abs(fract(q.x / S.x * n + .5) - .5) * S.x / n; fr = max(fr, max(band(bx, .035, px.x), band(q.y - (S.y - .62), .03, px.y)));
    if (q.y < .1) fr = 1.;
  } else if (kind == 11) { float bx = abs(fract(q.x / S.x * 4. + .5) - .5) * S.x * .25, by = abs(fract(q.y / S.y * 5. + .5) - .5) * S.y * .2; fr = max(fr, max(band(bx, .016, px.x), band(by, .016, px.y))); fr = max(fr, max(band(q.x - S.x * .25, .03, px.x), band(q.x - S.x * .75, .03, px.x))); }
  else if (kind == 7) { float n = max(1., floor(S.x / 1.1 + .5)), bx = abs(fract(q.x / S.x * n + .5) - .5) * S.x / n; fr = max(fr, band(bx, .025, px.x)); }
  else if (kind == 3) { fr = max(fr, max(band(q.x - S.x * .5, .04, px.x), band(q.y - S.y * .72, .035, px.y))); }
  else if (home) {
    float m = S.y * (.5 + .0 * r1); lowS = step(q.y, m); fr = max(fr, band(q.y - m, .032, px.y));
    if (kind >= 1 && kind < 3) fr = max(fr, band(q.x - S.x * .5, .013, px.x));
    if (kind == 2) { fr = max(fr, max(band(abs(q.x - S.x * .5) - S.x * .17, .011, px.x), band(abs(q.y - m) - S.y * .245, .011, px.y))); fr = kind == 2 ? max(fr, 0.) : fr; }
    /* the top sash stands proud and drops a thin shadow on the lower one */
    rec *= 1. - .45 * lowS * (1. - smoothstep(0., .07, m - .03 - q.y));
  }
  /* what hangs behind the glass */
  float night = uFn, on = step(r3, litShare * (.25 + .75 * night)), lamp = on * mix(.1, 1., night), rm = gRm < 0. ? id : gRm; if (gLm >= 0.) lamp = gLm;
  /* shops: some shut and dark, some with one light left on, the rest open, none the same brightness */
  if (kind == 5) { float st = gSt < 0. ? id : gSt, o = fh(vec2(st, 6.)); lamp = (o < .26 ? .04 : o < .46 ? .2 : .42 + .5 * fh(vec2(st, 7.))) * mix(.55, 1., night); }
  F.col = vec3(.02); if (gDeep > 0.) facRoom(q, S, rd, rm, lamp, kind, F); if (gDeep < 1.) { Fac f2 = F; facFlat(q, S, rm, lamp, kind, f2); F.col = mix(f2.col, F.col, gDeep); F.em = mix(f2.em, F.em, gDeep); }
  vec2 b = q + rd.xy / rd.z * .07; float cov = 0.; vec3 cc = vec3(0.);
  if (home) {
    float same = fh(vec2(floor(id * .5), 9.));
    if (r1 < .4) { float drop = S.y * clamp(mix(r2, same, .5) * 1.05, .12, .96); float slat = r2 > .45 ? mix(1., .7 + .3 * smoothstep(.15, .5, fract(b.y * 20.)), clamp(1. - px.y * 14., 0., 1.)) : 1.; cov = step(S.y - drop, b.y); cc = mix(vec3(.6,.55,.44), vec3(.68,.67,.63), step(.3, r3)) * slat; if (abs(b.y - S.y + drop) < .03) cc *= .75; }
    else if (r1 < .66) { float half_ = S.x * (r2 < .3 ? .5 : .16 + .16 * r2), dx = min(b.x, S.x - b.x); cov = step(dx, half_ * (1. - .25 * smoothstep(S.y * .75, S.y * .3, b.y) * step(.3, r2))); float f = .68 + .32 * sin(b.x * 62. + sin(b.y * 2. + id) * 1.4); f = mix(f, .75, clamp(px.x * 14., 0., 1.));
      cc = (r3 < .5 ? vec3(.62,.59,.52) : r3 < .7 ? vec3(.34,.1,.08) : r3 < .85 ? vec3(.12,.2,.18) : vec3(.4,.33,.2)) * f; if (r2 < .3) cov *= .8; }
    else if (r1 > .93 && b.y < S.y * .24) { float pl = fnz(b * vec2(13., 15.) + id); cov = step(b.y / (S.y * .24), pl * 1.3); cc = vec3(.05,.11,.03); }
  } else if (kind == 7 || kind == 4 || kind == 11) { float drop = S.y * r2 * step(r1, .45); cov = step(S.y - drop, b.y) * .9; cc = vec3(.5,.49,.46); }
  /* the display ledge: each kind of shop puts out its own things, rounded by the light, with a label or a fold, and gaps between */
  if (kind == 5) { vec2 v = q + rd.xy / rd.z * .55; float ty = floor(fh(vec2(gSt < 0. ? id : gSt, 12.)) * 3.99), pit = ty < .5 ? 6.5 : ty < 1.5 ? 2.4 : ty < 2.5 ? 4.2 : 5., n = floor(v.x * pit), s1 = fh(vec2(n, id)), s2 = fh(vec2(n + 7., id)), g2 = fh(vec2(floor(n / 3.), id + 3.)), dx = (fract(v.x * pit) - .5) * 2., y = v.y - .3;
    if (y < 0.) { cov = 1.; cc = vec3(.17,.13,.1) * (y > -.03 ? 1.5 : 1.); }
    else { float hh = ty < .5 ? .16 + .2 * g2 : ty < 1.5 ? .1 + .5 * s1 : ty < 2.5 ? .3 : .12 + .2 * s1, wd = ty < .5 ? .8 : ty < 1.5 ? .7 : ty < 2.5 ? (y > .17 ? .22 : .5) : .72 - .3 * smoothstep(hh * .6, hh, y);
      if (s2 > .3 && y < hh && abs(dx) < wd) { cov = 1.; vec3 tone = .5 + .5 * cos(6.283 * (g2 + vec3(0., .33, .62))); float r = sqrt(max(0., 1. - dx * dx / (wd * wd)));
        cc = ty < .5 ? mix(mix(vec3(.5,.46,.38), tone * .5, .4), vec3(.66,.62,.54), step(.3 * hh, y) * step(y, .66 * hh) * .7) : ty < 1.5 ? mix(vec3(.45), tone * .4, .4) * (.7 + .3 * step(.2, fract(y * 14.))) : ty < 2.5 ? mix(vec3(.04,.1,.05), vec3(.26,.1,.04), s1) + .4 * step(.05, y) * step(y, .12) : mix(vec3(.62,.6,.55), vec3(.12,.2,.34), step(.55, s1) * .7); cc *= .4 + .6 * r; } } }
  F.col = mix(F.col, cc * (.42 + .1 * r3), cov); F.em = mix(F.em, cc * facHue(rm, kind) * lamp * .6, cov);
  F.em *= rec; F.col *= mix(1., .55, sh) * rec;
  /* old glass is never flat: each pane leans its own way and swims a little */
  vec2 pane = vec2(floor(q.x / S.x * (kind == 5 || kind == 7 ? max(1., floor(S.x / 1.6 + .5)) : kind == 2 ? 3. : 1.)), lowS); float wob = kind == 4 ? .008 : .014;
  F.n = vec3((fh(pane + id) - .5) * wob + (fnz(q * .9 + id) - .5) * wob * .35, (fh(pane + id + 5.) - .5) * wob + (fnz(q * .7 + id + 40.) - .5) * wob * .35, 1.);
  F.ro = .05; F.sp = kind == 4 ? .2 : .15;
  float dirt = fnz(q * 5. + id) * smoothstep(.3, 0., min(e.x, e.y)) * .5; F.col += vec3(.06,.055,.045) * dirt; F.ro += dirt * .12;
  if (fr > 0.) { float lit = mix(1., .5, sh) * rec; F.col = mix(F.col, sash * lit, fr); F.em *= 1. - fr; F.ro = mix(F.ro, .5, fr); F.sp = mix(F.sp, .04, fr); F.n = mix(F.n, vec3(0., 0., 1.), fr); }
}

/* masonry, at the size of masonry */
void facWall(vec2 p, vec2 px, vec3 base, int wall, float seed, bool low, inout Fac F){
  F.em = vec3(0.); F.n = vec3(0., 0., 1.); F.ro = .88; F.sp = .04; float fade = 1. - smoothstep(.02, .09, px.y);
  float big = fnz(p * .37 + seed) * .6 + fnz(p * 1.3 + seed * 2.) * .4; vec3 c = base * (.84 + .32 * big);
  if (wall == 0) {
    vec2 uv = p / .94 + vec2(fh(vec2(seed, 1.)), 0.); vec3 t = texture2D(uBrick, uv).rgb / .4; c *= mix(vec3(1.), mix(vec3(dot(t, vec3(.33))), t, .25), .92);
    if (fade > 0.) { vec2 b = vec2(floor(p.x * 4.7 + .5 * mod(floor(p.y * 15.), 2.)), floor(p.y * 15.)); float bh = fh(b + seed); c *= 1. + (bh - .5) * .2 * fade; F.ro -= .2 * step(.8, bh) * fade; vec2 nn = texture2D(uBrickN, uv).xy * 2. - 1.; F.n = normalize(vec3(nn * fade * .9, 1.)); }
    vec2 pc = floor(p * vec2(.31, .52) + seed); if (fh(pc) > .93) c = mix(c, c * vec3(1.16,1.1,1.02), .8);
  } else if (wall == 1) { vec3 t = texture2D(uStone, p * vec2(.5, .5)).rgb / .4; c *= mix(vec3(1.), t, .8); F.ro = .82; }
  else if (wall == 2) { c *= .92 + .16 * fnz(p * 9.); float j = max(band(fract(p.y / .62) * .62 - .31, .006, px.y), 0.); c *= 1. - .4 * j; }
  else if (wall == 4) { /* thermal granite in sawn slabs, each from a different part of the block, open joints, a pale vein here and there */
    float r = floor(p.y / .76), x = p.x + .76 * mod(r, 2.) + seed; vec2 i = vec2(floor(x / 1.52), r), q = vec2(fract(x / 1.52) * 1.52, p.y - r * .76), e = min(q, vec2(1.52, .76) - q); float h = fh(i + 3.), j = max(band(e.x, .007, px.x), band(e.y, .007, px.y));
    c *= .85 + .28 * h; float vn = abs(fnz(p * vec2(1.1, 2.3) + i * 5.3) - .5); c = mix(c, c * 1.7 + .02, smoothstep(.03, .0, vn) * step(.62, fh(i + 11.)) * .6); c *= 1. + (fnz(p * 55.) - .5) * .4 * clamp(1. - px.y * 40., 0., 1.); c *= 1. - .6 * j; F.ro = .7 + .16 * h; F.n = normalize(vec3((h - .5) * .012, (fh(i + 8.) - .5) * .012, 1.)); }
  else { F.ro = .45; F.sp = .06; }
  /* rain and soot: long pale and dark runs down the wall, and the darker first metre by the pavement */
  float run = fnz(vec2(p.x * 2.6 + seed, p.y * .11)); c *= 1. - .2 * smoothstep(.55, .95, run);
  if (low) { float g = 1. - smoothstep(.1, 1.5, p.y + (fnz(p * vec2(2.1, 3.)) - .5) * .7); c *= 1. - .42 * g; float wt = 1. - smoothstep(.12, .5, p.y + (fnz(p * vec2(1.3, 2.)) - .5) * .5); c *= 1. - .3 * wt; F.ro = mix(F.ro, .6, wt * .6); }
  F.col = c;
}

/* a flat roof seen from above: parapet, felt in strips, patches, a bulkhead, plant and vents with their shadows */
void facRoof(vec2 p, vec2 S, vec2 px, vec3 l, vec3 base, float seed, inout Fac F){
  float r = fh(vec2(seed, 31.)); vec3 c = r < .4 ? vec3(.06,.058,.055) : r < .66 ? vec3(.17,.16,.145) : r < .88 ? vec3(.33,.33,.32) : vec3(.13,.075,.055); c *= .7 + .5 * fnz(p * .33 + seed) + .16 * fnz(p * 1.7);
  float fine = 1. - smoothstep(.25, 1., px.x + px.y); c *= 1. - .22 * fine * band(fract(p.x) - .5, .03, px.x); if (fh(floor(p * .21) + seed) > .8) c = mix(c, vec3(.045), .5);
  F.ro = .92; F.n = vec3(0., 0., 1.); if (S.x < 4. || S.y < 4.) { F.col = c; return; }
  vec2 e = min(p, S - p), sh = l.z > .1 ? clamp(-l.xy / l.z, -1.5, 1.5) : vec2(.4); float ed = min(e.x, e.y); vec2 s = p - sh * .9; float es = min(min(s.x, s.y), min(S.x - s.x, S.y - s.y)); if (ed > .35 && es < .35) c *= .5;
  vec2 cell = max(vec2(4.5), S / max(vec2(1.), floor(S / 6.))), i = floor(p / cell), q = p - i * cell; float h = fh(i + seed), h2 = fh(i + seed + 7.), h3 = fh(i + seed + 13.);
  if (h > .42) { vec2 a = vec2(.9 + 1.2 * h2, .9 + 1.6 * h3), o = cell * .5 - a * .5 + (vec2(h3, h2) - .5) * .8; float ht = h > .84 ? 2.4 : .9; if (h > .84) a *= 1.5; float in_ = in2(q, o, o + a, px), sd = in2(q, o + min(sh * -ht, 0.), o + a + max(sh * -ht, 0.), px + .05); c = mix(c, c * .42, sd * (1. - in_)); vec3 u = h > .84 ? mix(base, vec3(.2), .3) : h2 < .5 ? vec3(.42,.43,.43) : vec3(.24,.25,.25); if (h <= .84 && fine > 0.) u *= 1. - .5 * step(length(fract((q - o) / a * vec2(1., 2.)) - .5), .36); c = mix(c, u, in_); }
  if (ed < .35) c = mix(base, vec3(.4,.38,.34), .6) * (.8 + .3 * fnz(p * 2.)); F.col = c; }

void facade(out Fac F){
  vec3 N = normalize(vFn); if (!gl_FrontFacing) N = -N; vec3 ray = normalize(vFw - cameraPosition), Tn = normalize(vec3(N.z, 0., -N.x) + vec3(1e-5, 0., 0.)), Bn = cross(N, Tn);
  vec2 S = vFa.zw, p = vFa.xy, W0 = vec2(dot(vFw, Tn), vFw.y); vec2 px = max(fwidth(p), vec2(1e-4)); vec4 C = vFc, D = vFd; vec3 base = vFb.rgb; float seed = vFb.w; bool bare = S.x <= 0. && S.y <= 1.0001 && vFd.x <= 0.;
  if (bare) { p = W0; px = max(fwidth(W0), vec2(1e-4)); base = uFtint; seed = 3.; C = vec4(1., 1., 0., 0.); D = vec4(1.2, 1.9, uFkind, uFlit); S = vec2(0., 3.3); }
  float ls = D.w; bool low = ls >= 2.; if (low) ls -= 2.; int kw = int(D.z + .5), wall = kw / 20, kind = kw - wall * 20;
  float u = -dot(ray, N); vec3 rd = vec3(dot(ray, Tn), dot(ray, Bn), max(u, .04)), l = vec3(0., 1., 0.);
#if NUM_DIR_LIGHTS > 0
  { vec3 q = directionalLights[0].direction; q = (vec4(q, 0.) * viewMatrix).xyz; if (dot(directionalLights[0].color, vec3(1.)) > .6) l = vec3(dot(q, Tn), dot(q, Bn), dot(q, N)); }
#endif
  F.n = vec3(0., 0., 1.); F.em = vec3(0.); F.sp = .04; F.ro = .9;
  if (kind == 9 && N.y > .75 && S.x > 0.) { facRoof(p, S, px, vec3(l.x, l.y, l.z), base, seed, F); return; }
  if (kind == 9 || abs(N.y) > .75) { F.col = vec3(.055,.054,.052) * (.7 + .6 * fnz(vFw.xz * .6)); F.ro = .93; if (kind == 8 && N.y > .7) F.col = base * (.62 + .3 * fnz(vFw.xz * 3.)); if (N.y < -.7) F.col = base * .4; return; }
  if (kind == 8) { facWall(p, px, base, wall, seed, low, F); return; }
  if (kind == 10) { float r = fract(p.y * 9.); F.col = mix(vec3(.24,.25,.26), base, .4) * (.7 + .3 * smoothstep(0., .5, r)) * (.8 + .3 * fnz(p * vec2(3., 1.))); F.n = normalize(vec3(0., (r - .5) * .9 * clamp(1. - px.y * 9., 0., 1.), 1.)); F.ro = .5; F.sp = .1; return; }
  { float dd = distance(vFw, cameraPosition); gDeep = 1. - smoothstep(uFdeep * .72, uFdeep, dd); }
  if (C.x < .5) { gSt = floor(seed); facWin(p, S, rd, l, px, base, seed, floor(seed) * 7. + 1. + floor(fract(seed) * 997.), kind, ls, low, F); return; }
  bool inf = S.x <= 0.; float bw = inf ? 2.6 : S.x / C.x, top = S.y - C.w, fhh = max(.5, (top - C.z) / C.y), nx = floor(p.x / bw), y = p.y - C.z; float ny = floor(y / fhh); vec2 q = vec2(p.x - nx * bw, y - ny * fhh); float id = nx + ny * 57. + floor(seed * 13.);
  float far = smoothstep(.22, .8, max(px.x / D.x, px.y / D.y)), lit1 = ls * uFn;
  if (kind == 4) {
    /* a curtain wall: mullions, a spandrel at each slab, offices behind */
    float sp = fhh * .27; bool span = q.y < sp || p.y > top || y < 0.; vec2 w = vec2(bw, fhh - sp);
    if (span) { F.col = mix(base, vec3(.03,.035,.04), .45); F.ro = .16; F.sp = .1; F.n = vec3((fh(vec2(id, 1.)) - .5) * .012, (fh(vec2(id, 2.)) - .5) * .012, 1.); }
    else { float ri, on = facRun(nx, ny, seed, ls, ri); gRm = ri; gLm = on * mix(.05, .5, uFn) * (.45 + .75 * fh(vec2(ri, 8.))); gDeep *= 1. - smoothstep(.12, .3, px.y); facWin(q - vec2(0., sp), w, rd, l, px, base, seed, id, 4, 0., low, F); F.col = mix(F.col, F.col * base * 5., .5) + base * .05; }
    float mu = max(band(q.x - bw * step(bw * .5, q.x), .035, px.x), band(q.y - sp, .03, px.y)); F.col = mix(F.col, mix(vec3(.2), base, .3), mu); F.ro = mix(F.ro, .4, mu); F.em *= 1. - mu;
    return;
  }
  vec2 w = D.xy; bool storefront = low && C.z > 3.2 && y < 0.;
  vec3 trim = fh(vec2(seed, 21.)) < .6 ? vec3(.5,.46,.38) : fh(vec2(seed, 22.)) < .5 ? base * .72 : vec3(.2,.13,.1);
  if (storefront) {
    /* the ground floor of a tower: piers of stone and a shop window between them */
    float sw = inf ? 5.2 : S.x / max(1., floor(S.x / 5.4 + .5)), sx = p.x - floor(p.x / sw) * sw; vec2 a = vec2(.45, .5), b = vec2(sw - .45, C.z - 1.15);
    if (sx > a.x && sx < b.x && p.y > a.y && p.y < b.y) { facWin(vec2(sx, p.y) - a, b - a, rd, l, px, vec3(.3,.28,.24), seed, floor(p.x / sw) + floor(seed * 13.), 5, .5, low, F); return; }
    facWall(p, px, mix(vec3(.42,.39,.33), base, .25), 1, seed, low, F); if (p.y > C.z - 1.05 && p.y < C.z - .3 && sx > .4 && sx < sw - .4) F.col = mix(vec3(.03), .5 * vec3(fh(vec2(id, 1.)), .2, .15), step(.6, fh(vec2(floor(p.x / sw), seed)))); return;
  }
  vec2 a = vec2((bw - w.x) * .5, (fhh - w.y) * .42), o = q - a; bool zone = y >= 0. && p.y < top && ny < C.y - .001 + (inf ? 1e3 : 0.); bool shut = fh(vec2(id, 31.)) > .985; float ofc = 0.; if (kind == 7) { float ri; ofc = facRun(nx, ny, seed, ls, ri); gRm = ri; gLm = ofc * mix(.05, .55, uFn) * (.45 + .75 * fh(vec2(ri, 8.))); }
  if (zone && !shut && o.x > 0. && o.x < w.x && o.y > 0. && o.y < facHead(o.x, w, kind)) {
    if (far < 1.) facWin(o, w, rd, l, px, base, seed, id, kind, ls, low, F);
    if (far > 0.) { float on = kind == 7 ? ofc * .6 : step(fh(vec2(id, 4.)), ls * (.25 + .75 * uFn)); F.col = mix(F.col, vec3(.05,.052,.055) + .16 * step(fh(vec2(id, 1.)), .3), far); F.ro = mix(F.ro, .14, far); F.sp = .13; F.em = mix(F.em, on * facHue(gRm < 0. ? id : gRm, kind) * (.25 + .4 * fh(vec2(id, 8.))) * mix(.06, 1., uFn), far); F.n = mix(F.n, vec3((fh(vec2(id, 1.5)) - .5) * .02, (fh(vec2(id, 2.5)) - .5) * .02, 1.), far); }
    return;
  }
  facWall(p, px, base, wall, seed, low, F);
  { float dn = top - p.y; if (C.w > .2 && dn > 0. && dn < 2.2) F.col *= 1. - .34 * (1. - dn / 2.2) * smoothstep(.3, .8, fnz(vec2(p.x * 1.9 + seed, .5))) - .16 * smoothstep(.5, 0., dn); }   // soot under the cornice, in runs
  if (p.y > top) { /* the cornice or the parapet: bands of shade under each step, a row of brackets */
    float k = (p.y - top) / max(C.w, .1); F.col = mix(F.col, trim, .85); F.col *= k < .22 ? .62 : k < .3 ? 1.1 : k > .86 ? 1.15 : .9; if (k > .3 && k < .62) F.col *= mix(1., .6, step(.45, fract(p.x * 1.9)) * clamp(1. - px.x * 1.5, 0., 1.)); F.n = k < .3 ? normalize(vec3(0., -.5, 1.)) : F.n; return; }
  if (zone && !shut) {
    float sill = in2(o, vec2(-.1, -.12), vec2(w.x + .1, 0.), px), lin = kind > 10 ? 0. : in2(o, vec2(-.12, w.y), vec2(w.x + .12, w.y + .2), px); if (kind > 10 && o.x > -.24 && o.x < w.x + .24) { float up = o.y - facHead(clamp(o.x, 0., w.x), w, kind); if (kind == 12) up = o.y > w.y - w.x * .5 ? length(o - vec2(w.x * .5, w.y - w.x * .5)) - w.x * .5 : -1.; if (up > 0. && up < .34 && o.y > w.y - w.x * (kind == 12 ? .5 : .15) - .02) { float an = kind == 12 ? atan(o.x - w.x * .5, o.y - w.y + w.x * .5) * w.x * .5 : o.x; F.col *= .74 * (1. - .4 * band(fract(an * 9.) - .5, .07, px.x * 9.) * (1. - smoothstep(.02, .06, px.x))); } }
    F.col = mix(F.col, trim * (.9 + .2 * fnz(p * 6.)), max(sill, lin)); if (wall == 0) F.n = mix(F.n, vec3(0., 0., 1.), max(sill, lin));
    /* the ledges throw a short shadow, and the rain that runs off a sill leaves its tail on the wall */
    if (l.z > .03) { vec2 s = o + l.xy / l.z * .1; F.col *= 1. - .42 * in2(s, vec2(-.1, -.12), vec2(w.x + .1, 0.), px + .02) * step(o.y, -.12); }
    float len = .35 + .7 * fh(vec2(id, 14.)), dn = -.12 - o.y; if (dn > 0. && dn < len && o.x > -.1 && o.x < w.x + .1) { float edge = max(smoothstep(.3, 0., abs(o.x + .02)), smoothstep(.3, 0., abs(o.x - w.x - .02))); F.col *= 1. - .34 * (1. - dn / len) * (.35 * fnz(vec2(o.x * 13., id)) + .75 * edge); }
  }
  if (low && C.z > .4 && p.y < C.z) { float b = band(p.y - C.z + .12, .12, px.y); F.col = mix(F.col, trim, b); }
  if (inf && wall == 1) F.col *= 1. - .25 * band(q.y, .05, px.y);
}
`;

type Mat = T.MeshStandardMaterial;
let gray: T.DataTexture | null = null;
const tex: Record<string, { value: T.Texture }> = {};
function surf(file: string, srgb: boolean) {
  let u = tex[file]; if (u) return u;
  if (!gray) { gray = new T.DataTexture(new Uint8Array([170, 170, 255, 255]), 1, 1); gray.needsUpdate = true; }
  u = tex[file] = { value: gray };
  if (DOM) new T.TextureLoader().load(`assets/museum/surfaces/${file}`, (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; u.value = t; });
  return u;
}
/* one night dial a kit, moved by its clock */
const dials = new WeakMap<Kit, { readonly value: number }>();
function dial(k: Kit) {
  let d = dials.get(k);
  if (!d) { d = { get value() { return k.o.dynamic ? Math.min(1, k.night * 1.15 + k.dusk * 0.55) : k.authoredNight ? 1 : 0.15; } }; dials.set(k, d); }
  return d;
}
const seenMat = new WeakMap<Kit, Map<string, Mat>>();
export function facadeMaterial(k: Kit, spec: FacadeSpec): Mat {
  let by = seenMat.get(k); if (!by) seenMat.set(k, (by = new Map()));
  const key = JSON.stringify(spec); const had = by.get(key); if (had) return had;
  const col = new T.Color(spec.tint), q = k.o.quality === 'high' ? '' : '_s', kind = (spec.card ?? (spec.glass ? KIND.curtain : KIND.sash1)) + 20 * (spec.glass ? 3 : 0);
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  const u = { uFn: dial(k), uFlit: { value: spec.lit }, uFtint: { value: col }, uFkind: { value: kind }, uFdeep: { value: q ? 25 : 170 }, uBrick: surf(`../surfaces9/brick_c${q}.jpg`, true), uBrickN: surf(`brick_n${q}.jpg`, false), uStone: surf(`ashlar_c${q}.jpg`, true) };
  m.onBeforeCompile = (sh) => {
    if (!sh.fragmentShader.includes('#include <lights_physical_fragment>')) return;   // the surface pass draws the plain wall
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute vec4 facA, facB, facC, facD; flat varying vec4 vFb, vFc, vFd; varying vec4 vFa; varying vec3 vFw, vFn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 fm = modelMatrix; vFa = facA; vFb = facB; vFc = facC; vFd = facD;
      #ifdef USE_INSTANCING
        fm = fm * instanceMatrix; vec3 fs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec3 fa = abs(normal); vec2 f2 = fa.x > .5 ? fs.zy : fa.y > .5 ? fs.xz : fs.xy; vFa *= f2.xyxy; vFb.w += fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 97.;
      #endif
      vFw = (fm * vec4(position, 1.)).xyz; vFn = mat3(fm) * normal; }`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', HEAD + 'void main() {\n  Fac fac; facade(fac);')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = fac.col;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fac.ro;')
      .replace('#include <normal_fragment_maps>', `{ vec3 fN = normalize(vFn) * faceDirection, fT = normalize(vec3(fN.z, 0., -fN.x) + vec3(1e-5, 0., 0.)), fB = cross(fN, fT); normal = normalize((viewMatrix * vec4(fT * fac.n.x + fB * fac.n.y + fN * fac.n.z, 0.)).xyz); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = fac.em;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.45));')   // the sun in a hundred panes is a sheen, not a burnt grid
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.specularColor = material.specularColorBlended = vec3(fac.sp);');
  };
  m.customProgramCacheKey = () => 'facade11';
  m.userData.facade = spec;
  by.set(key, m);
  return m;
}

/* ---------- numbers for a face ---------- */
const NEUTRAL = [0x9c8d76, 0x7a5646, 0x6e4a3c, 0xa89a84, 0x8b8a86, 0x5e4438, 0xb3a68e, 0x74706a];
export function faceFor(W: number, H: number, spec: FacadeSpec, seed: number, ground: boolean): Face {
  const c = new T.Color(spec.tint), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); let glass = !!spec.glass, rgb = c;
  /* the slate colours a skyline is asked for are the colour of distance, not of a building: pick a real one and lean on it */
  if (!glass && hsl.l < 0.32 && !(c.r > c.b * 1.35)) { const r = h1(seed, 5); if (r > 0.74) { glass = true; rgb = c.clone().lerp(new T.Color(0x2c3f4c), 0.6); } else rgb = new T.Color(NEUTRAL[Math.floor(r * 10.8) % 8]).lerp(c, 0.18); }
  /* a painted tint is brighter than fired clay: strong reds come down toward the grey in them */
  rgb = rgb.clone(); { const y = rgb.r * 0.3 + rgb.g * 0.59 + rgb.b * 0.11; if (rgb.r > rgb.b * 1.7) rgb.lerp(new T.Color(y, y, y), 0.22); } rgb.multiplyScalar(0.88 + 0.24 * h1(seed, 6));
  const base: Face = { bays: 1, floors: 1, g0: 0, tb: 0, ww: 1.15, wh: 1.85, kind: KIND.blank, wall: glass ? WALL.metal : rgb.r > rgb.b * 1.7 ? WALL.brick : WALL.stone, lit: spec.lit, ground, rgb, seed };
  if (spec.fix && W > spec.fix.bay * 0.7) { const q = spec.fix, g0 = q.g0 ?? 0, tb = q.tb ?? 1; return { ...base, rgb: new T.Color(spec.tint).multiplyScalar(0.94 + 0.12 * h1(seed, 6)), wall: q.wall ?? WALL.brick, kind: q.kind, bays: Math.max(1, Math.round(W / q.bay)), floors: Math.max(1, Math.round((H - g0 - tb) / q.fh)), g0, tb, ww: q.ww, wh: q.wh, lit: spec.lit }; }
  if (W < 1.7 || H < 2.6) return base;
  if (glass) return { ...base, kind: KIND.curtain, bays: Math.max(1, Math.round(W / 1.5)), floors: Math.max(1, Math.round((H - (ground ? 5 : 0)) / 3.9)), g0: ground && H > 14 ? 5 : 0, ww: 1.4, wh: 2.6, lit: Math.min(0.75, spec.lit * 1.3 + 0.12) };
  const bay = 2.3 + 0.8 * h1(seed, 7), bays = Math.max(1, Math.round(W / bay)), bw = W / bays, g0 = ground && H > 11 ? 4.6 : ground && H > 6 ? 1 : 0, tb = H > 7 ? 1 : 0.3, floors = Math.max(1, Math.round((H - g0 - tb) / 3.3)), fh = (H - g0 - tb) / floors;
  const office = h1(seed, 8) > 0.8 && H > 26;
  return { ...base, kind: office ? KIND.office : [0, 0, 1, 3, 2][Math.floor(h1(seed, 9) * 5)], bays, floors, g0, tb, ww: office ? Math.min(2, bw * 0.72) : Math.min(1.05 + 0.3 * h1(seed, 10), bw * 0.56), wh: Math.min(office ? 1.7 : 1.7 + 0.25 * h1(seed, 11), fh * 0.6), lit: Math.min(0.6, spec.lit * 1.1 + 0.1) };
}
/* gives a geometry its numbers. `g` is one piece already standing in the room, not indexed; `o` is where it came from. */
export function dressFacade(g: T.BufferGeometry, o: T.Mesh, spec: FacadeSpec) {
  if (g.attributes.facA) return;
  for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
  const n = g.attributes.position.count, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4), D = new Float32Array(n * 4), P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv, unit = spec.unit ?? 1;
  g.computeBoundingBox(); const bb = g.boundingBox!, sc = o.getWorldScale(new T.Vector3()), ctr = bb.getCenter(new T.Vector3());
  const par = (o.geometry as T.BoxGeometry).parameters as Record<string, number> | undefined, type = o.geometry.type, seed = Math.floor(h1(Math.round(ctr.x * 2), Math.round(ctr.z * 2)) * 900) + (spec.seed % 7), ground = bb.min.y < 1.2;
  const put = (i: number, u: number, v: number, W: number, H: number, f: Face) => { A.set([u, v, W, H], i * 4); B.set([f.rgb.r, f.rgb.g, f.rgb.b, f.seed], i * 4); C.set([f.bays, f.floors, f.g0, f.tb], i * 4); D.set([f.ww, f.wh, f.kind + 20 * f.wall, Math.min(0.99, f.lit) + (f.ground ? 2 : 0)], i * 4); };
  const card = (W: number, H: number, i: number): Face => { const slim = Math.min(W, H) < 0.3; return { bays: slim ? 1 : 0, floors: 1, g0: 0, tb: 0, ww: 1, wh: 1, kind: slim ? KIND.blank : spec.card!, wall: slim ? WALL.metal : 0, lit: spec.lit, rgb: new T.Color(spec.reveal ?? 0x8a7a68), seed: spec.seed > 9 ? spec.seed + 0.98 * h1(Math.round(ctr.x * 9) + Math.round(ctr.y * 9) * 5, Math.round(ctr.z * 9)) : Math.floor(h1(Math.round(ctr.x * 9) + i, Math.round(ctr.y * 9) + Math.round(ctr.z * 9) * 7) * 900) }; };
  if ((type === 'BoxGeometry' || type === 'PlaneGeometry') && par && uv && n === (type === 'BoxGeometry' ? 36 : 6)) {
    const w = par.width * sc.x / unit, h = par.height * sc.y / unit, d = (par.depth ?? 0) * sc.z / unit, dims = type === 'BoxGeometry' ? [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]] : [[w, h]];
    dims.forEach(([W, H], q) => { const f = spec.card !== undefined ? card(W, H, 0) : faceFor(W, H, spec, seed, ground); if (Math.abs(N.getY(q * 6)) > 0.75) { f.kind = KIND.roof; f.bays = 1; } for (let i = q * 6; i < q * 6 + 6; i++) put(i, uv.getX(i) * W, uv.getY(i) * H, W, H, f); });
  } else {
    const H = (bb.max.y - bb.min.y) / unit, round = type === 'CylinderGeometry' && par && uv ? Math.PI * 2 * Math.max(par.radiusTop, par.radiusBottom) * sc.x / unit * ((par.thetaLength ?? Math.PI * 2) / (Math.PI * 2)) : 0, f = spec.card !== undefined ? card(2, 2, 0) : faceFor(round || 30, H, spec, seed, ground);
    for (let i = 0; i < n; i++) { const nx = N.getX(i), nz = N.getZ(i), l = Math.hypot(nx, nz) || 1; put(i, round ? uv.getX(i) * round : (P.getX(i) * nz - P.getZ(i) * nx) / l / unit, (P.getY(i) - bb.min.y) / unit, round, H, f); }
  }
  g.setAttribute('facA', new T.BufferAttribute(A, 4)); g.setAttribute('facB', new T.BufferAttribute(B, 4)); g.setAttribute('facC', new T.BufferAttribute(C, 4)); g.setAttribute('facD', new T.BufferAttribute(D, 4));
}
/* the same for the shared piece of an instanced set: each copy scales and seeds itself in the shader */
export function dressInstanced(g: T.BufferGeometry, spec: FacadeSpec) {
  if (g.attributes.facA) return g;
  const q = g.index ? g.toNonIndexed() : g.clone(); (q as { type: string }).type = 'BufferGeometry'; const o = new T.Mesh(g); dressFacade(q, o, spec); return q;
}

/* ---------- walls built face by face ---------- */
export class Walls {
  private p: number[] = []; private n: number[] = []; private uv: number[] = []; private a: number[] = []; private b: number[] = []; private c: number[] = []; private d: number[] = [];
  /* a standing face: lower left corner (seen from outside), outward normal, size, numbers; u0 shifts where it starts across a wider wall */
  face(x: number, y: number, z: number, nx: number, nz: number, W: number, H: number, f: Face, unit = 1) {
    const tx = nz, tz = -nx;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      this.p.push(x + tx * W * u, y + H * v, z + tz * W * u); this.n.push(nx, 0, nz); this.uv.push(u, v); this.a.push(u * W / unit, v * H / unit, W / unit, H / unit); this.nums(f);
    }
  }
  private nums(f: Face) { this.b.push(f.rgb.r, f.rgb.g, f.rgb.b, f.seed); this.c.push(f.bays, f.floors, f.g0, f.tb); this.d.push(f.ww, f.wh, f.kind + 20 * f.wall, Math.min(0.99, f.lit) + (f.ground ? 2 : 0)); }
  roof(x0: number, x1: number, z0: number, z1: number, y: number, f: Face, unit = 1) {
    const r = { ...f, kind: KIND.roof };
    for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { this.p.push(x, y, z); this.n.push(0, 1, 0); this.uv.push(0, 0); this.a.push((x - x0) / unit, (z1 - z) / unit, (x1 - x0) / unit, (z1 - z0) / unit); this.nums(r); }
  }
  /* a block: four faces and a lid; `f` gives the numbers for a face of width W */
  block(cx: number, cz: number, w: number, d: number, y: number, h: number, f: (W: number, side: number) => Face, unit = 1) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    this.face(x0, y, z1, 0, 1, w, h, f(w, 0), unit); this.face(x1, y, z0, 0, -1, w, h, f(w, 1), unit); this.face(x1, y, z1, 1, 0, d, h, f(d, 2), unit); this.face(x0, y, z0, -1, 0, d, h, f(d, 3), unit); this.roof(x0, x1, z0, z1, y + h, f(w, 0), unit);
  }
  /* a length of stone standing out of a face: u along it, v up, o out from the wall (o0 against it, so no back) */
  stick(x: number, y: number, z: number, nx: number, nz: number, u0: number, u1: number, v0: number, v1: number, o0: number, o1: number, f: Face) {
    const tx = nz, tz = -nx, L = u1 - u0, H = v1 - v0, D = o1 - o0, P = (u: number, v: number, o: number) => [x + tx * u + nx * o, y + v, z + tz * u + nz * o];
    const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], W: number, V: number, uo: number, vo: number) => { const q = [a, b, c, a, c, d], uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; for (let i = 0; i < 6; i++) { this.p.push(...q[i]); this.n.push(...n); this.uv.push(...uv[i]); this.a.push(uo + uv[i][0] * W, vo + uv[i][1] * V, W, V); this.nums(f); } };
    quad(P(u0, v0, o1), P(u1, v0, o1), P(u1, v1, o1), P(u0, v1, o1), [nx, 0, nz], L, H, u0, y + v0);
    quad(P(u1, v0, o1), P(u1, v0, o0), P(u1, v1, o0), P(u1, v1, o1), [tx, 0, tz], D, H, u1, y + v0);
    quad(P(u0, v0, o0), P(u0, v0, o1), P(u0, v1, o1), P(u0, v1, o0), [-tx, 0, -tz], D, H, u0, y + v0);
    quad(P(u0, v1, o1), P(u1, v1, o1), P(u1, v1, o0), P(u0, v1, o0), [0, 1, 0], L, D, u0, y + v1);
    quad(P(u0, v0, o0), P(u1, v0, o0), P(u1, v0, o1), P(u0, v0, o1), [0, -1, 0], L, D, u0, y + v0);
  }
  get empty() { return !this.p.length; }
  geometry() {
    const g = new T.BufferGeometry(), s = (k: string, v: number[], n: number) => g.setAttribute(k, new T.Float32BufferAttribute(v, n));
    s('position', this.p, 3); s('normal', this.n, 3); s('uv', this.uv, 2); s('facA', this.a, 4); s('facB', this.b, 4); s('facC', this.c, 4); s('facD', this.d, 4);
    return g;
  }
}
/* the one material every wall the kit builds shares, so a street of buildings is one draw */
export const skin = (k: Kit) => facadeMaterial(k, { seed: 0, lit: 0.3, tint: 0x8a6a58, warm: true });
/* a single opening on a thin box or a plane: a window, a shop window, a door */
export const windowCard = (k: Kit, p: { kind?: number; lit?: number; reveal?: number; seed?: number } = {}) => facadeMaterial(k, { seed: p.seed ?? 1, lit: p.lit ?? 0.35, tint: 0x26303a, warm: true, card: p.kind ?? KIND.sash1, reveal: p.reveal });

/* Forty rooms made their own windows out of a thin box in one dark blue glossy colour. The kit knows one when it sees it
   (cold, dark, polished, thin, the size of a window, off the ground) and hangs the shared window there instead. */
export function asWindow(k: Kit, m: T.Material, w: number, h: number, d: number, y: number): Mat | null {
  const s = m as Mat; if (!s.isMeshStandardMaterial || s.map || s.transparent || s.userData.facade || s.roughness > 0.26 || s.metalness < 0.35 || s.emissiveIntensity * (s.emissive.r + s.emissive.g + s.emissive.b) > 0.4) return null;
  const c = s.color, thin = Math.min(w, d), wide = Math.max(w, d); if (c.b < c.r * 1.15 || c.b > 0.12 || thin > 0.13 || wide < 0.6 || wide > 3.2 || h < 1.1 || h > 4.4 || y - h / 2 < 0.5) return null;
  const seed = Math.floor(s.color.getHex() % 5); return windowCard(k, { kind: h > wide * 1.15 ? [KIND.sash1, KIND.sash2, KIND.sash1, KIND.sash6, KIND.casement][seed] : KIND.office, lit: 0.32 });
}

/* flat panes that came in with a model (one quad each, standing): hides them and hangs the shared window or wall in their place */
export function glaze(k: Kit, mesh: T.Mesh, p: { kind: number; color?: number; lit?: number; wall?: number; out?: number }) {
  const P = mesh.geometry.attributes.position, W = new Walls(), v = new T.Vector3(), rgb = new T.Color(p.color ?? 0x8a7a68); mesh.updateWorldMatrix(true, false); const N = mesh.geometry.attributes.normal, nm = new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i + 3 < P.count; i += 4) {
    v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); if (Math.abs(v.y) > 0.5) continue; const nx = Math.abs(v.x) > Math.abs(v.z) ? Math.sign(v.x) : 0, nz = nx ? 0 : Math.sign(v.z), b = new T.Box3(); for (let j = 0; j < 4; j++) b.expandByPoint(v.fromBufferAttribute(P, i + j).applyMatrix4(mesh.matrixWorld));
    const w = nx ? b.max.z - b.min.z : b.max.x - b.min.x, h = b.max.y - b.min.y, o = p.out ?? 0, blank = p.kind === KIND.blank;
    W.face(nx ? b.min.x + nx * o : nz > 0 ? b.min.x : b.max.x, b.min.y, nx ? (nx > 0 ? b.max.z : b.min.z) : b.min.z + nz * o, nx, nz, w, h, { bays: blank ? 1 : 0, floors: 1, g0: 0, tb: 0, ww: 1, wh: 1, kind: p.kind, wall: p.wall ?? WALL.brick, lit: p.lit ?? 0.35, rgb, seed: 40 + i * 13 + Math.round(b.min.x * 7) % 31 });
  }
  if (W.empty) return; mesh.visible = false; const o = new T.Mesh(W.geometry(), skin(k)); o.receiveShadow = true; k.scene.add(o);
}

/* ---------- a front with its stone ---------- */
/* One whole wall for a building a room makes itself: the shader cuts the openings, and the stone round them is real:
   sills, surrounds, hoods, string courses, quoins, a plinth and a cornice, all in the same draw as the wall. x, z is the
   middle of the wall at its foot, nx, nz the way it looks. */
export type Front = { x: number; y?: number; z: number; nx: number; nz: number; w: number; h: number; bays: number; floors: number; g0?: number; tb?: number; ww: number; wh: number; kind?: number; color: number; wall?: number; trim?: number; tw?: number; seed?: number; lit?: number; ground?: boolean; surround?: number; hood?: 'corn' | 'key' | 'flat'; courses?: readonly number[]; quoin?: boolean; plinth?: number; cornice?: 'dentil' | 'band' };
export function front(k: Kit, p: Front) {
  const { x, y = 0, z, nx, nz, w, h, bays, floors, g0 = 0, tb = 1, ww, wh, kind = KIND.sash1, seed = 7, lit = 0.3, surround = 0, hood, courses = [], quoin, plinth = 0, cornice } = p, hi = k.o.quality === 'high', W = new Walls(), tx = nz, tz = -nx, X0 = x - tx * w / 2, Z0 = z - tz * w / 2;
  const F: Face = { bays, floors, g0, tb, ww, wh, kind, wall: p.wall ?? WALL.brick, lit, ground: p.ground ?? y < 1, rgb: new T.Color(p.color), seed }, S: Face = { ...F, bays: 1, floors: 1, g0: 0, tb: 0, kind: KIND.blank, wall: p.tw ?? WALL.stone, ground: false, rgb: new T.Color(p.trim ?? 0xb8ad98) };
  W.face(X0, y, Z0, nx, nz, w, h, F);
  let n = 0; const st = (u0: number, u1: number, v0: number, v1: number, o: number, o0 = 0) => W.stick(X0, y, Z0, nx, nz, u0, u1, v0, v1, o0, o, { ...S, seed: seed + (n++ % 9) }), bw = w / bays, fh = (h - g0 - tb) / floors;
  for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
    const c = bw * (i + 0.5), a = c - ww / 2, b = c + ww / 2, v = g0 + fh * f + (fh - wh) * 0.42, s = surround;
    st(a - s - 0.1, b + s + 0.1, v - 0.14, v, 0.17);
    if (!hi) continue;
    if (s > 0) { st(a - s, a, v, v + wh, 0.07); st(b, b + s, v, v + wh, 0.07); if (kind < 11) st(a - s, b + s, v + wh, v + wh + s * 1.2, 0.07); }
    if (hood === 'corn') { st(a - s - 0.08, b + s + 0.08, v + wh + s * 1.2, v + wh + s * 1.2 + 0.1, 0.16); st(a - s - 0.16, b + s + 0.16, v + wh + s * 1.2 + 0.1, v + wh + s * 1.2 + 0.2, 0.26); }
    else if (hood === 'key') st(c - 0.13, c + 0.13, v + wh - 0.02, v + wh + s * 1.2 + 0.14, 0.14);
    else if (hood === 'flat' && !s) st(a - 0.14, b + 0.14, v + wh, v + wh + 0.24, 0.05);
  }
  for (const c of courses) { st(0, w, c, c + 0.26, 0.09); st(0, w, c + 0.26, c + 0.36, 0.17); }
  if (plinth) { st(0, w, 0, plinth, 0.1); st(0, w, plinth, plinth + 0.12, 0.16); }
  if (quoin && hi) for (let v = plinth + 0.1, i = 0; v < h - tb - 0.45; v += 0.46, i++) { const q = i % 2 ? 0.62 : 0.4; st(0, q, v, v + 0.43, 0.05); st(w - q, w, v, v + 0.43, 0.05); }
  if (cornice) { st(-0.05, w + 0.05, h - tb, h - tb + 0.3, 0.1); st(-0.1, w + 0.1, h - 0.42, h - 0.18, 0.55); st(-0.16, w + 0.16, h - 0.18, h, 0.7); if (cornice === 'dentil' && hi) for (let i = 0, m = Math.round(w / 0.42); i < m; i++) { const u = w * (i + 0.5) / m; st(u - 0.1, u + 0.1, h - 0.66, h - 0.42, 0.34); } }
  return k.mesh(W.geometry(), skin(k));
}

/* ---------- a New York building ---------- */
const BRICKS = [0x76503f, 0x80503f, 0x644034, 0x8a5f4c, 0x5a4438, 0x8f6c56], PALE = [0xb09674, 0xa58a68, 0xbba888, 0x9b8c78], STONE = [0xbdb19a, 0xcdc2ac, 0xa9a08e], BROWN = [0x6e4c3c, 0x5f4032, 0x7a5646];
export type Building = { u0: number; u1: number; line: number; face: 1 | -1; along?: 'x' | 'z'; y?: number; h: number; depth?: number; seed: number; ground?: 'shop' | 'stoop' | 'plain' | 'back'; color?: number; wall?: number; lit?: number; escape?: boolean; tank?: boolean; bays?: number; sign?: boolean; awning?: boolean; detail?: boolean };
/* One house in a row. `line` is the street wall, `face` the way it looks along the other axis. The openings come from
   the shader; the pieces that break the outline (sills, hoods, cornice, stoop, fire escape, air conditioners, pipes) are
   real boxes set from the same numbers. */
export function building(k: Kit, p: Building) {
  const { u0, u1, line, face, along = 'x', y = 0, h, depth = 12, seed, ground = 'stoop', lit = 0.32, detail = k.o.quality === 'high' } = p, w = u1 - u0, uc = (u0 + u1) / 2, R = (i: number) => h1(seed * 3.7, i);
  const st = R(1), wall = p.wall ?? (st < 0.62 ? WALL.brick : st < 0.8 ? WALL.brown : WALL.stone);
  const list = wall === WALL.brown ? BROWN : wall === WALL.stone ? STONE : R(2) < 0.7 ? BRICKS : PALE, rgb = new T.Color(p.color ?? list[Math.floor(R(3) * list.length)]).multiplyScalar(0.9 + 0.2 * R(4));
  const g0 = ground === 'shop' ? 4.3 : ground === 'stoop' ? 1.25 : ground === 'plain' ? 0.9 : 0.4, tb = 0.95, floors = Math.max(1, Math.round((h - g0 - tb) / (3.15 + 0.35 * R(5)))), bays = p.bays ?? Math.max(2, Math.round(w / (2.15 + 0.5 * R(6)))), bw = w / bays, fh = (h - g0 - tb) / floors;
  const F: Face = { bays, floors, g0, tb, ww: Math.min(1.0 + 0.22 * R(7), bw * 0.58), wh: Math.min(1.75 + 0.3 * R(8), fh * 0.62), kind: [0, 0, 1, 2, 3][Math.floor(R(9) * 5)], wall, lit, ground: y < 1.5, rgb, seed };
  /* a frame of our own: u along the street, o out from the wall */
  const box = (wu: number, hh: number, wo: number, u: number, yy: number, o: number, m: T.Material) => {
    const b = along === 'x' ? k.box(wu, hh, wo, u, y + yy, line + face * o, m) : k.box(wo, hh, wu, line + face * o, y + yy, u, m);
    if ((wu < 0.08 ? 1 : 0) + (hh < 0.08 ? 1 : 0) + (wo < 0.08 ? 1 : 0) > 1 || wu * hh * wo < 0.02) b.castShadow = false; return b;
  };
  /* Sills, hoods, dentils, slats and rails of one building, written straight into one mesh a colour: no back where they
     meet the wall, and hairlines (thinner than a texel of the sun's map) are not drawn a second time for the shadow. */
  const St = new Walls(), trimC = [0xb9ae98, 0xa99c84, 0x5f4538, 0x8f8a80][Math.floor(R(10) * 4)], trim = k.flat(trimC, 0, 0.85), stone_: Face = { ...F, bays: 1, floors: 1, g0: 0, tb: 0, kind: KIND.blank, wall: trimC === 0x5f4538 ? WALL.brown : WALL.stone, ground: false, rgb: new T.Color(trimC) };
  const bins = new Map<T.Material, { p: number[]; n: number[] }[]>(), c3 = [0, 0, 0], h3 = [0, 0, 0], out = along === 'x' ? 2 : 0;
  const part = (wu: number, hh: number, wo: number, u: number, yy: number, o: number, m: T.Material) => {
    if (m.userData.facade) return void box(wu, hh, wo, u, yy, o, m);
    c3[1] = y + yy; h3[1] = hh / 2; c3[out] = line + face * o; h3[out] = wo / 2; c3[2 - out] = u; h3[2 - out] = wu / 2;
    if (m === trim) { const s = (along === 'x' ? face : -face) * u; St.stick(along === 'x' ? 0 : line, y, along === 'x' ? line : 0, along === 'x' ? 0 : face, along === 'x' ? face : 0, s - wu / 2, s + wu / 2, yy - hh / 2, yy + hh / 2, o - wo / 2, o + wo / 2, { ...stone_, seed: seed + (Math.abs(Math.round(u * 3 + yy)) % 7) }); return; }   // stone, not one flat colour, and in the same draw as the wall
    const thin = (wu < 0.08 ? 1 : 0) + (hh < 0.08 ? 1 : 0) + (wo < 0.08 ? 1 : 0) > 1 || wu * hh * wo < 0.02; let bin = bins.get(m); if (!bin) bins.set(m, (bin = [{ p: [], n: [] }, { p: [], n: [] }])); const q = bin[thin ? 1 : 0];
    for (let a = 0; a < 3; a++) for (const d of [-1, 1]) {
      if (a === out && d === -face && o > -0.02 && o - wo / 2 < 0.06 && yy + hh / 2 <= h) continue;
      const b = a === 1 ? 2 : 1, t = 3 - a - b, sg = d * ((t + 1) % 3 === b ? 1 : -1);   // t across, b up, and t x b looks out
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const v = [0, 0, 0]; v[a] = c3[a] + d * h3[a]; v[t] = c3[t] + i * sg * h3[t]; v[b] = c3[b] + j * h3[b]; q.p.push(v[0], v[1], v[2]); for (let e = 0; e < 3; e++) q.n.push(e === a ? d : 0); }
    }
  };
  const W = new Walls(), blank: Face = h > 14 && depth > 10 ? { ...F, bays: Math.max(2, Math.round(depth / 4.6)), kind: 0, ground: false, lit: lit * 0.8 } : { ...F, kind: KIND.blank, bays: 1 }, back: Face = { ...F, g0: 0.6, kind: 0, lit: lit * 0.8 }, back_ = line - face * depth;
  if (along === 'x') { W.face(face > 0 ? u0 : u1, y, line, 0, face, w, h, F); W.face(face > 0 ? u1 : u0, y, back_, 0, -face, w, h, back); W.face(u1, y, Math.max(line, back_), 1, 0, depth, h, blank); W.face(u0, y, Math.min(line, back_), -1, 0, depth, h, blank); W.roof(u0, u1, Math.min(line, back_), Math.max(line, back_), y + h, F); }
  else { W.face(line, y, face > 0 ? u1 : u0, face, 0, w, h, F); W.face(back_, y, face > 0 ? u0 : u1, -face, 0, w, h, back); W.face(Math.min(line, back_), y, u1, 0, 1, depth, h, blank); W.face(Math.max(line, back_), y, u0, 0, -1, depth, h, blank); W.roof(Math.min(line, back_), Math.max(line, back_), u0, u1, y + h, F); }
  k.mesh(W.geometry(), skin(k));
  const metal = k.flat([0x2b332d, 0x3a2b24, 0x8d8672, 0x1f2326, 0x5b3a30][Math.floor(R(11) * 5)], 0.1, 0.6), iron = k.flat(0x1b1e20, 0.45, 0.6), pipe = k.flat(0x6d6a62, 0.35, 0.6);
  /* where the shader put each opening */
  const flip = (along === 'x') === (face > 0) ? 1 : -1, U = (i: number, x = 0.5) => flip > 0 ? u0 + bw * (i + x) : u1 - bw * (i + x), Y = (f: number) => g0 + fh * f + (fh - F.wh) * 0.42;
  const doorBay = ground === 'stoop' || ground === 'plain' ? (R(12) < 0.6 ? 0 : bays - 1) : -1, esc = p.escape ?? (R(13) < 0.38 && bays >= 3 && floors >= 3 && ground !== 'back'), hood = R(14);
  if (detail) for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
    if (f === 0 && i === doorBay) continue;
    const u = U(i), yy = Y(f);
    part(F.ww + 0.2, 0.11, 0.17, u, yy - 0.055, 0.05, trim);
    if (hood < 0.45) part(F.ww + 0.26, 0.2, 0.09, u, yy + F.wh + 0.1, 0.03, trim); else if (hood < 0.72) { part(F.ww + 0.3, 0.09, 0.22, u, yy + F.wh + 0.27, 0.08, trim); part(F.ww + 0.2, 0.2, 0.08, u, yy + F.wh + 0.12, 0.03, trim); }
    if (h1(seed + i * 7, f + 40) < 0.13 && !esc) { part(0.62, 0.4, 0.5, u, yy + 0.21, 0.08, k.flat(0xb9b6ab, 0.1, 0.6)); part(0.54, 0.3, 0.02, u, yy + 0.2, 0.335, k.flat(0x55544f, 0.2, 0.7)); }
  }
  /* the top of the house */
  const cr = R(15);
  if (cr < 0.42) { part(w + 0.1, 0.16, 0.75, uc, h - 0.05, 0.3, metal); part(w + 0.06, 0.14, 0.5, uc, h - 0.2, 0.2, metal); part(w, 0.42, 0.12, uc, h - 0.5, 0.05, metal); part(w, 0.1, 0.22, uc, h - 0.78, 0.08, metal); const nb = Math.max(3, Math.round(w / 0.8)); if (detail) for (let i = 0; i < nb; i++) part(0.12, 0.4, 0.42, u0 + (w * (i + 0.5)) / nb, h - 0.47, 0.2, metal); }
  else if (cr < 0.7) { part(w + 0.06, 0.2, 0.55, uc, h - 0.02, 0.2, trim); part(w + 0.03, 0.16, 0.36, uc, h - 0.2, 0.13, trim); part(w, 0.5, 0.1, uc, h - 0.55, 0.03, trim); if (detail) for (let i = 0, nb = Math.round(w / 0.36); i < nb; i++) part(0.16, 0.13, 0.2, u0 + (w * (i + 0.5)) / nb, h - 0.36, 0.1, trim); }
  else { part(w, 0.12, 0.36, uc, h + 0.03, -0.08, trim); part(w, 0.16, 0.1, uc, h - 0.85, 0.03, trim); if (R(16) < 0.5) part(w * 0.34, 0.6, 0.3, uc, h + 0.36, -0.12, trim); }
  if (detail && R(17) < 0.5) { const u = R(18) < 0.5 ? u0 + 0.16 : u1 - 0.16; const c = along === 'x' ? k.cyl(0.05, h - 1.2, u, y + (h - 1) / 2, line + face * 0.09, pipe, 0.05, 6) : k.cyl(0.05, h - 1.2, line + face * 0.09, y + (h - 1) / 2, u, pipe, 0.05, 6); void c; }
  /* what stands on the roof */
  const roofAt = (wu: number, hh: number, wo: number, u: number, yy: number, o: number, m: T.Material) => part(wu, hh, wo, u, h + yy, o, m);
  if (R(19) < 0.55) roofAt(2.2, 2.3, 2.6, uc + (R(20) - 0.5) * (w - 3), 1.1, -depth * 0.55, metal);
  if (R(21) < 0.7) for (let i = 0; i < 2; i++) roofAt(0.55, 1.3, 0.8, R(22 + i) < 0.5 ? u0 + 0.4 : u1 - 0.4, 0.6, -depth * (0.25 + 0.4 * i), k.flat(0x6a4438, 0, 0.9));
  if (p.tank ?? R(24) < 0.2) { const u = uc + (R(25) - 0.5) * 2, o = -depth * 0.5, wood = k.flat(0x54402f, 0, 0.92), X0 = along === 'x' ? u : line + face * o, Z0 = along === 'x' ? line + face * o : u; for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.13, 2.4, 0.13, X0 + a * 0.85, y + h + 1.2, Z0 + b * 0.85, iron); k.box(2.2, 0.14, 2.2, X0, y + h + 2.4, Z0, iron); k.cyl(1.3, 2.7, X0, y + h + 3.8, Z0, wood, 1.22, 16); for (const q of [0.4, 1.3, 2.2]) k.cyl(1.32, 0.05, X0, y + h + 2.5 + q, Z0, iron, 1.32, 16); k.cyl(1.42, 0.9, X0, y + h + 5.6, Z0, iron, 0.05, 16); }
  /* the ground floor */
  if (ground === 'shop') {
    const dark = k.flat([0x15181a, 0x1d3328, 0x4a1c1a, 0x20242c][Math.floor(R(26) * 4)], 0.1, 0.5), sw = w - 0.7, dw = 1.15, du = u0 + 0.35 + (R(27) < 0.5 ? 0.25 : R(27) < 0.8 ? (sw - dw) / 2 : sw - dw - 0.25);
    const glass = windowCard(k, { kind: KIND.shop, lit: 0.12 + lit * 0.3, reveal: 0x2a2c2e, seed: 10 + (seed % 890) }), door = windowCard(k, { kind: KIND.door, lit: 0.4, reveal: 0x2a2c2e }), shut = R(28) < 0.13;
    part(w - 0.1, 0.5, 0.14, uc, 0.25, 0.04, dark);
    for (const [a, b] of [[u0 + 0.35, du - 0.08], [du + dw + 0.08, u1 - 0.35]]) if (b - a > 0.5) part(b - a, 2.7, 0.06, (a + b) / 2, 1.85, 0.05, shut ? windowCard(k, { kind: KIND.shutter, reveal: 0x8a8f92 }) : glass);
    part(dw, 3.05, 0.06, du + dw / 2, 1.62, 0.12, shut ? windowCard(k, { kind: KIND.shutter, reveal: 0x8a8f92 }) : door); part(dw + 0.1, 0.12, 0.5, du + dw / 2, 0.06, 0.2, trim);
    for (const u of [u0 + 0.17, u1 - 0.17]) part(0.34, 3.4, 0.2, u, 1.7, 0.06, dark);
    for (const u of [du - 0.05, du + dw + 0.05]) part(0.09, 3.2, 0.16, u, 1.6, 0.08, dark);
    if (p.sign !== false) { part(w - 0.12, 0.72, 0.16, uc, 3.62, 0.08, dark); part(w, 0.14, 0.34, uc, 4.06, 0.14, dark); }
    if (p.awning ?? R(29) < 0.45) { const a = along === 'x' ? k.box(sw - 0.2, 0.05, 1.3, uc, y + 3.2, line + face * 0.75, k.flat([0x1f4a3a, 0x6b1f26, 0x1b2f5e, 0x8a7a5c][Math.floor(R(30) * 4)], 0, 0.9)) : k.box(1.3, 0.05, sw - 0.2, line + face * 0.75, y + 3.2, uc, k.flat([0x1f4a3a, 0x6b1f26, 0x1b2f5e, 0x8a7a5c][Math.floor(R(30) * 4)], 0, 0.9)); if (along === 'x') a.rotation.x = face * 0.36; else a.rotation.z = -face * 0.36; }
  } else if (ground !== 'back') {
    const rise = ground === 'stoop' ? 1.25 : 0.18, u = U(doorBay), door = windowCard(k, { kind: KIND.door, lit: 0.35, reveal: trimC }), stone = wall === WALL.brown ? k.flat(0x6a4a3c, 0, 0.9) : trim, dh = 2.75;
    part(1.25, dh, 0.06, u, rise + dh / 2, 0.06, door); for (const s of [-1, 1]) part(0.24, dh + 0.1, 0.2, u + s * 0.75, rise + dh / 2, 0.08, trim); part(1.9, 0.26, 0.34, u, rise + dh + 0.14, 0.14, trim); part(2.05, 0.09, 0.46, u, rise + dh + 0.31, 0.18, trim);
    const n = Math.round(rise / 0.178); for (let s = 0; s < n; s++) part(1.75, rise - s * (rise / n), 0.29, u, (rise - s * (rise / n)) / 2, 0.55 + s * 0.29, stone);
    if (rise > 0.5) { part(1.75, rise, 0.42, u, rise / 2, 0.2, stone); const len = 0.4 + n * 0.29; for (const s of [-1, 1]) { for (let i = 0; i <= n; i += 1) part(0.025, 0.86, 0.025, u + s * 0.84, Math.max(0.2, rise - (i - 0.5) * (rise / n)) + 0.43, 0.42 + i * 0.29, iron); const L = Math.hypot(len, rise), a = along === 'x' ? k.box(0.05, 0.05, L, u + s * 0.84, y + rise / 2 + 0.95, line + face * (0.4 + len / 2), iron) : k.box(L, 0.05, 0.05, line + face * (0.4 + len / 2), y + rise / 2 + 0.95, u + s * 0.84, iron); if (along === 'x') a.rotation.x = face * Math.atan2(rise, len); else a.rotation.z = -face * Math.atan2(rise, len); part(0.13, 1.15, 0.13, u + s * 0.84, 0.57, 0.5 + n * 0.29, iron); } }
  }
  if (esc && detail) {
    /* the fire escape: a platform at every floor across two bays, rails, a slanting ladder between */
    const i0 = Math.max(0, Math.floor(bays / 2) - 1), a = Math.min(U(i0), U(i0 + 1)) - F.ww * 0.6, b = Math.max(U(i0), U(i0 + 1)) + F.ww * 0.6, L = b - a, c = (a + b) / 2;
    for (let f = ground === 'shop' ? 0 : 1; f < floors; f++) {
      const yy = Y(f) - 0.16; for (let q = 0; q < 6; q++) part(L, 0.03, 0.07, c, yy, 0.14 + q * 0.16, iron); part(L, 0.07, 0.04, c, yy, 1.02, iron); for (const s of [a, b]) part(0.04, 0.07, 1, s, yy, 0.52, iron);
      for (const t of [0.5, 0.95]) { part(L, 0.035, 0.035, c, yy + t, 1.02, iron); for (const s of [a, b]) part(0.035, 0.035, 1, s, yy + t, 0.52, iron); } for (let q = 0, m = Math.round(L / 0.42); q <= m; q++) part(0.022, 0.95, 0.022, a + (L * q) / m, yy + 0.48, 1.02, iron);
      if (f < floors - 1) { const run = L * 0.62, len = Math.hypot(run, fh), d = f % 2 ? 1 : -1; for (const o of [0.5, 0.86]) { const r = along === 'x' ? k.box(len, 0.09, 0.03, c, y + yy + fh / 2, line + face * o, iron) : k.box(0.03, 0.09, len, line + face * o, y + yy + fh / 2, c, iron); if (along === 'x') r.rotation.z = d * Math.atan2(fh, run); else r.rotation.x = -d * Math.atan2(fh, run); } for (let q = 1; q < 11; q++) part(0.16, 0.025, 0.36, c + d * run * (q / 11 - 0.5), yy + (fh * q) / 11, 0.68, iron); }
    }
  }
  for (const [m, bin] of bins) bin.forEach((q, i) => { if (!q.p.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(q.p.length / 3 * 2), 2)); const o = k.mesh(g, m); if (i) o.castShadow = false; });
  if (!St.empty) k.mesh(St.geometry(), skin(k));
  return { F, U, Y, box };
}
/* a street wall of them from u0 to u1, never two alike side by side */
export function terrace(k: Kit, p: { u0: number; u1: number; line: number; face: 1 | -1; along?: 'x' | 'z'; y?: number; h: [number, number]; w?: [number, number]; depth?: number; seed: number; shops?: number; lit?: number; back?: boolean; detail?: boolean }) {
  const { u0, u1, h, w = [5.8, 8.6], seed, shops = 0, back } = p; let u = u0, n = 0;
  while (u1 - u > 2.5) {
    let q = w[0] + h1(seed, n * 3 + 1) * (w[1] - w[0]); if (u1 - u - q < w[0] * 0.8) q = u1 - u - q > 0 && u1 - u < w[1] * 1.25 ? u1 - u : u1 - u < w[1] * 1.25 ? u1 - u : (u1 - u) / 2;
    building(k, { u0: u, u1: u + q, line: p.line, face: p.face, along: p.along, y: p.y, h: h[0] + h1(seed, n * 3 + 2) * (h[1] - h[0]), depth: p.depth, seed: seed * 17 + n * 5 + 1, ground: back ? 'back' : h1(seed, n * 3 + 3) < shops ? 'shop' : 'stoop', lit: p.lit, detail: p.detail });
    u += q; n++;
  }
}

/* ---------- the city behind ---------- */
/* A skyline used to be thirty pencils five metres wide on an empty plain. It is a city now: an unbroken front of low
   blocks, a second rank over their roofs, and towers of a real width rising out of them. One draw for all the walls. */
export function cityBehind(k: Kit, p: { z: number; x: number; span: number; base: number; scale: number; seed: number; lit: number; tint: number; rows: number; spires: boolean; warm: boolean; count: number }) {
  const { z, x, span, base, scale, seed, lit, tint, rows, spires } = p, W = new Walls(), dir = z >= 0 ? 1 : -1, big = Math.min(2.2, Math.max(1, scale * 0.6)), q = (i: number, j: number) => h1(seed * 1.7 + i, j);
  const steel = k.flat(0x7d8286, 0.6, 0.45), wood = k.flat(0x54402f, 0, 0.92), roof = k.flat(0x3b3a38, 0, 0.9), tc = new T.Color(tint);
  const spec = (s: number, glass = false): FacadeSpec => ({ seed: s, lit: Math.min(0.5, lit * 0.9 + 0.06), tint, warm: true, glass });
  const palette = (s: number) => new T.Color(NEUTRAL[Math.floor(h1(s, 71) * NEUTRAL.length)]).multiplyScalar(0.85 + 0.3 * h1(s, 72)).lerp(tc, 0.22);
  const mass = (cx: number, cz: number, w: number, d: number, y: number, h: number, s: number, glass: boolean, ground: boolean) => W.block(cx, cz, w, d, y, h, (fw) => { const f = faceFor(fw, h, spec(s, glass), s, ground); f.seed = s; f.rgb = glass ? new T.Color(0x3a4e5a).lerp(new T.Color(0x5e6a6a), h1(s, 73)).lerp(tc, 0.2) : palette(s); if (!glass) { if (f.kind === KIND.curtain) f.kind = KIND.office; f.wall = f.rgb.r > f.rgb.b * 1.7 ? WALL.brick : WALL.stone; } return f; });
  const extras = (cx: number, cz: number, w: number, y: number, s: number) => {
    k.box(w * 0.36, 3, 4, cx + (h1(s, 81) - 0.5) * w * 0.4, y + 1.5, cz, roof);
    if (h1(s, 82) < 0.4) { const tx = cx + (h1(s, 83) - 0.5) * w * 0.6, r = 1.5; for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.16, 2.2, 0.16, tx + a, y + 1.1, cz - dir * 3 + b, steel); k.cyl(r, 3.2, tx, y + 3.8, cz - dir * 3, wood, r * 0.95, 10); k.cyl(r * 1.08, 1, tx, y + 5.9, cz - dir * 3, roof, 0.05, 10); }
  };
  const L = span * 1.12;
  for (let row = 0; row < rows + 1; row++) {
    const front = z + dir * row * 16 * big; let u = x - L / 2 - q(row, 1) * 10, i = 0;
    while (u < x + L / 2 && i < 160) {
      const s = Math.floor(q(i + row * 211, 3) * 9000) + 10, w = (12 + 17 * h1(s, 1)) * big, d = 15 * big, h = (row === 0 ? 11 + 12 * h1(s, 2) : 17 + 21 * h1(s, 2)) * Math.min(big, 1.7);
      mass(u + w / 2, front + dir * d / 2, w - 0.1, d, base, h, s, false, true);
      if (row < 2) extras(u + w / 2, front + dir * d / 2, w, base + h, s);
      u += w; i++;
    }
  }
  /* the towers: the old roll of heights, a real footprint, set back among the blocks */
  const n = Math.max(3, Math.round(Math.min(p.count * rows, span / (21 * big)) * 0.72));
  for (let i = 0; i < n; i++) {
    const s = Math.floor(q(i, 5) * 9000) + 20000, mid = 1 - Math.abs((i + 0.5) / n - 0.5) * 1.1, h = (9 + 29 * Math.pow(h1(s, 2), 1.35) * (0.65 + mid * 0.6)) * scale; if (h < 26) continue;
    const w = Math.min(h * 0.5, (17 + 15 * h1(s, 3)) * big), d = (18 + 10 * h1(s, 4)) * big, cx = x + ((i + 0.5) / n - 0.5) * span + (h1(s, 5) - 0.5) * 12 * big, cz = z + dir * (20 + 26 * h1(s, 6)) * big, t = h1(s, 7);
    if (t < 0.3) { mass(cx, cz, w, d, base, h, s, true, true); k.box(w * 0.7, 3.5, d * 0.6, cx, base + h + 1.7, cz, steel); }
    else if (t < 0.68) { const a = h * (0.5 + 0.15 * h1(s, 8)), b = h * 0.22, c = h - a - b, f1 = 0.72 + 0.1 * h1(s, 9), f2 = 0.46 + 0.12 * h1(s, 10); mass(cx, cz, w, d, base, a, s, false, true); mass(cx, cz, w * f1, d * f1, base + a, b, s, false, false); mass(cx, cz, w * f2, d * f2, base + a + b, c, s, false, false); k.box(w * f2 * 0.6, 4, d * f2 * 0.6, cx, base + h + 2, cz, roof);
      if (spires && h > 70 && h1(s, 11) < 0.3) { k.cyl(w * 0.16, h * 0.09, cx, base + h + 4 + h * 0.045, cz, steel, w * 0.03, 8); k.cyl(0.25, h * 0.13, cx, base + h + 4 + h * 0.15, cz, steel, 0.05, 6); } }
    else { mass(cx, cz, w, d, base, h, s, false, true); extras(cx, cz, w, base + h, s); }
  }
  if (!W.empty) k.mesh(W.geometry(), skin(k)).castShadow = false;
}

/* ---------- street furniture ---------- */
/* The street kit was carved in one veined marble. Taking its pictures off left plastic, so its light and dark stay and
   only the colour changes: worn high, grimy low, rough where the picture is dark. */
export function streetSkin(m: T.MeshStandardMaterial, color: number, metal: number, rough: number) {
  m.metalnessMap = null; m.color.set(0xffffff); m.metalness = metal; m.roughness = Math.min(1, rough * 1.1);
  const u = { value: new T.Color(color) };
  m.onBeforeCompile = (sh) => {
    if (!sh.fragmentShader.includes('#include <lights_physical_fragment>')) return;
    sh.uniforms.uSkin = u; sh.vertexShader = 'varying vec3 vSk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSk = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = 'uniform vec3 uSkin; varying vec3 vSk;\nfloat skh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }\nfloat skn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(skh(i), skh(i+vec3(1,0,0)), f.x), mix(skh(i+vec3(0,1,0)), skh(i+vec3(1,1,0)), f.x), f.y), mix(mix(skh(i+vec3(0,0,1)), skh(i+vec3(1,0,1)), f.x), mix(skh(i+vec3(0,1,1)), skh(i+vec3(1,1,1)), f.x), f.y), f.z); }\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n  float skL = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722)), skG = skn(vSk * 5.) * .6 + skn(vSk * 19.) * .4; diffuseColor.rgb = uSkin * mix(1., clamp(skL / .3, .5, 1.4), .12) * (.78 + .44 * skG);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * (.8 + .4 * skG), .08, 1.);');
  };
  m.customProgramCacheKey = () => 'streetskin' + (m.map ? 1 : 0); m.needsUpdate = true;
}
