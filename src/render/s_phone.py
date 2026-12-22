import sys, math; sys.path.insert(0, '/home/claude/forge/r3d')
import bpy, bmesh
from bl import *
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
mode = args[0] if args else 'single'
name = args[1] if len(args) > 1 else 'ph_fees'
test = 'test' in args
OUT = '/home/claude/forge/r3d/out'
sc = reset()

def rounded_slab(nm, w, h, d, r, mat):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = nm
    o.scale = (w, h, d); bpy.ops.object.transform_apply(scale=True)
    bm = bmesh.new(); bm.from_mesh(o.data)
    edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized().z) > 0.99]
    bmesh.ops.bevel(bm, geom=edges, offset=r, segments=14, affect='EDGES', profile=0.5)
    bm.to_mesh(o.data); bm.free()
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = d*0.35; bv.segments = 6; bv.limit_method = 'ANGLE'
    o.data.materials.append(mat); bpy.ops.object.shade_smooth()
    return o

def screen_plane(nm, path, w, h, r, emit=1.0, seg=14):
    """True rounded-rectangle screen: one convex n-gon with UVs from position."""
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
    o.data.materials.append(m)
    return o

def phone(path, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, frame_col='#2b2d33'):
    W, H, D = 0.78, 1.69, 0.085
    body = rounded_slab('body', W+0.06, H+0.06, D, 0.13, mat_principled('ti', base=srgb(frame_col), rough=0.32, metal=0.9))
    scr_bg = rounded_slab('bezel', W+0.035, H+0.035, D+0.004, 0.115, mat_principled('blk', base=(0.002, 0.002, 0.002, 1), rough=0.05, coat=1.0))
    scr = screen_plane('screen', path, W, H, 0.1, emit=1.0)
    scr.location = (0, 0, D/2+0.004)
    # side buttons
    for y, l in [(0.42, 0.18), (0.18, 0.12)]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(-(W+0.06)/2-0.006, y, 0)); bt = bpy.context.active_object
        bt.scale = (0.012, l, 0.03); bt.data.materials.append(body.data.materials[0]); bt.parent = body
    root = bpy.data.objects.new('phone', None); link(root)
    for o in (body, scr_bg, scr): o.parent = root
    root.location = loc; root.rotation_euler = [math.radians(a) for a in rot]; root.scale = (scale,)*3
    return root

def studio_lights(dark=False):
    k = 1.0 if not dark else 0.8
    area('key', (-2.5, 3.0, 3.5), (0, 0, 0), 3.0, 260*k, (1, 0.98, 0.95)); point_at(bpy.data.objects['key'], (0, 0, 0))
    area('fill', (3.0, 2.0, 1.0), (0, 0, 0), 4.0, 120*k, (0.9, 0.93, 1)); point_at(bpy.data.objects['fill'], (0, 0, 0))
    area('rim', (1.5, -3.0, 2.5), (0, 0, 0), 2.0, 300*k, (1, 1, 1)); point_at(bpy.data.objects['rim'], (0, 0, 0))

T = TEX
if mode in ('single', 'claim'):
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
else:
    sc.view_settings.look = 'AgX - Base Contrast' if False else sc.view_settings.look
if mode == 'single':
    sc.render.film_transparent = True
    world((0.8, 0.8, 0.82, 1), 0.6)
    phone(f'{T}/{name}.png', rot=(90, 0, 0))   # stands up, screen faces -Y
    for o in bpy.data.objects:
        pass
    area('key', (-2.2, -3.0, 2.5), (0, 0, 0), 3.0, 220, (1, 0.98, 0.95)); point_at(bpy.data.objects['key'], (0, 0, 0))
    area('fill', (2.6, -2.0, 0.5), (0, 0, 0), 4.0, 90, (0.9, 0.93, 1)); point_at(bpy.data.objects['fill'], (0, 0, 0))
    area('rim', (1.8, 2.0, 2.0), (0, 0, 0), 2.0, 260, (1, 1, 1)); point_at(bpy.data.objects['rim'], (0, 0, 0))
    camera((0.55, -6.2, 0.35), (0, 0, 0), lens=85)
    out, W, H, S = f'{OUT}/{name}.png', 1000, 2000, 48
elif mode == 'claim':
    sc.render.film_transparent = True
    world((0.8, 0.8, 0.82, 1), 0.7)
    phone(f'{T}/ph_fees.png', loc=(0, 0, 0), rot=(90, 0, -8))
    plane_img('chart', f'{T}/c_chart.png', 0.62, (-0.05, -0.55, 0.38), (90, 0, -4), emit=0.6, frost=False)
    area('key', (-2.2, -3.0, 2.5), (0, 0, 0), 3.0, 240, (1, 0.98, 0.95)); point_at(bpy.data.objects['key'], (0, 0, 0))
    area('fill', (2.6, -2.0, 0.5), (0, 0, 0), 4.0, 100, (0.9, 0.93, 1)); point_at(bpy.data.objects['fill'], (0, 0, 0))
    area('rim', (1.8, 2.0, 2.0), (0, 0, 0), 2.0, 260, (1, 1, 1)); point_at(bpy.data.objects['rim'], (0, 0, 0))
    camera((0.3, -6.0, 0.25), (0, 0, 0.05), lens=70)
    out, W, H, S = f'{OUT}/claim.png', 2400, 3086, 40
