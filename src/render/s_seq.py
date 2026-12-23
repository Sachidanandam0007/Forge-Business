"""Forge scroll sequence: one camera move rendered as frames.
usage: python s_seq.py -- <dark|land> <dk|mb> <frames|rest|test> [start end]
Final timeline (24 fps, 240 frames): dark scene covers 0..151, land scene covers 151..239.
Rests: R1=71, R2=119 (dark), R3=179, R4=239 (land). Camera speed is zero at 0, 71, 119, 179, 239.
"""
import sys, math, os; sys.path.insert(0, '/home/claude/forge/r3d')
import bpy, bmesh
from mathutils import Vector
from bl import *
args = sys.argv[sys.argv.index('--')+1:]
SCENE, DEV, MODE = args[0], args[1], args[2]
RNG = (int(args[3]), int(args[4])) if len(args) > 4 else None
MB = DEV == 'mb'
MBCROP = MB and SCENE == 'dark'  # phone dark frames: the desktop camera seen through a 9:16 window (lens shift), so they cut with the desktop crops
T = TEX
OUTDIR = f'/home/claude/forge/seq/real/{DEV}/{SCENE}'; os.makedirs(OUTDIR, exist_ok=True)
sc = reset()

def ease(t): return t*t*(3-2*t)
def ease_in(t): return t*t*t
def bez(p0, c, p1, t): return p0*(1-t)**2 + c*2*(1-t)*t + p1*t*t

# ---------------- shared geometry helpers (from s_phone) ----------------
def rounded_slab(nm, w, h, d, r, mat):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = nm
    o.scale = (w, h, d); bpy.ops.object.transform_apply(scale=True)
    bm = bmesh.new(); bm.from_mesh(o.data)
    edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized().z) > 0.99]
    bmesh.ops.bevel(bm, geom=edges, offset=r, segments=10, affect='EDGES', profile=0.5)
    bm.to_mesh(o.data); bm.free()
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = d*0.35; bv.segments = 4; bv.limit_method = 'ANGLE'
    o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o

def screen_plane(nm, path, w, h, r, emit=1.0, seg=12):
    pts = []
    for cx, cy, a0 in [(w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)]:
        for k in range(seg+1):
            a = math.radians(a0 + 90*k/seg); pts.append((cx + r*math.cos(a), cy + r*math.sin(a), 0))
    me = bpy.data.meshes.new(nm); me.from_pydata(pts, [], [list(range(len(pts)))]); me.update()
    uv = me.uv_layers.new()
    for lp in me.loops:
        co = me.vertices[lp.vertex_index].co; uv.data[lp.index].uv = (co.x/w+0.5, co.y/h+0.5)
    o = link(bpy.data.objects.new(nm, me))
    m, _ = mat_image(nm+'_m', path, emit=emit, rough=0.12, coat=0.25, screen=True)
    o.data.materials.append(m); return o

def phone(path, loc, rot, scale=1.0, frame_col='#2b2d33'):
    W, H, D = 0.78, 1.69, 0.085
    body = rounded_slab('body', W+0.06, H+0.06, D, 0.13, mat_principled('ti', base=srgb(frame_col), rough=0.32, metal=0.9))
    bez_ = rounded_slab('bezel', W+0.035, H+0.035, D+0.004, 0.115, mat_principled('blk', base=(0.002, 0.002, 0.002, 1), rough=0.05, coat=1.0))
    scr = screen_plane('screen', path, W, H, 0.1, emit=1.0); scr.location = (0, 0, D/2+0.004)
    root = link(bpy.data.objects.new('phone', None))
    for o in (body, bez_, scr): o.parent = root
    root.location = loc; root.rotation_euler = [math.radians(a) for a in rot]; root.scale = (scale,)*3
    return root

def card(p, h, loc, rot):  # cheap emissive UI card (no glass transmission) for the sequence
    return plane_img('card', p, h, loc, rot, emit=0.6, frost=False)

def add(v, o): return tuple(a+b for a, b in zip(v, o))

