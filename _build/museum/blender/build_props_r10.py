# round 10 (2026-12-23): street and park props again from their whole CC0 originals. The old ones were thinned while every texture seam
# was still a split edge, so each seam opened into a crack. Here: weld, thin, one new flat layout, then colour, normal, roughness and
# metal painted across from the whole model. One file each, used by every room that asks for the prop (src/swaps10.ts).
# blender -b --factory-startup -P build_props_r10.py -- <out dir> [names]
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Matrix
D = '/Users/degens/Desktop/NEW YORKERS BY MLOW/'; G = D + 'ON LOCATION 2026-10-10/work/glb_pass/ph_'; S = D + 'SOUTH STREET SEAPORT 2026-12-11/assets/models/'
out, *only = sys.argv[sys.argv.index('--') + 1:]
gl = lambda n: f'{S}{n}/{n}.gltf'
# name: (source, triangles, picture size, parts to leave out, parts to centre alone)
GREY = {'boulder_01'}; WRAP = set(); WELD = {'boulder_01': 0.004, 'coast_rocks_02': 0.0035, 'coast_rocks_01': 0.0035}   # torn at the source too: a ball drawn tight over the boulder, a wider weld for the shore
# these came thinned already, as loose triangles: wrap them in a fine closed skin first (size of its cells, as a share of the prop)
VOX = {'wooden_barrels_01': 0.0024, 'flood_lights': 0.0024}
JOBS = {
  'fire_hydrant': (gl('fire_hydrant'), 2600, 512, lambda n: 'aged' in n),                       # the source is two hydrants side by side; a kerb has one
  'metal_trash_can': (gl('metal_trash_can'), 3200, 512, None),
  'modular_street_seating': (gl('modular_street_seating'), 2600, 512, lambda n: n.startswith('connector')),   # loose kit parts that hung in the air beside the bench
  'utility_box_01': (gl('utility_box_01'), 900, 512, None),
  'wooden_crate_01': (G + 'wooden_crate_01.glb', 1000, 512, None),
  'wooden_barrels_01': (G + 'wooden_barrels_01.glb', 3000, 512, None),
  'flood_lights': (D + 'THE GARDEN 2026-11-26/work/cc0_raw/ph_flood_lights.glb', 3600, 512, None),
  'outdoor_table_chair_set_01': (G + 'outdoor_table_chair_set_01.glb', 3400, 512, None),
  'plastic_monobloc_chair_01': (G + 'plastic_monobloc_chair_01.glb', 1400, 256, None),
  'boulder_01': (G + 'namaqualand_boulder_04.glb', 2600, 512, None),
  'coast_rocks_02': (G + 'coast_rocks_02.glb', 3000, 1024, None),
  'coast_rocks_01': (G + 'coast_rocks_01.glb', 3000, 1024, None),
  'planter_box_01': (G + 'planter_box_01.glb', 1200, 512, None),
  'street_lamp_01': (G + 'street_lamp_01.glb', 2400, 512, None),
  'hand_truck': (G + 'hand_truck.glb', 2600, 512, None),
  'wicker_basket_01': (G + 'wicker_basket_01.glb', 5000, 256, None),
  'modular_fire_escape': (G + 'modular_fire_escape.glb', 5000, 512, None),
}
def mend(im):
    # where a ray found nothing (a crack in the source) and round every island: the nearest painted colour, not black
    a = np.empty(px * px * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(px, px, 4); ok = a[..., 3] > 0.5; k = 0
    while not ok.all() and k < px and ok.any():
        s_ = np.zeros_like(a); n = np.zeros((px, px)); k += 1
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): r_ = np.roll(a, (dy, dx), (0, 1)); q = np.roll(ok, (dy, dx), (0, 1)); s_ += r_ * q[..., None]; n += q
        new = (~ok) & (n > 0); a[new] = s_[new] / n[new][:, None]; ok |= new
    a[..., 3] = 1; im.pixels.foreach_set(a.ravel()); im.update()
def opens(me):
    bm = bmesh.new(); bm.from_mesh(me); n = sum(e.is_boundary for e in bm.edges); t = len(bm.faces); bm.free(); return n, t
