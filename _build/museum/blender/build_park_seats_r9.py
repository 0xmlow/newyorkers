"""Round 9: a park bench and a bistro chair that are whole up close. By MLow.
   blender -b -P build_park_seats_r9.py -- <raw cp_bench.glb> <out dir>
   Bench: the cast iron ends of our own bench model, untouched; its slats had been torn by thinning, so they are cut again as
   straight planks, each laid exactly where the old one was. Chair: the green slatted folding chair of Bryant Park, built here."""
import bpy, bmesh, sys, os, math, numpy as np
RAW, OUT = sys.argv[sys.argv.index('--') + 1:][:2]; R = np.random.default_rng(9)

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def image(name, rgb, colour=True, q='JPEG'):
    h, w = rgb.shape[:2]; im = bpy.data.images.new(name, w, h); im.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    im.pixels.foreach_set(np.concatenate([np.clip(rgb, 0, 1), np.ones((h, w, 1))], 2).astype(np.float32).ravel()); im.pack(); return im
def material(name, img=None, rgb=None, rough=.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    if img: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*rgb, 1)
    return m
def loft(V, F, U, rings, closed=True):
    """skin a list of rings (same count of points each), with end caps; flat faces, own uv: u along, v around"""
    n = len(rings[0]); at = len(V); V += [tuple(p) for r in rings for p in r]; L = np.cumsum([0] + [np.linalg.norm(np.mean(b, 0) - np.mean(a, 0)) for a, b in zip(rings, rings[1:])]); off = R.random(2)
    per = np.cumsum([0] + [np.linalg.norm(rings[0][(i + 1) % n] - rings[0][i]) for i in range(n)])
    for a in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n; F.append((at + a * n + i, at + a * n + j, at + (a + 1) * n + j, at + (a + 1) * n + i)); U.append([(L[a] + off[0], per[i] * 2 + off[1]), (L[a] + off[0], per[i + 1] * 2 + off[1]), (L[a + 1] + off[0], per[i + 1] * 2 + off[1]), (L[a + 1] + off[0], per[i] * 2 + off[1])])
    for k, s in ((0, -1), (len(rings) - 1, 1)): f = [at + k * n + i for i in range(n)][::s]; F.append(tuple(f)); U.append([(off[0] + .01 * (i % 2), off[1] + .01 * (i // 2)) for i in range(n)])
def section(w, t, c):   # a plank's end: w wide, t thick, edges eased by c
    a, b = w / 2, t / 2; return np.array([(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)])
def bar(V, F, U, p, q, w, t, face, c=0.0):   # a strap from p to q, its width lying along `face`
    p, q, d = np.array(p, float), np.array(q, float), None; d = (q - p) / np.linalg.norm(q - p); s = np.array(face, float); s -= d * (s @ d); s /= np.linalg.norm(s); n = np.cross(d, s)
    sec = section(w, t, c) if c else np.array([(-w / 2, -t / 2), (w / 2, -t / 2), (w / 2, t / 2), (-w / 2, t / 2)]); loft(V, F, U, [np.array([e + s * x + n * y for x, y in sec]) for e in (p, q)])
def mesh(name, V, F, U, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='UVMap').data
    for p, u in zip(me.polygons, U):
        for l, c in zip(p.loop_indices, u): uv[l].uv = c
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def save(name):
    bpy.ops.object.select_all(action='SELECT'); f = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=86, export_yup=True, export_apply=True)
    print('SAVED', f, os.path.getsize(f) // 1024, 'KB', sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons), 'tris')

def bench():
    reset(); bpy.ops.import_scene.gltf(filepath=RAW); o = [o for o in bpy.data.objects if o.type == 'MESH'][0]; bpy.context.view_layer.update(); me = o.data; me.transform(o.matrix_world); o.parent = None; o.matrix_world.identity()
    nt = me.materials[0].node_tree; b = nt.nodes['Principled BSDF']; base = b.inputs['Base Color'].links[0].from_node.image; W, H = base.size; px = np.array(base.pixels[:]).reshape(H, W, 4); uv = me.uv_layers[0].data; wood = []
    for p in me.polygons: u = np.mean([uv[l].uv[:] for l in p.loop_indices], 0); c = px[int(u[1] % 1 * (H - 1)), int(u[0] % 1 * (W - 1))]; wood.append(c[0] > c[1] * 1.05)
    V = np.array([v.co[:] for v in me.vertices]); slats = {}
    for cut in (-.3, -.2, -.1, 0.0, .1, .2, .3):   # slice the old slats and read each one's place, width and lean
        seg = []
        for p, w in zip(me.polygons, wood):
            if not w: continue
            q = V[list(p.vertices)]; hit = [q[i, 1:] + (q[(i + 1) % 3, 1:] - q[i, 1:]) * (cut - q[i, 0]) / (q[(i + 1) % 3, 0] - q[i, 0]) for i in range(3) if (q[i, 0] - cut) * (q[(i + 1) % 3, 0] - cut) < 0]
            if len(hit) == 2: seg.append(hit)
        P = np.array(seg); lab = np.arange(len(P)); D = np.min([np.linalg.norm(P[:, None, a] - P[None, :, c], axis=2) for a in (0, 1) for c in (0, 1)], 0) < .0012
        for _ in range(60): lab = np.array([lab[D[i]].min() for i in range(len(P))])
        for l in set(lab):
            q = P[lab == l].reshape(-1, 2)
            if len(q) < 8: continue
            m = (q.max(0) + q.min(0)) / 2; key = min(slats, key=lambda k: np.hypot(k[0] - m[0], k[1] - m[1]), default=None)
            if key is None or np.hypot(key[0] - m[0], key[1] - m[1]) > .016: key = tuple(m); slats[key] = []
            a, S, vt = np.linalg.svd(q - q.mean(0)); d = vt[0] * (1 if vt[0][0] >= 0 else -1); e = np.array([-d[1], d[0]]); slats[key].append((*m, d[0], d[1], np.ptp(q @ d), np.ptp(q @ e)))
    slats = [np.median(v, 0) for v in slats.values() if len(v) >= 4]
    for s in sorted(slats, key=lambda s: s[0]): print('slat y %.3f z %.3f lean %.0f wide %.3f thick %.3f' % (s[0], s[1], math.degrees(math.atan2(s[3], s[2])), s[4], s[5]))
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f, w in zip(bm.faces, wood) if w], context='FACES'); bm.to_mesh(me); bm.free()
    for im in bpy.data.images:
        if im.size[0] > 1000: im.scale(1024, 1024) if im == base else im.scale(512, 512)
    n = 512; y = np.linspace(0, 1, n)[:, None]; x = np.linspace(0, 1, n)[None]; g = np.zeros((n, n))   # planed hardwood, oiled: long grain, no knots
    for f, a in ((9, .5), (23, .35), (61, .3), (140, .2)): ph = R.random(3) * 6.3; g += a * np.sin(2 * math.pi * (f * y + .25 * np.sin(2 * math.pi * x + ph[0]) + .1 * np.sin(4 * math.pi * x + ph[1])) + ph[2])
    fine = R.normal(size=(n, n)); fine = sum(np.roll(fine, k, 1) for k in range(24)) / 24 ** .5; v = 1 + .07 * g + .05 * fine; wt = material('slats', image('slats', np.array([.60, .41, .27])[None, None] * v[..., None] ** np.array([.9, 1, 1.15])), rough=.62)
    VV, F, U = [], [], []
    for y0, z0, dy, dz, w, t in slats:
        d, e = np.array([0, dy, dz]), np.array([0, -dz, dy]); t = min(max(t, .016), .024); sec = section(w * .97, t, .0035); loft(VV, F, U, [np.array([np.array([X, y0, z0]) + d * a + e * b_ for a, b_ in sec]) for X in (-.458, .458)])
    mesh('slats', VV, F, U, wt); save('park_bench')

def chair():
    reset(); V, F, U = [], [], []; g = material('chair', rgb=(.018, .075, .042), rough=.42); X = .205   # Blender: the sitter faces -y
    for s in (-1, 1):
        bar(V, F, U, (s * X, -.215, 0), (s * X, .235, .83), .022, .007, (0, 1, 0)); bar(V, F, U, (s * (X - .009), .215, 0), (s * (X - .009), -.185, .445), .022, .007, (0, 1, 0))   # the two crossed straps
        bar(V, F, U, (s * (X - .018), -.19, .445), (s * (X - .018), .165, .435), .02, .006, (0, 0, 1))   # seat rail
    for y, z in ((-.19, .046), (.172, .048)): bar(V, F, U, (-X, y, z), (X, y, z), .009, .009, (0, 0, 1))
    for i in range(7): y = -.185 + i * .054; z = .458 - .01 * i / 6 - .006 * math.sin(i / 6 * math.pi); bar(V, F, U, (-X + .008, y, z), (X - .008, y, z), .042, .013, (0, 1, 0), .003)
    for z in (.665, .775):   # two bent back slats
        y = -.215 + .45 * z / .83 - .012; sec = section(.066, .011, .003); up = np.array([0, .476, .879]); out = np.array([0, .879, -.476]); loft(V, F, U, [np.array([np.array([x, y, z]) + out * .022 * (1 - (x / X) ** 2) + up * a + out * b for a, b in sec]) for x in np.linspace(-X - .004, X + .004, 6)])
    mesh('chair', V, F, U, g); save('bistro_chair')
bench(); chair()