# ---------------- DARK scene: hero mark -> phone -> laptop desk -> dive into screen ----------------
if SCENE == 'dark':
    world((0.004, 0.004, 0.006, 1), 1.0, top=(0.018, 0.02, 0.028, 1))
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.6))
    bpy.context.active_object.data.materials.append(mat_principled('floor', base=(0.006, 0.006, 0.008, 1), rough=0.2, spec=0.6))
    LX = 0.0 if (MB and not MBCROP) else 1.75
    body, tri = logo_mesh('forge', depth=0.32, scale=0.0016, bevel=0.014)
    for o in (body, tri):
        o.rotation_euler = (math.radians(90), 0, math.radians(-26)); o.location = (LX, 0, 1.25)
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_smooth(); o.select_set(False)
    body.data.materials.append(mat_principled('ink', base=srgb('#1b2140'), rough=0.26, metal=0.6, coat=1.0))
    tri.data.materials.append(mat_principled('blue', base=BLUE, rough=0.18, metal=0.2, coat=1.0, emit=BLUE, emit_str=1.6))
    # hero lights (same as s_hero)
    area('rim_r', (LX+2.6, 3.2, 3.2), (0, 0, 0), 2.5, 900, (0.92, 0.95, 1.0)); point_at(bpy.data.objects['rim_r'], (LX, 0, 1.3))
    area('rim_l', (LX-3.2, 2.6, 2.0), (0, 0, 0), 2.0, 700, (0.35, 0.45, 1.0)); point_at(bpy.data.objects['rim_l'], (LX, 0, 1.3))
    area('key', (LX-1.5, -5.5, 4.5), (0, 0, 0), 4.0, 260, (1, 0.97, 0.94)); point_at(bpy.data.objects['key'], (LX, 0, 1.3))
    area('lime', (LX+1.2, -1.8, -0.2), (0, 0, 0), 0.6, 60, (0.78, 1.0, 0.18)); point_at(bpy.data.objects['lime'], (LX, 0, 1.0))
    area('strip', (LX-4.5, -4.0, 2.2), (0, 0, 0), 7.0, 900, (0.85, 0.9, 1.0), size_y=0.7); point_at(bpy.data.objects['strip'], (LX, 0, 1.25))
    area('top', (LX, 0.5, 6), (0, 0, 0), 3, 250, (0.9, 0.93, 1)); point_at(bpy.data.objects['top'], (LX, 0, 1))

    # step 1 group (phone + cards), same relative layout as s_phone step1
    G1 = (11.0, 8.0, 1.1)
    phone(f'{T}/ph_forge.png', add(G1, (1.1, 0, 0.1)), (80, 8, -22), 1.05)
    for p, h, loc, rot in [(f'{T}/c_book.png', 0.42, (2.35, -0.7, 0.95), (86, 0, -26)), (f'{T}/c_chat.png', 0.55, (-0.1, -0.9, 0.7), (90, 0, 18)),
                           (f'{T}/c_search.png', 0.42, (2.45, 0.4, -0.55), (92, 0, -30)), (f'{T}/c_chart.png', 0.5, (0.15, 0.9, -0.5), (94, 0, 14)),
                           (f'{T}/c_ad.png', 0.62, (2.9, 1.6, 0.6), (90, 0, -36))]:
        card(p, h, add(G1, loc), rot)
    t1 = add(G1, (1.0, 0, 0.1))
    for nm, lo, sz, en, col, sy in [('r1', (3.5, 3.0, 2.5), 2.5, 500, (0.92, 0.95, 1.0), None), ('l1', (-2.5, 2.6, 1.5), 2.0, 380, (0.35, 0.45, 1.0), None),
                                    ('k1', (-1.0, -4.5, 3.5), 4.0, 200, (1, 0.97, 0.94), None), ('s1', (-4.5, -1.0, 2.5), 6.0, 300, (0.85, 0.9, 1.0), 0.6)]:
        area(nm, add(G1, lo), (0, 0, 0), sz, en, col, size_y=sy); point_at(bpy.data.objects[nm], t1)

    # step 2 group (laptop + store phone + cards), same relative layout as s_phone step2
    G2 = (17.0, 16.5, 1.1)
    base = rounded_slab('lap_base', 2.4, 1.6, 0.07, 0.08, mat_principled('alu', base=srgb('#8a8f99'), rough=0.3, metal=1.0)); base.location = (1.1, 0.1, -0.75)
    lid = rounded_slab('lap_lid', 2.4, 1.56, 0.05, 0.08, mat_principled('alu2', base=srgb('#8a8f99'), rough=0.3, metal=1.0))
    lscr = screen_plane('lap_scr', f'{T}/c_site.png', 2.28, 1.46, 0.05, emit=0.85); lscr.parent = lid; lscr.location = (0, 0, -0.03); lscr.rotation_euler = (math.radians(180), 0, 0)
    lid.location = (1.1, 0.9, 0.0); lid.rotation_euler = (math.radians(-100), 0, 0)
    piv = link(bpy.data.objects.new('lap', None))
    for o in (base, lid): o.parent = piv
    piv.rotation_euler = (0, 0, math.radians(-16)); piv.location = add(G2, (0.1, 0, 0))
    phone(f'{T}/ph_store.png', add(G2, (2.55, -0.9, -0.2)), (84, 0, -28), 0.62)
    for p, h, loc, rot in [(f'{T}/c_chart.png', 0.48, (-0.35, -0.7, 0.9), (88, 0, 22)), (f'{T}/c_book.png', 0.36, (2.9, 0.6, 0.95), (88, 0, -30)),
                           (f'{T}/c_chat.png', 0.45, (-0.4, 0.9, -0.2), (90, 0, 20))]:
        card(p, h, add(G2, loc), rot)
    t2 = add(G2, (1.1, 0, 0.0))
    for nm, lo, sz, en, col, sy in [('r2', (3.5, 3.0, 2.5), 2.5, 500, (0.92, 0.95, 1.0), None), ('l2', (-2.5, 2.6, 1.5), 2.0, 380, (0.35, 0.45, 1.0), None),
                                    ('k2', (-1.0, -4.5, 3.5), 4.0, 200, (1, 0.97, 0.94), None), ('s2', (-4.5, -1.0, 2.5), 6.0, 300, (0.85, 0.9, 1.0), 0.6)]:
        area(nm, add(G2, lo), (0, 0, 0), sz, en, col, size_y=sy); point_at(bpy.data.objects[nm], t2)
    # the group lights don't reach the floor: no glare pools when the camera swings between groups
    floor = [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name.startswith('floor')][0]
    nofl = bpy.data.collections.new('nofloor'); nofl.objects.link(floor)
    nofl.collection_objects[0].light_linking.link_state = 'EXCLUDE'
    for nm in ('r1', 'l1', 'k1', 's1', 'r2', 'l2', 'k2', 's2'):
        bpy.data.objects[nm].light_linking.receiver_collection = nofl
    bpy.context.view_layer.update()
    scr_c = lscr.matrix_world.translation.copy(); scr_n = (lscr.matrix_world.to_quaternion() @ Vector((0, 0, 1))).normalized()

    # camera poses (loc, target, lens)
    if MB and not MBCROP:
        P0 = (Vector((0.0, -10.5, 1.9)), Vector((0.0, 0, 1.55)), 42)
        P1 = (Vector(add(G1, (1.0, -6.6, 0.6))), Vector(add(G1, (1.05, 0, 0.25))), 34)
        P2 = (Vector(add(G2, (1.75, -6.4, 0.75))), Vector(add(G2, (1.55, 0, 0.05))), 30)
    else:
        P0 = (Vector((0.2, -9.6, 1.75)), Vector((0.55, 0, 1.45)), 46)
        P1 = (Vector(add(G1, (0.0, -7.0, 0.9))), Vector(add(G1, (0.55, 0, 0.1))), 46)
        P2 = (Vector(add(G2, (0.0, -7.0, 0.9))), Vector(add(G2, (0.55, 0, 0.1))), 46)
    P3 = (scr_c + scr_n*(1.6 if not (MB and not MBCROP) else 2.2), scr_c, 46 if not (MB and not MBCROP) else 40)  # screen fills the frame
    C01 = Vector((LX+3.2, -2.5, 2.4)); T01 = Vector((LX+3.5, 3.5, 1.4))
    C12 = (P1[0]+P2[0])/2 + Vector((2.5, -2.0, 0.6)); T12 = (P1[1]+P2[1])/2 + Vector((1.0, 0, 0))
    def lead(u, k): return ease(min(1.0, u*k))
    def pose(f):
        if f <= 71:
            u = f/71; t = ease(u); tt = lead(u, 1.55)
            return bez(P0[0], C01, P1[0], t), P0[1].lerp(P1[1], tt), P0[2]+(P1[2]-P0[2])*t
        elif f <= 119:
            u = (f-71)/48; t = ease(u); tt = lead(u, 1.45)
            return bez(P1[0], C12, P2[0], t), P1[1].lerp(P2[1], tt), P1[2]+(P2[2]-P1[2])*t
        else:
            t = ease_in(min(1, (f-119)/32)); a, b = P2, P3
            return a[0].lerp(b[0], t), a[1].lerp(b[1], t), a[2]+(b[2]-a[2])*t
        return bez(a[0], c, b[0], t), bez(ta, tc, tb, t), a[2]+(b[2]-a[2])*t
    RANGE = (0, 151); RESTS = {0: 0, 1: 71, 2: 119}
    if MBCROP:
        RANGE = (72, 151); RESTS = {2: 119}
        # crop centres of the phone clip (same keys as assemble2.py), as a fraction of the desktop frame width
        KEYS = [(0, .655), (10, .60), (14, .80), (20, .82), (26, .78), (30, .74), (40, .70), (52, .66), (71, .63), (82, .64), (92, .66),
                (108, .64), (119, .64), (138, .58), (151, .50)]
        def cxk(f):
            for (a, va), (b, vb) in zip(KEYS, KEYS[1:]):
                if a <= f <= b: return va + (vb-va)*ease((f-a)/(b-a))
            return .5
        # rest 2 on a phone: pull back and centre on the laptop so the whole screen and the store phone fit the portrait frame
        bpy.context.view_layer.update()
        lap = [o.matrix_world @ Vector(c) for nm in ('lap_base', 'lap_lid') for c in bpy.data.objects[nm].bound_box]
        lc = sum(lap, Vector((0, 0, 0)))/len(lap)
        R2T = lc + Vector((0.3, 0, -0.75))
        back = (P2[0]-P2[1]).normalized()
        R2 = (R2T + back*11.6 + Vector((0, 0, 0.6)), R2T, 32)
        dkpose = pose
        def wB(f):
            if f <= 71: return 0.0
            if f <= 119: return ease(min(1, (f-71)/40))
            return 1 - ease(min(1, (f-119)/24))
        def pose(f):
            loc, tgt, lens = dkpose(f); w = wB(f)
            return loc.lerp(R2[0], w), tgt.lerp(R2[1], w), lens + (R2[2]-lens)*w
        def shiftx(f): return (cxk(f)-0.5)*(1280/720)*(1-wB(f))