def only_sel(*os_):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[-1]
for name, (src, budget, px, drop) in JOBS.items():
    if only and name not in only: continue
    if not os.path.exists(src): print('PROP MISSING', name, src); continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
    ms = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in ms:
        m = o.matrix_world.copy(); o.data = o.data.copy(); o.parent = None; o.matrix_world = Matrix(); o.data.transform(m)
    for x in list(bpy.data.objects):
        if x.type != 'MESH' or (drop and drop(x.name)): bpy.data.objects.remove(x)
    ms = [o for o in bpy.data.objects if o.type == 'MESH']; only_sel(*ms); bpy.ops.object.join() if len(ms) > 1 else None; whole = bpy.context.view_layer.objects.active
    # panes and bulbs stay apart with their own plain material
    clear = [i for i, m in enumerate(whole.data.materials) if m and any(w in m.name.lower() for w in ('glass', 'bulb'))]; extra = None
    if clear:
        extra = whole.copy(); extra.data = whole.data.copy(); bpy.context.collection.objects.link(extra)
        for o, keep in ((extra, True), (whole, False)):
            bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if (f.material_index in clear) != keep], context='FACES'); bm.to_mesh(o.data); bm.free()
        only_sel(extra); bpy.ops.object.material_slot_remove_unused(); extra.data.name = 'glass'
        for i, m in enumerate(list(extra.data.materials)):
            g = 'glass' in m.name.lower(); q = bpy.data.materials.new(m.name + '_r10'); q.use_nodes = True; b = next(n for n in q.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .12; b.inputs['Base Color'].default_value = (.62, .66, .68, 1) if g else (1, .95, .85, 1); b.inputs['Alpha'].default_value = .3 if g else 1
            if name == 'flood_lights' or not g: b.inputs['Emission Color'].default_value = (1, .93, .8, 1); b.inputs['Emission Strength'].default_value = 2
            if g: q.surface_render_method = 'BLENDED'
            extra.data.materials[i] = q
    h = max(whole.dimensions); bm = bmesh.new(); bm.from_mesh(whole.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=h * WELD.get(name, 1.5e-4)); (bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=8) if name in WELD else None); bmesh.ops.dissolve_degenerate(bm, dist=h * 1e-5, edges=bm.edges)
    bm.to_mesh(whole.data); bm.free(); t0 = opens(whole.data)
    thin = whole.copy(); thin.data = whole.data.copy(); bpy.context.collection.objects.link(thin); only_sel(thin); thin.data.calc_loop_triangles()
    if name in VOX:
        r = thin.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = h * VOX[name]; bpy.ops.object.modifier_apply(modifier='r'); thin.data.calc_loop_triangles()
    if name in WRAP:
        c = [(min(v.co[i] for v in whole.data.vertices) + max(v.co[i] for v in whole.data.vertices)) / 2 for i in range(3)]; bpy.data.objects.remove(thin); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1, location=(0, 0, 0)); thin = bpy.context.object
        thin.data.transform(Matrix.Translation(c) @ Matrix.Diagonal([x * 0.62 for x in whole.dimensions] + [1])); w = thin.modifiers.new('w', 'SHRINKWRAP'); w.target = whole; w.wrap_method = 'NEAREST_SURFACEPOINT'; sm = thin.modifiers.new('s', 'SMOOTH'); sm.iterations = 2; sm.factor = 0.5; [bpy.ops.object.modifier_apply(modifier=q) for q in ('w', 's')]; thin.data.calc_loop_triangles()
    if thin.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    d = thin.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, budget / len(thin.data.loop_triangles)); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)) if hasattr(bpy.ops.object, 'shade_smooth_by_angle') else thin.data.shade_smooth()
    while thin.data.uv_layers: thin.data.uv_layers.remove(thin.data.uv_layers[0])
    thin.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003, area_weight=0.2); bpy.ops.object.mode_set(mode='OBJECT')
    mt = bpy.data.materials.new(name); mt.use_nodes = True; N = mt.node_tree.nodes; L = mt.node_tree.links; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); ti = N.new('ShaderNodeTexImage'); N.active = ti; thin.data.materials.clear(); thin.data.materials.append(mt)
    for p in thin.data.polygons: p.material_index = 0
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.view_settings.view_transform = 'Standard'
    def pic(n, data): im = bpy.data.images.new(name + n, px, px, alpha=True); im.generated_color = (0, 0, 0, 0); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return im
    def bake(im, kind, **k): ti.image = im; im.pixels.foreach_set(np.zeros(px * px * 4, 'f')); only_sel(whole, thin); bpy.ops.object.bake(type=kind, use_clear=False, use_selected_to_active=True, cage_extrusion=h * 0.008, max_ray_distance=h * 0.03, margin=0, **k); mend(im)
    nor = pic('_n', True); bake(nor, 'NORMAL', normal_space='TANGENT')
    done = {}
    for ch in ('Base Color', 'Roughness', 'Metallic'):
        for m in {x.name: x for x in whole.data.materials if x}.values():
            nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); em = nt.nodes.get('R10') or nt.nodes.new('ShaderNodeEmission'); em.name = 'R10'
            for l in list(em.inputs[0].links): nt.links.remove(l)
            i = b.inputs[ch]
            if i.is_linked: nt.links.new(i.links[0].from_socket, em.inputs[0])
            else: v = i.default_value; em.inputs[0].default_value = tuple(v) if ch == 'Base Color' else (v, v, v, 1)
            nt.links.new(em.outputs[0], o.inputs[0])
        im = pic('_' + ch[0], ch != 'Base Color'); bake(im, 'EMIT'); done[ch] = im
    a = np.empty(px * px * 4, 'f'); r = a.copy(); m_ = a.copy(); done['Roughness'].pixels.foreach_get(r); done['Metallic'].pixels.foreach_get(m_); a[:] = 1; a[1::4] = r[0::4]; a[2::4] = m_[0::4]; orm = pic('_orm', True); orm.pixels.foreach_set(a); orm.update()
    if name in GREY:   # the desert stone, taken down to the grey of New York schist; the old boulder scan was shards all through
        c = np.empty(px * px * 4, 'f'); done['Base Color'].pixels.foreach_get(c); c = c.reshape(-1, 4); l = c[:, :3] @ np.array([.3, .59, .11], 'f'); g = np.clip(.42 + (l - l.mean()) * 1.1, .04, .9)[:, None] * np.array([1.02, 1., .95], 'f'); c[:, :3] = g * .86 + c[:, :3] * .14; done['Base Color'].pixels.foreach_set(c.ravel()); done['Base Color'].update()
    for im in (done['Base Color'], nor, orm): im.pack()
    ti.image = done['Base Color']; L.new(ti.outputs[0], bs.inputs['Base Color'])
    tn = N.new('ShaderNodeTexImage'); tn.image = nor; nm = N.new('ShaderNodeNormalMap'); L.new(tn.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], bs.inputs['Normal'])
    to = N.new('ShaderNodeTexImage'); to.image = orm; sp = N.new('ShaderNodeSeparateColor'); L.new(to.outputs[0], sp.inputs[0]); L.new(sp.outputs[1], bs.inputs['Roughness']); L.new(sp.outputs[2], bs.inputs['Metallic'])
    bpy.data.objects.remove(whole); thin.name = name; keep = [thin] + ([extra] if extra else [])
    lo = [min((o.matrix_world @ v.co)[i] for o in keep for v in o.data.vertices) for i in range(3)]; hi = [max((o.matrix_world @ v.co)[i] for o in keep for v in o.data.vertices) for i in range(3)]
    if drop:   # stand it on its own middle
        for o in keep: o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    fn = f'{out}/{name}.glb'; bpy.ops.export_scene.gltf(filepath=fn, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_animations=False, export_yup=True)
    t1 = opens(thin.data); print('PROP', name, 'whole open/tris', t0, 'thin', t1, 'size', [round(b - a, 2) for a, b in zip(lo, hi)], os.path.getsize(fn) // 1024, 'KB', flush=True)

# the milk crate is drawn here: the scan carried a real brand's name
if not only or 'plastic_crate_01' in only:
    bpy.ops.wm.read_factory_settings(use_empty=True); bm = bmesh.new(); W, L, H = .30, .41, .28; t = .009
    def bar(x, y, z, a, b, c): bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((a, b, c, 1)))
    for s_ in (-1, 1):
        for along, n, d in ((L, 9, 0), (W, 7, 1)):
            put = lambda u, z, a, c, o=0: bar(s_ * (W / 2 - t / 2 + o), u, z, t + 2 * o, a, c) if d == 0 else bar(u, s_ * (L / 2 - t / 2 + o), z, a, t + 2 * o, c)
            put(0, .022, along, .044); put(0, H - .014, along, .028, .003); put(0, .128, along, .012); put(0, .19 if d == 0 else .175, along, .012)
            for i in range(n + 1): put(-along / 2 + along * i / n, H / 2, .012 if 0 < i < n else .03, H - .01)
            if d: put(0, .222, .12, .012)
    for i in range(9): bar(0, -L / 2 + L * (i + .5) / 9, .012, W - .01, .012, .010)
    for i in range(7): bar(-W / 2 + W * (i + .5) / 7, 0, .012, .012, L - .01, .010)
    me = bpy.data.meshes.new('plastic_crate_01'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('plastic_crate_01', me); bpy.context.collection.objects.link(o); m = bpy.data.materials.new('plastic_crate_01'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.32, .035, .03, 1); b.inputs['Roughness'].default_value = .48; me.materials.append(m)
    fn = f'{out}/plastic_crate_01.glb'; bpy.ops.export_scene.gltf(filepath=fn, export_format='GLB', export_yup=True); print('PROP plastic_crate_01', len(me.polygons) * 2, os.path.getsize(fn) // 1024, 'KB')
