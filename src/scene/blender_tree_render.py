"""Wayne Community Tree — a realistic deciduous (oak-like) shade tree built procedurally in Blender.
Real-world scale: about 11 m tall, 0.9 m trunk at the base, ~13 m crown spread, 11 cm lobed leaves.
Ten paper lanterns (30 cm) hang on cords from outer branches, one per category of help on the site.
Renders two transparent PNGs (lanterns unlit / lit) and saves the .blend file."""
import bpy, bmesh, math, random, json, sys
from mathutils import Vector, Matrix, Quaternion
from bpy_extras.object_utils import world_to_camera_view

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/home/claude/tree3d/out"
QUICK = "--quick" in sys.argv
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene

# ---------------------------------------------------------------- skeleton
UP = Vector((0, 0, 1))
splines = []          # list of [(co, radius), ...]
twig_pts = []         # points where leaf clusters grow
tips = []             # (co, dir, depth) of branch ends

def perp(v):
    a = Vector((1, 0, 0)) if abs(v.x) < .9 else Vector((0, 1, 0))
    return v.cross(a).normalized()

def grow(start, d, length, r0, depth, roll=0.0):
    steps = max(4, int(length / (0.35 if depth < 2 else 0.18)))
    seg = length / steps
    pts, p, d = [], start.copy(), d.normalized()
    r_end = r0 * (0.35 if depth < 3 else 0.15)
    for i in range(steps + 1):
        t = i / steps
        r = r0 + (r_end - r0) * (t ** 0.8)
        pts.append((p.copy(), r))
        if i == steps: break
        gnarl = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))) * (0.10 + 0.07 * depth)
        tend = UP * (0.05 if depth == 0 else (0.075 if depth == 1 else (0.02 if depth == 2 else -0.04)))  # trunk climbs, outer branches droop
        d = (d + gnarl + tend).normalized()
        p = p + d * seg
    splines.append(pts)
    tips.append((p.copy(), d.copy(), depth))
    if depth >= 4:
        twig_pts.extend([q for q, _ in pts[len(pts) // 4:]])
        return
    if depth == 3:
        twig_pts.extend([q for q, _ in pts[len(pts) // 2:]])
    # children
    if depth == 0:
        n_child, s0, s1 = 6, 0.55, 1.0
    elif depth == 1:
        n_child, s0, s1 = 8, 0.2, 1.0
    elif depth == 2:
        n_child, s0, s1 = 8, 0.15, 1.0
    else:
        n_child, s0, s1 = 4, 0.2, 1.0
    golden = math.radians(137.5)
    for k in range(n_child):
        t = s0 + (s1 - s0) * (k + random.random() * 0.6) / n_child
        idx = min(len(pts) - 2, int(t * (len(pts) - 1)))
        base, rb = pts[idx]
        axis = (pts[idx + 1][0] - base).normalized()
        if depth == 0:
            spread = math.radians(random.uniform(42, 66))
        else:
            spread = math.radians(random.uniform(35, 65))
        side = perp(axis)
        side = Quaternion(axis, roll + golden * k) @ side
        cd = (axis * math.cos(spread) + side * math.sin(spread)).normalized()
        if depth == 0:
            cl = random.uniform(5.2, 6.6)
        elif depth == 1:
            cl = length * random.uniform(0.42, 0.6) * (1.15 - t * 0.5)
        elif depth == 2:
            cl = length * random.uniform(0.45, 0.65) * (1.1 - t * 0.5)
        else:
            cl = random.uniform(0.35, 0.6)
        grow(base, cd, cl, rb * (0.62 if depth == 0 else 0.55), depth + 1, roll + k)
    if depth == 0:  # the leader continues a bit above the fork
        pass

grow(Vector((0, 0, -0.3)), Vector((0.02, 0.01, 1)), 3.6, 0.48, 0)

# root flare: short thick roots spreading at ground level
for k in range(7):
    a = k / 7 * math.tau + random.uniform(-.2, .2)
    d = Vector((math.cos(a), math.sin(a), -0.9)).normalized()
    pts, p = [], Vector((math.cos(a) * 0.15, math.sin(a) * 0.15, 0.55))
    for i in range(6):
        pts.append((p.copy(), 0.26 * (1 - i / 6) + 0.04))
        p = p + d * 0.2
    splines.append(pts)

print("splines", len(splines), "twig points", len(twig_pts))

cu = bpy.data.curves.new("TreeSkeleton", "CURVE"); cu.dimensions = "3D"
cu.bevel_depth = 1.0; cu.bevel_resolution = 2 if QUICK else 3; cu.use_fill_caps = True
for pts in splines:
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for i, (co, r) in enumerate(pts):
        sp.points[i].co = (co.x, co.y, co.z, 1); sp.points[i].radius = r
bark_ob = bpy.data.objects.new("Bark", cu); scn.collection.objects.link(bark_ob)

# bark material: grey-brown furrowed oak bark
def bark_mat():
    m = bpy.data.materials.new("Oak bark"); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (6, 6, 1.4)
    vor = N.new("ShaderNodeTexVoronoi"); vor.feature = "DISTANCE_TO_EDGE"; vor.inputs["Scale"].default_value = 3.0
    noi = N.new("ShaderNodeTexNoise"); noi.inputs["Scale"].default_value = 14; noi.inputs["Detail"].default_value = 8
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.018, 0.014, 0.011, 1); ramp.color_ramp.elements[1].color = (0.085, 0.07, 0.058, 1)
    ramp.color_ramp.elements[0].position = 0.02; ramp.color_ramp.elements[1].position = 0.35
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 0.35
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.8; bump.inputs["Distance"].default_value = 0.04
    L.new(tc.outputs["Object"], mp.inputs["Vector"]); L.new(mp.outputs["Vector"], vor.inputs["Vector"]); L.new(mp.outputs["Vector"], noi.inputs["Vector"])
    L.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"], mix.inputs["A"]); L.new(noi.outputs["Color"], mix.inputs["B"])
    L.new(mix.outputs["Result"], b.inputs["Base Color"])
    L.new(vor.outputs["Distance"], bump.inputs["Height"]); L.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.92
    return m
bark_ob.data.materials.append(bark_mat())

# ---------------------------------------------------------------- leaves (lobed oak leaves, ~11 cm)
def leaf_outline(n_lobes=5, length=0.11, width=0.065):
    pts = []
    # right side from tip to stem, lobed, then mirror
    for i in range(n_lobes * 2 + 1):
        t = i / (n_lobes * 2)                     # 0 tip -> 1 stem
        y = length * (1 - t)
        env = math.sin(math.pi * min(1, (1 - t) * 1.05)) ** 0.8
        lobe = 1.0 if i % 2 == 0 else 0.55
        pts.append((width / 2 * env * lobe, y))
    right = pts[1:-1]
    return [(0, length)] + right + [(0.004, 0.0), (-0.004, 0.0)] + [(-x, y) for x, y in reversed(right)]
OUTLINE = leaf_outline()

bm = bmesh.new()
var_layer = bm.faces.layers.float.new("leafvar")
count = 0
density = 4 if QUICK else 8
for p in twig_pts:
    for _ in range(density):
        c = p + Vector((random.gauss(0, .2), random.gauss(0, .2), random.gauss(0, .14)))
        # leaves mostly face the sky, tilted randomly
        nrm = (UP * 1.2 + Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, .4)))).normalized()
        q = UP.rotation_difference(nrm) @ Quaternion(UP, random.uniform(0, math.tau))
        s = random.uniform(1.0, 1.5)
        vs = [bm.verts.new(c + q @ Vector((x * s, y * s, (y * s) ** 2 * 1.5))) for x, y in OUTLINE]
        f = bm.faces.new(vs); f[var_layer] = random.random(); count += 1
print("leaves", count)
me = bpy.data.meshes.new("Leaves"); bm.to_mesh(me); bm.free()
leaf_ob = bpy.data.objects.new("Leaves", me); scn.collection.objects.link(leaf_ob)

def leaf_mat():
    m = bpy.data.materials.new("Oak leaf"); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N["Principled BSDF"]
    at = N.new("ShaderNodeAttribute"); at.attribute_type = "GEOMETRY"; at.attribute_name = "leafvar"
    ramp = N.new("ShaderNodeValToRGB"); E = ramp.color_ramp.elements
    E[0].position = 0.0; E[0].color = (0.028, 0.085, 0.018, 1)
    E[1].position = 0.75; E[1].color = (0.075, 0.17, 0.03, 1)
    e = E.new(0.93); e.color = (0.16, 0.2, 0.035, 1)
    e = E.new(1.0); e.color = (0.32, 0.25, 0.05, 1)
    L.new(at.outputs["Fac"], ramp.inputs["Fac"]); L.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.55
    b.inputs["Transmission Weight"].default_value = 0.0
    # thin-leaf light: subsurface-free translucency mix for realistic backlighting
    tr = N.new("ShaderNodeBsdfTranslucent"); L.new(ramp.outputs["Color"], tr.inputs["Color"])
    mx = N.new("ShaderNodeMixShader"); mx.inputs["Fac"].default_value = 0.25
    out = N["Material Output"]
    L.new(b.outputs["BSDF"], mx.inputs[1]); L.new(tr.outputs["BSDF"], mx.inputs[2]); L.new(mx.outputs["Shader"], out.inputs["Surface"])
    return m
leaf_ob.data.materials.append(leaf_mat())

# ---------------------------------------------------------------- camera
cam_d = bpy.data.cameras.new("Cam"); cam_d.lens = 50
cam = bpy.data.objects.new("Camera", cam_d); scn.collection.objects.link(cam); scn.camera = cam
xs = [co.x for pts in splines for co, _ in pts]; zs = [co.z for pts in splines for co, _ in pts]
cx = (min(xs) + max(xs)) / 2; top_z = max(zs); span = max(max(xs) - min(xs), top_z) * 1.02
target = Vector((cx, 0, top_z * 0.47))
cam.location = (cx, -span * 2.05, 2.2)
print("crown", min(xs), max(xs), top_z)
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
W, H = (700, 600) if QUICK else (1200, 1030)
scn.render.resolution_x, scn.render.resolution_y = W, H
bpy.context.view_layer.update()

# ---------------------------------------------------------------- lanterns: pick 10 outer branch tips spread across the crown, facing camera
cands = [(co, d) for co, d, dep in tips if dep in (2, 3) and co.z > 3.2 and co.y < 1.2]
def screen(co): v = world_to_camera_view(scn, cam, co); return v.x, v.y
cands.sort(key=lambda c: screen(c[0])[0])
# ten slots: an arch around the crown (x across, y high in the middle)
slots = []
for i in range(11):
    a = math.pi * (0.93 - i * 0.86 / 10)
    slots.append((0.5 + math.cos(a) * 0.36, 0.52 + math.sin(a) * 0.30 + (0.05 if i % 2 else -0.03)))
chosen, used = [], set()
for sx, sy in slots:
    def far(c):
        x, y = screen(cands[c][0]); return all((x - screen(o)[0]) ** 2 + (y - screen(o)[1]) ** 2 > 0.11 ** 2 for o in chosen)
    pool = [c for c in range(len(cands)) if c not in used and far(c)] or [c for c in range(len(cands)) if c not in used]
    best = min(pool, key=lambda c: (screen(cands[c][0])[0] - sx) ** 2 + (screen(cands[c][0])[1] - sy) ** 2)
    used.add(best); chosen.append(cands[best][0])

CATS = ["food", "health", "mental", "seniors", "recreation", "education", "housing", "government", "transport", "youth", "volunteer"]
# paper colours: warm natural tones, slightly tinted per category
TINT = {"food": (1.0, .32, .06), "health": (.1, .75, .62), "mental": (.5, .25, .95), "seniors": (1.0, .55, .1), "recreation": (.12, .45, 1.0),
        "education": (1.0, .78, .1), "housing": (.95, .12, .12), "government": (.2, .7, .2), "transport": (1.0, .25, .55), "youth": (.3, .7, 1.0), "volunteer": (.55, .8, .12)}

def lantern_mat(name, tint):
    m = bpy.data.materials.new(name); m.use_nodes = True
    N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*tint, 1); b.inputs["Roughness"].default_value = 0.8
    b.inputs["Emission Color"].default_value = (*tint, 1); b.inputs["Emission Strength"].default_value = 0.0
    # paper ribs
    tc = N.new("ShaderNodeTexCoord"); wave = N.new("ShaderNodeTexWave"); wave.wave_type = "BANDS"; wave.bands_direction = "Z"; wave.inputs["Scale"].default_value = 6
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.35
    L.new(tc.outputs["Object"], wave.inputs["Vector"]); L.new(wave.outputs["Fac"], bump.inputs["Height"]); L.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m
cap_m = bpy.data.materials.new("Lantern wire"); cap_m.use_nodes = True
cap_m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.03, 0.03, 0.03, 1)
cap_m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.6