# ---------------- LAND scene: mountains with the Forge mark on the ridge ----------------
else:
    import s_land_lib as L
    MARK = L.build()
    from bpy_extras.object_utils import world_to_camera_view as w2c
    if MB:
        P3 = (Vector((1.5, -16, 6.5)), Vector((3.5, 40, 3.5)), 24)
        P4 = (Vector((2.2, -6, 5.2)), Vector((3.2, 40, 3.0)), 26)
        PS = (Vector((1.0, -12, 14.0)), Vector((4, 60, 10.0)), 22)
    else:
        P3 = (Vector((-2, -14, 3.0)), Vector((10, 100, 9)), 30)
        P4 = (Vector((-6.0, -12, 3.2)), Vector((4.5, 30, 6.0)), 34)
        PS = (Vector((-1, -8, 12.0)), Vector((10, 100, 16)), 26)
    # E: a real push. P4 is solved so the mark ends where the page's arc drop-line lands
    # (desktop: centre 67% across, 58% down, 16% of frame height; phone: 62% / 70%, 11%).
    bpy.context.view_layer.update()
    corners = [o.matrix_world @ Vector(c) for o in MARK for c in o.bound_box]
    mc = sum(corners, Vector((0, 0, 0)))/len(corners)
    GOAL0 = (0.62, 1-0.66, 0.11) if MB else (0.671, 1-0.60, 0.16)
    def proj(loc, tgt, lens):
        cam.location = loc; point_at(cam, tgt); cd.lens = lens; bpy.context.view_layer.update()
        ps = [w2c(sc, cam, c) for c in corners]
        ys = [q.y for q in ps]; xs = [q.x for q in ps]
        return (min(xs)+max(xs))/2, (min(ys)+max(ys))/2, max(ys)-min(ys)
    def solve_p4():
        d0 = P3[0]-mc; d0.z = 0; L0 = d0.length; d0.normalize()
        yaw = math.radians(6); d = Vector((d0.x*math.cos(yaw)-d0.y*math.sin(yaw), d0.x*math.sin(yaw)+d0.y*math.cos(yaw), 0))
        lens = P3[2]; dist = L0
        h3 = proj(P3[0], P3[1], P3[2])[2]; GOAL = (GOAL0[0], GOAL0[1], h3*(1.45 if MB else 1.6))
        if os.environ.get('FOOTGOAL'): GOAL = tuple(float(v) for v in os.environ['FOOTGOAL'].split(','))
        for _ in range(40):
            loc = mc + d*dist + Vector((0, 0, math.tan(math.radians(4+ (6 if MB else 2)))*dist + 1.2))
            tgt = mc.copy()
            for _ in range(8):
                cx, cy, h = proj(loc, tgt, lens)
                fwd = (tgt-loc).normalized(); right = fwd.cross(Vector((0, 0, 1))).normalized(); up = right.cross(fwd)
                e = 0.02*(tgt-loc).length
                ax, ay, _ = proj(loc, tgt+right*e, lens); bx, by, _ = proj(loc, tgt+up*e, lens)
                J = [[(ax-cx)/e, (bx-cx)/e], [(ay-cy)/e, (by-cy)/e]]
                det = J[0][0]*J[1][1]-J[0][1]*J[1][0]
                ex, ey = GOAL[0]-cx, GOAL[1]-cy
                da = (J[1][1]*ex - J[0][1]*ey)/det; db = (-J[1][0]*ex + J[0][0]*ey)/det
                tgt = tgt + right*da + up*db
            cx, cy, h = proj(loc, tgt, lens)
            dist *= (h/GOAL[2])**0.8
        print('P4 solved h3', round(h3,3), tuple(round(v, 2) for v in loc), tuple(round(v, 2) for v in tgt), 'ndc', round(cx, 3), round(cy, 3), round(h, 3))
        return (loc, tgt, lens)
    def pose(f):
        if f <= 179: t = ease(max(0, (f-151)/28)); a, b = PS, P3
        else: t = ease((f-179)/60); a, b = P3, P4
        return a[0].lerp(b[0], t), a[1].lerp(b[1], t), a[2]+(b[2]-a[2])*t
    RANGE = (151, 239); RESTS = {3: 179, 4: 239}

