"""Wayne Connect - 2D Blender artwork (flat, straight-on orthographic renders used as images).

Everything is modelled at real size in metres and rendered with Cycles through an orthographic camera:
  frame-vine.png   oak picture frame (80 x 60 cm opening, 6 cm moulding, mitred) with an ivy vine
                   climbing the left rail and across the top; transparent opening and margins
  vine-divider.png 1 m ivy runner, alternate leaves on petioles, two curled young shoots
  medallion.png    12 cm turned oak disc with a rim bead and cushion moss on the lower edge
  plank.png        60 x 12 cm stained oak board, grain wraps so it tiles left-to-right
  floor-edge.png   1.2 m of forest floor seen from the side (ferns, grass, fallen oak leaves, stones), tiles

Run:   /opt/bpyenv/bin/python art2d.py -- <out_dir> [frame] [divider] [medallion] [plank] [floor]
       SAMPLES=12 ... for a quick preview.   PNGs are converted to WebP afterwards with Pillow (see bottom).
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Quaternion, noise

OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)
SAMPLES = int(os.environ.get("SAMPLES", "48"))
UP = Vector((0, 0, 1))


# ------------------------------------------------------------------ scene helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def render(scn, name, w, h, ortho, loc, rot, sun_rot, sun=2.6, world=0.9, transparent=True):
    cd = bpy.data.cameras.new("cam"); cd.type = "ORTHO"; cd.ortho_scale = ortho; cd.clip_end = 50
    cam = bpy.data.objects.new("cam", cd); cam.location = loc; cam.rotation_euler = rot
    scn.collection.objects.link(cam); scn.camera = cam
    r = scn.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y = w, h; r.resolution_percentage = 100
    r.film_transparent = transparent; r.threads_mode = "FIXED"; r.threads = 2
    scn.cycles.samples = SAMPLES; scn.cycles.use_denoising = True; scn.cycles.device = "CPU"
    scn.cycles.max_bounces = 4; scn.cycles.filter_width = 1.2
    r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scn.view_settings.view_transform = "Standard"
    wd = bpy.data.worlds.new("w"); scn.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes["Background"]; bg.inputs["Strength"].default_value = world; bg.inputs["Color"].default_value = (1, 0.98, 0.94, 1)
    sd = bpy.data.lights.new("sun", "SUN"); sd.energy = sun; sd.angle = math.radians(14)
    s = bpy.data.objects.new("sun", sd); s.rotation_euler = sun_rot; scn.collection.objects.link(s)
    r.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
    print("rendered", name, flush=True)


def link(scn, name, me, mats=()):
    ob = bpy.data.objects.new(name, me); scn.collection.objects.link(ob)
    for m in mats: ob.data.materials.append(m)
    return ob


def flat_mat(name, color, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    return m


def poly_curve(scn, name, strokes, depth, mat, res=6):
    """strokes: list of [(Vector, radius_factor), ...] -> one curve object with round thickness."""
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = depth; cu.bevel_resolution = res; cu.use_fill_caps = True
    for pts in strokes:
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for i, (p, rad) in enumerate(pts): sp.points[i].co = (*p, 1); sp.points[i].radius = rad
    ob = bpy.data.objects.new(name, cu); scn.collection.objects.link(ob); ob.data.materials.append(mat)
    return ob


def catmull(way, per=14):
    """Smooth polyline through 2D/3D waypoints."""
    P = [Vector(w) for w in way]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        for k in range(per):
            t = k / per; t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * P[i]) + (-P[i - 1] + P[i + 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t2 + (-P[i - 1] + 3 * P[i] - 3 * P[i + 1] + P[i + 2]) * t3))
    out.append(P[-2].copy())
    return out


# ------------------------------------------------------------------ oak
def oak_mat(name, coords="OBJECT", wrap=None, dark=(0.17, 0.08, 0.032), light=(0.46, 0.26, 0.105), rough=0.55, along=2.2, across=55.0):
    """European oak, flat-sawn face: long growth-ring bands plus fine open pores, both stretched along the grain.
    Grain runs along X of the chosen coordinates (UV or object, in metres).
    wrap=W makes the grain periodic over W metres by sampling the noise around a cylinder."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes, nt.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord"); src = tc.outputs["UV" if coords == "UV" else "Object"]

    def vec(al, ac):
        if wrap is None:
            mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (al, ac, ac); L.new(src, mp.inputs["Vector"]); return mp.outputs["Vector"]
        sep = N.new("ShaderNodeSeparateXYZ"); L.new(src, sep.inputs[0])
        th = N.new("ShaderNodeMath"); th.operation = "MULTIPLY"; th.inputs[1].default_value = math.tau / wrap; L.new(sep.outputs["X"], th.inputs[0])
        R = wrap * al / math.tau; outs = []
        for op in ("COSINE", "SINE"):
            f = N.new("ShaderNodeMath"); f.operation = op; L.new(th.outputs[0], f.inputs[0])
            g = N.new("ShaderNodeMath"); g.operation = "MULTIPLY"; g.inputs[1].default_value = R; L.new(f.outputs[0], g.inputs[0]); outs.append(g.outputs[0])
        y = N.new("ShaderNodeMath"); y.operation = "MULTIPLY"; y.inputs[1].default_value = ac; L.new(sep.outputs["Y"], y.inputs[0])
        cb = N.new("ShaderNodeCombineXYZ"); L.new(outs[0], cb.inputs[0]); L.new(outs[1], cb.inputs[1]); L.new(y.outputs[0], cb.inputs[2]); return cb.outputs[0]

    rings = N.new("ShaderNodeTexNoise"); rings.inputs["Scale"].default_value = 1.0; rings.inputs["Detail"].default_value = 5; rings.inputs["Roughness"].default_value = 0.6
    rings.inputs["Distortion"].default_value = 0.5; L.new(vec(along, across), rings.inputs["Vector"])
    pores = N.new("ShaderNodeTexNoise"); pores.inputs["Scale"].default_value = 1.0; pores.inputs["Detail"].default_value = 3; pores.inputs["Roughness"].default_value = 0.7
    L.new(vec(along * 7, across * 9), pores.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements
    e[0].color = (*dark, 1); e[1].color = (*light, 1); e[0].position = 0.36; e[1].position = 0.68
    L.new(rings.outputs["Fac"], ramp.inputs["Fac"])
    pr = N.new("ShaderNodeValToRGB"); pe = pr.color_ramp.elements
    pe[0].color = (0.62, 0.52, 0.42, 1); pe[1].color = (1, 1, 1, 1); pe[0].position = 0.34; pe[1].position = 0.52
    L.new(pores.outputs["Fac"], pr.inputs["Fac"])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1.0
    L.new(ramp.outputs["Color"], mix.inputs["A"]); L.new(pr.outputs["Color"], mix.inputs["B"])
    L.new(mix.outputs["Result"], b.inputs["Base Color"])
    add = N.new("ShaderNodeMath"); add.operation = "ADD"; L.new(rings.outputs["Fac"], add.inputs[0]); L.new(pr.outputs["Color"], add.inputs[1])
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.18; bump.inputs["Distance"].default_value = 0.002
    L.new(add.outputs[0], bump.inputs["Height"]); L.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rough
    return m


def frame_mesh(scn, mat, Wf=0.80, Hf=0.60, t=0.06):
    """Mitred frame: one moulding profile swept along each rail; UV.x runs along the rail so the grain turns at each mitre."""
    # profile across the moulding: (distance in from the outer edge, height)  - flat back edge, rounded face, step down to the rabbet lip
    prof = [(0.0, 0.0), (0.0, 0.020), (0.004, 0.026), (0.012, 0.030), (0.034, 0.030), (0.044, 0.027), (0.050, 0.021), (0.053, 0.014), (0.060, 0.012), (0.060, 0.0)]
    ox, oy = Wf / 2 + t, Hf / 2 + t
    corners = [Vector((-ox, -oy, 0)), Vector((ox, -oy, 0)), Vector((ox, oy, 0)), Vector((-ox, oy, 0))]
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap")
    for i in range(4):
        a, b_ = corners[i], corners[(i + 1) % 4]
        d = (b_ - a).normalized(); inw = Vector((-d.y, d.x, 0))            # inward normal of this rail
        ring_a = [bm.verts.new(a + (d + inw) * p + UP * z) for p, z in prof]   # mitre: slide along the 45 degree diagonal
        ring_b = [bm.verts.new(b_ + (-d + inw) * p + UP * z) for p, z in prof]
        length = (b_ - a).length
        for k in range(len(prof) - 1):
            f = bm.faces.new((ring_a[k], ring_b[k], ring_b[k + 1], ring_a[k + 1])); f.smooth = True
            p0, p1 = prof[k][0] + prof[k][1], prof[k + 1][0] + prof[k + 1][1]
            for lp, (u, v) in zip(f.loops, ((prof[k][0], p0), (length - prof[k][0], p0), (length - prof[k + 1][0], p1), (prof[k + 1][0], p1))):
                lp[uv].uv = (u + i * 3.7, v + i * 0.31)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Frame"); bm.to_mesh(me); bm.free()
    return link(scn, "Frame", me, [mat])


# ------------------------------------------------------------------ ivy (Hedera helix, juvenile five-lobed leaf)
def chaikin(pts, keep):
    out = []
    n = len(pts)
    for i in range(n):
        a, b_ = Vector(pts[i]), Vector(pts[(i + 1) % n])
        if i in keep: out.append(a)
        out.append(a.lerp(b_, 0.28) if i not in keep else a.lerp(b_, 0.4))
        if (i + 1) % n not in keep: out.append(a.lerp(b_, 0.72))
    return out


def ivy_leaf_mesh():
    """Unit leaf: petiole joins at (0, 0.08), tip at (0, 1). Blade is gently cupped; five palmate veins are raised strips."""
    half = [(0.0, 1.0), (0.08, 0.80), (0.17, 0.66), (0.24, 0.60), (0.40, 0.62), (0.56, 0.60), (0.48, 0.45), (0.41, 0.35), (0.47, 0.25), (0.50, 0.11), (0.40, -0.01), (0.24, -0.05), (0.09, -0.01), (0.0, 0.08)]
    tips = {0, 5, 9}
    outline = half + [(-x, y) for x, y in reversed(half[1:-1])]
    n = len(outline); keep = tips | {n - 5, n - 9} | {len(half) - 1}
    outline = chaikin([(x, y) for x, y in outline], keep)
    zf = lambda x, y: 0.11 * x * x - 0.05 * (y - 0.35) ** 2
    c = Vector((0, 0.33))
    bm = bmesh.new()
    centre = bm.verts.new((c.x, c.y, zf(c.x, c.y)))
    rings = []
    for fr in (0.4, 0.75, 1.0):
        rings.append([bm.verts.new(((c.x + (p.x - c.x) * fr), (c.y + (p.y - c.y) * fr), zf(c.x + (p.x - c.x) * fr, c.y + (p.y - c.y) * fr))) for p in outline])
    m = len(outline)
    for k in range(m):
        f = bm.faces.new((centre, rings[0][k], rings[0][(k + 1) % m])); f.smooth = True
        for ra, rb in zip(rings, rings[1:]):
            f = bm.faces.new((ra[k], rb[k], rb[(k + 1) % m], ra[(k + 1) % m])); f.smooth = True
    base = Vector((0, 0.08))
    for tip in ((0, 0.95), (0.50, 0.585), (-0.50, 0.585), (0.45, 0.13), (-0.45, 0.13)):
        tip = Vector(tip); d = (tip - base); side = Vector((-d.y, d.x)).normalized()
        row = []
        for s in range(5):
            t = s / 4; p = base + d * t; w = 0.012 * (1 - t) + 0.003
            row.append((bm.verts.new((p.x - side.x * w, p.y - side.y * w, zf(p.x, p.y) + 0.006)), bm.verts.new((p.x + side.x * w, p.y + side.y * w, zf(p.x, p.y) + 0.006))))
        for (a, b_), (c2, d2) in zip(row, row[1:]):
            f = bm.faces.new((a, b_, d2, c2)); f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("IvyLeaf"); bm.to_mesh(me); bm.free()
    if me.polygons[0].normal.z < 0: me.flip_normals()
    return me


def ivy_mats():
    def mk(name, lighten):
        m = bpy.data.materials.new(name); m.use_nodes = True
        nt = m.node_tree; N, L = nt.nodes, nt.links; b = N["Principled BSDF"]
        oi = N.new("ShaderNodeObjectInfo")
        if lighten:
            mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs["Factor"].default_value = 0.32; mix.inputs["B"].default_value = (0.30, 0.42, 0.16, 1)
            L.new(oi.outputs["Color"], mix.inputs["A"]); L.new(mix.outputs["Result"], b.inputs["Base Color"])
        else:
            L.new(oi.outputs["Color"], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = 0.5        # ivy has a waxy cuticle: a soft sheen, not gloss
        b.inputs["Specular IOR Level"].default_value = 0.3
        return m
    return [mk("Ivy blade", False), mk("Ivy vein", True)]


def grow_ivy(scn, path, n_leaves, z0, seed, gravity=None, size=(0.045, 0.068), stem_d=0.0024, petiole=(0.022, 0.038), curls=()):
    """Ivy runner along `path` (list of Vector, base first). Leaves are alternate: one per node, on a petiole, sides alternating.
    Leaves get smaller and a fresher green toward the growing tip. Returns the leaf objects."""
    random.seed(seed)
    leaf_me = ivy_leaf_mesh(); mats = ivy_mats()
    stem_mat = flat_mat("Ivy stem", (0.15, 0.115, 0.055), 0.8)
    path = [Vector((p.x, p.y, z0)) for p in path]
    lens = [0.0]
    for a, b_ in zip(path, path[1:]): lens.append(lens[-1] + (b_ - a).length)
    total = lens[-1]

    def at(s):
        s = max(0.0, min(total, s))
        for i in range(len(path) - 1):
            if lens[i + 1] >= s:
                f = (s - lens[i]) / max(1e-9, lens[i + 1] - lens[i]); return path[i].lerp(path[i + 1], f), (path[i + 1] - path[i]).normalized()
        return path[-1], (path[-1] - path[-2]).normalized()

    strokes = [[(p, 1.0 - 0.6 * (l / total)) for p, l in zip(path, lens)]]
    leaves = []
    for i in range(n_leaves):
        t = (i + 0.5 + random.uniform(-0.22, 0.22)) / n_leaves
        p, d = at(t * total * 0.985)
        sidesign = 1 if i % 2 == 0 else -1
        side = Vector((-d.y, d.x, 0)) * sidesign
        ang = math.radians(random.uniform(48, 72))
        pd = (d * math.cos(ang) + side * math.sin(ang)).normalized()
        young = max(0.0, (t - 0.72) / 0.28)                                  # 0 = mature, 1 = newest leaf at the tip
        pl = random.uniform(*petiole) * (1 - 0.45 * young)
        lift = random.uniform(0.004, 0.012)
        mid = p + pd * pl * 0.5 + UP * lift * 0.8 + side * 0.002
        end = p + pd * pl + UP * lift
        strokes.append([(p, 0.5), (mid, 0.42), (end, 0.36)])
        ld = pd.copy()
        if gravity is not None: ld = (ld + Vector(gravity) * random.uniform(0.25, 0.6)).normalized()
        ld = (Quaternion(UP, math.radians(random.uniform(-16, 16))) @ ld)
        s = random.uniform(*size) * (1 - 0.5 * young)
        ob = bpy.data.objects.new(f"Leaf{i:02d}", leaf_me); scn.collection.objects.link(ob)
        for m in mats:
            if len(ob.data.materials) < 2: ob.data.materials.append(m)
        q = Quaternion(UP, math.atan2(ld.y, ld.x) - math.pi / 2) @ Quaternion(Vector((1, 0, 0)), math.radians(random.uniform(-10, 14))) @ Quaternion(Vector((0, 1, 0)), math.radians(random.uniform(-13, 13)))
        ob.rotation_mode = "QUATERNION"; ob.rotation_quaternion = q; ob.scale = (s, s, s)
        ob.location = end - (q @ Vector((0, 0.08 * s, 0)))
        g = random.uniform(0, 1)
        dark = Vector((0.022, 0.072, 0.02)).lerp(Vector((0.042, 0.115, 0.028)), g)
        col = dark.lerp(Vector((0.12, 0.25, 0.055)), young * 0.8)
        ob.color = (*col, 1)
        leaves.append(ob)
    for (s_at, sidesign, r0) in curls:                                        # young side shoot that curls back on itself
        p, d = at(s_at * total); side = Vector((-d.y, d.x, 0)) * sidesign
        pts, q = [], p.copy(); h = math.atan2(side.y * 0.8 + d.y * 0.6, side.x * 0.8 + d.x * 0.6); r = r0
        for k in range(44):
            pts.append((q.copy() + UP * 0.002, 0.55 - 0.3 * k / 44))
            step = 0.0034 if k > 6 else 0.0042
            if k > 6: h += sidesign * -step / r; r = max(0.0030, r * 0.955)
            q = q + Vector((math.cos(h), math.sin(h), 0)) * step
        strokes.append(pts)
    poly_curve(scn, "IvyStem", strokes, stem_d, stem_mat)
    return leaves


# ------------------------------------------------------------------ 1. vine-wrapped frame
FRAME = dict(Wf=0.80, Hf=0.60, t=0.06, ml=0.06, mt=0.06, mr=0.01, mb=0.01)      # margins leave room for leaves that hang past the wood


def art_frame():
    scn = reset(); F = FRAME
    frame_mesh(scn, oak_mat("Oak", coords="UV", along=2.2, across=55), F["Wf"], F["Hf"], F["t"])
    ox, oy = F["Wf"] / 2 + F["t"], F["Hf"] / 2 + F["t"]
    # the photo plane only records shadows, so the frame lip and the leaves that reach over the picture shade it
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.004)); pl = bpy.context.object; pl.scale = (F["Wf"], F["Hf"], 1); pl.is_shadow_catcher = True
    # the vine roots at the bottom-left corner, climbs the left rail, turns at the corner and runs along the top rail
    xl, yt = -ox + 0.030, oy - 0.030
    way = [(xl - 0.006, -oy + 0.004), (xl + 0.008, -oy + 0.09), (xl - 0.010, -oy + 0.20), (xl + 0.009, -oy + 0.32), (xl - 0.007, -oy + 0.44), (xl + 0.006, -oy + 0.55),
           (xl + 0.002, yt - 0.060), (xl + 0.020, yt - 0.012), (xl + 0.075, yt + 0.006), (xl + 0.18, yt - 0.008), (xl + 0.30, yt + 0.008), (xl + 0.42, yt - 0.007), (xl + 0.53, yt + 0.004), (xl + 0.62, yt - 0.004)]
    grow_ivy(scn, catmull([(x, y, 0) for x, y in way]), 22, 0.0325, seed=14, gravity=(0, -1, 0))
    W, H = F["Wf"] + 2 * F["t"] + F["ml"] + F["mr"], F["Hf"] + 2 * F["t"] + F["mt"] + F["mb"]
    cx, cy = (F["mr"] - F["ml"]) / 2, (F["mt"] - F["mb"]) / 2
    px = 924
    render(scn, "frame-vine", px, round(px * H / W), W, (cx, cy, 2), (0, 0, 0), (math.radians(32), math.radians(-14), math.radians(-18)))