lanterns, lights = [], []
for cat, tip in zip(CATS, chosen):
    hang = 0.55
    top = tip + Vector((0, -0.15, 0))
    centre = top - Vector((0, 0, hang + 0.24))
    # cord
    cc = bpy.data.curves.new("cord", "CURVE"); cc.dimensions = "3D"; cc.bevel_depth = 0.006
    s = cc.splines.new("POLY"); s.points.add(1); s.points[0].co = (*tip, 1); s.points[1].co = (*(centre + Vector((0, 0, .22))), 1)
    co_ob = bpy.data.objects.new(f"Cord {cat}", cc); scn.collection.objects.link(co_ob); co_ob.data.materials.append(cap_m)
    # paper body: 30 cm round lantern, slightly squashed
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.24, location=centre)
    body = bpy.context.object; body.name = f"Lantern {cat}"; body.scale.z = 0.88
    bpy.ops.object.shade_smooth(); body.data.materials.append(lantern_mat(f"Paper {cat}", TINT[cat]))
    for dz in (0.205, -0.205):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.1, depth=0.03, location=centre + Vector((0, 0, dz)))
        bpy.context.object.data.materials.append(cap_m); bpy.context.object.name = f"Cap {cat}"
    # warm bulb inside (only on for the lit render)
    ld = bpy.data.lights.new(f"Glow {cat}", "POINT"); ld.energy = 0; ld.color = TINT[cat]; ld.shadow_soft_size = 0.1
    lo = bpy.data.objects.new(f"Glow {cat}", ld); lo.location = centre; scn.collection.objects.link(lo)
    lanterns.append((cat, body, centre)); lights.append(ld)

