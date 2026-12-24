"""Tree kit, round 9 (2026-12-23). Plain Python (numpy, scipy, Pillow), no Blender needed.

  python3 build_tree_kit_r9.py <src_dir> <out_dir> [species,...]

<src_dir> is MUSEUM TREES 2026-10-09 (bark/ from Poly Haven CC0, leaves/ sprays made for the first kit).
Writes per species, into <out_dir>:
  <sp>.bin        three different trees: bark mesh, and one record per leafy twig (see pack() for the layout)
  <sp>_leaf.webp  a 2 x 2 atlas of twigs, each carrying 20 to 60 real sized leaves; colour on top, cut out below
  <sp>_bark.webp, <sp>_barkn.webp
and twigs_leaf.webp, the same atlas for a tree in winter.

How a tree grows: a trunk with root flare, scaffold limbs set by species, then the crown is filled by space
colonisation (branches reach for free light), radii follow the pipe rule, and every young shoot carries a twig card
with its foot on the wood. Voids are cut into the light first, so sky shows between the clumps. Each card stores its
own ambient occlusion, measured through the finished crown, and a normal bent out of its clump.
Cards are ordered at random, so the first n of them are always a fair thinning of the whole: the engine draws fewer,
larger twigs with distance and nothing ever swaps.
"""
import sys, os, json, math, random, struct
import numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
os.makedirs(OUT, exist_ok=True)
TAU = math.tau

# H height m, R crown radius m, cb clear trunk fraction, r0 trunk radius at breast height, n limbs, a limb angle from
# vertical, fork: the trunk divides at cb; env crown profile; up: how branches turn to the light; card twig size m;
# base/ang: where the source spray's stem starts and which way it runs (deg, 90 up); spray size on the card;
# tint: mean leaf colour (sRGB) on the tree
S = {
 'plane':  dict(bark='bark_platanus', H=11.5, R=4.3, cb=.24, r0=.21, n=11, a=58, fork=0, env='round', up=.10, card=.78, base=(.0,.98), ang=45, k=.27, tint=(96,120,62)),
 'elm':    dict(bark='japanese_zelkova_bark', H=12, R=4.6, cb=.24, r0=.20, n=5, a=27, fork=1, env='vase', up=.02, card=.66, base=(.06,.97), ang=52, k=.28, tint=(88,112,58), arch=.5),
 'locust': dict(bark='bark_brown_01', H=11, R=4.2, cb=.3, r0=.16, n=6, a=46, fork=1, env='flat', up=.02, card=.80, base=(.02,.02), ang=-45, k=.24, tint=(124,146,74), airy=1),
 'oak':    dict(bark='jolcham_oak_bark_01', H=11.5, R=4.2, cb=.2, r0=.21, n=14, a=72, fork=0, env='pyramid', up=.03, card=.72, base=(.28,.72), ang=48, k=.30, tint=(80,102,54)),
 'linden': dict(bark='japanese_hackberry_bark', H=10.5, R=3.3, cb=.2, r0=.17, n=14, a=52, fork=0, env='oval', up=.10, card=.60, base=(.22,.76), ang=62, k=.33, tint=(90,116,60)),
 'ginkgo': dict(bark='chinese_hackberry_bark', H=11, R=2.9, cb=.24, r0=.16, n=13, a=42, fork=0, env='column', up=.14, card=.56, base=(.04,.98), ang=42, k=.30, tint=(122,142,70)),
 'maple':  dict(bark='trident_maple_bark', H=10.5, R=4.0, cb=.22, r0=.18, n=5, a=40, fork=1, env='round', up=.08, card=.70, base=(.6,.74), ang=108, k=.24, tint=(92,116,58)),
 'cherry': dict(bark='sakura_bark', H=6.6, R=3.9, cb=.19, r0=.15, n=6, a=50, fork=1, env='flat', up=.07, card=.36, base=(.76,.98), ang=130, k=.42, tint=(254,206,204), full=1, clumps=38, tip=4),
 'pear':   dict(bark='tree_bark_03', H=9.5, R=2.9, cb=.2, r0=.14, n=7, a=25, fork=1, env='oval', up=.14, card=.52, base=(.02,.98), ang=52, k=.34, tint=(88,114,56)),
 'willow': dict(bark='bark_willow', H=9.5, R=4.3, cb=.22, r0=.24, n=6, a=42, fork=1, env='round', up=.0, card=1.7, weep=1, k=.9, tint=(142,158,84)),
 'pine':   dict(bark='pine_bark', H=12, R=3.0, cb=.2, r0=.18, n=30, a=84, fork=0, env='cone', up=.05, card=.62, base=(.25,1.), ang=62, k=.55, tint=(74,98,66)),
 'palm':   dict(bark='palm_tree_bark', H=8.5, R=3.2, palm=1, r0=.17, card=3.1, tint=(92,124,62)),
}