# ------------------------------------------------------------------ 2. vine divider
def art_divider():
    scn = reset()
    way = [(-0.495, -0.004), (-0.40, 0.007), (-0.29, -0.008), (-0.17, 0.006), (-0.05, -0.007), (0.08, 0.007), (0.20, -0.006), (0.32, 0.006), (0.42, -0.003), (0.488, 0.004)]
    grow_ivy(scn, catmull([(x, y, 0) for x, y in way]), 15, 0.0, seed=27, size=(0.033, 0.043), petiole=(0.009, 0.015), stem_d=0.0021,
             curls=((0.40, -1, 0.016), (0.705, 1, 0.015)))
    render(scn, "vine-divider", 900, 90, 1.0, (0, 0, 2), (0, 0, 0), (math.radians(30), math.radians(-10), math.radians(-15)))


# ------------------------------------------------------------------ 3. turned oak medallion
def art_medallion():
    scn = reset(); random.seed(6)
    # lathe profile (radius, height): shallow dished centre where the icon sits, a cut groove, a rounded rim bead, eased edge
    prof = [(0.0, 0.0105), (0.030, 0.0108), (0.0415, 0.0118), (0.0428, 0.0100), (0.0440, 0.0098), (0.0452, 0.0122), (0.0490, 0.0146), (0.0535, 0.0150), (0.0575, 0.0132), (0.0596, 0.0095), (0.0600, 0.0040), (0.0600, 0.0)]
    bm = bmesh.new(); seg = 96
    rings = [[bm.verts.new((r * math.cos(math.tau * k / seg), r * math.sin(math.tau * k / seg), z)) for k in range(seg)] if r > 0 else [bm.verts.new((0, 0, z))] for r, z in prof]
    for ra, rb in zip(rings, rings[1:]):
        for k in range(seg):
            if len(ra) == 1: f = bm.faces.new((ra[0], rb[k], rb[(k + 1) % seg]))
            else: f = bm.faces.new((ra[k], rb[k], rb[(k + 1) % seg], ra[(k + 1) % seg]))
            f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Medallion"); bm.to_mesh(me); bm.free()
    link(scn, "Medallion", me, [oak_mat("Oak", coords="OBJECT", along=6.0, across=70, rough=0.5)])
    # cushion moss creeping over the lower rim: many 2-4 mm tufts packed into clumps, thickest at the bottom
    moss = [flat_mat(f"moss{i}", c, 1.0) for i, c in enumerate([(0.05, 0.13, 0.025), (0.08, 0.19, 0.035), (0.12, 0.25, 0.045), (0.17, 0.30, 0.06)])]
    bm = bmesh.new()
    for i in range(1500):
        a = math.radians(270 + random.gauss(0, 24))
        w = max(0.0, 1 - abs(a - math.radians(270)) / math.radians(62))    # 1 at the very bottom, 0 where the moss gives out
        if w <= 0: continue
        patch = 0.5 + 0.5 * noise.noise(Vector((math.cos(a) * 9, math.sin(a) * 9, 0)))   # uneven cover, as moss grows in patches
        depth = 0.0105 * w * (0.45 + 0.75 * patch)                         # how far the moss has crept in from the edge
        rr = 0.0605 - abs(random.gauss(0, 0.5)) * depth
        if rr < 0.0478: continue
        thick = max(0.0, 1 - (0.0605 - rr) / max(1e-6, depth))             # cushions are deepest at the edge
        p = Vector((rr * math.cos(a), rr * math.sin(a), 0.0105 + random.uniform(0, 0.0045) * thick + (0.004 if rr < 0.0575 else 0.0)))
        mat = Quaternion((random.random(), random.random(), random.random() + 0.01), random.uniform(0, 3)).to_matrix().to_4x4(); mat.translation = p
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=random.uniform(0.0007, 0.0013), matrix=mat)
        mi = min(3, max(0, int(random.gauss(1.3, 0.9) + thick)))
        for v in res["verts"]:
            for f in v.link_faces: f.material_index = mi
    me = bpy.data.meshes.new("Moss"); bm.to_mesh(me); bm.free()
    link(scn, "Moss", me, moss)
    render(scn, "medallion", 240, 240, 0.130, (0, 0, 1), (0, 0, 0), (math.radians(34), math.radians(-12), math.radians(-20)))


