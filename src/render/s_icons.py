import sys, math; sys.path.insert(0, '/home/claude/forge/r3d')
import bpy, bmesh
from bl import *
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
kind = args[0] if args else 'gym'; test = 'test' in args
sc = reset()
BG = {'gym': '#e8f5c8', 'cafe': '#f6ead8', 'recycle': '#d9efe0', 'studio': '#e4e0f7', 'store': '#d9e6ff'}[kind]
world(srgb(BG), 0.45)

def clay(hexc, rough=0.45, coat=0.4, metal=0.0):
    return mat_principled('m'+hexc, base=srgb(hexc), rough=rough, coat=coat, metal=metal)

# sweep backdrop
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); fl = bpy.context.active_object
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=10); bpy.ops.object.mode_set(mode='OBJECT')
for v in fl.data.vertices:
    if v.co.y > 2: v.co.z = (v.co.y-2)**1.5*0.35
fl.data.materials.append(mat_principled('bg', base=srgb(BG), rough=0.9))
sm = fl.modifiers.new('s', 'SUBSURF'); sm.levels = 2; bpy.ops.object.shade_smooth()

def cyl(r, d, loc, rot=(0, 0, 0), mat=None, verts=64, bevel=0.02):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=verts, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.active_object
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'
    if mat: o.data.materials.append(mat)
    bpy.ops.object.shade_smooth(); return o
def box(s, loc, rot=(0, 0, 0), mat=None, bevel=0.06):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=[math.radians(a) for a in rot]); o = bpy.context.active_object
    o.scale = s; bpy.ops.object.transform_apply(scale=True)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 6
    if mat: o.data.materials.append(mat)
    bpy.ops.object.shade_smooth(); return o
def torus(R, r, loc, rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=[math.radians(a) for a in rot], major_segments=64, minor_segments=24)
    o = bpy.context.active_object
    if mat: o.data.materials.append(mat)
    bpy.ops.object.shade_smooth(); return o

INKM = clay('#151a35', 0.35, 0.8); LIMEM = clay('#c6ff2e', 0.4, 0.5); BLUEM = clay('#1238ff', 0.35, 0.7); WHITEM = clay('#efe9df', 0.45, 0.3)
if kind == 'gym':
    cyl(0.07, 2.4, (0, 0, 0.62), (0, 90, 20), clay('#b9bec8', 0.25, 0, 1.0), bevel=0)
    for sx in (-1, 1):
        for k, (r, w) in enumerate([(0.62, 0.16), (0.5, 0.14)]):
            x = sx*(0.62+k*0.17)
            cyl(r, w, (x*math.cos(math.radians(20)), x*math.sin(math.radians(20)), 0.62), (0, 90, 20), INKM if k == 0 else LIMEM, bevel=0.03)
elif kind == 'cafe':
    cyl(0.95, 0.08, (0, 0, 0.04), mat=WHITEM, bevel=0.03)
    cup = cyl(0.52, 0.9, (0, 0, 0.53), mat=WHITEM, bevel=0.06)
    cyl(0.47, 0.02, (0, 0, 0.96), mat=clay('#4a2a17', 0.2, 1.0), bevel=0)
    torus(0.24, 0.06, (0.58, 0, 0.55), (90, 0, 0), WHITEM)
    cyl(0.53, 0.18, (0, 0, 0.5), mat=clay('#1238ff', 0.4, 0.5), bevel=0.02)
elif kind == 'recycle':
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=0.5, radius2=0.62, depth=1.3, location=(0, 0, 0.65)); b = bpy.context.active_object
    b.data.materials.append(clay('#1f9d55', 0.4, 0.5)); bv = b.modifiers.new('b', 'BEVEL'); bv.width = 0.04; bv.segments = 4; bpy.ops.object.shade_smooth()
    cyl(0.68, 0.12, (0, 0, 1.36), mat=clay('#167a42', 0.4, 0.5), bevel=0.04)
    box((0.3, 0.12, 0.08), (0, 0, 1.46), mat=clay('#167a42'), bevel=0.03)
    # recycle-ish arrows ring
    torus(0.38, 0.045, (0, -0.56, 0.68), (80, 0, 0), WHITEM)
    bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.12, depth=0.06, location=(0.36, -0.6, 0.86), rotation=(math.radians(80), 0, math.radians(30))); bpy.context.active_object.data.materials.append(WHITEM)
elif kind == 'studio':
    box((1.5, 0.75, 1.0), (0, 0, 0.6), mat=INKM, bevel=0.12)
    cyl(0.38, 0.5, (0.1, -0.55, 0.6), (90, 0, 0), clay('#20253f', 0.3, 0.8), bevel=0.03)
    cyl(0.28, 0.06, (0.1, -0.81, 0.6), (90, 0, 0), clay('#0a0c18', 0.05, 1.0), bevel=0.01)
    cyl(0.18, 0.02, (0.1, -0.84, 0.6), (90, 0, 0), BLUEM, bevel=0)
    box((0.3, 0.2, 0.14), (-0.5, 0, 1.15), mat=INKM, bevel=0.05)
    cyl(0.1, 0.08, (0.55, -0.1, 1.13), mat=LIMEM, bevel=0.02)
else:  # store
    box((1.1, 0.5, 1.25), (0, 0, 0.63), mat=BLUEM, bevel=0.03)
    torus(0.26, 0.035, (0, 0, 1.25), (90, 0, 0), INKM)
    box((0.5, 0.02, 0.5), (0, -0.26, 0.62), mat=LIMEM, bevel=0.01)

piv = bpy.data.objects.new('piv', None); link(piv)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o != fl:
        o.parent = piv
piv.rotation_euler.z = math.radians(-25)
area('key', (-3, -3, 4), (0, 0, 0), 4, 260, (1, 0.98, 0.95)); point_at(bpy.data.objects['key'], (0, 0, 0.6))
area('fill', (3.5, -2, 2), (0, 0, 0), 4, 90, (0.95, 0.97, 1)); point_at(bpy.data.objects['fill'], (0, 0, 0.6))
area('rim', (1, 3, 3), (0, 0, 0), 3, 160, (1, 1, 1)); point_at(bpy.data.objects['rim'], (0, 0, 0.6))
camera((0, -6.2, 3.0), (0, 0, 0.66), lens=80)
render(f'/home/claude/forge/r3d/out/ind_{kind}{"_test" if test else ""}.png', 688, 560, samples=10 if test else 64, pct=100)
