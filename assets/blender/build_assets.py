"""Screensaver City asset builder.

Run inside Blender (Scripting tab, or via the Blender MCP):
    exec(open('/path/to/build_assets.py').read())
Builds every model procedurally in a scene called SSC_Assets and exports one .glb per asset to OUT_DIR.
Conventions (the game relies on these):
  * Blender front = -Y (becomes +Z in glTF). Z up. 1 unit = 1 metre. Origin at ground centre.
  * Material names: 'pal_<key>' -> toon-shaded with that colour in game; 'emit_<key>' -> unlit/glowing.
  * Objects the game animates have fixed names (listed per asset below).
"""
import bpy, bmesh, math, os

OUT_DIR = globals().get('OUT_DIR') or os.path.join(os.path.expanduser('~'), 'ScreenSaverCity-assets', 'models')
os.makedirs(OUT_DIR, exist_ok=True)

PAL = {
    'bldA': 0x6b3fa0, 'bldB': 0x4a2d86, 'bldC': 0x8c4fb8, 'bldD': 0x3a2470, 'trim': 0x22124a,
    'window': 0xffb86b, 'neon': 0xff5fd2, 'cyan': 0x5ef2ff, 'silhouette': 0x3b2470, 'player': 0xffe3f0, 'white': 0xf1e6ff,
    'dark': 0x150a28, 'phone': 0x1f4fbf, 'phoneDark': 0x163a8c, 'metal': 0x5a5a80, 'metalLight': 0x7a7aa0,
    'eyes': 0xffd34a, 'saucer': 0xbfc7d6, 'lava': 0xff7a3c, 'rock': 0x2e1850, 'robot': 0x1f0f38,
    'fin': 0x4a4a72, 'clockFace': 0xfff1d6, 'sidewalk': 0x5a3f8a, 'black': 0x111111, 'umbrella': 0x222233,
    'red': 0xd8434e, 'smoke': 0x6a3a7a, 'mint': 0x6fe3c1, 'gold': 0xe8b84a, 'glass': 0x9ff3ff,
    'bridge': 0xc0395a, 'wood': 0x6a4a5a, 'palmTrunk': 0x5a3a4a, 'palmLeaf': 0x2f8a7a, 'sand': 0xc79ab0,
    'carBody': 0xd85a8a, 'tire': 0x161020, 'chrome': 0xd8d0f0, 'hullBoat': 0xf1e6ff, 'marquee': 0xffe08a,
}

def lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hexlin(h):
    return (lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255), 1.0)

def mat(key, emit=False):
    name = ('emit_' if emit else 'pal_') + key
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hexlin(PAL[key])
    bsdf.inputs['Roughness'].default_value = 0.9
    if emit:
        bsdf.inputs['Emission Color'].default_value = hexlin(PAL[key])
        bsdf.inputs['Emission Strength'].default_value = 1.0
    m.diffuse_color = hexlin(PAL[key])
    return m

# ---------- scene / collection helpers ----------
def scene():
    sc = bpy.data.scenes.get('SSC_Assets') or bpy.data.scenes.new('SSC_Assets')
    return sc

def new_asset(name):
    sc = scene()
    old = bpy.data.collections.get(name)
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(old)
    col = bpy.data.collections.new(name)
    sc.collection.children.link(col)
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    return col, root

def _finish(obj, col, parent, matkey, emit, bevel):
    col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    if matkey:
        obj.data.materials.append(mat(matkey, emit))
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = 'ANGLE'
    return obj

