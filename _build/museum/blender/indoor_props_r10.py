# round 10 (2026-12-23): the torn indoor props again. blender -b --factory-startup -P indoor_props_r10.py -- <assets folder> <out dir> [names]
# rebuilt: a fuller CC0 copy (Poly Haven, already in assets/), welded, thinned, laid out afresh, its colour baked across.
# built: stones, luggage and a barrel made here from nothing, on CC0 surfaces already in tex/.
import bpy, bmesh, sys, os, math, random
from mathutils import Vector, Matrix, noise
A, out, *only = sys.argv[sys.argv.index('--') + 1:]; T = A + '/museum/tex/'
REB = {'ph_Rockingchair_01': ('same', 7000, 512, .6), 'ph_bar_chair_round_01': ('styles', 6000, 512, .55), 'ph_plastic_crate_01': ('unlicensed', 5200, 0, .55)}
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True)
def only_sel(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def save(name):
    f = f'{out}/{name}.glb'; bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_image_format='WEBP', export_image_quality=84, export_animations=False, export_yup=True)
    b = t = 0
    for o in bpy.data.objects:
        if o.type == 'MESH': bm = bmesh.new(); bm.from_mesh(o.data); b += sum(e.is_boundary for e in bm.edges); t += sum(len(p.verts) - 2 for p in bm.faces); bm.free()
    print('PROP', name, 'open', b, 'tris', t, os.path.getsize(f))
