"""Build the Unity Y-up mesh library and seamless shader data in a clean Blender file."""
import bpy, bmesh, json, math, random
from mathutils import Vector, Matrix
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
dest = root / "Unity/Assets/Resources"
assert not bpy.data.objects.values(), "Run with blender-core --empty"
rng = random.Random(235)
tau = math.tau
steel, ink, brass, rim, coral = 0x414062, 0x211931, 0xE69856, 0x95CDF2, 0xFF345B
palette = {}
parts = {}
bm = bmesh.new()
inks = []

def swatch(rgb):
    if rgb not in palette:
        mat = bpy.data.materials.new(f"Ink {rgb:06X}")
        mat.diffuse_color = [((rgb >> k & 255) / 255) ** 2.2 for k in (16,8,0)] + [1]
        palette[rgb] = mat
    if rgb not in inks:
        inks.append(rgb)
    return inks.index(rgb)

def solid(center, size, col, rot=0, n=0, taper=1):
    x,y,z = size
    m = Matrix.Translation(center) @ (Matrix.Rotation(rot,4,'Z') if isinstance(rot,(float,int)) else rot)
    if n:
        verts = bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=x/2,
                                      radius2=x*taper/2, depth=z, matrix=m)['verts']
    else:
        verts = bmesh.ops.create_cube(bm,size=1,matrix=m @ Matrix.Diagonal((x,y,z,1)))['verts']
    for f in {f for v in verts for f in v.link_faces}:
        f.material_index = swatch(col)

def rod(a,b,w,col):
    a,b = Vector(a),Vector(b)
    solid((a+b)*.5,(w,w,(b-a).length),col,(b-a).to_track_quat('Z','Y').to_matrix().to_4x4())

def drum(z,d,h,col,n=24,taper=1):
    solid((0,0,z),(d,d,h),col,0,n,taper)

def finish(name, x):
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.normal_update()
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.x = x
    for rgb in inks:
        mesh.materials.append(palette[rgb])
    # One UV triangle per tile for repaints. Game surfaces use metre-space pigment.
    uv = mesh.uv_layers.new()
    count = math.ceil(math.sqrt(len(mesh.polygons)))
    data = dict(vertices=[], faces=[], colors=[])
    for v in mesh.vertices:
        data['vertices'].extend(round(k,5) for k in (v.co.x, v.co.z,-v.co.y))
    for p in mesh.polygons:
        for i,(u,v) in zip(p.loop_indices,[(.06,.06),(.94,.06),(.06,.94)]):
            uv.data[i].uv = ((p.index%count+u)/count,(p.index//count+v)/count)
        data['faces'].extend(p.vertices)
        data['colors'].append(inks[p.material_index])
    parts[name] = data
    bm.clear()
    inks.clear()

# Timber staves, double hoop course, splayed braces, vertical access ladder.
for s in (-1,1):
    for t in (-1,1):
        solid((1.88*s,1.88*t,1.53),(.19,.19,3.04),ink)
        solid((1.88*s,1.88*t,.1),(.52,.52,.2),steel)
        rod((1.88*s+.08*t,-1.88*t,.25),(1.88*s+.08*t,1.88*t,2.9),.107,steel)
        rod((-1.88*t,1.88*s+.08*t,.25),(1.88*t,1.88*s+.08*t,2.9),.107,steel)
    solid((3.05,s*.35,4.79),(.09,.09,9.56),rim)
    for h in (3.01,5.89,8.31):
        solid((2.9,s*.35,h),(.47,.097,.121),steel)
for j in range(25):
    solid((3.06,0,.41+.365*j),(.08,.76,.065),brass if j%4==0 else steel)
drum(3,6.04,.32,ink,32)
drum(5.88,5.71,5.6,0x744152,32)
for j in range(32):
    a = j*tau/32
    solid((2.846*math.cos(a),2.846*math.sin(a),5.91),(.09,.538,5.48),
          rng.choice([0xAB6252,0xC17B58,0x8F504B,0xA76150]),a)
for j in range(8):
    drum(3.33+j*.739,5.87,.088,steel if j%3 else brass,32)
drum(8.65,6.32,.15,ink,32)
drum(9.47,6.3,1.55,steel,32,.065)
for i in range(12):
    a = tau*i/12
    rod((3.12*math.sin(a),3.12*math.cos(a),8.73),(.19*math.sin(a),.19*math.cos(a),10.223),.053,rim)
drum(10.32,.54,.29,brass,12)
finish("Cistern",-7)

# Roof fan. Radius is half a unit so one scale matches each condenser.
drum(.045,1,.09,steel)
drum(.101,.94,.045,rim)
drum(.124,.86,.02,ink)
for j in range(8):
    a=j*tau/8
    solid((.228*math.cos(a),.228*math.sin(a),.14),(.331,.099,.019),steel,a+.29)
drum(.158,.17,.078,brass,12)
for j in range(-4,5):
    solid((0,j*.09,.16),(.94*math.sqrt(1-(j*.196)**2),.017,.079),0x8290AA)
finish("Rotor",-2)

# Fluted, stepped radio lantern with alternating enamel and sunlit faces.
for z,w,h,c,t in [( .4,5,.8,ink,1),(1,4.7,.6,brass,.79),(3.5,3.6,4.6,steel,.68),
                    (6,2.65,.56,brass,.83),(7.8,2.13,3.1,0x4493BF,.5),
                    (9.4,1.43,.32,ink,1),(11,.83,3.2,rim,.21),(13.9,.14,3,steel,1),
                    (15.42,.52,.5,coral,.73)]:
    drum(z,w,h,c,8,t)
for i in range(8):
    a=i*tau/8
    def point(r,h): return (r*math.cos(a),r*math.sin(a),h)
    rod(point(2.17,.44),point(1.24,6),.26,ink)
    rod(point(2.32,.58),point(1.31,6.13),.112,rim)
    rod(point(1.12,6.1),point(.56,9.5),.12,brass)
    rod(point(2,1),point(2.4,3.57),.22,brass)
finish("Lantern",2)

# An asymmetrical plane tree with fractured brush-like crowns.
drum(2.1,.48,4.2,ink,7,.54)
for j in range(9):
    a = j*2.4
    d = 1.65 if j<6 else .77
    top = Vector((math.cos(a)*d,math.sin(a)*d,4.35+j*.29))
    rod((0,0,1.6+j*.26),top,.161,ink)
    verts=bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)['verts']
    for v in verts:
        v.co = top + v.co*rng.uniform(1.45,2.42)
    bm.normal_update()
    for f in {f for v in verts for f in v.link_faces}:
        f.material_index=swatch([0x164056,0x235A5D,0x418575,0x98AF65][int((f.normal.z+1)*1.99)])
finish("PlaneTree",9)
bm.free()
(dest / 'SilkKit.json').write_text(json.dumps(parts,separators=(',',':')))
bpy.context.scene.view_settings.view_transform='Standard'
bpy.context.preferences.filepaths.save_version=0
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space = area.spaces.active
        space.shading.color_type='MATERIAL'
        space.region_3d.view_distance=33
        space.region_3d.view_location=(0,0,6)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'SilkKit.blend'),compress=True)

