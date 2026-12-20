"""Wayne Connect — Blender assets for the live 3D home scene.
Builds real-scale, low-polygon versions of the community oak and props and exports them as GLB,
plus a few textures rendered from Blender materials.
  tree.glb   : Bark (trunk + branches, UV-mapped), Leaves (alpha-card sprigs, vertex colours),
               Lantern body + caps, and one empty per category where a lantern hangs
  props.glb  : mossy stone slab (button), grass blade, ivy leaf
  textures   : bark.jpg, sprig.png (oak leaf sprig), grass-edge.png (tileable strip), frame.png
Run:  python web_assets.py -- <out_dir>
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Quaternion, noise

OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)
UP = Vector((0, 0, 1))
CATS = ["food", "health", "mental", "seniors", "recreation", "education", "housing", "government", "transport", "youth", "volunteer"]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def perp(v):
    a = Vector((1, 0, 0)) if abs(v.x) < .9 else Vector((0, 1, 0))
    return v.cross(a).normalized()

# ================================================================= TREE
def build_tree():
    scn = reset(); random.seed(11)
    splines, twig_pts, tips = [], [], []

    def grow(start, d, length, r0, depth, roll=0.0):
        steps = max(4, int(length / (0.35 if depth < 2 else 0.18)))
        seg = length / steps
        pts, p, d = [], start.copy(), d.normalized()
        r_end = r0 * (0.35 if depth < 3 else 0.15)
        for i in range(steps + 1):
            t = i / steps
            pts.append((p.copy(), r0 + (r_end - r0) * (t ** 0.8)))
            if i == steps: break
            gnarl = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))) * (0.10 + 0.07 * depth)
            tend = UP * (0.05 if depth == 0 else (0.075 if depth == 1 else (0.02 if depth == 2 else -0.04)))
            d = (d + gnarl + tend).normalized(); p = p + d * seg
        splines.append((pts, depth)); tips.append((p.copy(), depth))
        if depth >= 4:
            twig_pts.extend([q for q, _ in pts[len(pts) // 4:]]); return
        if depth == 3: twig_pts.extend([q for q, _ in pts[len(pts) // 2:]])
        n_child, s0 = {0: (6, 0.55), 1: (8, 0.2), 2: (8, 0.15)}.get(depth, (4, 0.2))
        for k in range(n_child):
            t = s0 + (1.0 - s0) * (k + random.random() * 0.6) / n_child
            idx = min(len(pts) - 2, int(t * (len(pts) - 1)))
            base, rb = pts[idx]; axis = (pts[idx + 1][0] - base).normalized()
            spread = math.radians(random.uniform(42, 66) if depth == 0 else random.uniform(35, 65))
            side = Quaternion(axis, roll + math.radians(137.5) * k) @ perp(axis)
            cd = (axis * math.cos(spread) + side * math.sin(spread)).normalized()
            if depth == 0: cl = random.uniform(5.2, 6.6)
            elif depth == 1: cl = length * random.uniform(0.42, 0.6) * (1.15 - t * 0.5)
            elif depth == 2: cl = length * random.uniform(0.45, 0.65) * (1.1 - t * 0.5)
            else: cl = random.uniform(0.35, 0.6)
            grow(base, cd, cl, rb * (0.62 if depth == 0 else 0.55), depth + 1, roll + k)

    grow(Vector((0, 0, -0.3)), Vector((0.02, 0.01, 1)), 3.6, 0.48, 0)
    for k in range(7):  # root flare
        a = k / 7 * math.tau + random.uniform(-.2, .2)
        d = Vector((math.cos(a), math.sin(a), -0.9)).normalized()
        pts, p = [], Vector((math.cos(a) * 0.15, math.sin(a) * 0.15, 0.55))
        for i in range(6):
            pts.append((p.copy(), 0.26 * (1 - i / 6) + 0.04)); p = p + d * 0.2
        splines.append((pts, 1))

    # ---- bark mesh: rings swept along every limb, UV = (around, length / 1.5 m); twigs (depth 4) are left to the leaf cards
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap")
    for pts, depth in splines:
        if depth >= 4: continue
        n = {0: 12, 1: 10, 2: 7}.get(depth, 4)
        rings, side, run = [], None, 0.0
        for i, (co, r) in enumerate(pts):
            d = ((pts[i + 1][0] - co) if i < len(pts) - 1 else (co - pts[i - 1][0])).normalized()
            side = perp(d) if side is None else (side - d * side.dot(d)).normalized()
            if i: run += (co - pts[i - 1][0]).length
            ring = []
            for k in range(n):
                q = Quaternion(d, math.tau * k / n) @ side
                bump = 1 + (noise.noise(co * 2.2 + q * 1.5) * 0.12 if depth < 2 else 0)
                ring.append(bm.verts.new(co + q * r * bump))
            rings.append((ring, run))
        for (ra, va), (rb, vb) in zip(rings, rings[1:]):
            for k in range(n):
                f = bm.faces.new((ra[k], ra[(k + 1) % n], rb[(k + 1) % n], rb[k]))
                us = (k / n, (k + 1) / n, (k + 1) / n, k / n); vs = (va / 1.5, va / 1.5, vb / 1.5, vb / 1.5)
                for lp, u, v in zip(f.loops, us, vs): lp[uv].uv = (u * (3 if depth < 2 else 1), v)
                f.smooth = True
        tip = bm.verts.new(pts[-1][0] + (pts[-1][0] - pts[-2][0]).normalized() * 0.05)
        ring = rings[-1][0]
        for k in range(n):
            f = bm.faces.new((ring[k], ring[(k + 1) % n], tip)); f.smooth = True
    me = bpy.data.meshes.new("Bark"); bm.to_mesh(me); bm.free()
    bark = bpy.data.objects.new("Bark", me); scn.collection.objects.link(bark)
    print("bark tris", sum(len(p.vertices) - 2 for p in me.polygons))

    # ---- lantern anchors: well-separated outer branch tips on the camera side (-Y)
    cands = [co for co, dep in tips if dep in (2, 3) and co.z > 3.4 and co.y < 0.6 and abs(co.x) < 6.5]
    cands.sort(key=lambda c: c.x)
    chosen = [min(cands, key=lambda c: c.y)]
    while len(chosen) < len(CATS):
        chosen.append(max(cands, key=lambda c: min((c - o).length for o in chosen) - max(0, c.y) * 2))
    chosen.sort(key=lambda c: c.x)
    anchors = []
    for cat, tipco in zip(CATS, chosen):
        e = bpy.data.objects.new(f"L_{cat}", None); e.location = tipco - Vector((0, 0, 0.8)); scn.collection.objects.link(e)
        anchors.append(e.location.copy())

    # ---- leaves: alpha-card sprigs (each card is a 60 cm sprig of oak leaves), kept clear of the lanterns
    random.seed(5)
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap"); col = bm.loops.layers.color.new("Color")
    n_cards = 0
    for p in twig_pts:
        if random.random() > 0.97: continue
        c = p + Vector((random.gauss(0, .22), random.gauss(0, .22), random.gauss(0, .16)))
        if any((c - a).length < 0.75 or ((c - a).to_2d().length < 0.45 and c.z > a.z and c.y < a.y + .3) for a in anchors): continue
        outward = Vector((c.x, c.y, 0)).normalized() if c.to_2d().length > .1 else Vector((0, -1, 0))
        nrm = (UP * random.uniform(.3, 1.2) + outward * random.uniform(.2, 1) + Vector((random.gauss(0, .5), random.gauss(0, .5), 0))).normalized()
        q = UP.rotation_difference(nrm) @ Quaternion(UP, random.uniform(0, math.tau))
        s = random.uniform(0.55, 0.85)
        shade = 0.72 + 0.28 * min(1, max(0, (c.z - 3) / 5.5)) * random.uniform(.8, 1)   # darker inside/low, lighter on top
        tint = (shade * random.uniform(.85, 1.0), shade, shade * random.uniform(.7, .95), 1)
        quad = [(-.5, 0, 0), (.5, 0, 0), (.5, 1, 0.12), (-.5, 1, 0.12)]
        vs = [bm.verts.new(c + q @ (Vector(v) * s)) for v in quad]
        f = bm.faces.new(vs)
        for lp, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lp[uv].uv = t; lp[col] = tint
        n_cards += 1
    me = bpy.data.meshes.new("Leaves"); bm.to_mesh(me); bm.free()
    leaves = bpy.data.objects.new("Leaves", me); scn.collection.objects.link(leaves)
    print("leaf cards", n_cards)

    # ---- paper lantern (30 cm class, drawn at 48 cm so it reads from a distance) + wire caps, at the origin
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=0.24, location=(0, 0, 0))
    body = bpy.context.object; body.name = "LanternBody"; body.scale.z = 0.88; bpy.ops.object.transform_apply(scale=True); bpy.ops.object.shade_smooth()
    caps = []
    for dz in (0.205, -0.205):
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.1, depth=0.03, location=(0, 0, dz)); caps.append(bpy.context.object)
    bpy.ops.object.select_all(action="DESELECT")
    for c in caps: c.select_set(True)
    bpy.context.view_layer.objects.active = caps[0]; bpy.ops.object.join(); caps[0].name = "LanternCap"

    for o in scn.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/tree.glb", export_format="GLB", export_apply=True, export_yup=True,
                              export_materials="NONE", export_normals=True, export_texcoords=True,
                              **({"export_vertex_color": "ACTIVE", "export_all_vertex_colors": True} if bpy.app.version >= (4, 2, 0) else {"export_colors": True}))
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/tree-web.blend")

# ================================================================= PROPS
def vcol_mesh(name, verts, faces, colors, smooth=True):
    bm = bmesh.new(); col = bm.loops.layers.color.new("Color")
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        face = bm.faces.new([vs[i] for i in f]); face.smooth = smooth
        for lp, i in zip(face.loops, f): lp[col] = colors[i]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def build_props():
    scn = reset(); random.seed(3)
    # ---- fieldstone slab, 1.5 x 0.8 x 0.34 m: weathered, rounded edges, moss growing on the top and in hollows
    bpy.ops.mesh.primitive_cube_add(size=1); st = bpy.context.object; st.name = "Stone"
    st.scale = (1.5, 0.8, 0.34); bpy.ops.object.transform_apply(scale=True)
    m = st.modifiers.new("b", "BEVEL"); m.width = 0.09; m.segments = 3
    m = st.modifiers.new("s", "SUBSURF"); m.levels = 2
    bpy.ops.object.modifier_apply(modifier="b"); bpy.ops.object.modifier_apply(modifier="s")
    bm = bmesh.new(); bm.from_mesh(st.data); col = bm.loops.layers.color.new("Color")
    for v in bm.verts:
        n = noise.fractal(v.co * 2.3, 1.0, 2.0, 4)
        v.co += v.normal * n * 0.035
        if v.co.z > 0.1: v.co.z += noise.noise(v.co * 1.2) * 0.03
    bm.normal_update()
    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            v = lp.vert; n = noise.fractal(v.co * 3.1 + Vector((5, 0, 0)), 1.0, 2.0, 3)
            moss = max(0, min(1, (v.normal.z - 0.35) * 1.6 + n * 0.9 + (v.co.z - 0.05) * 1.2))
            g = 0.60 + n * 0.10
            stone = Vector((g, g * 0.98, g * 0.93)); mossc = Vector((0.34 + n * .06, 0.50 + n * .08, 0.20))
            c = stone.lerp(mossc, moss); lp[col] = (c.x, c.y, c.z, 1)
    bm.to_mesh(st.data); bm.free()
    d = st.modifiers.new("d", "DECIMATE"); d.ratio = 0.5; bpy.context.view_layer.objects.active = st; bpy.ops.object.modifier_apply(modifier="d")
    print("stone tris", len(st.data.polygons))

    # ---- grass blade: 1 unit tall, tapered, bowed; dark at the root, lighter at the tip
    verts, cols, faces = [], [], []
    N = 4
    for i in range(N + 1):
        t = i / N; w = 0.06 * (1 - t ** 1.6); bend = 0.22 * t * t
        g = (0.22 + 0.30 * t, 0.40 + 0.34 * t, 0.12 + 0.16 * t, 1)
        if i < N: verts += [(-w, bend, t), (w, bend, t)]; cols += [g, g]
        else: verts.append((0, bend, t)); cols.append(g)
    for i in range(N - 1): faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    faces.append((2 * N - 2, 2 * N - 1, 2 * N))
    vcol_mesh("Blade", verts, faces, cols)

    # ---- ivy leaf: five-lobed, 1 unit long, slightly cupped, stem at the origin pointing +Y
    lobes = [(0, 0), (.18, -.06), (.48, .1), (.3, .34), (.42, .62), (.16, .62), (0, 1.0)]
    outline = lobes + [(-x, y) for x, y in reversed(lobes[1:-1])]
    verts = [(0, .42, 0.0)] + [(x, y, 0.1 * (x * x) + 0.05 * (y - .4) ** 2) for x, y in outline]
    cols = [(0.46, 0.64, 0.30, 1)] + [(0.28, 0.48, 0.20, 1)] * len(outline)
    faces = [(0, i, i % len(outline) + 1) for i in range(1, len(outline) + 1)]
    vcol_mesh("IvyLeaf", verts, faces, cols)

    for o in scn.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/props.glb", export_format="GLB", export_apply=True, export_yup=True, export_materials="NONE",
                              **({"export_vertex_color": "ACTIVE", "export_all_vertex_colors": True} if bpy.app.version >= (4, 2, 0) else {"export_colors": True}))
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/props-web.blend")

# ================================================================= TEXTURES (rendered from Blender)
def render_setup(scn, w, h, ortho, loc, rot, transparent=True, samples=32):
    cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = ortho
    cam = bpy.data.objects.new("c", cd); cam.location = loc; cam.rotation_euler = rot; scn.collection.objects.link(cam); scn.camera = cam
    r = scn.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y = w, h; r.film_transparent = transparent
    scn.cycles.samples = samples; scn.cycles.use_denoising = True; scn.cycles.device = "CPU"
    r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scn.view_settings.view_transform = "Standard"
    w_ = bpy.data.worlds.new("w"); scn.world = w_; w_.use_nodes = True; w_.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    w_.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
    sd = bpy.data.lights.new("s", "SUN"); sd.energy = 2.5; sd.angle = math.radians(8)
    s = bpy.data.objects.new("s", sd); s.rotation_euler = (math.radians(35), math.radians(15), math.radians(20)); scn.collection.objects.link(s)

def flat_mat(name, color, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    return m

def oak_leaf_outline(n_lobes=5, length=0.11, width=0.065):
    pts = []
    for i in range(n_lobes * 2 + 1):
        t = i / (n_lobes * 2); y = length * (1 - t)
        env = math.sin(math.pi * min(1, (1 - t) * 1.05)) ** 0.8
        pts.append((width / 2 * env * (1.0 if i % 2 == 0 else 0.55), y))
    right = pts[1:-1]
    return [(0, length)] + right + [(0.004, 0.0), (-0.004, 0.0)] + [(-x, y) for x, y in reversed(right)]

def tex_sprig():
    scn = reset(); random.seed(21)
    out = oak_leaf_outline()
    mats = [flat_mat(f"leaf{i}", c) for i, c in enumerate([(0.10, 0.26, 0.05), (0.14, 0.32, 0.06), (0.19, 0.38, 0.08), (0.24, 0.40, 0.09)])]
    twig = flat_mat("twig", (0.12, 0.08, 0.05), 0.9)
    # a 60 cm twig with side shoots, leaves 11-15 cm attached along it (camera looks down -Z; sprig grows along +Y from the bottom edge)
    cu = bpy.data.curves.new("twig", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.004
    stems = [[Vector((0, 0.0, 0)), Vector((0.01, 0.2, 0)), Vector((-0.01, 0.4, 0)), Vector((0, 0.56, 0))]]
    for y, sx in ((0.12, 1), (0.2, -1), (0.3, 1), (0.38, -1)):
        stems.append([Vector((0, y, 0)), Vector((sx * 0.1, y + 0.07, 0)), Vector((sx * 0.2, y + 0.11, 0))])
    for pts in stems:
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for i, p in enumerate(pts): sp.points[i].co = (*p, 1)
    tw = bpy.data.objects.new("twig", cu); scn.collection.objects.link(tw); tw.data.materials.append(twig)
    bm = bmesh.new()
    for pts in stems:
        for i in range(26 if pts is stems[0] else 12):
            t = random.random(); seg = min(len(pts) - 2, int(t * (len(pts) - 1))); f = t * (len(pts) - 1) - seg
            base = pts[seg].lerp(pts[seg + 1], f); d = (pts[seg + 1] - pts[seg]).normalized()
            ang = math.atan2(d.y, d.x) - math.pi / 2 + random.choice((-1, 1)) * random.uniform(.5, 1.3)
            s = random.uniform(1.0, 1.5); z = random.uniform(0.002, 0.03)
            q = Quaternion(UP, ang) @ Quaternion(Vector((1, 0, 0)), random.uniform(-.35, .35))
            face = bm.faces.new([bm.verts.new(base + q @ Vector((x * s, y * s, 0)) + Vector((0, 0, z))) for x, y in out])
            face.material_index = random.randrange(len(mats))
    me = bpy.data.meshes.new("sprig"); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("sprig", me); scn.collection.objects.link(ob)
    for m in mats: ob.data.materials.append(m)
    render_setup(scn, 512, 512, 0.66, (0, 0.31, 2), (0, 0, 0))
    scn.render.filepath = f"{OUT}/sprig.png"; bpy.ops.render.render(write_still=True)

def tex_bark():
    scn = reset()
    bpy.ops.mesh.primitive_plane_add(size=2); pl = bpy.context.object
    m = bpy.data.materials.new("Oak bark"); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (7, 1.6, 1)
    vor = N.new("ShaderNodeTexVoronoi"); vor.feature = "DISTANCE_TO_EDGE"; vor.inputs["Scale"].default_value = 3.0
    noi = N.new("ShaderNodeTexNoise"); noi.inputs["Scale"].default_value = 14; noi.inputs["Detail"].default_value = 8
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.03, 0.022, 0.016, 1); ramp.color_ramp.elements[1].color = (0.20, 0.16, 0.125, 1)
    ramp.color_ramp.elements[0].position = 0.02; ramp.color_ramp.elements[1].position = 0.35
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 0.35
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 1.0; bump.inputs["Distance"].default_value = 0.06
    L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs["Vector"], vor.inputs["Vector"]); L.new(mp.outputs["Vector"], noi.inputs["Vector"])
    L.new(vor.outputs["Distance"], ramp.inputs["Fac"]); L.new(ramp.outputs["Color"], mix.inputs["A"]); L.new(noi.outputs["Color"], mix.inputs["B"])
    L.new(mix.outputs["Result"], b.inputs["Base Color"]); L.new(vor.outputs["Distance"], bump.inputs["Height"]); L.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.95
    pl.data.materials.append(m)
    render_setup(scn, 512, 512, 2.0, (0, 0, 3), (0, 0, 0), transparent=False, samples=24)
    scn.render.image_settings.file_format = "JPEG"; scn.render.image_settings.quality = 85
    scn.render.filepath = f"{OUT}/bark.jpg"; bpy.ops.render.render(write_still=True)

def tex_grass_edge():
    """A 1.2 m strip of lawn grass seen from the side, tileable left-to-right."""
    scn = reset(); random.seed(8)
    Wd = 1.2
    mats = [flat_mat(f"g{i}", c, 0.5) for i, c in enumerate([(0.07, 0.2, 0.03), (0.11, 0.28, 0.05), (0.16, 0.36, 0.07), (0.22, 0.42, 0.10)])]
    bm = bmesh.new()
    for i in range(520):
        x = random.uniform(0, Wd); y = random.uniform(-0.05, 0.05); h = random.uniform(0.05, 0.115) * (1.25 if random.random() < .12 else 1)
        lean = random.gauss(0, 0.35); w = random.uniform(0.004, 0.007); mi = random.randrange(len(mats))
        for dx in (-Wd, 0, Wd):      # repeat across the seam so the strip tiles
            pts = []
            for k in range(5):
                t = k / 4; ww = w * (1 - t ** 1.5); bx = x + dx + lean * h * t * t
                pts.append((Vector((bx - ww, y, h * t)), Vector((bx + ww, y, h * t))))
            for (a, b), (c, d) in zip(pts, pts[1:]):
                f = bm.faces.new([bm.verts.new(a), bm.verts.new(b), bm.verts.new(d), bm.verts.new(c)]); f.material_index = mi
    me = bpy.data.meshes.new("grass"); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("grass", me); scn.collection.objects.link(ob)
    for m in mats: ob.data.materials.append(m)
    render_setup(scn, 1200, 130, Wd, (Wd / 2, -3, 0.065), (math.radians(90), 0, 0), samples=24)
    scn.render.filepath = f"{OUT}/grass-edge.png"; bpy.ops.render.render(write_still=True)

def tex_frame():
    """Oak picture frame, 4:3 opening, 6 cm moulding with a rounded profile; rendered straight-on with a transparent opening."""
    scn = reset(); random.seed(2)
    m = bpy.data.materials.new("Oak wood"); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.2, 14, 1.2)
    wv = N.new("ShaderNodeTexNoise"); wv.inputs["Scale"].default_value = 6; wv.inputs["Detail"].default_value = 10; wv.inputs["Roughness"].default_value = 0.65
    ramp = N.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (0.16, 0.085, 0.04, 1); ramp.color_ramp.elements[1].color = (0.42, 0.26, 0.13, 1)
    ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[1].position = 0.7
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.25
    L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs["Vector"], wv.inputs["Vector"]); L.new(wv.outputs["Fac"], ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"], b.inputs["Base Color"]); L.new(wv.outputs["Fac"], bump.inputs["Height"]); L.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.55
    Wf, Hf, t = 0.80, 0.60, 0.06
    for (x, y, sx, sy, rot) in ((0, Hf / 2 + t / 2, Wf + 2 * t, t, 0), (0, -Hf / 2 - t / 2, Wf + 2 * t, t, 0), (-Wf / 2 - t / 2, 0, Hf, t, 90), (Wf / 2 + t / 2, 0, Hf, t, 90)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, 0)); o = bpy.context.object
        o.scale = (sx, sy, 0.03); o.rotation_euler.z = math.radians(rot)
        bv = o.modifiers.new("b", "BEVEL"); bv.width = 0.012; bv.segments = 4
        o.data.materials.append(m)
    render_setup(scn, 920, 720, 0.92 * 1.0, (0, 0, 2), (0, 0, 0), samples=48)
    scn.camera.data.ortho_scale = Wf + 2 * t
    scn.render.resolution_x, scn.render.resolution_y = 920, int(920 * (Hf + 2 * t) / (Wf + 2 * t))
    scn.render.filepath = f"{OUT}/frame.png"; bpy.ops.render.render(write_still=True)

steps = {"tree": build_tree, "props": build_props, "sprig": tex_sprig, "bark": tex_bark, "grass": tex_grass_edge, "frame": tex_frame}
want = [a for a in sys.argv if a in steps] or list(steps)
for k in want:
    print("==", k, flush=True); steps[k]()
print("DONE")