def env(kind, t):
    t = np.clip(t, 0, 1)
    if kind == 'cone': return np.maximum(.06, (1 - t) ** .85)
    if kind == 'pyramid': return np.maximum(.1, np.minimum(1, .72 + 1.6 * t) * (1 - .82 * t ** 1.5))
    if kind == 'column': return (.6 + .4 * np.sin(np.pi * np.minimum(1, t * 1.1 + .08))) * (1 - t ** 5 * .75)
    if kind == 'oval': return np.sin(np.pi * np.clip(.13 + .82 * t, 0, 1)) ** .75
    if kind == 'vase': return np.minimum(1, .28 + 1.15 * t) * np.sqrt(np.clip(1 - np.maximum(0, t - .55) ** 2 / .2116, .02, 1))
    if kind == 'flat': return np.minimum(1, .4 + 1.5 * t) * np.sqrt(np.clip(1 - np.maximum(0, t - .45) ** 2 / .3136, .02, 1))
    return np.sin(np.pi * np.clip(.17 + .76 * t, 0, 1)) ** .7

def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)

class Tree:
    """y up, metres, foot at the origin"""
    def __init__(self, sp, v):
        self.p = S[sp]; self.sp = sp; self.g = np.random.default_rng(sum(map(ord, sp)) * 13 + v * 101)
        self.P, self.par = [], []
    def node(self, p, par): self.P.append(np.asarray(p, float)); self.par.append(par); return len(self.P) - 1
    def run(self, start, d, L, step, bend, wob):
        """a limb from node start, following d, turning up by bend; returns its node ids"""
        g = self.g; p = self.P[start].copy(); d = unit(np.asarray(d, float)); ids = []; n = max(2, int(L / step)); cur = start; dr = unit(g.normal(size=3))
        for i in range(n):
            if i % 4 == 0: dr = unit(g.normal(size=3))
            d = unit(d + np.array([0, bend, 0]) * step * 1.6 + dr * wob * step * 1.7); p = p + d * step; cur = self.node(p, cur); ids.append(cur)
        return ids
    def grow(self):
        q, g = self.p, self.g; H, R = q['H'] * g.uniform(.94, 1.06), q['R'] * g.uniform(.92, 1.08); cb = H * q['cb'] * g.uniform(.88, 1.12); step = .24; lean = g.normal(size=2) * .035
        self.H, self.R, self.cb = H, R, cb; root = self.node((0, -.16, 0), -1)
        off = g.normal(size=2) * R * .1   # no crown sits square on its trunk
        def axis(y): return np.array([lean[0] * y + off[0] * max(0, (y - cb) / (H - cb)), y, lean[1] * y + off[1] * max(0, (y - cb) / (H - cb))])
        sq = g.uniform(.86, 1.14); az0 = g.uniform(0, TAU); lob = g.uniform(0, TAU, 3)
        def renv(t, az):
            return R * env(q['env'], t) * (1 + .13 * np.sin(az * 2 + lob[0]) + .09 * np.sin(az * 3 + lob[1] + t * 4) + .07 * np.sin(az * 5 + lob[2] - t * 7)) * (1 + (sq - 1) * np.cos(2 * (az - az0)))
        if q['fork']:
            t = self.run(root, (lean[0], 1, lean[1]), cb + .16, step, .3, .10); top = t[-1]; stems = []
            for i in range(q['n']):
                az = az0 + i * TAU / q['n'] + g.uniform(-.35, .35); a = math.radians(q['a'] * g.uniform(.6, 1.2)); s = t[max(0, len(t) - 1 - int(g.integers(0, 3)))] if len(t) > 2 else top
                L = (H - cb) * g.uniform(.5, .68) / max(.6, math.cos(a) + .12)
                L = min(L, 1.1 * R / max(.2, math.sin(a)))
                stems.append(self.run(s, (math.cos(az) * math.sin(a), math.cos(a), math.sin(az) * math.sin(a)), L, step, q['up'] - q.get('arch', 0) * .12, .26))
            limbs = stems
        else:
            t = self.run(root, (lean[0], 1, lean[1]), H * .86, step, .25, .13); limbs = []
            for i in range(q['n']):
                u = (i + g.uniform(.1, .9)) / q['n']; y = cb + u * (H * .88 - cb); s = min(t, key=lambda k: abs(self.P[k][1] - y)); az = az0 + i * 2.39996 + g.uniform(-.4, .4)
                a = math.radians(q['a'] * (1 - .42 * u) * g.uniform(.85, 1.15)); L = .74 * float(renv(min(1, (y - cb) / (H - cb) + .06), az)) / max(.5, math.sin(a)) * g.uniform(.75, 1.05)
                if L > .4: limbs.append(self.run(s, (math.cos(az) * math.sin(a), math.cos(a), math.sin(az) * math.sin(a)), L, step, q['up'], .28))
        # the light the crown reaches for: a few dozen boughs of it round the outside, thin between them, so sky shows through
        M = q.get('clumps', 46); u = (np.arange(M) + g.uniform(0, 1, M)) / M; cone = q['env'] == 'cone'
        caz = np.arange(M) * 2.39996 + g.uniform(-.5, .5, M); ct = g.permutation(u) ** (1.25 if cone else .95); crr = g.uniform(.5, .97, M) if not cone else g.uniform(.3, .95, M)
        ct[0], crr[0] = .9, .15; crad = renv(ct, caz) * crr; cy = cb * 1.12 + (H - cb * 1.12) * (ct * .94 + .02); C = np.array([axis(v) for v in cy]) + np.stack([np.cos(caz) * crad, np.zeros(M), np.sin(caz) * crad], 1); cs = R * g.uniform(.17, .34, M) * (1 if not cone else .8)
        N = 5200; cs[0] = max(cs[0], R * .3); w = cs ** 2.4; own = g.choice(M, N, p=w / w.sum()); off_ = unit(g.normal(size=(N, 3))) * (g.random(N) ** .45)[:, None] * cs[own][:, None] * [1.25, .72, 1.25]; A = C[own] + off_
        t2 = (A[:, 1] - cb) / (H - cb); rad2 = np.hypot(A[:, 0], A[:, 2]); keep = (t2 > .03) & (t2 < 1.03) & (rad2 < 1.16 * renv(np.clip(t2, 0, 1), np.arctan2(A[:, 2], A[:, 0])) + .15)
        A = A[keep]; dk, di = .40, 2.4
        for it in range(70):
            if len(A) < 8: break
            T_ = cKDTree(np.array(self.P)); d, i = T_.query(A, distance_upper_bound=di if it > 3 else 4); ok = np.isfinite(d) & (np.array(self.P)[np.minimum(i, len(self.P) - 1), 1] > cb * .92)
            if not ok.any(): break
            dirs = {}
            for a_, j in zip(A[ok], i[ok]): dirs.setdefault(int(j), []).append(a_)
            new = []
            for j, L in dirs.items():
                w = unit(np.array(L) - self.P[j]).sum(0); pd = self.P[j] - self.P[self.par[j]] if self.par[j] >= 0 else np.array([0, 1, 0]); w = unit(unit(w) + unit(pd) * .55 + np.array([0, q['up'] * .9, 0]) + g.normal(size=3) * .16)
                if len(L) < 1: continue
                new.append(self.node(self.P[j] + w * step, j))
            nt = cKDTree(np.array(self.P)[new]); dd, _ = nt.query(A); A = A[dd > dk]
        self.finish(limbs)
    def finish(self, limbs):
        P = np.array(self.P); par = np.array(self.par); n = len(P); ch = [[] for _ in range(n)]
        for i in range(1, n): ch[par[i]].append(i)
        # soften the zigzag of the growth steps
        for _ in range(3):
            Q = P.copy()
            for i in range(2, n):
                if len(ch[i]): Q[i] = P[i] * .5 + .25 * P[par[i]] + .25 * P[max(ch[i], key=lambda c: c)]
            P = Q
        order = list(range(n)); e = 2.25; m = np.zeros(n)
        for i in reversed(order): m[i] = (.0045 ** e if not ch[i] else sum(m[c] for c in ch[i]) * 1.0) + .0011 ** e
        r = m ** (1 / e); bh = max((i for i in range(n) if .5 < P[i][1] < 1.35), key=lambda i: r[i]); k = self.p['r0'] / r[bh]
        self.r = np.where(r < .012, r, .012 * (r / .012) ** (math.log(self.p['r0'] / .012) / math.log(r[bh] / .012))) if r[bh] > .013 else r * k
        self.P, self.par, self.ch = P, par, ch
    # ---------------- bark ----------------
    def bark(self):
        P, ch, r = self.P, self.ch, self.r; chains = []; st = [(0, -1)]
        while st:
            s, pa = st.pop(); c = [pa, s] if pa >= 0 else [s]; i = s
            while ch[i]:
                k = sorted(ch[i], key=lambda c_: -m_(self, c_)); 
                for o in k[1:]: st.append((o, i))
                i = k[0]; c.append(i)
            if len(c) > 1: chains.append(c)
        chains.sort(key=lambda c: -r[c[1]]); V, N, U, I = [], [], [], []; base = 0; marks = []
        for ci, c in enumerate(chains):
            pts = P[c]; rad = r[c].copy()
            if ci: rad[0] = min(rad[0], rad[1] * 1.45)
            else: rad = ndi.uniform_filter1d(rad, 7, mode='nearest')
            rad[-1] *= .5; r1 = rad[min(1, len(rad) - 1)]
            sides = 18 if ci == 0 else 8 if r1 > .07 else 6 if r1 > .035 else 4 if r1 > .02 else 3
            if ci == 0:   # the foot: closer rings, spreading roots
                t = np.concatenate([np.linspace(0, .9, 9), np.arange(1.15, len(pts) - 1 + .001, 1.0) * 1.0]); 
                ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); tl = np.concatenate([np.linspace(0, .95, 9), np.arange(1.2, ln[-1], .3), [ln[-1]]])
                pts = np.stack([np.interp(tl, ln, pts[:, a]) for a in range(3)], 1); rad = np.interp(tl, ln, rad)
            elif r1 < .03 and len(pts) > 4: k = sorted(set(list(range(0, len(pts), 2 if r1 > .018 else 4)) + [1, len(pts) - 1])); pts, rad = pts[k], rad[k]
            d = unit(np.gradient(pts, axis=0)); n0 = unit(np.cross(d[0], [1, 0, 0] if abs(d[0][0]) < .9 else [0, 0, 1])); rep = max(1, round(TAU * r1 / .55)); vv = 0; ph = self.g.uniform(0, TAU, 3)
            for i in range(len(pts)):
                n0 = unit(n0 - d[i] * np.dot(n0, d[i])); b = np.cross(d[i], n0); 
                if i: vv += np.linalg.norm(pts[i] - pts[i - 1]) / .55 / max(1, 1) * max(.6, min(1, TAU * r1 / .55 / rep)) ** -1 if r1 > .05 else np.linalg.norm(pts[i] - pts[i - 1]) / .4
                a = np.arange(sides + 1) / sides * TAU; rr = np.full(sides + 1, rad[i])
                if ci == 0:
                    h = max(0, pts[i][1] + .02); fl = math.exp(-h / .17); rr = rr * (1 + fl * (.36 + .10 * np.sin(a * 4 + ph[0]) + .09 * np.sin(a * 3 + ph[1]) + .06 * np.sin(a * 7 + ph[2])) + .045 * np.sin(a * 3 + ph[2] + h * .5) + .03 * np.sin(a * 5 + ph[1] - h))
                o = np.cos(a)[:, None] * n0 + np.sin(a)[:, None] * b; V.append(pts[i] + o * rr[:, None]); N.append(unit(o + d[i] * (0 if i in (0, len(pts) - 1) else (rad[i - 1] - rad[i + 1]) / (np.linalg.norm(pts[i + 1] - pts[i - 1]) + 1e-6)))); U.append(np.stack([a / TAU * rep, np.full(sides + 1, vv)], 1))
                if i:
                    for s in range(sides):
                        A, B, C, D = base - sides - 1 + s, base - sides + s, base + s + 1, base + s; I += [A, D, B, B, D, C]
                base += sides + 1
            marks.append((r1, len(I)))
        self.chains = chains
        return np.concatenate(V), np.concatenate(N), np.concatenate(U), np.array(I), marks
    # ---------------- twigs ----------------
    def twigs(self):
        P, r, ch, par, g, q = self.P, self.r, self.ch, self.par, self.g, self.p; size = q['card']; out = []
        yc = (self.cb + self.H) / 2
        for i in range(1, len(P)):
            if r[i] > .021 or P[i][1] < self.cb * 1.05: continue
            d = unit(P[i] - P[par[i]]); tip = not ch[i]; k = q['tip'] if tip and 'tip' in q else (2 if g.random() < .7 else 3) if tip else (1 if q['env'] == 'cone' or g.random() < q.get('full', .62) else 0)
            for j in range(k):
                sd = unit(np.cross(d, g.normal(size=3))); a = math.radians(g.uniform(8, 38) if tip else g.uniform(38, 75)); w = d * math.cos(a) + sd * math.sin(a)
                if q.get('weep'): w = np.array([w[0] * .12, -1, w[2] * .12]) + g.normal(size=3) * .04
                else: w = w + np.array([0, .12 if q['env'] == 'cone' else .1 - .22 * g.random(), 0])
                w = unit(w); o = unit(P[i] * [1, 0, 1] + [1e-4, (P[i][1] - yc) * .8, 0]); f = np.array([0, .75, 0]) + o * .5 + g.normal(size=3) * .55; f = unit(f - w * np.dot(f, w))
                if q.get('weep'): f = unit(np.cross(w, g.normal(size=3)))
                out.append(np.concatenate([P[i] - d * .02, w, np.cross(w, f), [size * g.uniform(.78, 1.18)]]))
        T_ = np.array(out); g.shuffle(T_); c = T_[:, :3] + T_[:, 3:6] * T_[:, 9:10] * .5
        # no twig hangs in the air by itself
        near = np.array([len(z) for z in cKDTree(c).query_ball_point(c, 1.5)]); ok = near > (15 if len(c) > 60 else 0); main = c[:, 1] < np.percentile(c[:, 1], 99.3) + .25; T_ = T_[ok & main]; c = c[ok & main]
        # light reaching each twig, measured through the crown on a voxel grid in twenty directions
        vs = .35; lo = c.min(0) - 1; dim = np.ceil((c.max(0) + 1 - lo) / vs).astype(int) + 1; G = np.zeros(dim); ix = ((c - lo) / vs).astype(int); np.add.at(G, tuple(ix.T), T_[:, 9] ** 2 * .5 / vs ** 2); G = ndi.gaussian_filter(G, .7)
        D = []; 
        for i in range(24):
            y = 1 - 1.45 * (i + .5) / 24; s = math.sqrt(1 - y * y); D.append((math.cos(i * 2.39996) * s, y, math.sin(i * 2.39996) * s))
        ao = np.zeros(len(c)); wsum = 0; bent = np.zeros_like(c)
        for dd in np.array(D):
            od = np.zeros(len(c))
            for s in range(1, 13):
                pi = ((c + dd * vs * (s + .3) - lo) / vs).astype(int); ok = ((pi >= 0) & (pi < dim)).all(1); od[ok] += G[tuple(pi[ok].T)]
            tr = np.exp(-od * .55); w = .45 + .55 * max(0, dd[1]); ao += tr * w; wsum += w; bent += tr[:, None] * dd
        ao = ao / wsum; ao = np.clip(ao / np.percentile(ao, 94), 0, 1)
        # the normal: out of the local clump, out of the crown, and toward the open sky
        kt = cKDTree(c); _, nn = kt.query(c, 24); cl = c - c[nn].mean(1); crown = c - np.array([0, yc - self.R * .2, 0]); f = np.cross(T_[:, 6:9], T_[:, 3:6]); f = f * np.sign((f * bent).sum(1, keepdims=True) + 1e-6)
        N = unit(unit(bent) * .6 + unit(cl) * .35 + unit(crown) * .4 + f * .24 + [0, .12, 0]); 
        # colour drifts from bough to bough, not from leaf to leaf
        s0 = self.g.uniform(0, 99, 3); hue = .5 + .25 * np.sin(c @ np.array([1.1, .7, .9]) + s0[0]) + .15 * np.sin(c @ np.array([-2.1, 1.7, 1.3]) + s0[1]) + g.uniform(-.14, .14, len(c))
        return T_, N, ao, np.clip(hue, 0, 1)

