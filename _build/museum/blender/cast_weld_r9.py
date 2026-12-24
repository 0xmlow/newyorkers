# round 9 (2026-12-23): the crowd's bodies again, from the whole models, WELDED before they are thinned. The first pass thinned them
# while every texture seam was still a split edge, so each seam opened into a crack (3,063 open edges on annieh, 754 on the far body).
# blender -b --factory-startup -P cast_weld_r9.py -- <site root> <old cast dir> <out dir> [names]
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Matrix, kdtree
root, old, out, *only = sys.argv[sys.argv.index('--') + 1:]
NPC = ['actress', 'annieh', 'cabbie', 'clerk', 'editor', 'felix', 'maitre', 'oscar', 'wiseguy', 'workgirl']; MOV = ['gown', 'loretta', 'tough', 'discoking']; SEAT = ['robber', 'folksinger']
JOBS = [('cast_' + n, f'{root}/assets/museum/props/npc_{n}.glb') for n in NPC] + [('cast_' + n, f'{root}/assets/movies/assets/glb/{n}.glb') for n in MOV] + [('seat_' + n, f'{root}/assets/movies/assets/glb/{n}.glb') for n in SEAT]
def load(f):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
    o = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons)); m = o.matrix_world.copy(); o.parent = None; o.matrix_world = Matrix(); o.data.transform(m)
    for x in list(bpy.data.objects):
        if x is not o: bpy.data.objects.remove(x)
    bpy.context.view_layer.objects.active = o; o.select_set(True); return o
def pts(o):
    a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3); lo, hi = a.min(0), a.max(0); c = (lo + hi) / 2; c[2] = lo[2]; return (a - c) / (hi[2] - lo[2])
for name, src in JOBS:
    if only and name not in only: continue
    ref = pts(load(f'{old}/{name}.glb')); t = kdtree.KDTree(len(ref)); [t.insert(p, i) for i, p in enumerate(ref)]; t.balance()
    for far, budget, px in ((0, 3000, 512), (1, 900, 256)):
        o = load(src); q = pts(o)[::37]
        def err(y):
            c, s = math.cos(y), math.sin(y); r = q @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]); lo, hi = r.min(0), r.max(0); return sum(t.find(p)[2] for p in r) / len(r)
        E = [err(k * math.pi / 2) for k in range(4)]; k = int(np.argmin(E)); o.data.transform(Matrix.Rotation(k * math.pi / 2, 4, 'Z'))
        h = o.dimensions.z; bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=h * 1e-3)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=6)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
        if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
        o.data.shade_smooth()
        # the welded whole is the source; the thin body gets its own flat layout and its colour painted across from the source, so no triangle
        # can straddle two islands of the old layout. The far body is wrapped (voxel) first: pots, strings and hair thin cleanly.
        src_o = o; o = src_o.copy(); o.data = src_o.data.copy(); bpy.context.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        if far: r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = h * (0.013 if name == 'cast_loretta' else 0.0065); r.use_smooth_shade = True; bpy.ops.object.modifier_apply(modifier='r')
        o.data.calc_loop_triangles(); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = budget / len(o.data.loop_triangles); bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth()
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004, area_weight=0.3); bpy.ops.object.mode_set(mode='OBJECT')
        sm = src_o.data.materials[0]; tex = next(n for n in sm.node_tree.nodes if n.type == 'TEX_IMAGE'); em = sm.node_tree.nodes.new('ShaderNodeEmission'); sm.node_tree.links.new(tex.outputs[0], em.inputs[0])
        sm.node_tree.links.new(em.outputs[0], next(n for n in sm.node_tree.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
        img = bpy.data.images.new('cast', px, px); mt = bpy.data.materials.new('cast'); mt.use_nodes = True; N = mt.node_tree.nodes; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = 0.9; bs.inputs['Metallic'].default_value = 0
        ti = N.new('ShaderNodeTexImage'); ti.image = img; N.active = ti; o.data.materials.clear(); o.data.materials.append(mt)
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4
        src_o.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=h * 0.02, max_ray_distance=h * 0.06, margin=6)
        mt.node_tree.links.new(ti.outputs[0], bs.inputs['Base Color']); bpy.data.objects.remove(src_o); img.pack()
        bm = bmesh.new(); bm.from_mesh(o.data); op = sum(e.is_boundary for e in bm.edges); bm.free()
        fn = f'{out}/{name}{"_far" if far else ""}.glb'
        bpy.ops.export_scene.gltf(filepath=fn, export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_animations=False, export_yup=True)
        print('CAST', os.path.basename(fn), 'turn', k * 90, 'fit', [round(e, 3) for e in E], 'open', op, 'tris', len(o.data.polygons), os.path.getsize(fn))