# clear leaves that would hide a lantern from the camera
bm = bmesh.new(); bm.from_mesh(leaf_ob.data); camp = cam.location
kill = []
for f in bm.faces:
    fc = f.calc_center_median()
    for cat, body, centre in lanterns:
        to_l = centre - camp; t = max(0.0, min(1.0, (fc - camp).dot(to_l) / to_l.length_squared))
        if t > 0.9 and (camp + to_l * t - fc).length < 0.42: kill.append(f); break
bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.to_mesh(leaf_ob.data); bm.free()
print("cleared leaves", len(kill))

# ---------------------------------------------------------------- ground (shadow catcher) and lighting
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); ground = bpy.context.object; ground.name = "Ground (shadow catcher)"
ground.is_shadow_catcher = True
world = bpy.data.worlds.new("Dusk"); scn.world = world; world.use_nodes = True
sky = world.node_tree.nodes.new("ShaderNodeTexSky")
try:
    sky.sky_type = "NISHITA"; sky.sun_elevation = math.radians(9); sky.sun_rotation = math.radians(210)
except Exception:
    pass
world.node_tree.links.new(sky.outputs["Color"], world.node_tree.nodes["Background"].inputs["Color"])
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.35
sun_d = bpy.data.lights.new("Sun", "SUN"); sun_d.energy = 3.2; sun_d.angle = math.radians(1.5); sun_d.color = (1.0, 0.82, 0.62)
sun = bpy.data.objects.new("Sun", sun_d); scn.collection.objects.link(sun); sun.rotation_euler = (math.radians(62), 0, math.radians(-35))
fill_d = bpy.data.lights.new("Sky fill", "AREA"); fill_d.energy = 900; FILL = fill_d; fill_d.size = 14; fill_d.color = (0.6, 0.7, 1.0)
fill = bpy.data.objects.new("Sky fill", fill_d); fill.location = (-6, -16, 12); scn.collection.objects.link(fill)
fill.rotation_euler = (Vector((0, 0, 5)) - fill.location).to_track_quat("-Z", "Y").to_euler()