_mass = {}
def m_(t, c): return t.r[c]

def palm(v):
    q = S['palm']; g = np.random.default_rng(900 + v); t = Tree('palm', v); H = q['H'] * g.uniform(.95, 1.05); t.H, t.R, t.cb = H, q['R'], H; root = t.node((0, -.16, 0), -1); ids = t.run(root, (g.normal() * .08, 1, g.normal() * .08), H + .1, .3, .2, .10)
    t.P = np.array(t.P); t.par = np.array(t.par); t.ch = [[i + 1] if i + 1 < len(t.P) else [] for i in range(len(t.P))]; t.r = q['r0'] * (1.12 - .28 * np.linspace(0, 1, len(t.P)))
    top = t.P[-1]; out = []; n = 34
    for k in range(n):
        az = k * 2.39996 + g.uniform(-.1, .1); u = (k + .5) / n; el = math.radians(82 - 105 * u + g.uniform(-6, 6)); w = np.array([math.cos(az) * math.cos(el), math.sin(el), math.sin(az) * math.cos(el)]); side = unit(np.cross(w, [0, 1, 0])); L = q['card'] * g.uniform(.85, 1.1) * (.72 + .5 * math.sin(math.pi * min(1, .15 + u)))
        out.append(np.concatenate([top - [0, .12 + .25 * u, 0], w, side, [L]]))
    T_ = np.array(out); g.shuffle(T_); f = np.cross(T_[:, 6:9], T_[:, 3:6]); f *= np.sign(f[:, 1:2] + 1e-6); return t, T_, unit(f + [0, .3, 0]), .55 + .45 * np.clip(T_[:, 4] + .5, 0, 1), g.uniform(.2, .8, n)

