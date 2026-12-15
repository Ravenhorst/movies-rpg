"""Original fantasy game prop. Run in Blender from the repository root."""
import bpy, math, bmesh
from mathutils import Vector
from pathlib import Path
w=Path('tools/character-studio/experiments/slash').resolve()
out=Path('public/assets/props').resolve()
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
def material(name,c,metal,rough):
 m=bpy.data.materials.new(name);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF')
 b.inputs['Base Color'].default_value=(*c,1)
 b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
 return m
steel=material('Moon silver',(.53,.64,.76),.96,.23)
edge=material('Bright facets',(.86,.91,.98),.97,.14)
dark=material('Blued steel',(.075,.13,.21),.89,.28)
gold=material('Antique gold',(.78,.385,.095),.93,.245)
hide=material('Indigo leather',(.016,.022,.038),.04,.59)
gem=material('Star sapphire',(.008,.22,.59),.42,.145)
b=gem.node_tree.nodes.get('Principled BSDF')
b.inputs['Emission Color'].default_value=(.0,.085,.29,1)
b.inputs['Emission Strength'].default_value=.65
def shape(name,v,f,m,bevel=0):
 d=bpy.data.meshes.new(name);d.from_pydata(v,[],f);d.update()
 bm=bmesh.new();bm.from_mesh(d);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(d);bm.free()
 o=bpy.data.objects.new(name,d);s.collection.objects.link(o);d.materials.append(m)
 if bevel:
  mod=o.modifiers.new('Glints','BEVEL');mod.width=bevel;mod.segments=3
 return o
def loft(name,rings,m,bevel=0):
 n=len(rings[0]);f=[]
 for j in range(len(rings)-1):
  for i in range(n):
   a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
 return shape(name,sum(rings,[]),f+[list(range(n)),list(range(len(rings)*n-n,len(rings)*n))],m,bevel)
def lathe(name,rows,m,n=16):
 return loft(name,[[(r*math.cos(i*math.tau/n),r*math.sin(i*math.tau/n),z) for i in range(n)] for z,r in rows],m)
def jewel(x,y,z,scale,m):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,location=(x,y,z))
 a=bpy.context.object;a.scale=scale;a.data.materials.append(m)
def plaque(name,points,t,m,b):
 return loft(name,[[(x,y,z) for x,z in points] for y in [-t,t]],m,b)
profile=[(-1,0),(-.74,-.59),(-.18,-1),(-.115,-.72),(.115,-.72),(.18,-1),(.74,-.59),(1,0)]
profile+= [(x,-y) for x,y in reversed(profile[1:-1])]
rows=[(.115,.038,.011),(.19,.047,.012),(.245,.039,.011),(.74,.033,.009),(.855,.029,.008),(.983,.0002,.0002)]
blade=loft('Starlight', [[(x*r,y*d,z) for x,y in profile] for z,r,d in rows],steel)
for m in [edge,dark]:blade.data.materials.append(m)
for p in blade.data.polygons:
 k=p.index%14;p.material_index=1 if k in (0,6,7,13) else 2 if k in (3,10) else 0
for side in [-1,1]:
 wing=[(side*x,z) for x,z in [(0,.154),(.07,.132),(.134,.143),(.175,.171),(.161,.123),(.089,.092),(.04,.096),(0,.064)]]
 plaque('Crescent',wing,.019,dark,.004)
 plaque('Gilt wing',[(side*x,z) for x,z in [(.024,.135),(.087,.116),(.152,.14),(.09,.103),(.035,.112)]],.0205,gold,.0014)
 jewel(side*.154,0,.142,(.013,.022,.014),gold)
for face in [-1,1]:
  y=face*.021
  jewel(0,y,.121,(.035,.012,.048),gold)
  jewel(0,y*1.32,.121,(.026,.015,.037),gem)

lathe('Grip',[(-.143,.021),(0,.017),(.105,.022)],hide)
for j in range(13):
 z=-.121+j*.016
 r=.0185+.003*abs(j-7)/7
 lathe('Wrap',[(z,r),(z+.004,r+.0015),(z+.014,r)],hide)
for z in [-.136,-.116,.073,.086]:
 lathe('Filigree',[(z,.021),(z+.002,.024),(z+.008,.024),(z+.01,.021)],gold)
lathe('Finial',[(-.209,.003),(-.184,.031),(-.159,.034),(-.133,.02)],dark,10)
lathe('Crown',[(-.19,.025),(-.184,.033),(-.178,.034)],gold,10)
for face in [-1,1]:jewel(0,face*.031,-.163,(.012,.006,.013),gem)
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active=blade
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(out/'starlight.glb'),export_format='GLB',use_selection=True,export_animations=False)
s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=True
s.world=bpy.data.worlds.new('Studio');s.world.color=(.19,.23,.31)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
for xyz,energy,width,height,c in [((-1,-1,1.3),60,.25,2,(.62,.82,1)),((.9,-1,.2),36,.5,2,(1,.74,.45)),((0,1.3,.65),90,.23,1.7,(.56,.74,1)),((.13,-1.7,.45),25,.19,1.8,(1,1,1))]:
 bpy.ops.object.light_add(type='AREA',location=xyz);l=bpy.context.object;aim(l,(0,0,.35))
 l.data.shape='RECTANGLE';l.data.size=width;l.data.size_y=height;l.data.energy=energy;l.data.color=c
bpy.ops.mesh.primitive_plane_add(size=10,location=(0,.105,0),rotation=(math.pi/2,0,0))
bpy.context.object.data.materials.append(material('Backdrop',(.009,.016,.03),.05,.82))
bpy.ops.object.camera_add(location=(.48,-3,.72))
cam=s.camera=bpy.context.object;cam.data.type='ORTHO'
for name,z,size,angle,x,y in [('sword',.385,1.26,.98,1400,850),('detail',.095,.51,.63,900,740)]:
 aim(cam,(0,0,z));cam.rotation_euler.rotate_axis('Z',angle);cam.data.ortho_scale=size
 s.render.resolution_x=x;s.render.resolution_y=y;s.render.filepath=str(w/(name+'.png'))
 bpy.ops.render.render(write_still=True)