# ------------------------------------------------------------------ 4. plank (tiles left-to-right)
def art_plank():
    scn = reset(); Wd, Hd = 0.60, 0.12
    bm = bmesh.new()
    # board face with eased long edges; ends run off both sides of the picture so the tile has no end grain
    prof = [(-Hd / 2, -0.004), (-Hd / 2 + 0.003, 0.0), (Hd / 2 - 0.003, 0.0), (Hd / 2, -0.004)]
    a = [bm.verts.new((-Wd, y, z)) for y, z in prof]; b_ = [bm.verts.new((Wd, y, z)) for y, z in prof]
    for k in range(len(prof) - 1): bm.faces.new((a[k], b_[k], b_[k + 1], a[k + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Plank"); bm.to_mesh(me); bm.free()
    if me.polygons[1].normal.z < 0: me.flip_normals()
    # walnut-stained oak, dark enough to carry cream lettering
    link(scn, "Plank", me, [oak_mat("Stained oak", coords="OBJECT", wrap=Wd, dark=(0.095, 0.042, 0.016), light=(0.185, 0.095, 0.04), rough=0.6, along=3.0, across=42)])
    render(scn, "plank", 600, 120, Wd, (0, 0, 1), (0, 0, 0), (math.radians(28), 0, 0), sun=1.6, world=0.8, transparent=False)


# ------------------------------------------------------------------ 5. forest-floor edge (tiles left-to-right)
def oak_leaf_outline(n_lobes=5, length=0.10, width=0.06):
    pts = []
    for i in range(n_lobes * 2 + 1):
        t = i / (n_lobes * 2); y = length * (1 - t)
        env = math.sin(math.pi * min(1, (1 - t) * 1.05)) ** 0.8
        pts.append((width / 2 * env * (1.0 if i % 2 == 0 else 0.55), y))
    right = pts[1:-1]
    return [(0, length)] + right + [(0.003, 0.0), (-0.003, 0.0)] + [(-x, y) for x, y in reversed(right)]


def art_floor():
    scn = reset(); random.seed(31); Wd = 1.2
    reps = (-Wd, 0, Wd)                                                       # everything is repeated across the seam so the strip tiles
    grass = [flat_mat(f"grass{i}", c, 0.5) for i, c in enumerate([(0.06, 0.17, 0.03), (0.10, 0.25, 0.045), (0.15, 0.33, 0.06), (0.21, 0.40, 0.09)])]
    fern = [flat_mat(f"fern{i}", c, 0.55) for i, c in enumerate([(0.05, 0.17, 0.04), (0.08, 0.24, 0.05), (0.12, 0.31, 0.07)])]
    dead = [flat_mat(f"oakleaf{i}", c, 0.8) for i, c in enumerate([(0.20, 0.10, 0.035), (0.28, 0.15, 0.045), (0.33, 0.21, 0.07), (0.15, 0.075, 0.03)])]
    stone_m = bpy.data.materials.new("Fieldstone"); stone_m.use_nodes = True
    nt = stone_m.node_tree; b = nt.nodes["Principled BSDF"]; nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 60; nz.inputs["Detail"].default_value = 6
    rp = nt.nodes.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].color = (0.10, 0.098, 0.09, 1); rp.color_ramp.elements[1].color = (0.27, 0.265, 0.245, 1)
    rp.color_ramp.elements[0].position = 0.3; rp.color_ramp.elements[1].position = 0.75
    tcn = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tcn.outputs["Object"], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], rp.inputs["Fac"]); nt.links.new(rp.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.9

    # ---- grass: a low sward the whole way along, with taller tufts
    bm = bmesh.new()

    def blade(x, y, h, lean, w, mi):
        for dx in reps:
            pts = []
            for k in range(5):
                t = k / 4; ww = w * (1 - t ** 1.5); bx = x + dx + lean * h * t * t
                pts.append((Vector((bx - ww, y, h * t)), Vector((bx + ww, y, h * t))))
            for (a, b_), (c, d) in zip(pts, pts[1:]):
                f = bm.faces.new([bm.verts.new(a), bm.verts.new(b_), bm.verts.new(d), bm.verts.new(c)]); f.material_index = mi
    for i in range(430):
        blade(random.uniform(0, Wd), random.uniform(-0.05, 0.05), random.uniform(0.018, 0.045), random.gauss(0, 0.4), random.uniform(0.0025, 0.0045), random.randrange(4))
    tufts = [0.07, 0.31, 0.52, 0.66, 0.93, 1.12]
    for tx in tufts:
        for i in range(random.randint(14, 22)):
            blade(tx + random.gauss(0, 0.012), random.uniform(-0.03, 0.03), random.uniform(0.055, 0.105), random.gauss(0, 0.55), random.uniform(0.003, 0.005), random.randrange(4))
    link(scn, "Grass", bpy.data.meshes.new("Grass"), grass); bm.to_mesh(scn.objects["Grass"].data); bm.free()

    # ---- ferns: each a crown of arching fronds; a frond is a rachis with paired pinnae that shorten toward the tip
    bm = bmesh.new()

    def frond(x0, y0, L, lean, yaw, mi):
        n = 22; pts = []; p = Vector((0, 0, 0)); ang = math.radians(90) - lean * 0.35
        for k in range(n + 1):
            pts.append(p.copy()); ang -= lean * (0.6 + 1.2 * k / n) / n * 1.5
            p = p + Vector((math.cos(ang), 0, math.sin(ang))) * (L / n)
        q = Quaternion(UP, yaw)
        out = lambda v, dx: (q @ v) + Vector((x0 + dx, y0, 0))
        for dx in reps:
            for k in range(n):                                               # rachis
                a, b_ = pts[k], pts[k + 1]; w = 0.0011 * (1 - k / n) + 0.0004; s = Vector((0, w, 0)) if abs(math.sin(yaw)) > 0.7 else Vector((w, 0, 0))
                f = bm.faces.new([bm.verts.new(out(v, dx)) for v in (a - s, a + s, b_ + s, b_ - s)]); f.material_index = 0
            for k in range(2, n):
                t = k / n; a = pts[k]; d = (pts[k + 1] - pts[k]).normalized(); nrm = Vector((-d.z, 0, d.x))
                plen = L * 0.24 * math.sin(math.pi * min(1, 0.12 + t * 0.92)) ** 0.9 + 0.004
                for sgn in (-1, 1):
                    pd = (nrm * sgn * 0.93 + d * 0.37).normalized(); wv = d * (plen * 0.17)
                    tipv = a + pd * plen + Vector((0, 0, -plen * 0.12)); midv = a + pd * plen * 0.5
                    f = bm.faces.new([bm.verts.new(out(v, dx)) for v in (a - wv * 0.5, a + wv * 0.5, midv + wv * 0.62, tipv, midv - wv * 0.62)]); f.material_index = mi
    ferns = [(0.19, 0.13), (0.60, 0.15), (0.80, 0.105), (1.03, 0.14)]
    for fx, fl in ferns:
        for j in range(random.randint(4, 6)):
            side = -1 if j % 2 else 1
            frond(fx + random.gauss(0, 0.004), random.uniform(-0.01, 0.01), fl * random.uniform(0.7, 1.05), side * random.uniform(0.25, 1.15), random.uniform(-0.45, 0.45) + (math.pi if side < 0 else 0), random.randrange(3))
    link(scn, "Ferns", bpy.data.meshes.new("Ferns"), fern); bm.to_mesh(scn.objects["Ferns"].data); bm.free()

    # ---- fallen oak leaves, 9-11 cm, lying nearly flat in front of the grass
    bm = bmesh.new(); outline = oak_leaf_outline()
    for lx in (0.14, 0.41, 0.46, 0.74, 0.88, 1.16):
        s = random.uniform(0.85, 1.1); q = Quaternion(Vector((1, 0, 0)), math.radians(random.uniform(10, 30))) @ Quaternion(UP, random.uniform(0, math.tau))
        vs = [q @ Vector((x * s, (y - 0.05) * s, 0.012 * math.sin(y * 28) * s)) for x, y in outline]
        lift = -min(v.z for v in vs) + 0.004
        for dx in reps:
            f = bm.faces.new([bm.verts.new(v + Vector((lx + dx, -0.055, lift))) for v in vs]); f.material_index = random.randrange(4)
    link(scn, "OakLeaves", bpy.data.meshes.new("OakLeaves"), dead); bm.to_mesh(scn.objects["OakLeaves"].data); bm.free()

    # ---- half-buried fieldstones, 4-8 cm
    bm = bmesh.new()
    for sx, r in ((0.26, 0.034), (0.375, 0.021), (0.705, 0.040), (0.985, 0.024), (1.085, 0.030)):
        seed = Vector((random.uniform(0, 50), random.uniform(0, 50), 0)); sc = Vector((1.0, 0.8, random.uniform(0.55, 0.72)))
        base = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)["verts"]
        local = []
        for v in base:
            n = noise.fractal(v.co * (1.6 / r) * 0.35 + seed, 1.0, 2.0, 3)
            co = v.co * (1 + n * 0.22); local.append(Vector((co.x * sc.x, co.y * sc.y, co.z * sc.z)))
        faces = list({f for v in base for f in v.link_faces})
        idx = {v: i for i, v in enumerate(base)}
        for f in faces: f.smooth = True
        for v, co in zip(base, local): v.co = co + Vector((sx, -0.02, r * 0.16))
        for dx in (-Wd, Wd):
            nv = [bm.verts.new(v.co + Vector((dx, 0, 0))) for v in base]
            for f in faces:
                g = bm.faces.new([nv[idx[v]] for v in f.verts]); g.smooth = True
    me = bpy.data.meshes.new("Stones"); bm.to_mesh(me); bm.free()
    link(scn, "Stones", me, [stone_m])

    H = 0.16
    render(scn, "floor-edge", 1200, 160, Wd, (Wd / 2, -3, H / 2), (math.radians(90), 0, 0), (math.radians(58), 0, math.radians(22)), sun=1.9, world=0.9)


steps = {"frame": art_frame, "divider": art_divider, "medallion": art_medallion, "plank": art_plank, "floor": art_floor}
want = [a for a in sys.argv if a in steps] or list(steps)
for k in want:
    print("==", k, flush=True); steps[k]()
print("DONE")

# Conversion to WebP (run with the system python, which has Pillow):
#   from PIL import Image
#   Image.open("frame-vine.png").save("frame-vine.webp", quality=82, method=6)      # same for the others
#   plank: Image.open("plank.png").convert("RGB").save("plank.webp", quality=80, method=6)