# ---------------- twig atlas ----------------
def dilate(rgb, a, it=48):
    """leaf colour runs out under the cut edge, so no mip ever picks up a dark or white fringe"""
    m = a > .5; idx = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True); return rgb[tuple(idx)]
def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)

def place(dst, da, src, foot, ang, size, squash, gain, W, shade=.5, g=None):
    """lay a spray (rgb lin + a, stem foot at src['b'], running along src['ang']) with its foot at foot, foreshortened across by squash"""
    n = src['a'].shape[0]; th = math.radians(ang - src['ang']); c, s = math.cos(th), math.sin(th); a0 = math.radians(ang); u = np.array([math.cos(a0), -math.sin(a0)]); p = np.array([-u[1], u[0]])
    Y, X = np.mgrid[0:W, 0:W].astype(float); dx, dy = X - foot[0], Y - foot[1]; al = dx * u[0] + dy * u[1]; ac = (dx * p[0] + dy * p[1]) / squash; dx, dy = al * u[0] + ac * p[0], al * u[1] + ac * p[1]
    k = n / size; sx = (dx * c - dy * s) * k + src['b'][0] * n; sy = (dx * s + dy * c) * k + src['b'][1] * n
    lev = src['mips'][max(0, min(len(src['mips']) - 1, int(math.log2(max(1, k)))))]; f = lev[0].shape[0] / n
    A = ndi.map_coordinates(lev[1], [sy * f, sx * f], order=1, mode='constant'); C = np.stack([ndi.map_coordinates(lev[0][..., i], [sy * f, sx * f], order=1, mode='nearest') for i in range(3)], -1) * gain
    if g is not None and src['k']:   # some leaves are missing, and no two face the light alike
        K = src['k'] + 1; lum = np.concatenate([[.85], g.uniform(.62, 1.3, K - 1)]); on = np.concatenate([[1.], g.random(K - 1) > (.3 if src['sp'] != 'cherry' else .12)]); hu = np.concatenate([[0.], g.uniform(-.1, .1, K - 1)]); ny = src['seg'][np.clip(sy, 0, n - 1).astype(int), np.clip(sx, 0, n - 1).astype(int)]
        if src['sp'] == 'cherry': lum = 1 + (lum - 1) * .5; hu *= .4
        A = A * on[ny]; C = C * (lum[ny][..., None] * (1 + hu[ny][..., None] * np.array([1.2, .3, -.8])))
    sh = ndi.gaussian_filter(np.roll(A, (int(W * .012), int(W * .006)), (0, 1)), W * .009); dst *= (1 - shade * sh * (1 - A))[..., None]
    dst[:] = dst * (1 - A[..., None]) + C * A[..., None]; da[:] = np.maximum(da, A)