# ---------------------------------------------------------------- render settings
r = scn.render; r.engine = "CYCLES"; r.film_transparent = True
c = scn.cycles; c.device = "CPU"; c.samples = 24 if QUICK else 48; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
c.use_denoising = True
c.max_bounces = 6; c.diffuse_bounces = 2; c.glossy_bounces = 1; c.transmission_bounces = 2; c.transparent_max_bounces = 4
r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"
scn.view_settings.view_transform = "AgX"; scn.view_settings.look = "AgX - Medium High Contrast"
r.threads_mode = "AUTO"

# lantern screen positions for the web hotspots
spots = []
for cat, body, centre in lanterns:
    v = world_to_camera_view(scn, cam, centre)
    spots.append({"cat": cat, "x": round(v.x * 100, 2), "y": round((1 - v.y) * 100, 2)})
json.dump({"w": W, "h": H, "lanterns": spots}, open(OUT + "-spots.json", "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=OUT + ".blend")

def set_lit(on):
    for cat, body, centre in lanterns:
        b = body.data.materials[0].node_tree.nodes["Principled BSDF"]; b.inputs["Emission Strength"].default_value = 5.0 if on else 0.0
    for ld in lights: ld.energy = 60 if on else 0
    FILL.energy = 250 if on else 900
    sun_d.energy = 0.45 if on else 3.2
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.08 if on else 0.35

for name, on in (("day", False), ("lit", True)):
    set_lit(on); r.filepath = f"{OUT}-{name}.png"; bpy.ops.render.render(write_still=True); print("rendered", name, flush=True)
set_lit(False); bpy.ops.wm.save_as_mainfile(filepath=OUT + ".blend")
print("DONE")