def mat(name, col=(.8, .8, .8), rough=.6, metal=0, img=None, tint=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if img: t = N.new('ShaderNodeTexImage'); i = bpy.data.images.load(img, check_existing=True); (i.size[0] > 512) and i.scale(512, 512); i.pack(); t.image = i; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    return m
def rebuild(name):
    src, budget, px, rough = REB[name]; fresh(); bpy.ops.import_scene.gltf(filepath=f'{A}/{src}/assets/glb/{name}.glb'); ms = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in ms: m = o.matrix_world.copy(); o.data = o.data.copy(); o.parent = None; o.matrix_world = Matrix(); o.data.transform(m)
    for o in [o for o in bpy.data.objects if o.type != 'MESH']: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    s = bpy.context.view_layer.objects.active; h = max(s.dimensions); bm = bmesh.new(); bm.from_mesh(s.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=h * 4e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(s.data); bm.free()
    if s.data.has_custom_normals: only_sel(s); bpy.ops.mesh.customdata_custom_splitnormals_clear()
    s.data.shade_smooth(); o = s.copy(); o.data = s.data.copy(); bpy.context.collection.objects.link(o); only_sel(o)
    if name == 'ph_boulder_01': r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = h * .009; bpy.ops.object.modifier_apply(modifier='r')
    o.data.calc_loop_triangles(); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, budget / len(o.data.loop_triangles)); bpy.ops.object.modifier_apply(modifier='d')
    if name == 'ph_boulder_01': o.data.shade_smooth()
    else: o.data.shade_smooth(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    if not px:
        o.data.materials.clear(); o.data.materials.append(mat('plastic', (.42, .03, .03), rough)); bpy.data.objects.remove(s); save(name + '_r10'); return
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    for sm in s.data.materials:
        N = sm.node_tree.nodes; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); e = N.new('ShaderNodeEmission'); L = b.inputs['Base Color'].links
        if L: sm.node_tree.links.new(L[0].from_socket, e.inputs[0])
        else: e.inputs[0].default_value = b.inputs['Base Color'].default_value
        sm.node_tree.links.new(e.outputs[0], next(n for n in N if n.type == 'OUTPUT_MATERIAL').inputs[0])
    img = bpy.data.images.new('c', px, px); m = mat('body', rough=rough); ti = m.node_tree.nodes.new('ShaderNodeTexImage'); ti.image = img; m.node_tree.nodes.active = ti; o.data.materials.clear(); o.data.materials.append(m)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; s.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=h * .012, max_ray_distance=h * .04, margin=6); m.node_tree.links.new(ti.outputs[0], next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']); bpy.data.objects.remove(s); img.pack(); save(name + '_r10')
def boxuv(o, scale):
    u = o.data.uv_layers.new(name='UVMap') if not o.data.uv_layers else o.data.uv_layers[0]
    for p in o.data.polygons:
        a = max(range(3), key=lambda i: abs(p.normal[i])); i, j = [(1, 2), (0, 2), (0, 1)][a]
        for l in p.loop_indices: c = o.data.vertices[o.data.loops[l].vertex_index].co; u.data[l].uv = (c[i] * scale, c[j] * scale)
def grain(name, base, seed):
    # mineral grain, tileable: broad clouding, speckle, a few pale crystals
    import numpy as np
    g = np.random.default_rng(seed); n = 512; f = np.fft.fftfreq(n); k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1
    def field(p, lo): w = np.fft.fft2(g.standard_normal((n, n))); a = np.fft.ifft2(w * (np.maximum(k, lo) ** -p)).real; return (a - a.mean()) / a.std()
    v = 1 + field(1.6, .006) * .09 + field(.7, .03) * .07 + g.standard_normal((n, n)) * .05; v += (field(.5, .15) > 2.4) * .28; rust = np.clip(field(1.7, .005) - .6, 0, 2) * .09
    px = np.ones((n, n, 4), 'f4'); [px.__setitem__((..., c), np.clip(base[c] * v * (1 + rust * (.9, .25, -.5)[c]), 0, 1)) for c in range(3)]
    i = bpy.data.images.new(name, n, n); i.pixels.foreach_set(px.ravel()); i.pack(); return i
def grained(name, base, rough, seed):
    m = mat(name, rough=rough); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = grain(name, base, seed); m.node_tree.links.new(t.outputs[0], next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']); return m
def boulder():
    fresh(); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1); o = bpy.context.object; r = random.Random(12); pl = [(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .8))).normalized(), r.uniform(.62, .9)) for _ in range(15)]
    for v in o.data.vertices:
        d = v.co.normalized(); R = 1.05
        for n, h in pl:
            c = d.dot(n)
            if c > .05: R = min(R, h / c)
        p = d * R; n1 = noise.fractal(p * 1.6, .9, 2.1, 5); crack = abs(noise.noise(p * 2.3 + Vector((5, 1, 2)))); R += n1 * .06 - max(0, .05 - crack) * .7 + noise.noise(p * 11) * .008; q = d * R; v.co = Vector((q.x * 1.8, q.y * 1.15, max(q.z, -.62) * .95))
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .34; bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32)); boxuv(o, .55); o.data.materials.append(grained('field stone', (.5, .475, .44), .93, 4)); save('boulder_r10')
def stone(n):
    # a split basalt column: rough broken skin, a few faces sawn flat and honed
    fresh(); r = random.Random(40 + n); H, W, D = [(1.5, .95, .8), (2.1, .8, .7), (2.9, .72, .66)][n - 1]; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=17, use_grid_fill=True); k = 5 + n % 2; turn = r.random()
    for v in bm.verts:
        c = v.co; a = math.atan2(c.y, c.x); m = max(abs(c.x), abs(c.y)) or 1e-6; f = m * 2; s = 2 * math.pi / k; q = (a + turn) % s - s / 2; R = math.cos(s / 2) / math.cos(q) * f; z = c.z
        lean = .1 * math.sin(n * 2) * z; tap = 1 - .16 * (z + .5) ** 2; v.co = Vector((math.cos(a) * R * W * .56 * tap + lean, math.sin(a) * R * D * .56 * tap, z * H))
        p = v.co * 1.9 + Vector((n * 9, 0, 0)); v.co += Vector((noise.noise(p), noise.noise(p + Vector((7, 1, 3))), noise.noise(p + Vector((2, 9, 5))) * .8)) * .1 + Vector((noise.noise(p * 5), noise.noise(p * 5 + Vector((4, 4, 4))), 0)) * .022
    cuts = [((0, .12, H * .3), (.25, .75, .85)), ((W * .27, 0, 0), (1, .12, .1))] + ([((-W * .2, 0, H * .22), (-.9, -.1, .5))] if n != 2 else []); mark = []
    for co, no in cuts:
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True); e = [x for x in g['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]; f = bmesh.ops.contextual_create(bm, geom=e)['faces']
        for x in f: x.material_index = 1
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); me = bpy.data.meshes.new('stone'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('stone', me); bpy.context.collection.objects.link(o)
    only_sel(o); me.shade_smooth(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34)); boxuv(o, .8); o.data.materials.append(grained('rough', (.36, .355, .35), .94, n)); o.data.materials.append(grained('honed', (.24, .245, .255), .36, n + 9)); save(f'basalt_stone_{n}_r10')
def bev(size, at, m, r, rot=0, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, rot)); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False); b = o.modifiers.new('b', 'BEVEL'); b.width = r; b.segments = seg; b.limit_method = 'NONE'; bpy.ops.object.modifier_apply(modifier='b'); o.data.shade_smooth(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); o.data.materials.append(m); return o
def luggage():
    fresh(); r = random.Random(5); lea = [mat('l0', (.17, .062, .026), .5), mat('l1', (.06, .032, .02), .48), mat('l2', (.3, .16, .07), .55), mat('l3', (.045, .055, .035), .6)]; st = mat('strap', (.035, .018, .01), .5); br = mat('brass', (.42, .3, .13), .35, 1); z = 0
    for i, (w, d, h) in enumerate([(.86, .5, .27), (.78, .46, .23), (.66, .42, .2), (.5, .33, .16)]):
        a = [0, .07, -.12, .2][i]; x, y = [(0, 0), (.02, .01), (-.03, .0), (.04, .02)][i]; R = Matrix.Rotation(a, 3, 'Z'); P = lambda px, py, pz: Vector((x, y, z)) + R @ Vector((px, py, pz)); s0 = set(bpy.data.objects)
        bev((w, d, h), P(0, 0, h / 2), lea[i], .022, a, 3); bev((w + .008, d + .008, .012), P(0, 0, h * .6), st, .003, a, 1)
        for sx in (-1, 1): bev((.038, d + .012, h + .01), P(sx * w * .3, 0, h / 2), st, .004, a, 1); bev((.05, .012, .034), P(sx * w * .3, -d / 2 - .008, h * .6), br, .003, a, 1); bev((.045, .012, .03), P(sx * w * .13, -d / 2 - .004, h * .6), br, .004, a, 1)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (0, 1): bev((.055, .055, .055), P(sx * (w / 2 - .024), sy * (d / 2 - .024), .026 if not sz else h - .026), br if i % 2 else st, .018, a, 2)
        bpy.ops.mesh.primitive_torus_add(major_radius=.055, minor_radius=.009, major_segments=20, minor_segments=8, location=P(0, -d / 2 - .012, h * .6), rotation=(math.radians(70), 0, a)); t = bpy.context.object; t.scale = (1.15, .75, 1); t.data.materials.append(st); t.data.shade_smooth(); z += h + .004
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.join(); save('luggage_r10')
def barrel():
    fresh(); N, H, R = 22, .92, .3; wood = mat('stave', rough=.72, img=T + 'vanguard/old_wooden_floor_02_c.webp'); iron = mat('hoop', (.05, .046, .043), .55, .8); prof = lambda t: R * (1 + .2 * (1 - (2 * t - 1) ** 2)); r = random.Random(3); vs, fs, uv = [], [], []; J = 10
    for i in range(N):
        a0, a1 = (i + .012) * 2 * math.pi / N, (i + .988) * 2 * math.pi / N; o = r.random(); lift = r.uniform(-.002, .002); b = len(vs)
        for j in range(J + 1):
            t = j / J; q = prof(t) + lift
            for a, rr in ((a0, q - .022), (a0, q - .003), (a0 + (a1 - a0) * .12, q), ((a0 + a1) / 2, q + .002), (a1 - (a1 - a0) * .12, q), (a1, q - .003), (a1, q - .022)): vs.append((math.cos(a) * rr, math.sin(a) * rr, t * H))
        for j in range(J):
            for c in range(7): d = (c + 1) % 7; p = b + j * 7; fs.append((p + c, p + d, p + 7 + d, p + 7 + c)); uv.append([(o + c * .016, j / J), (o + (c + 1) * .016, j / J), (o + (c + 1) * .016, (j + 1) / J), (o + c * .016, (j + 1) / J)])
        for q, rev in ((b, 1), (b + J * 7, 0)): f = [q + c for c in range(7)]; f = f[::-1] if rev else f; fs.append(tuple(f)); uv.append([(o, .01 * c) for c in range(7)])
    me = bpy.data.meshes.new('b'); me.from_pydata(vs, [], fs); u = me.uv_layers.new(name='UVMap')
    for p, q in zip(me.polygons, uv):
        for l, c in zip(p.loop_indices, q): u.data[l].uv = c
    o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o); me.materials.append(wood); only_sel(o); me.shade_smooth(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))
    for z in (.03, H - .045): bpy.ops.mesh.primitive_cylinder_add(vertices=44, radius=prof(z / H) - .014, depth=.02, location=(0, 0, z)); c = bpy.context.object; c.data.materials.append(wood); boxuv(c, 1.1)
    for z0, z1 in ((.012, .062), (.16, .205), (.3, .34), (.58, .62), (.715, .76), (.858, .908)):
        v, f = [], []; M = 48
        for i in range(M): a = i * 2 * math.pi / M; [v.append((math.cos(a) * q, math.sin(a) * q, z)) for z, q in ((z0, prof(z0 / H) - .004), (z0, prof(z0 / H) + .005), (z1, prof(z1 / H) + .005), (z1, prof(z1 / H) - .004))]
        for i in range(M): [f.append((i * 4 + c, ((i + 1) % M) * 4 + c, ((i + 1) % M) * 4 + (c + 1) % 4, i * 4 + (c + 1) % 4)) for c in range(4)]
        m = bpy.data.meshes.new('h'); m.from_pydata(v, [], f); m.uv_layers.new(name='UVMap'); q = bpy.data.objects.new('h', m); bpy.context.collection.objects.link(q); m.materials.append(iron); only_sel(q); m.shade_smooth(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.join(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); save('barrel_r10')
JOBS = {**{k: (lambda k=k: rebuild(k)) for k in REB}, **{f'stone{n}': (lambda n=n: stone(n)) for n in (1, 2, 3)}, 'luggage': luggage, 'barrel': barrel, 'boulder': boulder}
for k, f in JOBS.items():
    if not only or k in only: f()
