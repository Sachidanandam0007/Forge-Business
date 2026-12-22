"""Small Blender helper library for the Forge renders (bpy 5.0, Cycles CPU)."""
import bpy, bmesh, math, os
from mathutils import Vector, Euler
TEX = '/home/claude/forge/r3d/tex'
INK = (0.0033, 0.0048, 0.025, 1)  # linear of #0a0f2c
BLUE = (0.006, 0.039, 1.0, 1)     # linear of #1238ff
LIME = (0.565, 1.0, 0.027, 1)     # linear of #c6ff2e

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((v/12.92 if v <= 0.04045 else ((v+0.055)/1.055)**2.4) for v in c) + (1,)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.max_bounces = 8; sc.cycles.glossy_bounces = 4; sc.cycles.transmission_bounces = 6
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.cycles.blur_glossy = 1.0
    try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        try: sc.view_settings.view_transform = 'Filmic'
        except Exception: pass
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '8'
    sc.render.film_transparent = False
    sc.world = bpy.data.worlds.new('W'); sc.world.use_nodes = True
    return sc

def world(color=(0.01, 0.01, 0.012, 1), strength=1.0, top=None, lo=0.45, hi=0.75):
    w = bpy.context.scene.world; nt = w.node_tree; n = nt.nodes; l = nt.links
    bg = n['Background']
    if top:
        tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); ramp = n.new('ShaderNodeValToRGB')
        l.new(tc.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Z'], ramp.inputs[0])
        ramp.color_ramp.elements[0].color = color; ramp.color_ramp.elements[1].color = top
        ramp.color_ramp.elements[0].position = lo; ramp.color_ramp.elements[1].position = hi
        l.new(ramp.outputs[0], bg.inputs[0])
    else:
        bg.inputs[0].default_value = color
    bg.inputs[1].default_value = strength

def mat_principled(name, base=(0.8, 0.8, 0.8, 1), rough=0.4, metal=0.0, emit=None, emit_str=0.0, coat=0.0, trans=0.0, ior=1.45, alpha=1.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = base; b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['IOR'].default_value = ior
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['Alpha'].default_value = alpha
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = emit; b.inputs['Emission Strength'].default_value = emit_str
    return m

def mat_image(name, path, emit=0.6, rough=0.35, coat=0.6, base_mult=1.0, screen=False):
    """Screen-like material: image drives color + emission, alpha cut-out for rounded corners."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links
    b = n['Principled BSDF']
    img = bpy.data.images.load(path); img.colorspace_settings.name = 'sRGB'
    t = n.new('ShaderNodeTexImage'); t.image = img; t.interpolation = 'Cubic'
    if screen: b.inputs['Base Color'].default_value = (0.0, 0.0, 0.0, 1)
    else: l.new(t.outputs['Color'], b.inputs['Base Color'])
    l.new(t.outputs['Color'], b.inputs['Emission Color'])
    l.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Emission Strength'].default_value = emit
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.05
    try: m.blend_method = 'HASHED'
    except Exception: pass
    return m, img.size[:]

def link(o):
    bpy.context.scene.collection.objects.link(o); return o

def plane_img(name, path, height, loc, rot, emit=0.6, frost=True, back_col=None):
    m, (w, h) = mat_image(name+'_m', path, emit)
    asp = w/h; W, H = height*asp, height
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new(v) for v in [(-W/2, -H/2, 0), (W/2, -H/2, 0), (W/2, H/2, 0), (-W/2, H/2, 0)]]
    f = bm.faces.new(vs); uv = bm.loops.layers.uv.new()
    for lp, co in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]): lp[uv].uv = co
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.data.materials.append(m)
    o.location = loc; o.rotation_euler = Euler([math.radians(a) for a in rot])
    if frost:  # thin frosted glass slab behind, slightly bigger, gives the "glass card" edge
        bpy.ops.mesh.primitive_cube_add(size=1)
        g = bpy.context.active_object; g.name = name+'_glass'
        g.scale = (W*1.0, H*1.0, 0.012)
        bev = g.modifiers.new('b', 'BEVEL'); bev.width = min(W, H)*0.06; bev.segments = 6; bev.limit_method = 'NONE'
        gm = mat_principled(name+'_gm', base=back_col or (0.9, 0.92, 1, 1), rough=0.25, trans=1.0, ior=1.45, coat=0.0)
        g.data.materials.append(gm)
        g.parent = o; g.location = (0, 0, -0.012)
        bpy.ops.object.shade_smooth()
    return o

def logo_mesh(name, depth=0.3, scale=0.002, bevel=0.012):
    """Extrude the Forge logo polygons (svg viewBox 1230x1045). Returns (body, triangle)."""
    body = [[(376, 8), (648, 8), (279, 1037), (6, 1037)], [(538, 466), (918, 466), (852, 649), (472, 649)]]
    tri = [[(724, 5), (1222, 5), (973, 520)]]
    def make(nm, polys):
        me = bpy.data.meshes.new(nm); bm = bmesh.new()
        for poly in polys:
            vs = [bm.verts.new(((x-615)*scale, (522-y)*scale, 0)) for x, y in poly]
            f = bm.faces.new(vs)
            r = bmesh.ops.extrude_face_region(bm, geom=[f])
            for v in r['geom']:
                if isinstance(v, bmesh.types.BMVert): v.co.z += depth
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        o = link(bpy.data.objects.new(nm, me))
        bv = o.modifiers.new('bev', 'BEVEL'); bv.width = bevel; bv.segments = 5; bv.limit_method = 'ANGLE'; bv.harden_normals = True
        return o
    return make(name+'_body', body), make(name+'_tri', tri)

def area(name, loc, rot, size, energy, color=(1, 1, 1), shape='RECTANGLE', size_y=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color; l.shape = shape; l.size = size
    if size_y: l.size_y = size_y
    o = link(bpy.data.objects.new(name, l)); o.location = loc; o.rotation_euler = Euler([math.radians(a) for a in rot]); return o

def point_at(o, target):
    d = Vector(target) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

def camera(loc, target, lens=50, fstop=None, focus=None, sx=36):
    c = bpy.data.cameras.new('cam'); c.lens = lens; c.sensor_width = sx
    o = link(bpy.data.objects.new('cam', c)); o.location = loc; point_at(o, target)
    if fstop:
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop
        c.dof.focus_distance = focus if focus else (Vector(target)-Vector(loc)).length
    bpy.context.scene.camera = o; return o

def compositor_glare(strength=0.35, threshold=0.9, size=8):
    sc = bpy.context.scene
    try:
        sc.use_nodes = True
        nt = sc.node_tree
    except Exception:
        nt = None
    if nt is None:
        try:
            nt = bpy.data.node_groups.new('comp', 'CompositorNodeTree'); sc.compositing_node_group = nt
            gi = nt.nodes.new('NodeGroupInput'); go = nt.nodes.new('NodeGroupOutput')
            nt.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
            rl = nt.nodes.new('CompositorNodeRLayers'); gl = nt.nodes.new('CompositorNodeGlare')
            try: gl.inputs['Type'].default_value = 'Fog Glow'
            except Exception: pass
            for k, v in [('Strength', strength), ('Threshold', threshold), ('Size', 0.5)]:
                try: gl.inputs[k].default_value = v
                except Exception: pass
            nt.links.new(rl.outputs['Image'], gl.inputs['Image']); nt.links.new(gl.outputs['Image'], go.inputs[0])
            return True
        except Exception as e:
            print('glare skipped', e); return False
    return False

def render(path, w, h, samples=128, pct=100):
    sc = bpy.context.scene
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = pct
    sc.cycles.samples = samples
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('wrote', path, flush=True)