cam = camera((0, -10, 2), (0, 0, 1), lens=46)
cd = cam.data
if MB: cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36 * 16/9 * 0.5625 * 1.0  # 36mm tall frame equivalent
if MBCROP: cd.sensor_height = 36*9/16  # same vertical field as the desktop camera
W, H = (540, 960) if MB else (1280, 720)
sc.render.resolution_x, sc.render.resolution_y = W, H
if SCENE != 'dark': P4 = solve_p4()
HERO_L = {n: bpy.data.objects[n].data.energy for n in ('rim_r', 'rim_l', 'key', 'lime', 'strip', 'top')} if SCENE == 'dark' else {}
HK = float(os.environ.get('HEROK', '-1'))
def set_frame(f):
    loc, tgt, lens = pose(f); cam.location = loc; point_at(cam, tgt); cd.lens = lens
    if MBCROP: cd.shift_x = shiftx(f)
    if HERO_L:
        k = HK if HK >= 0 else 1.0
        for n, e in HERO_L.items(): bpy.data.objects[n].data.energy = e*k

sc.cycles.max_bounces = 4; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 2; sc.cycles.adaptive_threshold = 0.05
W, H = (540, 960) if MB else (1280, 720)
if MODE == 'test':
    for f in ([int(x) for x in os.environ['TESTF'].split(',')] if os.environ.get('TESTF') else [0, 40, 71, 95, 119, 140, 151] if SCENE == 'dark' else [151, 165, 179, 210, 239]):
        set_frame(f); render(f'{OUTDIR}/test_{f:03d}.png', W, H, samples=6, pct=50)
elif MODE == 'frames':
    a, b = RNG if RNG else RANGE
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 94
    for f in range(a, b+1):
        p = f'{OUTDIR}/f{f:03d}.jpg'
        if os.path.exists(p): continue
        set_frame(f); render(p, W, H, samples=8)
elif MODE == 'foot':  # closing-section background: the mark placed by FOOTGOAL (x, y from bottom, height)
    set_frame(239); render(f'/home/claude/forge/seq/real/foot{"-ph" if MB else ""}.png', 1080 if MB else 2560, 1920 if MB else 1440, samples=64)
else:  # rest stills
    for k, f in RESTS.items():
        if os.path.exists(f'/home/claude/forge/seq/real/rest{k}{"-ph" if MB else ""}.png'): continue
        set_frame(f)
        render(f'/home/claude/forge/seq/real/rest{k}{"-ph" if MB else ""}.png', 1080 if MB else 2560, 1920 if MB else 1440, samples=64)
