import sys, math; sys.path.insert(0, '/home/claude/forge/r3d')
import bpy
from bl import *
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
mode = args[0] if args else 'test'   # test | dk | ph | dktest
TEST = mode.endswith('test')
if mode in ('dktest', 'dk2'): mode = 'dk'
sc = reset()
world((0.004, 0.004, 0.006, 1), 1.0, top=(0.02, 0.022, 0.03, 1))

LX = (1.75 if mode == 'dk' else 1.55) if mode != 'ph' else 0.0
body, tri = logo_mesh('forge', depth=0.32, scale=0.0016, bevel=0.014)
for o in (body, tri):
    o.rotation_euler = (math.radians(90), 0, math.radians(-26)); o.location = (LX, 0, 1.25)
body.data.materials.append(mat_principled('ink', base=srgb('#1b2140'), rough=0.26, metal=0.6, coat=1.0))
tri.data.materials.append(mat_principled('blue', base=BLUE, rough=0.18, metal=0.2, coat=1.0, emit=BLUE, emit_str=1.6))
for o in (body, tri):
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_smooth(); o.select_set(False)

# dark glossy floor far below to catch reflections
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -0.6))
fl = bpy.context.active_object; fl.data.materials.append(mat_principled('floor', base=(0.006, 0.006, 0.008, 1), rough=0.18, spec=0.6))

T = TEX
cards_dk = [
    (f'{T}/c_chart.png', 0.85, (LX-2.25, 1.0, 1.0), (90, 0, 22)),
    (f'{T}/c_ad.png', 0.95, (LX-3.9, 3.4, 1.25), (92, 0, 26)),
    (f'{T}/c_book.png', 0.48, (LX-1.0, 2.8, 3.15), (86, 0, 18)),
]
cards = [  # path, height, loc, rot(deg)
    (f'{T}/c_chart.png', 0.95, (LX-1.85, -0.9, 2.05), (82, 0, 16)),
    (f'{T}/c_book.png', 0.58, (LX+1.75, -1.2, 2.25), (88, 0, -22)),
    (f'{T}/c_chat.png', 0.85, (LX+2.05, 0.6, 0.85), (92, 0, -30)),
    (f'{T}/c_ad.png', 1.05, (LX-2.6, 1.6, 1.15), (92, 0, 26)),
    (f'{T}/c_search.png', 0.6, (LX+1.3, -2.4, 0.35), (98, 0, -14)),
    (f'{T}/c_site.png', 0.95, (LX+0.6, 1.9, 2.75), (86, 0, -8)),
    (f'{T}/c_book.png', 0.5, (LX-3.2, 2.2, 2.6), (84, 0, 30)),
    (f'{T}/c_chart.png', 0.7, (LX+3.1, 1.8, 1.9), (90, 0, -34)),
    (f'{T}/c_chat.png', 0.62, (LX+2.9, -4.6, 2.55), (86, 0, -16)),
    (f'{T}/c_book.png', 0.45, (LX+2.3, -4.0, 1.35), (90, 0, -18)),
]
if mode == 'dk':
    keep = [c for c in cards if '/c_chart.png' not in c[0] and '/c_ad.png' not in c[0] or c[2][0] > LX]
    keep = [c for c in keep if not (c[0].endswith('c_book.png') and c[2][0] < LX-3)]
    cards = keep + cards_dk
for i, (p, h, loc, rot) in enumerate(cards):
    plane_img(f'card{i}', p, h, loc, rot, emit=0.55)

# lights
area('rim_r', (LX+2.6, 3.2, 3.2), (0, 0, 0), 2.5, 900, (0.92, 0.95, 1.0)); point_at(bpy.data.objects['rim_r'], (LX, 0, 1.3))
area('rim_l', (LX-3.2, 2.6, 2.0), (0, 0, 0), 2.0, 700, (0.35, 0.45, 1.0)); point_at(bpy.data.objects['rim_l'], (LX, 0, 1.3))
area('key', (LX-1.5, -5.5, 4.5), (0, 0, 0), 4.0, 260, (1, 0.97, 0.94)); point_at(bpy.data.objects['key'], (LX, 0, 1.3))
area('lime', (LX+1.2, -1.8, -0.2), (0, 0, 0), 0.6, 60, (0.78, 1.0, 0.18)); point_at(bpy.data.objects['lime'], (LX, 0, 1.0))
area('strip', (LX-4.5, -4.0, 2.2), (0, 0, 0), 7.0, 900, (0.85, 0.9, 1.0), size_y=0.7); point_at(bpy.data.objects['strip'], (LX, 0, 1.25))
area('top', (LX, 0.5, 6), (0, 0, 0), 3, 250, (0.9, 0.93, 1)); point_at(bpy.data.objects['top'], (LX, 0, 1))

if mode == 'ph':
    camera((0.0, -10.5, 1.9), (0.0, 0, 1.55), lens=42, fstop=2.2)
    W, H = 1080, 1920
else:
    camera((0.2, -9.6, 1.75), (0.55, 0, 1.45), lens=46, fstop=2.4, focus=9.6)
    W, H = 2560, 1440
compositor_glare(0.3, 1.0)
if TEST:
    render('/home/claude/forge/r3d/out/hero_test.png', 2560, 1440, samples=12, pct=30)
else:
    render(f'/home/claude/forge/r3d/out/hero_{mode}.png', W, H, samples=96)