def _mesh_from_bm(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return bpy.data.objects.new(name, me)

def box(name, col, size, loc, matkey, parent=None, emit=False, bevel=0.0, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    o = _mesh_from_bm(name, bm)
    o.location = loc
    o.rotation_euler = rot
    return _finish(o, col, parent, matkey, emit, bevel)

def cyl(name, col, r1, r2, depth, loc, matkey, parent=None, seg=12, emit=False, rot=(0, 0, 0), cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=depth)
    o = _mesh_from_bm(name, bm)
    o.location = loc
    o.rotation_euler = rot
    return _finish(o, col, parent, matkey, emit, 0)

def sphere(name, col, r, loc, matkey, parent=None, scale=(1, 1, 1), seg=12, rings=8, emit=False, half=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    if half:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    o = _mesh_from_bm(name, bm)
    o.location = loc
    o.scale = scale
    return _finish(o, col, parent, matkey, emit, 0)

def disc(name, col, r, loc, matkey, parent=None, seg=24, emit=True, rot=(math.pi / 2, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=seg, radius=r)
    o = _mesh_from_bm(name, bm)
    o.location = loc
    o.rotation_euler = rot
    return _finish(o, col, parent, matkey, emit, 0)

def export(col, name):
    # make the asset scene active so its objects are selectable
    bpy.context.window.scene = scene()
    for o in scene().objects:
        if o is not None:
            o.select_set(False)
    for o in col.objects:
        o.select_set(True)
    path = os.path.join(OUT_DIR, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_materials='EXPORT', export_animations=False,
                              export_cameras=False, export_lights=False)
    return path

# ---------- Art Deco buildings ----------
def windows(col, parent, w, d, z0, z1, x_pad=1.0, cols=None, spacing=2.4, seed=1, side=False):
    n = cols or max(1, int((w - 2 * x_pad) / 2.2))
    gap = (w - 2 * x_pad) / n
    rows = max(1, int((z1 - z0) / spacing))
    s = seed
    k = 0
    for r in range(rows):
        for c in range(n):
            s = (s * 1103515245 + 12345) & 0x7fffffff
            if (s >> 8) % 100 < 30:
                continue
            x = -w / 2 + x_pad + gap * (c + 0.5)
            z = z0 + spacing * (r + 0.5)
            box(f'win_{k}', col, (min(0.9, gap * 0.6), 0.05, 1.2), (x, -d / 2 - 0.03, z), 'window', parent, emit=True)
            k += 1

def deco_building(name, w, d, h, color, tiers, crown, fins, seed):
    col, root = new_asset(name)
    z = 0.0
    cw, cd = w, d
    first = h * (0.62 if tiers > 1 else 1.0)
    th = first
    for t in range(tiers):
        box(f'tier{t}', col, (cw, cd, th), (0, 0, z + th / 2), color, root, bevel=0.08)
        box(f'band{t}', col, (cw + 0.3, cd + 0.3, 0.4), (0, 0, z + th), 'trim', root)
        if t == 0:
            windows(col, root, cw, cd, 3.2, th - 1.0, seed=seed)
            # ground floor: awning + door + shopfront glow
            box('awning', col, (cw * 0.6, 1.4, 0.25), (0, -cd / 2 - 0.7, 3.0), 'trim', root, rot=(0.25, 0, 0))
            box('door', col, (1.4, 0.1, 2.4), (0, -cd / 2 - 0.05, 1.2), 'dark', root)
            box('shop', col, (cw * 0.6, 0.06, 1.2), (0, -cd / 2 - 0.04, 3.8), 'cyan' if seed % 2 else 'neon', root, emit=True)
        z += th
        cw *= 0.72
        cd *= 0.72
        th = max(3.0, (h - first) / max(1, tiers - 1))
    if crown == 'spire':
        cyl('spire', col, min(cw, cd) * 0.35, 0.05, 8, (0, 0, z + 4), 'trim', root, seg=4, rot=(0, 0, math.pi / 4))
    elif crown == 'dome':
        sphere('dome', col, min(cw, cd) * 0.45, (0, 0, z), 'trim', root, half=True)
    elif crown == 'sign':
        box('signpost', col, (0.3, 0.3, 3), (0, 0, z + 1.5), 'trim', root)
        box('sign', col, (cw * 0.9, 0.3, 2.0), (0, 0, z + 3.5), 'neon', root, emit=True)
    for i in range(fins):
        x = -w / 2 + w / (fins + 1) * (i + 1)
        box(f'fin{i}', col, (0.35, 0.5, first * 0.55), (x, -d / 2 - 0.25, first * 0.42), 'trim', root)
    root['footprint'] = [w, d, h]
    return col

BUILDINGS = [
    ('deco_a', 12, 14, 22, 'bldA', 2, 'spire', 3, 11),
    ('deco_b', 14, 16, 34, 'bldB', 3, 'dome', 2, 22),
    ('deco_c', 10, 12, 14, 'bldC', 1, 'sign', 2, 33),
    ('deco_d', 16, 14, 26, 'bldD', 2, 'none', 4, 44),
    ('deco_e', 12, 16, 40, 'bldA', 3, 'spire', 2, 55),
    ('deco_f', 14, 12, 18, 'bldC', 2, 'sign', 3, 66),
]

def build_buildings():
    out = []
    for (n, w, d, h, c, t, cr, f, s) in BUILDINGS:
        col = deco_building(n, w, d, h, c, t, cr, f, s)
        out.append(export(col, n))
    return out

# ---------- props and landmarks ----------
def build_lamp():
    col, root = new_asset('lamp')
    cyl('pole', col, 0.13, 0.09, 5, (0, 0, 2.5), 'trim', root, seg=8)
    box('arm', col, (0.1, 0.9, 0.1), (0, -0.4, 4.9), 'trim', root)
    sphere('bulb', col, 0.32, (0, -0.8, 4.8), 'window', root, emit=True)
    cyl('base', col, 0.3, 0.2, 0.4, (0, 0, 0.2), 'trim', root, seg=8)
    return export(col, 'lamp')

def build_clock_tower():
    col, root = new_asset('clock_tower')
    box('hall', col, (30, 14, 12), (0, 0, 6), 'bldC', root, bevel=0.1)
    box('cornice', col, (31, 15, 0.6), (0, 0, 12.3), 'trim', root)
    for i in range(-2, 3):
        cyl(f'column{i}', col, 0.6, 0.6, 10, (i * 5, -7.6, 5), 'white', root, seg=10)
    box('pediment', col, (24, 1.2, 1.2), (0, -7.6, 10.6), 'white', root)
    box('tower', col, (7, 7, 16), (0, 0, 20), 'bldA', root, bevel=0.08)
    disc('clock_face', col, 2.6, (0, -3.56, 22), 'clockFace', root)
    box('hand_hour', col, (0.25, 0.05, 1.4), (0.45, -3.62, 22.3), 'trim', root, rot=(0, -1.0, 0))
    box('hand_minute', col, (0.2, 0.05, 2.0), (0, -3.64, 22.9), 'trim', root)
    cyl('roof', col, 5.5, 0.1, 6, (0, 0, 31), 'trim', root, seg=4, rot=(0, 0, math.pi / 4))
    for i in range(3):
        box(f'step{i}', col, (14 - i * 1.5, 1.4, 0.35), (0, -8.2 - (2 - i) * 1.4 + 1.4, 0.175 + i * 0.35), 'sidewalk', root)
    # hoverboard on the steps (animated: 'hoverboard')
    hb = box('hoverboard', col, (1.7, 0.5, 0.12), (2.5, -10.5, 1.3), 'red', root, bevel=0.04)
    box('hover_glow', col, (1.5, 0.4, 0.04), (0, 0, -0.08), 'neon', hb, emit=True)
    return export(col, 'clock_tower')

def build_phone_box():
    # Original design: mint Art Deco phone booth with a rounded cap, gold trim and a ringing bell light.
    col, root = new_asset('phone_box')
    box('plinth', col, (1.7, 1.7, 0.18), (0, 0, 0.09), 'gold', root)
    for sx in (-0.7, 0.7):
        for sy in (-0.7, 0.7):
            cyl(f'post{sx}{sy}', col, 0.09, 0.09, 2.5, (sx, sy, 1.43), 'mint', root, seg=8)
    box('back', col, (1.4, 0.08, 2.5), (0, 0.68, 1.43), 'mint', root)
    for sx in (-0.68, 0.68):
        box(f'side{sx}', col, (0.06, 1.3, 1.2), (sx, 0, 0.8), 'mint', root)
    box('glass_front', col, (1.3, 0.04, 1.2), (0, -0.66, 2.0), 'glass', root, emit=True)
    for sx in (-0.66, 0.66):
        box(f'glass_side{sx}', col, (0.04, 1.3, 1.2), (sx, 0, 2.0), 'glass', root, emit=True)
    box('kick', col, (1.4, 0.06, 0.7), (0, -0.68, 0.55), 'mint', root)
    box('band', col, (1.6, 1.6, 0.14), (0, 0, 2.72), 'gold', root)
    sphere('cap', col, 0.85, (0, 0, 2.75), 'mint', root, scale=(1, 1, 0.55), seg=16, half=True)
    box('phone_unit', col, (0.4, 0.15, 0.55), (0, 0.55, 1.5), 'dark', root)
    box('handset', col, (0.12, 0.1, 0.45), (0.15, 0.45, 1.55), 'gold', root)
    sphere('bell', col, 0.16, (0, 0, 3.25), 'gold', root, emit=True)
    return export(col, 'phone_box')

def build_rain_bench():
    col, root = new_asset('rain_bench')
    for i in range(3):
        box(f'slat{i}', col, (3, 0.22, 0.08), (0, -0.25 + i * 0.25, 0.6), 'white', root)
    for i in range(2):
        box(f'back{i}', col, (3, 0.06, 0.18), (0, 0.38, 0.95 + i * 0.3), 'white', root, rot=(-0.15, 0, 0))
    for sx in (-1.3, 1.3):
        box(f'leg{sx}', col, (0.12, 0.7, 0.6), (sx, 0, 0.3), 'trim', root)
    um = bpy.data.objects.new('umbrella', None)
    col.objects.link(um)
    um.parent = root
    um.location = (2.2, 0, 2.6)
    cyl('canopy', col, 1.0, 0.05, 0.6, (0, 0, 0), 'umbrella', um, seg=8, cap=False)
    cyl('shaft', col, 0.035, 0.035, 1.5, (0, 0, -0.7), 'umbrella', um, seg=6)
    return export(col, 'rain_bench')

def build_trash_cans():
    col, root = new_asset('trash_cans')
    for i in range(3):
        x = (i - 1) * 1.3
        cyl(f'can{i}', col, 0.5, 0.45, 1.1, (x, 0, 0.55), 'metal', root, seg=12)
        cyl(f'lid{i}', col, 0.56, 0.56, 0.1, (x, 0, 1.15), 'metalLight', root, seg=12)
        eyes = bpy.data.objects.new(f'eyes{i}', None)
        col.objects.link(eyes)
        eyes.parent = root
        eyes.location = (x, 0, 1.0)
        for sx in (-0.13, 0.13):
            sphere(f'eye{i}_{sx}', col, 0.08, (sx, -0.43, 0), 'eyes', eyes, seg=8, rings=6, emit=True)
    return export(col, 'trash_cans')

def build_ape_tower():
    col, root = new_asset('ape_tower')
    box('tower', col, (16, 14, 170), (0, 0, 85), 'silhouette', root)
    box('setback', col, (11, 10, 12), (0, 0, 176), 'silhouette', root)
    cyl('spire', col, 3.5, 0.2, 26, (0, 0, 195), 'silhouette', root, seg=4, rot=(0, 0, math.pi / 4))
    ape = bpy.data.objects.new('ape', None)
    col.objects.link(ape)
    ape.parent = root
    ape.location = (0, -6, 188)
    sphere('ape_body', col, 6, (0, 0, 0), 'dark', ape, scale=(1, 0.9, 1.3), seg=10)
    sphere('ape_head', col, 3.4, (0, -0.5, 9), 'dark', ape, seg=10)
    arm = bpy.data.objects.new('ape_arm', None)
    col.objects.link(arm)
    arm.parent = ape
    arm.location = (5, 0, 4)
    box('ape_arm_mesh', col, (2.5, 2.5, 12), (0, 0, 6), 'dark', arm)
    box('ape_arm_left', col, (2.5, 2.5, 10), (-5.5, 0, 0), 'dark', ape, rot=(0, 0.3, 0))
    for i in range(3):
        p = bpy.data.objects.new(f'plane{i}', None)
        col.objects.link(p)
        p.parent = root
        p.location = (40 * math.cos(i * 2.1), 40 * math.sin(i * 2.1), 205)
        box(f'plane{i}_body', col, (6, 1.0, 1.0), (0, 0, 0), 'dark', p)
        box(f'plane{i}_wing_top', col, (1.4, 7, 0.15), (0.6, 0, 0.8), 'dark', p)
        box(f'plane{i}_wing_low', col, (1.4, 7, 0.15), (0.6, 0, -0.3), 'dark', p)
    return export(col, 'ape_tower')

def build_saucer():
    col, root = new_asset('saucer')
    sphere('hull', col, 10, (0, 0, 0), 'saucer', root, scale=(1, 1, 0.25), seg=20)
    sphere('dome', col, 4, (0, 0, 1.5), 'neon', root, half=True, emit=True)
    for i in range(8):
        a = i / 8 * math.tau
        sphere(f'light{i}', col, 0.5, (8.2 * math.cos(a), 8.2 * math.sin(a), -0.4), 'window', root, seg=8, rings=6, emit=True)
    cyl('beam', col, 7, 2, 40, (0, 0, -20), 'neon', root, seg=16, emit=True, cap=False)
    cow = bpy.data.objects.new('cow', None)
    col.objects.link(cow)
    cow.parent = root
    cow.location = (0, 0, -30)
    box('cow_body', col, (3, 1.6, 1.8), (0, 0, 0), 'white', cow, bevel=0.1)
    box('cow_spot', col, (1.0, 1.62, 1.0), (0.4, 0, 0.3), 'black', cow)
    box('cow_head', col, (1.0, 1.0, 1.0), (1.8, 0, 0.5), 'white', cow, bevel=0.08)
    for sx in (-1.1, 1.1):
        for sy in (-0.55, 0.55):
            box(f'cow_leg{sx}{sy}', col, (0.35, 0.35, 1.0), (sx, sy, -1.3), 'white', cow)
    return export(col, 'saucer')

def build_harbor():
    col, root = new_asset('harbor_boat')
    box('hull', col, (4.5, 1.9, 1.0), (0, 0, 0), 'white', root, bevel=0.15)
    box('cabin', col, (1.6, 1.4, 1.0), (-0.6, 0, 1.0), 'white', root, bevel=0.08)
    box('stripe', col, (4.55, 1.95, 0.2), (0, 0, 0.1), 'red', root)
    p1 = export(col, 'harbor_boat')
    col, root = new_asset('fin')
    bm = bmesh.new()
    v = [bm.verts.new(c) for c in [(-1.2, 0, 0), (1.0, 0, 0), (0.4, 0, 2.4)]]
    bm.faces.new((v[0], v[1], v[2]))
    o = _mesh_from_bm('fin_mesh', bm)
    sol = o.modifiers.new('solid', 'SOLIDIFY')
    sol.thickness = 0.3
    _finish(o, col, root, 'fin', False, 0)
    p2 = export(col, 'fin')
    return [p1, p2]

def build_volcano():
    col, root = new_asset('volcano')
    cyl('cone', col, 90, 24, 115, (0, 0, 57.5), 'rock', root, seg=10, cap=False)
    disc('lava', col, 23, (0, 0, 114), 'lava', root, rot=(0, 0, 0))
    for i in range(5):
        a = i / 5 * math.tau
        box(f'lava_flow{i}', col, (3, 0.5, 50), (60 * math.cos(a) * 0.55, 60 * math.sin(a) * 0.55, 80), 'lava', root, emit=True,
            rot=(0, 0.62, a))
    return export(col, 'volcano')

def build_robot():
    col, root = new_asset('robot')
    box('torso', col, (26, 14, 34), (0, 0, 70), 'robot', root, bevel=0.5)
    box('chest_light', col, (8, 0.5, 4), (0, -7.1, 76), 'neon', root, emit=True)
    box('head', col, (14, 12, 12), (0, 0, 94), 'robot', root, bevel=0.5)
    box('eye', col, (10, 0.6, 2), (0, -6.2, 95), 'neon', root, emit=True)
    cyl('antenna', col, 0.4, 0.4, 8, (0, 0, 104), 'robot', root, seg=6)
    sphere('antenna_tip', col, 1.2, (0, 0, 108.5), 'red', root, emit=True)
    for sx in (-1, 1):
        box(f'leg{sx}', col, (8, 8, 54), (sx * 8, 0, 27), 'robot', root, bevel=0.4)
        box(f'foot{sx}', col, (10, 14, 4), (sx * 8, -2, 2), 'robot', root, bevel=0.4)
        box(f'arm{sx}', col, (6, 6, 32), (sx * 17, 0, 66), 'robot', root, bevel=0.4)
        box(f'hand{sx}', col, (8, 8, 6), (sx * 17, 0, 48), 'robot', root, bevel=0.4)
    return export(col, 'robot')

def build_player():
    col, root = new_asset('player')
    # chibi screensaver-sprite style: round body, big visor head, little legs. Faces -Y.
    sphere('body', col, 0.42, (0, 0, 0.75), 'player', root, scale=(1, 0.85, 1.05), seg=16)
    sphere('head', col, 0.36, (0, 0, 1.38), 'player', root, seg=16)
    box('visor', col, (0.5, 0.08, 0.16), (0, -0.32, 1.42), 'neon', root, emit=True, bevel=0.03)
    cyl('antenna', col, 0.02, 0.02, 0.25, (0.12, 0, 1.78), 'trim', root, seg=6)
    sphere('antenna_tip', col, 0.06, (0.12, 0, 1.92), 'bldC', root, seg=8, rings=6, emit=True)
    for sx in (-0.18, 0.18):
        cyl(f'leg{sx}', col, 0.1, 0.1, 0.4, (sx, 0, 0.2), 'trim', root, seg=8)
        box(f'shoe{sx}', col, (0.2, 0.3, 0.1), (sx, -0.05, 0.05), 'bldA', root, bevel=0.03)
    sphere('scarf', col, 0.3, (0, 0, 1.08), 'bldA', root, scale=(1.2, 1.1, 0.35), seg=12)
    return export(col, 'player')

# ---------- text helper (signs) ----------
def text_mesh(name, col, body, size, loc, matkey, parent=None, emit=True, extrude=0.05, rot=(math.pi / 2, 0, 0), align='CENTER'):
    cu = bpy.data.curves.new(name + '_curve', type='FONT')
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
    cu.align_y = 'CENTER'
    tmp = bpy.data.objects.new(name + '_tmp', cu)
    scene().collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    o = bpy.data.objects.new(name, me)
    o.location = loc
    o.rotation_euler = rot
    return _finish(o, col, parent, matkey, emit, 0)

def build_theater():
    # Generic Art Deco movie palace: tall vertical blade sign, arched entry, glowing marquee.
    col, root = new_asset('theater')
    w, d, h = 18, 16, 16
    box('hall', col, (w, d, h), (0, 0, h / 2), 'bldB', root, bevel=0.1)
    box('crown', col, (w * 0.6, d * 0.8, 4), (0, 0, h + 2), 'bldA', root, bevel=0.1)
    box('cornice', col, (w + 0.4, d + 0.4, 0.5), (0, 0, h), 'trim', root)
    # arched window band
    for i in range(-2, 3):
        box(f'arch{i}', col, (2.2, 0.1, 4.5), (i * 3.2, -d / 2 - 0.05, 10), 'window', root, emit=True)
        sphere(f'archtop{i}', col, 1.1, (i * 3.2, -d / 2 - 0.05, 12.25), 'window', root, scale=(1, 0.05, 1), emit=True)
    # blade sign
    box('blade', col, (2.2, 1.0, 14), (0, -d / 2 - 1.2, 18), 'trim', root, bevel=0.06)
    box('blade_edge', col, (2.4, 0.9, 13.6), (0, -d / 2 - 1.2, 18), 'neon', root, emit=True)
    for i, ch in enumerate('SCREEN'):
        text_mesh(f'blade_l{i}', col, ch, 1.6, (0, -d / 2 - 1.75, 23.5 - i * 2.1), 'marquee', root)
    sphere('blade_tip', col, 0.6, (0, -d / 2 - 1.2, 25.6), 'marquee', root, emit=True)
    # marquee
    box('marquee', col, (12, 2.6, 2.2), (0, -d / 2 - 1.6, 5.6), 'trim', root, bevel=0.08)
    box('marquee_face', col, (11, 0.1, 1.6), (0, -d / 2 - 2.95, 5.6), 'white', root, emit=True)
    text_mesh('marquee_text', col, 'NOW SHOWING', 0.95, (0, -d / 2 - 3.05, 5.55), 'neon', root)
    box('marquee_lights', col, (12.4, 2.8, 0.25), (0, -d / 2 - 1.6, 6.85), 'marquee', root, emit=True)
    # entrance
    box('entry_glow', col, (8, 0.1, 3.6), (0, -d / 2 - 0.05, 1.8), 'window', root, emit=True)
    for i in (-1, 1):
        box(f'pillar{i}', col, (0.8, 0.8, 4.4), (i * 4.6, -d / 2 - 0.3, 2.2), 'bldA', root)
        box(f'poster{i}', col, (1.6, 0.08, 2.4), (i * 6.8, -d / 2 - 0.05, 2.0), 'cyan', root, emit=True)
    box('ticket_booth', col, (1.6, 1.4, 2.4), (0, -d / 2 - 0.9, 1.2), 'gold', root, bevel=0.05)
    return export(col, 'theater')

def build_diner():
    # Streamlined chrome diner with rounded ends and a rooftop neon sign.
    col, root = new_asset('diner')
    L, D, H = 16, 8, 4.2
    box('body', col, (L - D, D, H), (0, 0, H / 2 + 0.6), 'bldC', root)
    for sx in (-1, 1):
        cyl(f'end{sx}', col, D / 2, D / 2, H, (sx * (L - D) / 2, 0, H / 2 + 0.6), 'bldC', root, seg=20)
        cyl(f'end_band{sx}', col, D / 2 + 0.05, D / 2 + 0.05, 0.4, (sx * (L - D) / 2, 0, 1.4), 'chrome', root, seg=20)
    box('band', col, (L - D, D + 0.1, 0.4), (0, 0, 1.4), 'chrome', root)
    box('window_strip', col, (L - D + 2, 0.1, 1.4), (0, -D / 2 - 0.05, 3.0), 'window', root, emit=True)
    box('roof', col, (L - D, D + 0.6, 0.4), (0, 0, H + 0.8), 'trim', root)
    box('base', col, (L + 0.4, D + 0.4, 0.6), (0, 0, 0.3), 'trim', root)
    box('door', col, (1.4, 0.1, 2.4), (0, -D / 2 - 0.08, 1.8), 'dark', root)
    box('step', col, (2.4, 1.2, 0.3), (0, -D / 2 - 0.6, 0.15), 'chrome', root)
    box('sign_post', col, (0.3, 0.3, 2.0), (0, 0, H + 1.8), 'trim', root)
    box('sign_board', col, (7.5, 0.4, 2.0), (0, 0, H + 3.6), 'trim', root, bevel=0.08)
    text_mesh('sign_text', col, 'DINER', 1.5, (0, -0.25, H + 3.55), 'neon', root)
    box('sign_trim', col, (7.8, 0.3, 0.15), (0, 0, H + 4.7), 'cyan', root, emit=True)
    return export(col, 'diner')

def build_bridge():
    # Suspension bridge along Blender Y (game Z). Deck spans y in [-115, 115].
    col, root = new_asset('bridge')
    span, deck_w = 230, 13
    box('deck', col, (deck_w, span, 1.0), (0, 0, 0.0), 'trim', root)
    box('road', col, (deck_w - 2, span, 0.05), (0, 0, 0.52), 'dark', root)
    for sx in (-1, 1):
        box(f'rail{sx}', col, (0.3, span, 1.0), (sx * (deck_w / 2 - 0.15), 0, 1.0), 'bridge', root)
    towers = (-62, 62)
    for ty in towers:
        for sx in (-1, 1):
            box(f'tower_{ty}_{sx}', col, (1.6, 2.2, 52), (sx * (deck_w / 2 + 0.4), ty, 26), 'bridge', root)
        for z in (20, 36, 50):
            box(f'tower_beam_{ty}_{z}', col, (deck_w + 2.4, 1.6, 1.6), (0, ty, z), 'bridge', root)
        sphere(f'tower_light_{ty}', col, 0.7, (0, ty, 52.6), 'red', root, emit=True)
    # main cables as segmented catenary + vertical hangers
    def cable_z(y):
        if abs(y) <= 62:
            return 12 + 38 * (y / 62) ** 2
        return 50 - 44 * ((abs(y) - 62) / 53)
    ys = list(range(-115, 116, 5))
    k = 0
    for sx in (-1, 1):
        x = sx * (deck_w / 2 + 0.4)
        for i in range(len(ys) - 1):
            y0, y1 = ys[i], ys[i + 1]
            z0, z1 = cable_z(y0), cable_z(y1)
            ln = math.hypot(y1 - y0, z1 - z0)
            ang = math.atan2(z1 - z0, y1 - y0)
            box(f'cable{k}', col, (0.35, ln, 0.35), (x, (y0 + y1) / 2, (z0 + z1) / 2), 'bridge', root, rot=(ang, 0, 0))
            k += 1
            hz = cable_z(y0)
            if hz > 2:
                box(f'hanger{k}', col, (0.1, 0.1, hz - 1), (x, y0, (hz + 1) / 2), 'bridge', root)
    for i, y in enumerate(range(-110, 111, 20)):
        for sx in (-1, 1):
            sphere(f'deck_light_{i}_{sx}', col, 0.25, (sx * (deck_w / 2 - 0.2), y, 1.7), 'window', root, seg=6, rings=4, emit=True)
    return export(col, 'bridge')

def build_lighthouse():
    col, root = new_asset('lighthouse')
    cyl('base', col, 4.5, 4.2, 2, (0, 0, 1), 'rock', root, seg=12)
    for i in range(6):
        cyl(f'stripe{i}', col, 2.6 - i * 0.18, 2.6 - (i + 1) * 0.18, 3, (0, 0, 3.5 + i * 3), 'white' if i % 2 == 0 else 'red', root, seg=14)
    cyl('gallery', col, 2.4, 2.4, 0.4, (0, 0, 20.2), 'trim', root, seg=14)
    cyl('lamp_room', col, 1.3, 1.3, 2.4, (0, 0, 21.6), 'window', root, seg=12, emit=True)
    cyl('cap', col, 1.7, 0.2, 2.2, (0, 0, 23.9), 'trim', root, seg=12)
    pivot = bpy.data.objects.new('beam_pivot', None)
    col.objects.link(pivot)
    pivot.parent = root
    pivot.location = (0, 0, 21.6)
    cyl('light_beam', col, 0.6, 5, 60, (0, -30, 0), 'marquee', pivot, seg=10, emit=True, cap=False, rot=(math.pi / 2, 0, 0))
    return export(col, 'lighthouse')

def build_pier():
    col, root = new_asset('pier')
    L = 16
    box('deck', col, (4, L, 0.3), (0, -L / 2, 0.15), 'wood', root)
    for y in range(0, L + 1, 4):
        for sx in (-1.8, 1.8):
            cyl(f'post{y}{sx}', col, 0.18, 0.18, 2.6, (sx, -y, -0.9), 'wood', root, seg=6)
    for sx in (-1.9, 1.9):
        box(f'rail{sx}', col, (0.12, L, 0.12), (sx, -L / 2, 1.1), 'wood', root)
    sphere('pier_lamp', col, 0.3, (1.8, -L, 1.6), 'window', root, seg=8, rings=6, emit=True)
    return export(col, 'pier')

def build_palm():
    col, root = new_asset('palm')
    z, x = 0.0, 0.0
    for i in range(6):
        cyl(f'trunk{i}', col, 0.35 - i * 0.03, 0.32 - i * 0.03, 1.4, (x, 0, z + 0.7), 'palmTrunk', root, seg=7, rot=(0, 0.12 * i, 0))
        z += 1.35
        x += 0.17 * i
    for i in range(7):
        a = i / 7 * math.tau
        box(f'leaf{i}', col, (3.6, 0.9, 0.08), (x + math.cos(a) * 1.6, math.sin(a) * 1.6, z - 0.3), 'palmLeaf', root,
            rot=(0, 0.35, a))
    sphere('coconuts', col, 0.35, (x, 0, z - 0.4), 'wood', root, seg=8, rings=6)
    return export(col, 'palm')

def build_car():
    # Generic 1950s-style sedan. Front = -Y. Wheels named for spinning. Body uses 'carBody' (recoloured per car in game).
    col, root = new_asset('car')
    box('body_low', col, (2.0, 4.6, 0.7), (0, 0, 0.75), 'carBody', root, bevel=0.15)
    box('cabin', col, (1.7, 2.3, 0.7), (0, 0.3, 1.4), 'carBody', root, bevel=0.15)
    box('glass', col, (1.72, 2.0, 0.5), (0, 0.3, 1.42), 'dark', root)
    box('chrome_strip', col, (2.05, 4.0, 0.08), (0, 0, 0.95), 'chrome', root)
    box('bumper_f', col, (2.1, 0.2, 0.25), (0, -2.35, 0.5), 'chrome', root)
    box('bumper_r', col, (2.1, 0.2, 0.25), (0, 2.35, 0.5), 'chrome', root)
    for sx in (-0.65, 0.65):
        sphere(f'headlight{sx}', col, 0.17, (sx, -2.3, 0.85), 'marquee', root, seg=8, rings=6, emit=True)
        box(f'taillight{sx}', col, (0.3, 0.08, 0.2), (sx, 2.32, 0.9), 'red', root, emit=True)
        box(f'fin{sx}', col, (0.12, 0.9, 0.35), (sx * 1.35, 1.9, 1.2), 'carBody', root)
    for name, wx, wy in (('wheel_fl', -0.95, -1.45), ('wheel_fr', 0.95, -1.45), ('wheel_rl', -0.95, 1.45), ('wheel_rr', 0.95, 1.45)):
        w = bpy.data.objects.new(name, None)
        col.objects.link(w)
        w.parent = root
        w.location = (wx, wy, 0.42)
        cyl(name + '_tire', col, 0.42, 0.42, 0.32, (0, 0, 0), 'tire', w, seg=12, rot=(0, math.pi / 2, 0))
        cyl(name + '_cap', col, 0.2, 0.2, 0.34, (0, 0, 0), 'chrome', w, seg=8, rot=(0, math.pi / 2, 0))
    return export(col, 'car')

def build_speedboat():
    col, root = new_asset('speedboat')
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(2.2, 5.5, 0.9), verts=bm.verts)
    for v in bm.verts:
        if v.co.y < 0:  # taper the bow
            v.co.x *= 0.25 if v.co.z < 0 else 0.45
            if v.co.z < 0:
                v.co.y += 0.6
    o = _mesh_from_bm('hull', bm)
    o.location = (0, 0, 0.2)
    _finish(o, col, root, 'hullBoat', False, 0.06)
    box('stripe', col, (2.25, 4.6, 0.15), (0, 0.45, 0.05), 'neon', root, emit=True)
    box('deck', col, (1.9, 3.0, 0.1), (0, 0.9, 0.66), 'wood', root)
    box('windshield', col, (1.8, 0.1, 0.6), (0, -0.4, 1.0), 'glass', root, emit=True, rot=(-0.5, 0, 0))
    box('seat', col, (1.4, 0.7, 0.5), (0, 0.8, 0.9), 'red', root, bevel=0.08)
    box('motor', col, (0.6, 0.6, 1.1), (0, 2.9, 0.7), 'dark', root, bevel=0.06)
    sphere('nav_light', col, 0.12, (0, -2.4, 0.8), 'cyan', root, seg=6, rings=4, emit=True)
    return export(col, 'speedboat')

def build_all():
    out = []
    out += build_buildings()
    out.append(build_lamp())
    out.append(build_clock_tower())
    out.append(build_phone_box())
    out.append(build_rain_bench())
    out.append(build_trash_cans())
    out.append(build_ape_tower())
    out.append(build_saucer())
    out += build_harbor()
    out.append(build_volcano())
    out.append(build_robot())
    out.append(build_player())
    out.append(build_theater())
    out.append(build_diner())
    out.append(build_bridge())
    out.append(build_lighthouse())
    out.append(build_pier())
    out.append(build_palm())
    out.append(build_car())
    out.append(build_speedboat())
    return out

if __name__ == '__main__' or globals().get('RUN_ALL', True):
    _paths = build_all()
    result = {'exported': [os.path.basename(p) for p in _paths], 'dir': OUT_DIR}
