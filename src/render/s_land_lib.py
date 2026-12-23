import sys, math, random; sys.path.insert(0, "/home/claude/forge/r3d")
import bpy
from bl import *

def build():
    SKY_LO = srgb('#e8d3bd'); SKY_HI = srgb('#5f708a')
    world(SKY_LO, 1.1, top=SKY_HI, lo=0.0, hi=0.3)

    def fogmat(name, low, high, fog=srgb('#cdd1d8'), near=8, far=70, rough=0.85, bump=0.15, snow=False):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links
        b = n['Principled BSDF']; out = n['Material Output']
        tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sep.inputs[0])
        noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 0.06; noise.inputs['Detail'].default_value = 3
        l.new(tc.outputs['Object'], noise.inputs['Vector'])
        mapr = n.new('ShaderNodeMapRange'); mapr.inputs['From Min'].default_value = 0.15; mapr.inputs['From Max'].default_value = 1.25
        add = n.new('ShaderNodeMath'); add.operation = 'ADD'; l.new(sep.outputs['Z'], add.inputs[0]); nm = n.new('ShaderNodeMath'); nm.operation = 'MULTIPLY'; nm.inputs[1].default_value = 0.35; l.new(noise.outputs['Fac'], nm.inputs[0]); l.new(nm.outputs[0], add.inputs[1])
        l.new(add.outputs[0], mapr.inputs['Value'])
        ramp = n.new('ShaderNodeValToRGB'); l.new(mapr.outputs[0], ramp.inputs[0])
        ramp.color_ramp.elements[0].color = low; ramp.color_ramp.elements[1].color = high
        ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[1].position = 0.7
        if snow:
            e = ramp.color_ramp.elements.new(0.86); e.color = srgb('#f2f4f7')
        l.new(ramp.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
        bmp = n.new('ShaderNodeBump'); bmp.inputs['Strength'].default_value = bump
        n2 = n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 0.6; n2.inputs['Detail'].default_value = 2
        l.new(tc.outputs['Object'], n2.inputs['Vector']); l.new(n2.outputs['Fac'], bmp.inputs['Height']); l.new(bmp.outputs['Normal'], b.inputs['Normal'])
        # distance fog: mix shader to emission of fog colour by camera depth
        cam = n.new('ShaderNodeCameraData'); fr = n.new('ShaderNodeMapRange')
        fr.inputs['From Min'].default_value = near; fr.inputs['From Max'].default_value = far
        l.new(cam.outputs['View Z Depth'], fr.inputs['Value'])
        pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 0.9; l.new(fr.outputs[0], pw.inputs[0])
        em = n.new('ShaderNodeEmission'); em.inputs['Color'].default_value = fog; em.inputs['Strength'].default_value = 1.05
        mix = n.new('ShaderNodeMixShader'); l.new(pw.outputs[0], mix.inputs[0]); l.new(b.outputs[0], mix.inputs[1]); l.new(em.outputs[0], mix.inputs[2])
        l.new(mix.outputs[0], out.inputs['Surface'])
        return m

    import numpy as np
    def vnoise(nx, ny, cells, rng):
        g = rng.random((cells+3, cells+3))
        xs = np.linspace(0, cells, nx); ys = np.linspace(0, cells, ny)
        xi = xs.astype(int); yi = ys.astype(int); xf = xs-xi; yf = ys-yi
        sx = xf*xf*(3-2*xf); sy = yf*yf*(3-2*yf)
        a = g[np.ix_(yi, xi)]; b = g[np.ix_(yi, xi+1)]; c = g[np.ix_(yi+1, xi)]; d = g[np.ix_(yi+1, xi+1)]
        top = a+(b-a)*sx[None, :]; bot = c+(d-c)*sx[None, :]
        return top+(bot-top)*sy[:, None]
    def ridged(nx, ny, base, octs, seed):
        rng = np.random.default_rng(seed); h = np.zeros((ny, nx)); amp = 1.0; tot = 0; w = np.ones((ny, nx))
        for o in range(octs):
            n = vnoise(nx, ny, base*2**o, rng)*2-1
            r = (1-np.abs(n))**2
            r *= w; w = np.clip(r*1.6, 0, 1)
            h += r*amp; tot += amp; amp *= 0.5
        return h/tot
    def terrain(name, sx, sy, nx, ny, loc, height, base, seed, mat, octs=7, edge_drop=True, power=1.6):
        h = ridged(nx, ny, base, octs, seed)
        h = h**power
        if edge_drop:  # fade towards the camera edge so ranges rise in the distance
            fy = np.linspace(0, 1, ny)[:, None]; h *= np.clip(fy*1.8, 0.15, 1)
        xs = np.linspace(-sx/2, sx/2, nx); ys = np.linspace(-sy/2, sy/2, ny)
        X, Y = np.meshgrid(xs, ys)
        verts = np.stack([X.ravel()+loc[0], Y.ravel()+loc[1], h.ravel()*height+loc[2]], 1)
        faces = []
        idx = np.arange(nx*ny).reshape(ny, nx)
        q = np.stack([idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()], 1)
        me = bpy.data.meshes.new(name); me.from_pydata(verts.tolist(), [], q.tolist()); me.update()
        o = link(bpy.data.objects.new(name, me)); o.data.materials.append(mat)
        for p in me.polygons: p.use_smooth = True
        return o

    rock_lo, rock_hi = srgb('#26271f'), srgb('#a7a396')
    near_lo, near_hi = srgb('#1c2216'), srgb('#4f4c36')
    # far range (big, misty), mid range, near hill
    terrain('far', 520, 200, 420, 170, (0, 260, -6), 95, 4, 11, fogmat('mf', rock_lo, srgb('#b9b6ad'), fog=srgb('#e3d3c2'), near=110, far=1000, rough=0.9, bump=0.0, snow=True))
    terrain('mid', 260, 120, 360, 170, (40, 105, -5), 62, 3, 7, fogmat('mm', rock_lo, rock_hi, fog=srgb('#dccdbe'), near=45, far=640, bump=0.0, snow=True))
    bpy.ops.mesh.primitive_plane_add(size=900, location=(0, 300, -4.6)); bpy.context.active_object.data.materials.append(fogmat('valley', near_lo, near_lo, near=6, far=420))
    near = terrain('near', 90, 50, 300, 170, (-4, 18, -3.5), 6.0, 2, 5, fogmat('mn', near_lo, near_hi, near=6, far=300, bump=0.3), power=1.2)

    foot = True
    if foot:
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        MX, MY = 3.0, 30.0
        hit, loc, *_ = bpy.context.scene.ray_cast(dg, (MX, MY, 200), (0, 0, -1))
        gz = loc.z if hit else 0.0
        print('ground', gz)
        MS = 0.005
        body, tri = logo_mesh('mark', depth=0.8, scale=MS, bevel=0.035)
        for o in (body, tri):
            o.rotation_euler = (math.radians(90), 0, math.radians(-16)); o.location = (MX, MY, gz + 1045*MS/2 + 0.25)
        body.data.materials.append(mat_principled('ink', base=srgb('#4a5a9c'), rough=0.2, metal=0.9, coat=1.0))
        tri.data.materials.append(mat_principled('blue', base=BLUE, rough=0.2, coat=1.0, emit=BLUE, emit_str=1.3))
        for o in (body, tri):
            bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_smooth(); o.select_set(False)

    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.6; sun.angle = math.radians(4); sun.color = (1.0, 0.78, 0.56)
    so = link(bpy.data.objects.new('sun', sun)); so.rotation_euler = (math.radians(76), 0, math.radians(-62))
    rim = bpy.data.lights.new('rim', 'SUN'); rim.energy = 1.4; rim.angle = math.radians(8); rim.color = (0.75, 0.82, 1.0)
    ro = link(bpy.data.objects.new('rim', rim)); ro.rotation_euler = (math.radians(80), 0, math.radians(200))
    return (body, tri)