elif mode in ('step1', 'step2', 'step2ph'):
    world((0.004, 0.004, 0.006, 1), 1.0, top=(0.018, 0.02, 0.028, 1))
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -1.6))
    bpy.context.active_object.data.materials.append(mat_principled('floor', base=(0.006, 0.006, 0.008, 1), rough=0.2))
    ph_mode = mode == 'step2ph'
    if ph_mode: mode = 'step2'
    if mode == 'step1':
        phone(f'{T}/ph_forge.png', loc=(1.1, 0, 0.1), rot=(80, 8, -22), scale=1.05)
        cards = [(f'{T}/c_book.png', 0.42, (2.35, -0.7, 0.95), (86, 0, -26)), (f'{T}/c_chat.png', 0.55, (-0.1, -0.9, 0.7), (90, 0, 18)),
                 (f'{T}/c_search.png', 0.42, (2.45, 0.4, -0.55), (92, 0, -30)), (f'{T}/c_chart.png', 0.5, (0.15, 0.9, -0.5), (94, 0, 14)),
                 (f'{T}/c_ad.png', 0.62, (2.9, 1.6, 0.6), (90, 0, -36))]
        tgt = (1.0, 0, 0.1)
    else:
        # laptop
        base = rounded_slab('lap_base', 2.4, 1.6, 0.07, 0.08, mat_principled('alu', base=srgb('#8a8f99'), rough=0.3, metal=1.0))
        base.location = (1.1, 0.1, -0.75)
        lid = rounded_slab('lap_lid', 2.4, 1.56, 0.05, 0.08, mat_principled('alu2', base=srgb('#8a8f99'), rough=0.3, metal=1.0))
        scr = screen_plane('lap_scr', f'{T}/c_site.png', 2.28, 1.46, 0.05, emit=0.85); scr.parent = lid; scr.location = (0, 0, -0.03); scr.rotation_euler = (math.radians(180), 0, 0)
        lid.location = (1.1, 0.9, 0.0); lid.rotation_euler = (math.radians(-100), 0, 0)
        piv = bpy.data.objects.new('lap', None); link(piv)
        for o in (base, lid): o.parent = piv
        piv.rotation_euler = (0, 0, math.radians(-16)); piv.location = (0.1, 0, 0)
        phone(f'{T}/ph_store.png', loc=(2.55, -0.9, -0.2), rot=(84, 0, -28), scale=0.62)
        cards = [(f'{T}/c_chart.png', 0.48, (-0.35, -0.7, 0.9), (88, 0, 22)), (f'{T}/c_book.png', 0.36, (2.9, 0.6, 0.95), (88, 0, -30)),
                 (f'{T}/c_chat.png', 0.45, (-0.4, 0.9, -0.2), (90, 0, 20))]
        tgt = (1.1, 0, 0.0)
    for i, (p, h, loc, rot) in enumerate(cards):
        plane_img(f'card{i}', p, h, loc, rot, emit=0.55)
    area('rim_r', (3.5, 3.0, 2.5), (0, 0, 0), 2.5, 500, (0.92, 0.95, 1.0)); point_at(bpy.data.objects['rim_r'], tgt)
    area('rim_l', (-2.5, 2.6, 1.5), (0, 0, 0), 2.0, 380, (0.35, 0.45, 1.0)); point_at(bpy.data.objects['rim_l'], tgt)
    area('key', (-1.0, -4.5, 3.5), (0, 0, 0), 4.0, 200, (1, 0.97, 0.94)); point_at(bpy.data.objects['key'], tgt)
    area('strip', (-4.5, -1.0, 2.5), (0, 0, 0), 6.0, 300, (0.85, 0.9, 1.0), size_y=0.6); point_at(bpy.data.objects['strip'], tgt)
    if ph_mode:
        camera((1.75, -6.4, 0.75), (1.55, 0, 0.05), lens=30, fstop=2.4, focus=6.4)
        out, W, H, S = f'{OUT}/step2ph.png', 1080, 1920, 72
    else:
        camera((0.0, -7.0, 0.9), (0.55, 0, 0.1), lens=46, fstop=2.0, focus=7.1)
        out, W, H, S = f'{OUT}/{mode}.png', 2560, 1440, 80
compositor_glare(0.25, 1.0)
if test:
    render(out.replace('.png', '_test.png'), W, H, samples=10, pct=30)
else:
    render(out, W, H, samples=S)