def load_spray(sp):
    im = Image.open(f'{SRC}/leaves/{sp}.png').convert('RGBA'); n = 1024; sq = Image.new('RGBA', (n, n)); w = int(im.width * n / im.height) if sp in ('palm', 'willow') else n; sq.paste(im.resize((w, n), Image.LANCZOS), ((n - w) // 2, 0)); d = np.asarray(sq).astype(float) / 255; a = d[..., 3]; rgb = lin(dilate(d[..., :3], a)); m = a > .6
    # real leaves are duller than painted ones: pull the hue in, then set the mean to the species' own
    L = rgb @ [.2126, .7152, .0722]; mean = rgb[m].mean(0)
    woody = np.zeros_like(m)
    if sp == 'cherry':
        pink = (rgb[..., 0] > rgb[..., 1] * 1.12) & (rgb[..., 2] > rgb[..., 1] * .92); rgb = np.where(pink[..., None], (rgb * .5 + L[..., None] * .2 + rgb[m & pink].mean(0) * .3) , rgb * .6 + L[..., None] * .2); tgt = lin(np.array(S[sp]['tint']) / 255); mp = rgb[m & pink].mean(0); rgb = np.where(pink[..., None], np.clip(rgb * tgt / mp, 0, .86), rgb * [1.1, .95, .7])
    else:
        rgb = rgb * .66 + L[..., None] * .34; mean = rgb[m].mean(0); tgt = lin(np.array(S[sp]['tint']) / 255); woody = (rgb[..., 0] > rgb[..., 1] * 1.02); rgb = np.where(woody[..., None], rgb * .9, rgb * tgt / mean); hi = tgt.max() * 2.1; rgb = np.minimum(rgb, hi)
    # tell the leaves apart: each peak of the distance field is one leaf, and a pixel belongs to the leaf it is deepest in
    q4 = a[::4, ::4]; D = ndi.gaussian_filter(ndi.distance_transform_edt(q4 > .5), 1.2); pk = np.argwhere((D == ndi.maximum_filter(D, 17)) & (D > 5)); seg = np.zeros((n, n), int)
    if sp not in ('palm', 'willow', 'pine', 'locust') and len(pk) > 2:
        Y, X = np.mgrid[0:n // 4, 0:n // 4]; dd = np.stack([np.hypot(Y - y, X - x) / (D[y, x] + 4) for y, x in pk]); seg = np.repeat(np.repeat(dd.argmin(0) + 1, 4, 0), 4, 1); seg[D.repeat(4, 0).repeat(4, 1) < 1.3] = 0
        seg = np.where(woody, 0, seg) if sp != 'cherry' else seg
    mips = [(rgb, a)]
    while mips[-1][1].shape[0] > 64: c, al = mips[-1]; h = c.shape[0] // 2; w4 = al.reshape(h, 2, h, 2); mips.append((c.reshape(h, 2, h, 2, 3).mean((1, 3)), w4.mean((1, 3))))
    return dict(a=a, mips=mips, seg=seg, k=int(seg.max()), sp=sp, b=S[sp].get('base', (.5, .0)), ang=S[sp].get('ang', 90))

def stroke(dst, da, p0, p1, r0, r1, col, W):
    x0, x1 = max(0, int(min(p0[0], p1[0]) - r0 - 2)), min(W, int(max(p0[0], p1[0]) + r0 + 3)); y0, y1 = max(0, int(min(p0[1], p1[1]) - r0 - 2)), min(W, int(max(p0[1], p1[1]) + r0 + 3))
    if x1 <= x0 or y1 <= y0: return
    Y, X = np.mgrid[y0:y1, x0:x1].astype(float); d = np.array(p1) - p0; L2 = d @ d + 1e-6; t = np.clip(((X - p0[0]) * d[0] + (Y - p0[1]) * d[1]) / L2, 0, 1); sx = X - p0[0] - t * d[0]; e = np.hypot(sx, Y - p0[1] - t * d[1]); rr = r0 + (r1 - r0) * t; A = np.clip(rr - e + .5, 0, 1); sh = 1 - .55 * np.clip(sx / np.maximum(rr, .6), -1, 1) * .8
    s = np.s_[y0:y1, x0:x1]; dst[s] = dst[s] * (1 - A[..., None]) + (np.array(col) * sh[..., None]) * A[..., None]; da[s] = np.maximum(da[s], A)

def twig_tile(sp, v, W=512):
    g = np.random.default_rng(50 + v * 7 + len(sp)); dst = np.zeros((W, W, 3)); da = np.zeros((W, W)); q = S[sp]; src = load_spray(sp); wood = lin(np.array([92, 78, 60]) / 255)
    if sp == 'palm':
        place(dst, da, dict(src, b=(.5, 1.), ang=90), (W / 2, W - 2), 90, W * .99, 1, 1, W, 0); return dst, da
    if sp == 'willow':
        for i in range(15):   # thin whips, each three short sprays end to end, so a leaf stays finger sized
            x = W * (.08 + .84 * g.random()); y = -W * .03 + g.random() * W * .2; sz = W * g.uniform(.27, .34); sh = g.uniform(.72, 1.15); lean = g.uniform(-4, 4)
            for q_ in range(int(g.integers(2, 4))): place(dst, da, dict(src, b=(.5, 0.), ang=-90), (x, y), -90 + lean, sz, g.choice([-1, 1]) * g.uniform(.7, 1.1), sh * g.uniform(.92, 1.08), W, .3); y += sz * .9; x += sz * .9 * math.sin(math.radians(lean))
        return dst[::-1].copy(), da[::-1].copy()
    # the shoot: a stem with side shoots, each ending in a spray; laid from the back forward
    pts = [np.array([W / 2, W - 1.])]; a = 90 + g.uniform(-8, 8)
    for i in range(6): a += g.uniform(-11, 11); pts.append(pts[-1] + W * .092 * np.array([math.cos(math.radians(a)), -math.sin(math.radians(a))]))
    sprays = []; small = q['k'] < .42
    for i in range(1, 7):
        for sd in (-1, 1):
            if i == 6 and sd > 0: sprays.append((i, pts[i], pts[i], a)); continue
            if g.random() < (.12 if i > 1 else .2): continue
            b = 90 + sd * g.uniform(38, 76); L = W * g.uniform(.10, .22 - .02 * i) if small else W * g.uniform(.02, .10); e = pts[i] + L * np.array([math.cos(math.radians(b)), -math.sin(math.radians(b))]); sprays.append((i, pts[i], e, b))
            if small and g.random() < .55: m = pts[i] + (e - pts[i]) * g.uniform(.25, .6); sprays.append((i, pts[i], m, b + g.choice([-1, 1]) * g.uniform(30, 60)))
    for i, p, e, b in sprays: stroke(dst, da, p, e, W * .0042, W * .003, wood, W)
    for i in range(6): stroke(dst, da, pts[i], pts[i + 1], W * (.0085 - i * .0009), W * (.0076 - i * .0009), wood, W)
    order = g.permutation(len(sprays)); n = len(order)
    for z, k in enumerate(order):
        i, p, e, b = sprays[k]; sz = W * q['k'] * g.uniform(.66, .9); depth = .66 + .42 * z / max(1, n - 1) if sp != 'cherry' else .9 + .14 * z / max(1, n - 1); tint = 1 + g.uniform(-.09, .09) * (.3 if sp == 'cherry' else 1) * np.array([1.3, .5, -.6]); place(dst, da, src, e, b + g.uniform(-14, 14), sz, g.choice([-1, 1]) * g.uniform(.8 if sp == 'cherry' else .5, .98), depth * g.uniform(.88, 1.12) * tint, W, .22 if sp == 'cherry' else .5, g=g)
    # keep the picture inside its tile
    ed = np.minimum.reduce([np.arange(W), W - 1 - np.arange(W)]); m = np.clip(ed / 5, 0, 1); da *= m[None, :]; da[:6] *= np.arange(6)[:, None] / 6
    return dst, da

def bare_tile(v, W=512):
    g = np.random.default_rng(400 + v); dst = np.zeros((W, W, 3)); da = np.zeros((W, W)); wood = lin(np.array([104, 92, 78]) / 255)
    def go(p, a, L, r, lv):
        n = max(2, int(L / (W * .05)))
        for i in range(n):
            a += g.uniform(-9, 9) + (90 - a) * .02; q = p + L / n * np.array([math.cos(math.radians(a)), -math.sin(math.radians(a))]); r2 = r * (1 - .55 / n); stroke(dst, da, p, q, r, r2, wood * g.uniform(.8, 1.1), W); p, r = q, r2
            if lv < 3 and i > 0 or (lv == 0): go(p, a + (1 if (i + v) % 2 else -1) * g.uniform(28, 58), L * g.uniform(.34, .58) * (1 - .3 * i / n), r * .66, lv + 1)
        if lv < 3: stroke(dst, da, p, p + 5, r * 1.5, r, wood * .7, W)
    go(np.array([W / 2, W - 1.]), 90, W * .82, W * .0085, 0); return dst, np.clip(da, 0, 1)

CROP = {}
def trim(a):
    """the smallest four cornered card that still holds every leaf of a tile: [x left, x right] at its foot and at its head, and its foot and head heights"""
    W = a.shape[0]; ys, xs = np.nonzero(ndi.maximum_filter(a, 5) > .12); u, v = xs / W - .5, 1 - ys / W; v0, v1 = max(0, v.min() - .004), min(1, v.max() + .004); f = (v - v0) / (v1 - v0); out = []
    for sg in (-1, 1):
        best = None
        for k in np.linspace(-.5, .5, 41):   # lean of the side; its place is wherever the last leaf touches it
            c = (sg * u - k * f).max() + .004; m = c + k / 2
            if best is None or m < best[0]: best = (m, sg * min(.5, c), sg * min(.5, c + k))
        out += [best[1], best[2]]
    return [round(float(x), 4) for x in (out[0], out[2], out[1], out[3], v0, v1)]

def save_atlas(name, tiles):
    CROP[name] = [trim(a) for _, a in tiles]
    W = tiles[0][1].shape[0]; C = np.zeros((2 * W, 2 * W, 3)); A = np.zeros((2 * W, 2 * W))
    for i, (c, a) in enumerate(tiles): y, x = (i // 2) * W, (i % 2) * W; C[y:y + W, x:x + W] = dilate(c / np.maximum(a, 1e-3)[..., None] * (a > .5)[..., None], a); A[y:y + W, x:x + W] = a
    im = np.concatenate([srgb(C), np.repeat(A[..., None], 3, 2)], 0); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_leaf.webp', quality=86, method=6); return float((A > .45).mean())

def pack(sp, trees):
    """header: 'NYT9', u32 json length, json, padding to 4; then the arrays, each at the byte offset the json gives.
    bark: pos f32x3, nor i8x4, uv f32x2, idx u16/u32, cut: [radius, index count] so thin wood can be left out far away
    twig: foot f32x3 + size f32; along i8x4, across i8x4, normal i8x4 (w: light 0..127), hue u8 + tile u8 packed as u8x4"""
    blobs, meta, off = [], [], 0
    def put(a):
        nonlocal off; b = a.tobytes(); b += b'\0' * (-len(b) % 4); blobs.append(b); o = off; off += len(b); return o
    i8 = lambda v, w=None: np.concatenate([np.round(v * 127), (np.zeros((len(v), 1)) if w is None else np.round(w[:, None] * 127))], 1).astype(np.int8)
    for t, (V, N, U, I, marks), (T_, TN, ao, hue) in trees:
        n = len(T_); big = len(V) > 65535; tile = np.random.default_rng(3).integers(0, 4, n); cuts = [[round(float(r), 4), int(c)] for r, c in marks]
        c = T_[:, :3] + T_[:, 3:6] * T_[:, 9:10]; rr = float(np.percentile(np.hypot(c[:, 0], c[:, 2]), 96))
        thin = [[m, max([c_ for r, c_ in cuts if r >= m] or [cuts[0][1]])] for m in (.012, .03, .06)]
        meta.append(dict(H=round(float(c[:, 1].max()), 3), R=round(rr, 3), cb=round(float(t.cb), 3), r=round(float(S[sp]['r0']), 3), nv=len(V), ni=len(I), wide=big, thin=thin, pos=put(V.astype(np.float32)), nor=put(i8(N)), uv=put(U.astype(np.float32)), idx=put(I.astype(np.uint32 if big else np.uint16)), n=n,
            foot=put(np.concatenate([T_[:, :3], T_[:, 9:10]], 1).astype(np.float32)), al=put(i8(T_[:, 3:6])), ac=put(i8(T_[:, 6:9])), tn=put(i8(TN, ao)), tag=put(np.stack([np.round(hue * 255), tile, tile * 0, tile * 0], 1).astype(np.uint8))))
    j = json.dumps(dict(sp=sp, crop=CROP[sp], card=S[sp]['card'], trees=meta)).encode(); j += b' ' * (-len(j) % 4)
    with open(f'{OUT}/{sp}.bin', 'wb') as f: f.write(b'NYT9' + struct.pack('<I', len(j)) + j + b''.join(blobs))

if __name__ == '__main__':
    if not ONLY or 'twigs' in ONLY: print('twigs cover', save_atlas('twigs', [bare_tile(i) for i in range(4)]))
    for sp in (ONLY or S):
        if sp == 'twigs': continue
        cov = save_atlas(sp, [twig_tile(sp, i) for i in range(4)]); trees = []
        for v in range(3):
            if sp == 'palm': t, *tw = palm(v)
            else: t = Tree(sp, v); t.grow(); tw = t.twigs()
            b = t.bark(); trees.append((t, b, tuple(tw)))
        pack(sp, trees)
        for a, b in (('_diff', '_bark'), ('_nor', '_barkn')): Image.open(f"{SRC}/bark/{S[sp]['bark']}{a}.jpg").convert('RGB').resize((1024, 1024) if a == '_diff' else (512, 512), Image.LANCZOS).save(f'{OUT}/{sp}{b}.webp', quality=80, method=6)
        print(sp, f'cover {cov:.2f}', [(len(t[1][3]) // 3, len(t[2][0]), round(t[0].H, 1)) for t in trees], os.path.getsize(f'{OUT}/{sp}.bin') // 1024, 'KB')