# Tileable data channels. R wet pigment, G broken bristles, B pigment pooling at drying fronts.
size=768
y,x = np.indices((size,size),dtype=np.float32)/size
noise = np.random.default_rng(171)
def field(w,h,u=x,v=y):
    grid=noise.uniform(-1,1,(h,w))
    u,v=u*w,v*h
    i,j=np.floor(u).astype(int),np.floor(v).astype(int)
    a,b=u-i,v-j
    a,b=a*a*(3-2*a),b*b*(3-2*b)
    def line(k):
        return (1-a)*grid[k%h,i%w]+a*grid[k%h,(i+1)%w]
    return line(j)*(1-b)+line(j+1)*b
u = x+.098*field(5,4)+.014*field(23,29)+.002*field(93,76)
v = y+.092*field(4,6)+.018*field(25,20)+.003*field(96,110)
wash = sum(field(n,n,u,v)*a for n,a in [(4,.41),(8,.27),(17,.16),(41,.094),(128,.045),(379,.024)])
vein = np.exp(-np.abs(np.sin(8*wash))*9)
s = y+.039*np.sin(tau*x+.7)+.019*field(7,5)+.005*field(14,27)
bristles = field(9,70,x,s)*.36+field(14,260,x,s)*.22+field(44,540,x,s)*.12
image = bpy.data.images.new('Pigment',size,size,alpha=False,float_buffer=False)
image.colorspace_settings.name='Non-Color'
image.pixels.foreach_set(np.stack((.5+wash,.5+bristles,.28+vein*.51+field(307,270)*.19,np.ones_like(x)),axis=-1).clip(0,1).astype('float32').ravel())
image.filepath_raw=str(dest/'Pigment.png')
image.file_format='PNG'
image.save()
print('@@JSON@@'+json.dumps(dict(ok=True,triangles={k:len(v['colors']) for k,v in parts.items()})))