"""Movies RPG: original civilian character study. No game files are modified."""
import sys
import os
import math
import random
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
import importlib
from pathlib import Path
from datetime import datetime
import bpy
import addon_utils
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from groom import face_delta, hairline, beard_distance, follicle_density, lock_profile, scalp_taper, scalp_volume, short_root_coverage, beard_growth, guide_sweep, FIBRE_PALETTE, FIBRE_ROUGHNESS, FIBRE_SPECULAR, FIBRE_WEIGHTS

OUT = Path(__file__).resolve().parent / 'vystup' / datetime.now().strftime('%Y%m%d-%H%M%S')
OUT.mkdir(parents=True, exist_ok=True)

def load_mpfb():
    # Installed extensions can exist without being enabled in this process.
    # Register preference entry BEFORE the extension reads its own preferences.
    candidates = [a.module for a in bpy.context.preferences.addons
                  if a.module.split('.')[-1] == 'mpfb']
    candidates += [m.__name__ for m in addon_utils.modules(refresh=True)
                   if m.__name__.split('.')[-1] == 'mpfb']
    candidates = list(dict.fromkeys(candidates))
    print('MPFB candidates:', candidates, flush=True)
    if not candidates:
        raise RuntimeError('MPFB extension not discovered. Check installation in Blender Preferences.')
    for name in candidates:
        print('Activating MPFB:', name, flush=True)
        default_enabled, loaded = addon_utils.check(name)
        print('Before activation: preference=', default_enabled, 'loaded=', loaded, flush=True)
        if not (loaded and name in bpy.context.preferences.addons):
            # default_set=True is necessary for add-on preferences during register().
            # Preferences are NOT saved to disk by this script.
            module = addon_utils.enable(name, default_set=True, persistent=False)
            if module is None:
                raise RuntimeError('MPFB registration failed. See preceding Blender traceback.')
        if name not in bpy.context.preferences.addons:
            raise RuntimeError('MPFB preference entry was not created.')
        if not addon_utils.check(name)[1]:
            raise RuntimeError('MPFB did not finish registration.')
        human = importlib.import_module(name + '.services.humanservice').HumanService
        target = importlib.import_module(name + '.services.targetservice').TargetService
        print('MPFB registered:', name, flush=True)
        return human, target
    raise RuntimeError('MPFB not active')

HumanService, TargetService = load_mpfb()
print('Blender:', bpy.app.version_string, '\nMPFB API found', flush=True)

# The background process does not modify user preferences or open projects.
if bpy.context.object and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
macro = TargetService.get_default_macro_info_dict()
macro.update(gender=1.0, age=0.51, muscle=0.54, weight=0.48, height=0.54, proportions=0.50)
body = HumanService.create_human(mask_helpers=True, feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
if body is None or body.type != 'MESH':
    raise RuntimeError('MPFB did not return a mesh')
body.name = 'Hero - MPFB anatomical base'
print('Base:', len(body.data.vertices), 'vertices', flush=True)

def material(name, rgba, roughness):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = rgba
    node = m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = rgba
    node.inputs['Roughness'].default_value = roughness
    return m

# MPFB is used only for the anatomical base, its built-in fitting helpers and rig.
# No asset packs, external textures, network requests or imported clothing.
# Preserve the morphed eye helper positions before any topology-changing modifier.
mask_states = [(m, m.show_viewport) for m in body.modifiers if m.type == 'MASK']
for m, state in mask_states:
    m.show_viewport = False
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
full = body.evaluated_get(deps)
fm = full.to_mesh()
try:
    full_points = [full.matrix_world @ v.co for v in fm.vertices]
finally:
    full.to_mesh_clear()
for m, state in mask_states:
    m.show_viewport = state
bpy.context.view_layer.update()

def group_points(name):
    g = body.vertex_groups.get(name)
    if g is None or len(full_points) != len(body.data.vertices):
        return []
    return [full_points[v.index] for v in body.data.vertices
            if any(w.group == g.index and w.weight > .01 for w in v.groups)]

# Body surface, without internal fitting helpers. The built-in body group is preferred.
body_ids = set()
g = body.vertex_groups.get('body')
if g and len(full_points) == len(body.data.vertices):
    body_ids = {v.index for v in body.data.vertices if any(w.group==g.index and w.weight>.01 for w in v.groups)}
if len(body_ids) < 1000 and len(full_points) == 19158:
    body_ids = set(range(13380))  # documented HM08 topology, only for exact vertex count
if len(body_ids) < 1000:
    raise RuntimeError('Cannot identify the MPFB body group. Groups: '+str([g.name for g in body.vertex_groups]))
if len(full_points) != len(body.data.vertices):
    raise RuntimeError('Unexpected topology change while reading the anatomical base.')
ids=sorted(body_ids)
pts=[full_points[i].copy() for i in ids]
lo=Vector(tuple(min(v[i] for v in pts) for i in range(3)))
hi=Vector(tuple(max(v[i] for v in pts) for i in range(3)))
h=hi.z-lo.z
if not .5<h<3.5: raise RuntimeError(f'Unexpected body height {h:.3f}')
center=(lo+hi)/2
cx=(lo.x+hi.x)/2
# Detect front from paired eye helper positions relative to cranium.
head_pts=[p for p in pts if p.z>lo.z+.90*h]
head_y=(min(p.y for p in head_pts)+max(p.y for p in head_pts))/2
helpers=[group_points(n) for n in ('helper-l-eye','helper-r-eye')]
if not all(helpers):
    # HM08 includes the eye helper groups in the standard installation; do not silently guess.
    raise RuntimeError('MPFB eye helper groups are unavailable: '+str([g.name for g in body.vertex_groups if 'eye' in g.name.lower()]))
eye_centers=[(Vector(tuple(min(v[i] for v in pp) for i in range(3)))+Vector(tuple(max(v[i] for v in pp) for i in range(3))))/2 for pp in helpers]
front=-1 if sum(c.y for c in eye_centers)/2<head_y else 1
print('Body height:',h,'front axis:',front,'eye centers:',[tuple(c) for c in eye_centers],flush=True)
# Original non-destructive adult facial sculpt, added before fitting the accessories.
# The eye helpers and every vertex below the neck remain unchanged.
sculpt_eye_z=sum(c.z for c in eye_centers)/2
sculpt_eye_x=sum(abs(c.x-cx) for c in eye_centers)/(2*h)
sculpt_eye_y=sum(front*(c.y-head_y) for c in eye_centers)/(2*h)
if body.data.shape_keys is None:
    body.shape_key_add(name='Basis',from_mix=False)
keys=body.data.shape_keys
if not keys.use_relative: raise RuntimeError('Expected relative MPFB shape keys')
key=body.shape_key_add(name='OWN | adult facial planes V14',from_mix=False)
key.relative_key=keys.reference_key
for i in range(len(key.data)):
    key.data[i].co=keys.reference_key.data[i].co
local_delta=body.matrix_world.inverted().to_3x3()
changed=0
for i in ids:
    p=full_points[i]
    if p.z<sculpt_eye_z-.085*h or abs(p.x-cx)>.080*h: continue
    x,y,z=(p.x-cx)/h,front*(p.y-head_y)/h,(p.z-sculpt_eye_z)/h
    dx,dy,dz=face_delta(x,y,z,sculpt_eye_x,sculpt_eye_y)
    delta=Vector((dx,front*dy,dz))*h
    if delta.length<.000005*h:continue
    key.data[i].co=keys.reference_key.data[i].co+local_delta@delta
    full_points[i]+=delta;changed+=1
key.value=1.0
body['face_sculpt']='OWN | adult facial planes V14; fitted accessories require this shape'
# Verify the actual evaluated mesh, not merely the planned displacement.
for m,state in mask_states:m.show_viewport=False
bpy.context.view_layer.update()
eval_body=body.evaluated_get(bpy.context.evaluated_depsgraph_get());em=eval_body.to_mesh()
try:
    if len(em.vertices)!=len(full_points):raise RuntimeError('Face sculpt changed anatomical topology')
    measured=[eval_body.matrix_world@v.co for v in em.vertices]
    error=max((a-b).length for a,b in zip(measured,full_points))
    if error>.0003*h:raise RuntimeError(f'Face sculpt evaluation mismatch: {error/h:.6f} body heights')
    full_points=measured
finally:
    eval_body.to_mesh_clear()
    for m,state in mask_states:m.show_viewport=state
bpy.context.view_layer.update()
pts=[full_points[i].copy() for i in ids]
print('Adult facial sculpt:',changed,'vertices; eye helpers preserved',flush=True)

# Build source triangulation and normals in world coordinates, only for the visible skin.
body.data.calc_loop_triangles()
triangles=[tuple(t.vertices) for t in body.data.loop_triangles if all(i in body_ids for i in t.vertices)]
if not triangles: raise RuntimeError('No skin triangles')
normal={i:Vector((0,0,0)) for i in ids}
for a,b,c in triangles:
    n=(full_points[b]-full_points[a]).cross(full_points[c]-full_points[a])
    for i in (a,b,c): normal[i]+=n
for i in ids:
    if normal[i].length>1e-10: normal[i].normalize()
# Correct global winding if necessary, using front of the torso.
front_samples=[i for i in ids if abs(full_points[i].x-cx)<.07*h and .65<(full_points[i].z-lo.z)/h<.77 and front*(full_points[i].y-head_y)>0]
if front_samples and sum(normal[i].y*front for i in front_samples)<0:
    triangles=[(a,c,b) for a,b,c in triangles]
    for i in ids: normal[i].negate()
index={old:i for i,old in enumerate(ids)}
bvh=BVHTree.FromPolygons(pts,[tuple(index[i] for i in t) for t in triangles],all_triangles=True)
# Smooth shading, no external image textures.
def textured(name, base, rough, scale, strength, variation=.12):
    m=material(name,(*base,1),rough)
    n=m.node_tree.nodes; l=m.node_tree.links; bs=n.get('Principled BSDF')
    coord=n.new('ShaderNodeTexCoord')
    noise=n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value=scale; noise.inputs['Detail'].default_value=2.5
    l.new(coord.outputs['Object'],noise.inputs['Vector'])
    ramp=n.new('ShaderNodeValToRGB')
    for el,k in zip(ramp.color_ramp.elements,(1-variation,1+variation)):
        el.color=tuple(min(1,c*k) for c in base)+(1,)
    l.new(noise.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs['Color'],bs.inputs['Base Color'])
    bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=.0008*h
    l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],bs.inputs['Normal'])
    return m
skin=textured('OWN | skin',(.32,.174,.115),.61,220,.23,.17)
bs=skin.node_tree.nodes.get('Principled BSDF')
if bs.inputs.get('Subsurface Weight'): bs.inputs['Subsurface Weight'].default_value=.045
body.data.materials.clear();body.data.materials.append(skin)
for p in body.data.polygons: p.material_index=0;p.use_smooth=True
# Original point colours: restrained complexion variation, lip tint and light beard shadow.
# Coordinates are measured from the actual MPFB head and eyes, not a painted image asset.
eye_height=sum(c.z for c in eye_centers)/2
attr=body.data.color_attributes.new(name='Own complexion',type='FLOAT_COLOR',domain='POINT')
for i,p in enumerate(full_points):
    xx=(p.x-cx)/h; zz=(p.z-eye_height)/h
    frontness=max(0,min(1,(front*(p.y-head_y)/h-.008)/.028))
    cheek=math.exp(-((abs(xx)-.026)/.014)**2-((zz+.021)/.013)**2)*frontness
    lips=math.exp(-(xx/.018)**4-((zz+.034)/.0038)**2)*frontness
    beard_line=max(0,1-((zz+.040)/.030)**2)
    jaw=max(0,1-(abs(xx)/.060)**3)
    moustache=math.exp(-((zz+.028)/.006)**2)*max(0,1-(abs(xx)/.020)**4)
    soul=math.exp(-((zz+.039)/.008)**2)*max(0,1-(abs(xx)/.010)**4)
    beard=(0.55*beard_line*jaw + 0.35*moustache + 0.20*soul) * frontness * (0.72+0.28*math.sin(1130*xx+983*zz)**2)
    under_eye=math.exp(-((abs(xx)-.022)/.012)**2-((zz+.008)/.0048)**2)*frontness
    col=(1+.12*cheek-.20*lips-.12*under_eye,
         1-.17*cheek-.42*lips-.19*under_eye,
         1-.10*cheek-.24*lips-.09*under_eye,1)
    attr.data[i].color=col
nodes=skin.node_tree.nodes; links=skin.node_tree.links
skin_bs=nodes.get('Principled BSDF'); old=skin_bs.inputs['Base Color'].links[0].from_socket
vc=nodes.new('ShaderNodeVertexColor');vc.layer_name=attr.name
mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
links.new(old,mix.inputs[1]);links.new(vc.outputs['Color'],mix.inputs[2]);links.new(mix.outputs[0],skin_bs.inputs['Base Color'])
shirt_mat=textured('OWN | black cotton',(.010,.011,.013),.94,145,.20,.22)
# Two crossing fine woven bands; microstructure, not thick raised stripes.
ns=shirt_mat.node_tree.nodes; ls=shirt_mat.node_tree.links; bs=ns.get('Principled BSDF')
coord=next(n for n in ns if n.type=='TEX_COORD')
waves=[]
for axis in ('X','Z'):
    w=ns.new('ShaderNodeTexWave');w.wave_type='BANDS';w.bands_direction=axis
    w.inputs['Scale'].default_value=380;w.inputs['Distortion'].default_value=.30
    ls.new(coord.outputs['Object'],w.inputs['Vector']);waves.append(w)
weave=ns.new('ShaderNodeMath');weave.operation='MULTIPLY'
ls.new(waves[0].outputs['Color'],weave.inputs[0]);ls.new(waves[1].outputs['Color'],weave.inputs[1])
old_normal=bs.inputs['Normal'].links[0].from_socket
micro=ns.new('ShaderNodeBump');micro.inputs['Strength'].default_value=.12;micro.inputs['Distance'].default_value=.00018*h
ls.new(old_normal,micro.inputs['Normal']);ls.new(weave.outputs[0],micro.inputs['Height']);ls.new(micro.outputs['Normal'],bs.inputs['Normal'])
if bs.inputs.get('Sheen Weight'):bs.inputs['Sheen Weight'].default_value=.16

short_mat=textured('OWN | charcoal twill',(.033,.039,.045),.93,165,.32,.28)
seam_mat=material('OWN | stitched dark edge',(.012,.014,.017,1),.88)
shoe_mat=textured('OWN | black sneaker textile',(.006,.008,.010),.89,280,.32,.35)
sole_mat=textured('OWN | dark rubber',(.018,.021,.024),.95,220,.22,.28)
lace_mat=material('OWN | black laces',(.022,.024,.027,1),.92)
# One physical fibre shader and palette for scalp, tail, beard and brows.
# No separate UV groove shader on scalp: it produced a silver plastic sheen.
def fibre_material(name,rgb):
    m=material(name,(*rgb,1),FIBRE_ROUGHNESS)
    bs=m.node_tree.nodes.get('Principled BSDF')
    if bs.inputs.get('Specular IOR Level'):bs.inputs['Specular IOR Level'].default_value=FIBRE_SPECULAR
    if bs.inputs.get('Coat Weight'):bs.inputs['Coat Weight'].default_value=0
    if bs.inputs.get('Sheen Weight'):bs.inputs['Sheen Weight'].default_value=0
    return m
hair_mats=[fibre_material('OWN | shared brown fibre %d'%i,rgb) for i,rgb in enumerate(FIBRE_PALETTE)]
hair_mat=hair_mats[0]
sclera=material('OWN | sclera',(.43,.44,.42,1),.26)
iris=material('OWN | blue iris',(.032,.077,.135,1),.28)
pupil=material('OWN | pupil',(.005,.004,.003,1),.18)
limbal=material('OWN | iris edge',(.019,.046,.078,1),.30)

# Attach all new parts to the same rig, via weights interpolated from nearby skin.
rig=HumanService.add_builtin_rig(body,'game_engine')
if rig is None or rig.type!='ARMATURE': raise RuntimeError('Cannot create MPFB game rig')
rig.name='Hero | game skeleton'
if not any(m.type=='ARMATURE' for m in body.modifiers): raise RuntimeError('Body has no armature modifier')
bpy.context.view_layer.update()
bone_names={b.name for b in rig.data.bones if b.use_deform}
source_groups={g.index:g.name for g in body.vertex_groups if g.name in bone_names}
weights={i:{source_groups[w.group]:w.weight for w in body.data.vertices[i].groups if w.group in source_groups and w.weight>1e-5} for i in ids}
kd=KDTree(len(ids))
for i in ids: kd.insert(full_points[i],i)
kd.balance()
if not any(weights.values()): raise RuntimeError('No matching deform weights on body')
# Objects are created in world coordinates, then parented with world transform unchanged.
parts=[]
def attach(obj, slot):
    obj['equip_slot']=slot
    obj['asset_origin']='Original procedural geometry; no imported accessory assets'
    groups={}
    head_bone=next((b.name for b in rig.data.bones if b.use_deform and b.name.lower() in ('head','head_01','head01')),None)
    if head_bone is None:
        candidates=[b for b in rig.data.bones if b.use_deform and 'head' in b.name.lower() and 'eye' not in b.name.lower()]
        if candidates: head_bone=candidates[0].name
    if slot in ('hair','beard','brows') and head_bone:
        g=obj.vertex_groups.new(name=head_bone)
        g.add(list(range(len(obj.data.vertices))),1.0,'REPLACE')
    for v in (() if slot in ('hair','beard','brows') and head_bone else obj.data.vertices):
        accum={}
        for co,i,d in kd.find_n(v.co,4):
            f=1/max(d,.0005*h)**2
            for name,w in weights[i].items(): accum[name]=accum.get(name,0)+w*f
        best=sorted(accum.items(),key=lambda p:-p[1])[:4]
        total=sum(w for _,w in best)
        if total<=0: raise RuntimeError('No weights for '+obj.name)
        for name,w in best:
            if name not in groups: groups[name]=obj.vertex_groups.new(name=name)
            groups[name].add([v.index],w/total,'REPLACE')
    obj.parent=rig;obj.matrix_parent_inverse=rig.matrix_world.inverted()
    arm=obj.modifiers.new('Shared hero skeleton','ARMATURE');arm.object=rig
    parts.append(obj)
    return obj

def mesh(name,verts,faces,mat,slot):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
    obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj)
    data.materials.append(mat)
    for p in data.polygons: p.use_smooth=True
    return attach(obj,slot)

# Trim the anatomical surface against clothing boundaries. Intersections are welded by source edge.
# Smooth along the surface, then offset by fabric ease. This preserves realistic limb/torso topology.
def shell(name, field, ease, mat, slot, thickness=.0025, passes=3, wrinkle=.0015, rigid=False):
    values={i:field(full_points[i]) for i in ids}
    verts=[]; norms=[]; faces=[]; keys={}
    def point(a,b=None):
        if b is None: key=('v',a); p=full_points[a]; n=normal[a]
        else:
            if abs(values[a])<1e-9: return point(a)
            if abs(values[b])<1e-9: return point(b)
            key=('e',min(a,b),max(a,b));t=values[a]/(values[a]-values[b]);p=full_points[a].lerp(full_points[b],t);n=normal[a].lerp(normal[b],t).normalized()
        if key not in keys:
            keys[key]=len(verts);verts.append(p.copy());norms.append(n.copy())
        return keys[key]
    for tri in triangles:
        face=[]
        for a,b in zip(tri,tri[1:]+tri[:1]):
            if values[a]>=0: face.append(point(a))
            if (values[a]>=0)!=(values[b]>=0): face.append(point(a,b))
        face=list(dict.fromkeys(face))
        if len(face)>=3: faces.append(tuple(face))
    if len(verts)<12: raise RuntimeError('Empty clothing shell '+name)
    adjacent=[set() for _ in verts];edges={}
    for face in faces:
        for a,b in zip(face,face[1:]+face[:1]):
            adjacent[a].add(b);adjacent[b].add(a);e=tuple(sorted((a,b)));edges[e]=edges.get(e,0)+1
    border={i for e,count in edges.items() if count==1 for i in e}
    original=[v.copy() for v in verts]
    for _ in range(passes):
        updated=[]
        for i,v in enumerate(verts):
            if i in border or not adjacent[i]: updated.append(v.copy());continue
            mean=sum((verts[j] for j in adjacent[i]),Vector())/len(adjacent[i]);delta=mean-v
            # Tangential smoothing, limit inward drift to avoid exposing skin.
            updated.append(v+.45*(delta-norms[i]*delta.dot(norms[i])))
        verts=updated
    for i,v in enumerate(verts):
        p=original[i]; x=(p.x-cx)/h; z=(p.z-lo.z)/h; y=p.y/h
        wave=wrinkle*(.60*math.sin(87*z+13*x+9*y)+.40*math.sin(51*z-21*x))
        amount=(ease(p) if callable(ease) else ease)+wave
        if name == 'Hero | T-shirt':
            f=front*(p.y-head_y)/h
            # Fabric gathers toward each hip with offset folds, not a symmetric inflated ring.
            for z0,xc,slope,amp,spread in ((.548,-.077,.50,.0044,.008),(.578,-.082,-.33,.0030,.009),(.563,.072,-.48,.0045,.009),(.605,.084,.35,.0028,.009),(.714,-.118,-.58,.0032,.011),(.727,.123,.45,.0028,.011)):
                d=(z-z0-slope*(x-xc))/spread
                envelope=math.exp(-((x-xc)/.065)**2)
                amount+=amp*envelope*(math.exp(-d*d)-.46*math.exp(-((d-1.6)/1.15)**2))
            # Very subtle front folds fall under gravity from chest toward the hem.
            amount+=.0023*math.sin(48*x+7*z)*math.exp(-((z-.61)/.10)**2)*max(0,min(1,abs(f)/.055))
        elif name == 'Hero | shorts':
            amount+=.0024*math.exp(-((z-.465)/.055)**2)*math.sin(104*z+48*abs(x))
        verts[i]=v+norms[i]*(max(.00012 if slot=='hair' else .0015,amount)*h)
        if name=='Hero | shorts' and abs(x)<.065 and .44<z<.535 and front*(p.y-head_y)>0:
            # Bridge the visible anatomical groin with fabric; retain the leg split below.
            envelope=math.exp(-(x/.045)**4-((z-.492)/.040)**4)
            verts[i].y+=front*h*.017*envelope
    obj=mesh(name,verts,faces,mat,slot)
    # Smooth subdivision after the armature, then fabric thickness. Separate garment mesh.
    sub=obj.modifiers.new('Fabric smoothing','SUBSURF');sub.levels=1;sub.render_levels=1
    if thickness:
        solid=obj.modifiers.new('Fabric edge thickness','SOLIDIFY');solid.thickness=thickness*h;solid.offset=0
    print(name,len(verts),'vertices',len(faces),'faces',flush=True)
    return obj

Z=lambda p:(p.z-lo.z)/h
X=lambda p:abs(p.x-cx)/h
# T-shirt: rounded neckline and sleeves cut perpendicular to the upper arm.
def collar_limit(p):
    z=Z(p);x=X(p)
    facing=max(-1,min(1,front*(p.y-head_y)/(.065*h)))
    # Smooth U shape; curve rises toward the side of the neck, not a rectangular cut.
    neck=.842-.017*max(0,facing)+.006*max(0,-facing)+.061*min(1,x/.071)**2
    return neck-z

def sleeve_limit(p):
    z=Z(p);x=X(p)
    along=.82*(x-.105)+.78*(.800-z)
    return max(.118-x,.073-along)

def tshirt_field(p):
    return min(Z(p)-.513, collar_limit(p), sleeve_limit(p))

def tshirt_ease(p):
    z=Z(p);x=X(p)
    # Loosen the torso, especially around the belly and hem. Avoid sculpting muscles into fabric.
    base=.0095+.0055*math.exp(-((z-.60)/.080)**2)
    # Less ease on shoulders, natural straight lower edge instead of the V4 flare.
    base-=.0028*math.exp(-((z-.80)/.055)**2)*min(1,x/.11)
    base+=.0015*math.exp(-((z-.525)/.024)**2)
    if z>.77 and x<.09:
        blend=max(0,min(1,collar_limit(p)/.026))
        base=.0024+(base-.0024)*blend
    return base
shirt=shell('Hero | T-shirt',tshirt_field,tshirt_ease,shirt_mat,'chest',passes=8,wrinkle=.0003)
# Ribbed collar and cuffs are actual narrow surface bands, attached to the same rig.
trim=textured('OWN | cotton ribbing',(.010,.011,.014),.96,210,.16,.17)
def optional_band(name, field, ease, material, slot):
    try:
        return shell(name,field,ease,material,slot,thickness=.0008,passes=2,wrinkle=0)
    except RuntimeError as err:
        if 'Empty clothing shell' not in str(err):raise
        print('Optional trim too narrow on this topology:',name,flush=True)
# Integrated collar / cuff / hem: mark edge-adjacent fabric on the original mesh.
# No separately offset strips which can rise, tear or clip through the main shirt.
shirt.data.materials.append(trim)
from collections import Counter
edge_use=Counter(tuple(sorted((a,b))) for poly in shirt.data.polygons
                 for a,b in zip(list(poly.vertices),list(poly.vertices)[1:]+list(poly.vertices)[:1]))
boundary={i for e,n in edge_use.items() if n==1 for i in e}
for poly in shirt.data.polygons:
    if sum(i in boundary for i in poly.vertices)>=2:poly.material_index=1
for mod in shirt.modifiers:
    if mod.type=='SOLIDIFY':mod.material_offset_rim=1
# Original cut-and-sewn shorts: two leg rings join along a shared U-shaped rise.
# This is a new garment topology, not an offset copy of the anatomical groin.
sys.path.insert(0,str(Path(__file__).resolve().parent))
from garment_pattern import shorts_pattern

def cross_section(z, sign=None):
    # Sample nearby anatomical vertices; expand the sampling window if needed.
    candidates=[]
    for span in (.010,.017,.027):
        candidates=[p for p in pts if abs(Z(p)-z)<span and X(p)<.19 and (sign is None or (p.x-cx)*sign>0)]
        if len(candidates)>=12: break
    if len(candidates)<4: raise RuntimeError('Cannot measure garment section '+str(z))
    xs=[(p.x-cx)/h for p in candidates];ys=[front*(p.y-head_y)/h for p in candidates]
    return min(xs),max(xs),min(ys),max(ys)
pattern_v, pattern_f = shorts_pattern(cross_section)
shorts=mesh('Hero | tailored shorts',[Vector((cx+x*h,head_y+front*y*h,lo.z+z*h)) for x,y,z in pattern_v],
            pattern_f if front>0 else [tuple(reversed(f)) for f in pattern_f],short_mat,'legs')
sub=shorts.modifiers.new('Tailored fabric smoothing','SUBSURF');sub.levels=2;sub.render_levels=2
solid=shorts.modifiers.new('Fabric edge thickness','SOLIDIFY');solid.thickness=.0020*h;solid.offset=0
print('Tailored shorts:',len(pattern_v),'vertices',len(pattern_f),'quads',flush=True)

# Layer fitting. The V6 shirt and shorts were both fitted to skin independently;
# their surfaces intersected at the waistband. Fit the OUTER layer to the actual
# evaluated inner garment, with clearance for fabric thickness and subdivision.
bpy.context.view_layer.update()
short_tree=BVHTree.FromObject(shorts,bpy.context.evaluated_depsgraph_get())
short_inv=shorts.matrix_world.inverted()
wx0,wx1,wy0,wy1=cross_section(.544)
waist_center=Vector((cx,head_y+front*(wy0+wy1)*.5*h,0))
def smooth01(t):
    t=max(0,min(1,t));return t*t*(3-2*t)
def shorts_radius(z,d):
    # Near the open waistband sample immediately below it. Fade the correction
    # above the waist, instead of creating a hard horizontal ledge.
    axis=waist_center.copy();axis.z=lo.z+min(.539,max(.500,z))*h
    origin=axis+d*.35*h
    hit,_,_,_=short_tree.ray_cast(short_inv@origin,(short_inv.to_3x3()@(-d)).normalized())
    if hit is None:return None
    radius=(shorts.matrix_world@hit-axis).dot(d)
    return radius if .025*h<radius<.24*h else None
fit_count=0;fit_max=0.0
for v in shirt.data.vertices:
    p=shirt.matrix_world@v.co;z=Z(p)
    if z>.585 or z<.49:continue
    radial=Vector((p.x-waist_center.x,p.y-waist_center.y,0))
    if radial.length<1e-8:continue
    d=radial.normalized();r=radial.length
    rr=shorts_radius(z,d)
    if rr is None:continue
    # Preserve the garment silhouette. Clearance is strongest below the waistband.
    target=rr+.0060*h
    influence=1-smooth01((z-.544)/.041)
    delta=max(0,target-r)*influence
    if delta>0:
        v.co=shirt.matrix_world.inverted()@(p+d*delta)
        fit_count+=1;fit_max=max(fit_max,delta/h)
shirt.data.update();bpy.context.view_layer.update()
print('Shirt layered fit: adjusted',fit_count,'vertices; largest offset',round(fit_max*h,5),'m',flush=True)
# Sample the smoothed outer layer; report potentially insufficient clearance instead
# of claiming the fit is perfect. The diagnostic is independent of render quality.
shirt_tree=BVHTree.FromObject(shirt,bpy.context.evaluated_depsgraph_get());shirt_inv=shirt.matrix_world.inverted()
checks=0;low_clearance=0;min_gap=float('inf')
for z in (.519,.525,.531,.537):
    axis=waist_center.copy();axis.z=lo.z+z*h
    for k in range(48):
        angle=2*math.pi*k/48;d=Vector((math.cos(angle),math.sin(angle),0))
        rr=shorts_radius(z,d)
        hit,_,_,_=shirt_tree.ray_cast(shirt_inv@(axis+d*.35*h),(shirt_inv.to_3x3()@(-d)).normalized())
        if hit is None or rr is None:continue
        gap=(shirt.matrix_world@hit-axis).dot(d)-rr;checks+=1;min_gap=min(min_gap,gap)
        if gap<.001*h:low_clearance+=1
print('Waist clearance samples:',checks,'below target:',low_clearance,'min gap:',round(min_gap,5) if checks else 'n/a',flush=True)


# Waistline under the T-shirt. Reversible mask only hides skin well inside shorts.
# The hem and waistband overlap intact anatomy so changes of equipment remain possible.
shorts_mask_group=body.vertex_groups.new(name='OWN_hide_inside_shorts')
shorts_mask_group.add([i for i in ids if .344<Z(full_points[i])<.531 and X(full_points[i])<.205],1,'REPLACE')
shorts_mask=body.modifiers.new('Equip | hide skin inside shorts','MASK');shorts_mask.vertex_group=shorts_mask_group.name;shorts_mask.invert_vertex_group=True
body['shorts_mask_for_equip']='Disable Equip | hide skin inside shorts when shorts are removed'

# Custom shoes: loft a rounded sneaker around each foot. Footprint measured from the actual body.
# Longitudinal coordinate follows the detected forward axis, so toes point forward on either convention.
def convex_hull(points):
    p=sorted(set(points))
    def cross(o,a,b):return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    low=[];up=[]
    for v in p:
        while len(low)>=2 and cross(low[-2],low[-1],v)<=0:low.pop()
        low.append(v)
    for v in reversed(p):
        while len(up)>=2 and cross(up[-2],up[-1],v)<=0:up.pop()
        up.append(v)
    return low[:-1]+up[:-1]

def radial_outline(hull,center,n=48):
    # Intersect radial rays with a convex outline to avoid toe-shaped bumps.
    out=[]
    for j in range(n):
        a=2*math.pi*j/n;dx=math.cos(a);dy=math.sin(a);hits=[]
        for p,q in zip(hull,hull[1:]+hull[:1]):
            ex=q[0]-p[0];ey=q[1]-p[1];den=dx*ey-dy*ex
            if abs(den)<1e-12:continue
            ax=p[0]-center[0];ay=p[1]-center[1]
            t=(ax*ey-ay*ex)/den;u=(ax*dy-ay*dx)/den
            if t>=0 and -.00001<=u<=1.00001:hits.append(t)
        if not hits:raise RuntimeError('Foot outline intersection failed')
        r=min(hits)+.0045*h
        out.append((center[0]+dx*r,center[1]+dy*r))
    return out

def loft(name,rings,mat,slot,cap_top=True):
    N=len(rings[0]);verts=[p for ring in rings for p in ring];faces=[]
    for k in range(len(rings)-1):
        for j in range(N): faces.append((k*N+j,k*N+(j+1)%N,(k+1)*N+(j+1)%N,(k+1)*N+j))
    faces.append(tuple(reversed(range(N))))
    if cap_top: faces.append(tuple((len(rings)-1)*N+j for j in range(N)))
    if front<0: faces=[tuple(reversed(f)) for f in faces]
    return mesh(name,verts,faces,mat,slot)

def tube(name,path,radius,mat,slot,sides=8):
    rings=[]
    for i,p in enumerate(path):
        tangent=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        ref=Vector((0,0,1)) if abs(tangent.z)<.9 else Vector((1,0,0))
        a=tangent.cross(ref).normalized();b=tangent.cross(a).normalized()
        rings.append([p+radius*(a*math.cos(2*math.pi*j/sides)+b*math.sin(2*math.pi*j/sides)) for j in range(sides)])
    n=sides;v=[p for ring in rings for p in ring];f=[]
    for i in range(len(rings)-1):
        for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    return mesh(name,v,f,mat,slot)

for sign,label in [(-1,'L'),(1,'R')]:
    foot=[p for p in pts if (p.x-cx)*sign>0 and Z(p)<.061]
    ankle=[p for p in pts if (p.x-cx)*sign>0 and .044<Z(p)<.065]
    if len(foot)<30 or len(ankle)<10:raise RuntimeError('Cannot fit foot '+label)
    fx=[p.x for p in foot];fy=[p.y*front for p in foot]
    fc=((min(fx)+max(fx))/2,(min(fy)+max(fy))/2)
    ac=(sum(p.x for p in ankle)/len(ankle),sum(p.y*front for p in ankle)/len(ankle))
    outline=radial_outline(convex_hull(list(zip(fx,fy))),fc)
    slot='feet_'+label
    def ring(z,s,blend=0):
        c=(fc[0]*(1-blend)+ac[0]*blend,fc[1]*(1-blend)+ac[1]*blend)
        return [Vector((c[0]+(x-fc[0])*s,front*(c[1]+(y-fc[1])*s),lo.z+z*h)) for x,y in outline]
    loft('Hero | sneaker sole '+label,[ring(-.006,.97),ring(-.004,1.01),ring(.003,1.01),ring(.005,1.00)],sole_mat,slot)
    # Upper is deliberately broad around toes, then tapers into a fitted ankle collar.
    # The collar ring is sized against measured ankle bounds, not a generic cylinder.
    ax=max(abs(p.x-ac[0]) for p in ankle)+.0035*h;ay=max(abs(p.y*front-ac[1]) for p in ankle)+.0035*h
    collar=[Vector((ac[0]+ax*math.cos(2*math.pi*j/48),front*(ac[1]+ay*math.sin(2*math.pi*j/48)),lo.z+.060*h)) for j in range(48)]
    # Toe height differs from heel/instep, producing a sneaker rather than a boot.
    def upper_ring(z,scale,blend=0):
        r=ring(z,scale,blend)
        for p in r:
            f=max(0,min(1,(p.y*front-min(fy))/(max(fy)-min(fy))))
            p.z-=.013*h*f*(z/.042)
        return r
    inner=[Vector((ac[0]+(p.x-ac[0])*.91,front*(ac[1]+(p.y*front-ac[1])*.91),p.z-.004*h)) for p in collar]
    upper=loft('Hero | sneaker upper '+label,[ring(.004,1.00),ring(.009,1.00),upper_ring(.024,.98),upper_ring(.039,.82,.16),collar,inner],shoe_mat,slot,cap_top=False)
    sub=upper.modifiers.new('Rounded sneaker panels','SUBSURF');sub.levels=1;sub.render_levels=1
    # Project the tongue, crossed laces and toe-cap seams on the actual shoe surface.
    bpy.context.view_layer.update()
    shoe_tree=BVHTree.FromObject(upper,bpy.context.evaluated_depsgraph_get())
    inv=upper.matrix_world.inverted()
    reach=max(fy)-ac[1]
    def top_at(x,y,extra=.001):
        hit,n,_,_=shoe_tree.ray_cast(inv@Vector((x,front*y,lo.z+.15*h)),(inv.to_3x3()@Vector((0,0,-1))).normalized())
        if hit is None:return None
        return upper.matrix_world@hit+Vector((0,0,extra*h))
    def projected_path(name,xy,radius,material,extra=.001):
        pp=[top_at(x,y,extra) for x,y in xy]
        if all(v is not None for v in pp) and len(pp)>2:tube(name,pp,radius*h,material,slot)
    panel=material('OWN | sneaker panel '+label,(.018,.021,.025,1),.83)
    lace_dark=material('OWN | woven shoelace '+label,(.032,.035,.038,1),.94)
    # Distinct tongue border, narrow curved toe-cap seam and side eyestays.
    for side in (-1,1):
        projected_path('Hero | eyestay '+label+str(side),[(ac[0]+side*ax*(.69-.12*j/14),ac[1]+reach*(.15+.52*j/14)) for j in range(15)],.00125,panel)
    projected_path('Hero | toe cap seam '+label,[(ac[0]+ax*1.14*(j/12-.5)*2,ac[1]+reach*(.75-.10*(2*j/12-1)**2)) for j in range(13)],.00085,panel)
    for k in range(4):
        for side in (-1,1):
            projected_path('Hero | crossed lace '+label+str(k)+str(side),[(ac[0]+side*ax*.52*(1-2*j/10),ac[1]+reach*(.16+.105*(k+j/10))) for j in range(11)],.0012,lace_dark,.0015 if side>0 else .0026)
    # Dark grey sidewall strip and small stitched side overlays add real material breaks.
    sidewall=material('OWN | graphite midsole stripe '+label,(.035,.039,.043,1),.94)
    loft('Hero | sneaker sidewall '+label,[ring(-.001,1.012),ring(.0015,1.013)],sidewall,slot)
    sidepanel=textured('OWN | synthetic sneaker overlay '+label,(.021,.025,.030),.71,240,.12,.17)
    # Surface ray from each side; build flat curved panels, rather than a tube seam.
    for sign2 in (-1,1):
        pv=[];pf=[]; rows=5; cols=13
        for row in range(rows):
            for col in range(cols):
                u=col/(cols-1);v=row/(rows-1)
                yy=ac[1]+reach*(.10+.60*u)
                zz=lo.z+h*(.013+.011*v+.004*math.sin(math.pi*u))
                origin=Vector((ac[0]+sign2*.22*h,front*yy,zz))
                d=Vector((-sign2,0,0));hit,n,_,_=shoe_tree.ray_cast(inv@origin,(inv.to_3x3()@d).normalized())
                if hit is None:break
                pv.append(upper.matrix_world@hit+Vector((sign2*.00075*h,0,0)))
            else:continue
            break
        if len(pv)==rows*cols:
            for row in range(rows-1):
                for col in range(cols-1):
                    i=row*cols+col;f=(i,i+1,i+1+cols,i+cols)
                    pf.append(f if sign2*front>0 else tuple(reversed(f)))
            mesh('Hero | sneaker side overlay '+label+str(sign2),pv,pf,sidepanel,slot)
    # Collar padding and short dark socks prevent exposed mask cuts around ankles.
    collar_path=[Vector((ac[0]+ax*.95*math.cos(2*math.pi*j/48),front*(ac[1]+ay*.95*math.sin(2*math.pi*j/48)),lo.z+.060*h)) for j in range(49)]
    tube('Hero | padded collar '+label,collar_path,.0015*h,panel,slot)
    sock_mat=material('OWN | black ankle sock '+label,(.008,.009,.011,1),.98)
    optional_band('Hero | ankle sock '+label,lambda p:min(Z(p)-.042,.066-Z(p),(p.x-cx)*sign/h),.0014,sock_mat,slot)

# Non-destructive skin mask for enclosed feet. Can be disabled when barefoot.
# Mask all foot vertices below the ankle opening, with overlap inside the shoe.
foot_group=body.vertex_groups.new(name='OWN_hide_inside_sneakers')
covered=[i for i in ids if Z(full_points[i])<.048]
foot_group.add(covered,1.0,'REPLACE')
mask=body.modifiers.new('Equip | hide feet inside sneakers','MASK')
mask.vertex_group=foot_group.name;mask.invert_vertex_group=True
body['feet_mask_for_equip']='Disable Equip | hide feet inside sneakers when footwear is removed'

# Surface-projected pocket openings, fly and stitching, from the actual garment.
def garment_path(obj, coords, side=1):
    bpy.context.view_layer.update()
    tree=BVHTree.FromObject(obj,bpy.context.evaluated_depsgraph_get())
    inv=obj.matrix_world.inverted(); direction=(inv.to_3x3()@Vector((0,-front*side,0))).normalized()
    out=[]
    for x,z in coords:
        o=inv@Vector((cx+x*h,head_y+front*side*h,lo.z+z*h))
        hit,n,_,_=tree.ray_cast(o,direction)
        if hit is not None:
            out.append(obj.matrix_world@hit+Vector((0,front*side*.0010*h,0)))
    return out
stitch=material('OWN | charcoal seam thread',(.022,.026,.030,1),.92)
for sign in (-1,1):
    path=garment_path(shorts,[(sign*(.095-.032*j/16),.506-.050*j/16) for j in range(17)])
    if len(path)>5:tube('Hero | front pocket '+str(sign),path,.00065*h,stitch,'legs')
    # Rear pocket, with a rounded bottom.
    coords=[(.040,.490),(.040,.438),(.047,.429),(.088,.429),(.096,.438),(.096,.490),(.040,.490)]
    dense=[]
    for (x,z),(xx,zz) in zip(coords,coords[1:]):
        dense += [(sign*(x+(xx-x)*j/6),z+(zz-z)*j/6) for j in range(6)]
    dense.append((sign*coords[-1][0],coords[-1][1]))
    path=garment_path(shorts,dense,-1)
    if len(path)>10:tube('Hero | rear pocket '+str(sign),path,.00065*h,stitch,'legs')
path=garment_path(shorts,[(.008+.003*math.sin(math.pi*j/16),.51-.056*j/16) for j in range(17)])
if len(path)>6:tube('Hero | fly seam',path,.00085*h,seam_mat,'legs')

# Surface-fitted cargo pockets. Every vertex of the attachment is projected onto
# the evaluated trousers; the perimeter stays seated while the gusset bulges out.
bpy.context.view_layer.update()
short_tree=BVHTree.FromObject(shorts,bpy.context.evaluated_depsgraph_get())
short_inv=shorts.matrix_world.inverted()
pocket_mat=textured('OWN | cargo twill',(.030,.035,.041),.94,165,.25,.23)
flap_mat=textured('OWN | cargo flap',(.035,.040,.046),.95,165,.24,.22)
for sign in (-1,1):
    label='L' if sign<0 else 'R'
    # Centre the pocket over the actual thigh cross section, not the global body origin.
    x0,x1,y0,y1=cross_section(.409,sign)
    cy=(y0+y1)/2
    halfwidth=min(.030,(y1-y0)*.32)
    def fit_pocket(u,v,flap=False):
        # Rounded corners in the two-dimensional cut pattern.
        t=2*u-1; q=2*v-1
        yy=cy+halfwidth*t*(1-.12*abs(q)**6)
        zz=(.378+.083*v+.003*(1-t*t)) if not flap else (.443+.023*v+.003*(1-t*t))
        origin=short_inv@Vector((cx+sign*.40*h,head_y+front*yy*h,lo.z+zz*h))
        direction=(short_inv.to_3x3()@Vector((-sign,0,0))).normalized()
        hit,n,_,_=short_tree.ray_cast(origin,direction)
        if hit is None: raise RuntimeError('Cargo pocket projection missed '+label)
        world=shorts.matrix_world@hit
        # All edges of the main pocket remain within ~1 mm of the cloth.
        bulge=.00065+.0060*(math.sin(math.pi*u)*math.sin(math.pi*v))**.65
        # Flap drapes across upper opening rather than floating off the thigh.
        if flap: bulge=.0012+.0064*math.sin(math.pi*u)**.6*(.45+.55*(1-v))
        return world+Vector((sign*bulge*h,0,0))
    def make_panel(name,flap):
        rows,cols=15,19
        v=[fit_pocket(i/(cols-1),j/(rows-1),flap) for j in range(rows) for i in range(cols)]
        f=[]
        for j in range(rows-1):
            for i in range(cols-1):
                k=j*cols+i;face=(k,k+1,k+1+cols,k+cols)
                a,b,c=(v[x] for x in face[:3])
                f.append(face if (b-a).cross(c-a).x*sign>0 else tuple(reversed(face)))
        o=mesh(name,v,f,flap_mat if flap else pocket_mat,'legs')
        solid=o.modifiers.new('Pocket fabric','SOLIDIFY');solid.thickness=.0008*h;solid.offset=-1
        # Fine edge seam follows the pocket geometry exactly.
        border=[v[i] for i in range(cols)]+[v[j*cols+cols-1] for j in range(1,rows)]+[v[(rows-1)*cols+i] for i in range(cols-2,-1,-1)]+[v[j*cols] for j in range(rows-2,0,-1)]+[v[0]]
        tube(name+' | seam',[p+Vector((sign*.00035*h,0,0)) for p in border],.00032*h,stitch,'legs',6)
        return o
    make_panel('Hero | fitted cargo pocket '+label,False)
    make_panel('Hero | cargo flap '+label,True)

# Own eye meshes, constructed around the fitted eye helpers (no imported eye model).
for c,pp in zip(eye_centers,helpers):
    span=Vector(tuple(max(p[i] for p in pp)-min(p[i] for p in pp) for i in range(3)))
    radius=max(span)*.50
    if not .003*h<radius<.022*h:raise RuntimeError('Unexpected eye helper radius '+str(radius))
    # Polar direction toward the front; ring materials create iris and pupil in the same sphere.
    N=40;steps=48;vv=[];ff=[];mi=[]
    vv.append(c+Vector((0,front*radius,0)))
    for j in range(1,steps):
        a=math.pi*j/steps
        for k in range(N):
            b=2*math.pi*k/N
            vv.append(c+Vector((radius*math.sin(a)*math.cos(b),front*radius*math.cos(a),radius*math.sin(a)*math.sin(b))))
    vv.append(c-Vector((0,front*radius,0)));last=len(vv)-1
    for k in range(N):ff.append((0,1+k,1+(k+1)%N));mi.append(2)
    for j in range(steps-2):
        a=1+j*N;b=a+N
        for k in range(N):
            ff.append((a+k,b+k,b+(k+1)%N,a+(k+1)%N));angle=math.pi*(j+1.5)/steps
            mi.append(2 if angle<.22 else 1 if angle<.47 else 3 if angle<.53 else 0)
    for k in range(N):ff.append((last,last-N+(k+1)%N,last-N+k));mi.append(0)
    # Ensure outward face orientation, regardless of front sign.
    a,b,d=[vv[i] for i in ff[0]]
    if (b-a).cross(d-a).dot((a+b+d)/3-c)<0:ff=[tuple(reversed(f)) for f in ff]
    eye=mesh('Hero | eye '+('L' if c.x<cx else 'R'),vv,ff,sclera,'eyes')
    for m in (iris,pupil,limbal):eye.data.materials.append(m)
    for p,m in zip(eye.data.polygons,mi):p.material_index=m

# V14: asymmetrical quiff with low sides and a wide undercut fade.
eye_z=sum(c.z for c in eye_centers)/2
head_region=[p for p in pts if p.z>eye_z+.010*h]
head_width=max(abs(p.x-cx) for p in head_region)
head_depth=max(abs(p.y-head_y) for p in head_region)
head_center=Vector((cx,head_y,eye_z+.024*h))
def hair_field(p):
    theta=math.atan2((p.x-cx)/head_width,front*(p.y-head_y)/head_depth)
    line=eye_z+h*hairline(theta)
    return min((p.z-line)/h,(head_width*1.025-abs(p.x-cx))/h)
def hair_angle(p):
    return math.atan2((p.x-cx)/head_width,front*(p.y-head_y)/head_depth)
def hair_ease(p):
    return scalp_volume(hair_angle(p),hair_field(p),(p.z-eye_z)/h)
hair=shell('Hero | fitted tied hair base',hair_field,hair_ease,hair_mat,'hair',thickness=0,passes=0,wrinkle=0)
# Transparent feathered root layer: no skin-coloured outline painted on the wig.
rootmat=hair_mat.copy();rootmat.name='OWN | shared fibre transparent roots'
a=hair.data.color_attributes.new(name='Scalp coverage',type='FLOAT_COLOR',domain='POINT')
for v in hair.data.vertices:
    hit,_,_,_=bvh.find_nearest(v.co)
    d=hair_field(hit if hit is not None else v.co)
    opacity=smooth01(d/.0065)*(.78+.22*scalp_taper(hair_angle(v.co),d))
    a.data[v.index].color=(opacity,opacity,opacity,1)
ns=rootmat.node_tree.nodes;ls=rootmat.node_tree.links
vc=ns.new('ShaderNodeVertexColor');vc.layer_name=a.name
bs=ns.get('Principled BSDF'); transparent=ns.new('ShaderNodeBsdfTransparent')
blend=ns.new('ShaderNodeMixShader');ls.new(vc.outputs['Color'],blend.inputs[0]);ls.new(transparent.outputs[0],blend.inputs[1]);ls.new(bs.outputs[0],blend.inputs[2]);ls.new(blend.outputs[0],ns.get('Material Output').inputs['Surface'])
hair.data.materials.clear();hair.data.materials.append(rootmat)
rng=random.Random(318)
lock_v=[];lock_f=[];lock_m=[];lock_uv=[]
def scalp_ray(d,clip=True):
    d=d.normalized();hit,n,_,_=bvh.ray_cast(head_center+d*h,-d)
    if hit is None or (clip and hair_field(hit)<0):return None
    if n.dot(d)<0:n=-n
    return hit,n.normalized()
def direction(theta,elev):
    return Vector((math.sin(theta)*math.cos(elev),front*math.cos(theta)*math.cos(elev),math.sin(elev)))
back_direction=Vector((0,-front,.30)).normalized()
back_hit=scalp_ray(back_direction,False)
if back_hit is None:raise RuntimeError('Could not locate ponytail root')
root_surface,root_normal=back_hit
# Root is attached to actual back of skull. Start along the back of the head,
# then drop under gravity; the end is approximately shoulder height.
pony_root=root_surface+root_normal*.005*h
pony_path=[pony_root,pony_root+Vector((0,-front*.017*h,.003*h)),pony_root+Vector((.002*h,-front*.032*h,-.009*h)),pony_root+Vector((.004*h,-front*.040*h,-.034*h)),pony_root+Vector((.006*h,-front*.043*h,-.068*h)),pony_root+Vector((.004*h,-front*.039*h,-.102*h)),pony_root+Vector((-.004*h,-front*.034*h,-.121*h))]

# Each azimuth shares a coherent guide. No random crossing over the rear skull.
def guide(d0,target,u):
    # Spherical interpolation; front roots travel over the crown, not through the skull.
    dot=max(-.9999,min(.9999,d0.dot(target)))
    angle=math.acos(dot)
    if angle<.001:return target.copy()
    return (d0*(math.sin((1-u)*angle)/math.sin(angle))+target*(math.sin(u*angle)/math.sin(angle))).normalized()

groom_rng=random.Random(1038)
# Find a continuous hairline once, then use an ordered distribution of guide roots.
for row in range(7):
    count=(128,128,120,112,104,96,88)[row]
    for col in range(count):
        theta=2*math.pi*(col+.37*(row%2)+groom_rng.uniform(-.18,.18))/count
        valid=[-.94+i*.025 for i in range(98) if scalp_ray(direction(theta,-.94+i*.025)) is not None]
        if not valid:continue
        e0=min(valid)+.014+row*.075+groom_rng.uniform(.0,.040)
        if e0>1.49:continue
        d0=direction(theta,e0)
        # Shared, small sweep toward the centre instead of large random changes.
        target=(back_direction+Vector((.045*math.sin(theta),0,.022*math.cos(theta)))).normalized()
        samples=[]; stop=groom_rng.uniform(.91,.995)
        for k in range(29):
            u=k/28*stop
            d=guide(d0,target,u)
            # Lift side guides a little, retaining the slicked-back crown.
            d=(d+Vector((guide_sweep(theta,row,u),0,.095*math.sin(math.pi*u)*max(0,d0.y*front)))).normalized()
            hit=scalp_ray(d)
            if hit is not None:samples.append((u,*hit))
            elif samples:break
        if len(samples)<6:continue
        base=len(lock_v);mid=groom_rng.choices(range(len(hair_mats)),FIBRE_WEIGHTS)[0]
        broad=row<4 and col%4==0
        width0=groom_rng.uniform(.0018,.0030) if broad else groom_rng.uniform(.00040,.00115)
        # The reference's front sweep is thicker than the sides.
        frontal=max(0,d0.y*front)
        lift0=(.00055+.00125*frontal) if broad else (.00014+.00032*frontal)
        for k,(u,hit,n) in enumerate(samples):
            tangent=(samples[min(k+1,len(samples)-1)][1]-samples[max(0,k-1)][1]).normalized()
            side=n.cross(tangent).normalized()
            if side.length<1e-8:side=Vector((1,0,0))
            t=k/(len(samples)-1); fade=smooth01(hair_field(hit)/.005)
            envelope=lock_profile(t)
            width=h*width0*(.09+.91*math.sin(math.pi*(.05+.92*t))**.60)*(.35+.65*fade)
            taper=scalp_taper(hair_angle(hit),hair_field(hit))
            width*=.35+.65*taper
            offset=h*(hair_ease(hit)+.00006+.00010*envelope)
            # Shared tapered ridge gives a full front without the hard fringe.
            ridge=offset+h*lift0*envelope*fade*taper
            for j in range(5):
                q=(j-2)/2; elev=(ridge-offset)*max(0,1-q*q)**.8
                lock_v.append(hit+n*(offset+elev)+side*width*q)
                lock_uv.append((j/4,t))
        for k in range(len(samples)-1):
            i=base+k*5
            for j in range(4):
                lock_f.append((i+j,i+j+5,i+j+6,i+j+1));lock_m.append(mid)
if not lock_f:raise RuntimeError('Could not create swept hair')
locks=mesh('Hero | swept-back locks',lock_v,lock_f,hair_mat,'hair')
for m in hair_mats[1:]:locks.data.materials.append(m)
for poly,mid in zip(locks.data.polygons,lock_m):poly.material_index=mid
# Longitudinal microgrooves along the actual mesh UVs, not more thick tubes.
uv=locks.data.uv_layers.new(name='Strand flow')
for loop in locks.data.loops:uv.data[loop.index].uv=lock_uv[loop.vertex_index]
# Short roots along the natural hairline, particularly around temples and nape.
# Surface sampling gives a gradual transition instead of an outlined cap.
rv=[];rf=[];rr=random.Random(932)
for ia,ib,ic in triangles:
    a,b,c=(full_points[i] for i in (ia,ib,ic))
    if max(p.z for p in (a,b,c))<eye_z-.035*h:continue
    if min(hair_field(p) for p in (a,b,c))>.027:continue
    if max(hair_field(p) for p in (a,b,c,(a+b+c)/3))<-.033:continue
    area=(b-a).cross(c-a).length*.5
    for _ in range(min(350,int(area/h**2*2600000+rr.random()))):
        u=math.sqrt(rr.random());w=rr.random();wa=1-u;wb=u*(1-w);wc=u*w
        root=a*wa+b*wb+c*wc;d=hair_field(root)
        if not -.031<d<.027:continue
        theta=hair_angle(root)
        taper=scalp_taper(theta,d)
        if abs(root.x-cx)>head_width*.985:continue
        if d<0 and abs(root.x-cx)>head_width*.91 and root.z<eye_z+.023*h:continue
        if d>.012 and taper>.88:continue
        short=short_root_coverage(theta,d)
        depth=max(smooth01((d+.001)/.008),short*.90)
        if rr.random()>max(.82*depth,.96*short):continue
        n=(normal[ia]*wa+normal[ib]*wb+normal[ic]*wc).normalized()
        tangent=pony_root-root;tangent=(tangent-n*tangent.dot(n)).normalized()
        if tangent.length<1e-8:continue
        side=n.cross(tangent).normalized();root+=n*h*(hair_ease(root)+.00018)
        length=h*rr.uniform(.00055,.0027)*(.3+.7*depth)*(.28+.72*taper)
        width=h*rr.uniform(.000075,.00014);tip=root+tangent*length+n*length*.19
        k=len(rv);rv.extend([root-side*width,root+side*width,tip]);rf.append((k,k+1,k+2))
if rf:mesh('Hero | soft hairline roots',rv,rf,hair_mat,'hair')
# Preserve the V8 ponytail construction and its original seed progression below.
# Smooth centreline via Catmull-Rom. A tapered, flattened ponytail, with multiple
# strand ridges continuing down its length instead of a bare smooth cylinder.
def catmull(points,t):
    x=min(t*(len(points)-1),len(points)-1-1e-7);i=int(x);u=x-i
    a=points[max(0,i-1)];b=points[i];c=points[i+1];d=points[min(len(points)-1,i+2)]
    return .5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u*u*u)
# Several sculpted locks with staggered tips share the same gathered root.
# Small irregularities are geometry, not an external hair texture.
def tail_frame(t):
    p=catmull(pony_path,t)
    tangent=(catmull(pony_path,min(1,t+.005))-catmull(pony_path,max(0,t-.005))).normalized()
    a=Vector((1,0,0));a=(a-tangent*a.dot(tangent)).normalized();b=tangent.cross(a).normalized()
    return p,a,b

def tail_radius(t):
    # narrow at the elastic; full below the elastic, tapered over the lower half
    return h*(.0102+.0054*math.exp(-((t-.30)/.22)**2))*max(.025,(1-t)**.54)
pony_rings=[]
for i in range(33):
    t=i/32;p,a,b=tail_frame(t);r=tail_radius(t)*.77
    pony_rings.append([p+r*(a*math.cos(2*math.pi*j/24)+b*.82*math.sin(2*math.pi*j/24)) for j in range(24)])
ponytail=loft('Hero | gathered ponytail core',pony_rings,hair_mat,'hair')
# Outer flowing locks overlap the core. Their ends differ in length and position.
# Fixed seed; same core curve, radius and lock count as V8.
rng=random.Random(318)
for strand in range(19):
    phase=2*math.pi*strand/19+rng.uniform(-.08,.08)
    end=rng.uniform(.79,1.0); rings=[]
    for i in range(29):
        u=i/28;t=.025+(end-.025)*u;p,a,b=tail_frame(t)
        angle=phase+.24*math.sin(4*t+phase)+.12*t
        r=tail_radius(t);rad=a*math.cos(angle)+b*.84*math.sin(angle)
        sideways=-a*math.sin(angle)+b*.84*math.cos(angle)
        p+=rad*r*.76
        width=r*.33*(.35+.65*math.sin(math.pi*min(.99,u+.12))**.45)*max(.045,(1-u)**.30)
        depth=width*.56
        rings.append([p+sideways*width*math.cos(2*math.pi*j/8)+rad*depth*math.sin(2*math.pi*j/8) for j in range(8)])
    loft('Hero | ponytail lock %02d'%strand,rings,hair_mats[strand%len(hair_mats)],'hair')
mid,a,b=tail_frame(.085)
r=tail_radius(.085)*1.02
ring=[mid+r*(a*math.cos(2*math.pi*j/32)+b*.84*math.sin(2*math.pi*j/32)) for j in range(33)]
tie_mat=material('OWN | hair tie',(.012,.014,.017,1),.92)
tube('Hero | ponytail tie',ring,.0015*h,tie_mat,'hair',sides=10)

# Short beard without a visible skin-tight shell or hard lip outline.
# Sample the actual skin triangles, with soft density gradients at every boundary.
def beard_field(p):
    return beard_distance((p.x-cx)/h,front*(p.y-head_y)/h,(p.z-eye_z)/h)

# Skin stays clean-shaven when the beard item is removed. All visible growth
# and its shading now come from the separate strand mesh, not permanent skin tint.
bv=[];bf=[];bm=[]
rng_b=random.Random(420)
beard_tones=hair_mats
for ia,ib,ic in triangles:
    a,b,c=(full_points[i] for i in (ia,ib,ic))
    if max(p.z for p in (a,b,c))<eye_z-.077*h or min(p.z for p in (a,b,c))>eye_z+.026*h:continue
    if min(abs(p.x-cx) for p in (a,b,c))>.060*h:continue
    if max(front*(p.y-head_y) for p in (a,b,c))<-.018*h:continue
    if max(beard_field(p) for p in (a,b,c,(a+b+c)/3))<-.008:continue
    area=(b-a).cross(c-a).length*.5
    count=min(1000,int(area/(h*h)*5000000+rng_b.random()))
    for _ in range(count):
        u=math.sqrt(rng_b.random());w=rng_b.random();wa=1-u;wb=u*(1-w);wc=u*w
        root=a*wa+b*wb+c*wc
        d=beard_field(root)
        if d<=0:continue
        x=(root.x-cx)/h;z=(root.z-eye_z)/h;y=front*(root.y-head_y)/h
        depth, mustache_strength, sideburn_strength=beard_growth(x,y,z,d)
        if rng_b.random()>(.015+.94*depth)*(.84+.16*math.sin(root.x/h*230+root.z/h*180)**2):continue
        n=(normal[ia]*wa+normal[ib]*wb+normal[ic]*wc).normalized()
        moustache=mustache_strength>.38
        drift=Vector((math.copysign(rng_b.uniform(.55,1.35) if moustache else rng_b.uniform(-.16,.33),x),rng_b.uniform(-.12,.12),-1))
        drift=(drift-n*drift.dot(n)).normalized()
        if drift.length<1e-8:continue
        side=n.cross(drift).normalized()
        length=h*rng_b.uniform(.0016,.0039)*(.22+.78*depth)*(1.12 if z<-.050 else 1.0)*(1.15 if moustache else 1.0)*(1-.55*sideburn_strength*smooth01((z+.025)/.045))
        width=h*rng_b.uniform(.000055,.000105)*(.42+.58*depth)
        # Lift the strand just above the smoothed skin; bend outward then along growth.
        root+=n*.00062*h
        mid=root+drift*length*.50+n*length*.30
        tip=root+drift*length+n*length*rng_b.uniform(.30,.58)
        # Two crossed tapered ribbons per strand, so the short beard reads in profile too.
        side2=(side+n*.90).normalized()
        midid=rng_b.choices(range(len(beard_tones)),FIBRE_WEIGHTS)[0]
        for axis in (side,side2):
            k=len(bv);bv.extend([root-axis*width,root+axis*width,mid-axis*width*.64,mid+axis*width*.64,tip])
            bf.extend([(k,k+1,k+3,k+2),(k+2,k+3,k+4)]);bm.extend([midid,midid])
if not bf:raise RuntimeError('Beard strands could not be generated')
hairs=mesh('Hero | short full beard strands',bv,bf,beard_tones[0],'beard')
for m in beard_tones[1:]:hairs.data.materials.append(m)
for poly,mid in zip(hairs.data.polygons,bm):poly.material_index=mid
print('Beard individual hairs:',len(bf)//4,'; ponytail locks: 19',flush=True)


# Natural thinner brows made from separate short hair strokes, no round painted-on arches.
for c in eye_centers:
    sign=1 if c.x>cx else -1; vv=[];ff=[]
    for j in range(195):
        t=j/194;xx=c.x+sign*(t-.5)*.022*h;zz=c.z+h*(.0092+.0013*math.sin(math.pi*t)-.0020*t)
        zz+=rng.uniform(-.00115,.00115)*h
        path=[]
        for k in range(3):
            x=xx+sign*k*.00085*h;z=zz+math.sin(k/2*math.pi/2)*(.0010-.0005*t)*h
            hit,_,_,_=bvh.ray_cast(Vector((x,head_y+front*h,z)),Vector((0,-front,0)))
            if hit is not None:path.append(hit+Vector((0,front*.00048*h,0)))
        if len(path)!=3:continue
        idx=len(vv)
        for k,pt in enumerate(path):
            width=.00012*h*(1-.32*k)
            vv.extend([pt+Vector((0,0,-width)),pt+Vector((0,0,width))])
        for k in range(2):ff.append((idx+k*2,idx+k*2+1,idx+k*2+3,idx+k*2+2))
    if ff:mesh('Hero | fine eyebrow '+str(sign),vv,ff,hair_mat,'brows')

# All opaque fibre slots must reference shared materials, not merely equal colours.
for obj in parts:
    if obj.get('equip_slot') not in ('hair','beard','brows') or obj.name.endswith('ponytail tie'):continue
    for mat in obj.data.materials:
        if mat!=rootmat and mat not in hair_mats:raise RuntimeError('Unshared fibre material: '+obj.name)
print('Shared fibre material assignment OK',flush=True)

# Preserve an editable body; the foot mask is reversible. No imported assets. Garment fit and motion
# will be visually checked before any production export or permanent body masking.
if not any(m.type=='SUBSURF' for m in body.modifiers):
    sub=body.modifiers.new('Study smoothing','SUBSURF');sub.levels=1;sub.render_levels=1
print('Original parts:',len(parts),'; bones:',len(rig.data.bones),flush=True)
# Check that all generated equipment parts are skinned and finite.
for obj in parts:
    if not any(m.type=='ARMATURE' and m.object==rig for m in obj.modifiers):raise RuntimeError('Missing rig: '+obj.name)
    if not all(math.isfinite(x) for v in obj.data.vertices for x in v.co):raise RuntimeError('Nonfinite mesh: '+obj.name)

# Group real assets by item, not by individual mesh. Keep a single rig and
# toggle body masks together with the garment they belong to.
from equipment import prepare_equipment
registry=prepare_equipment(bpy,scene,rig,body,parts,OUT)

# A simple studio; no scene or armor decisions for the game.
floor_mat = material('Studio floor', (.055,.065,.078,1), .87)
bpy.ops.mesh.primitive_plane_add(size=h*12, location=(center.x,center.y,lo.z-.006*h-.001))
floor = bpy.context.object
floor.name = 'Studio floor - not a game asset'
floor.data.materials.append(floor_mat)
scene.world = bpy.data.worlds.new('Studio world')
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value = (.14,.17,.22,1)
bg.inputs[1].default_value = .35

def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat('-Z','Y').to_euler()

def light(name, offset, energy, size, rgb):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy = energy * (h/1.8)**2
    d.shape = 'DISK'
    d.size = size*h
    d.color = rgb
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = center + Vector(offset)*h
    aim(o, center)

light('Key',(-1.3,front*1.8,1.8),390,1.1,(1,.92,.82))
light('Fill',(1.6,front*.7,.7),110,1.4,(.77,.87,1))
light('Rim',(.5,-front*1.2,1.6),390,.9,(1,.90,.80))
cam_data = bpy.data.cameras.new('Study camera')
cam = bpy.data.objects.new('Study camera',cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam_data.type = 'ORTHO'
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.film_transparent = False
try:
    scene.view_settings.view_transform = 'AgX'
except Exception:
    pass

def frame(offset, point, size, width, height):
    cam.location = Vector(point)+Vector(offset)*h
    aim(cam, point)
    cam_data.ortho_scale = size
    scene.render.resolution_x = width
    scene.render.resolution_y = height

front_target = Vector((center.x,center.y,lo.z+h*.50))
head_target = Vector((center.x,center.y,lo.z+h*.93))
frame((0,front*3,.02),front_target,h*1.23,900,1000)
# Select the body for the editable .blend, and keep the original morphs/rig.
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'civilian-hero.blend'))
(OUT/'asset-sources.txt').write_text('MPFB: anatomical base and built-in game skeleton only. All clothing, footwear, hair, eyes and materials are generated by create_hero.py. No external asset packs.\n',encoding='utf-8')
quick_groom=os.environ.get('HERO_GROOM_ONLY')=='1'
for name, offset, target, scale, w, ht in [
    ('01-front.png',(0,front*3,.02),front_target,h*1.23,900,1000),
    ('02-isometric.png',(2,front*3,2.4),front_target,h*1.23,900,1000),
    ('03-back.png',(0,-front*3,.02),front_target,h*1.23,900,1000),
    ('04-face.png',(0,front*3,.03),head_target,h*.29,1000,1000),
    ('11-face-profile.png',(3,front*.03,.05),Vector((cx,head_y-front*.025*h,head_target.z)),h*.36,900,900),
    ('13-face-three-quarter.png',(1.7,front*3,.20),head_target,h*.34,850,850),
    ('09-hair-back.png',(1.5,-front*3,.65),Vector((cx,head_y,eye_z+.005*h)),h*.28,850,850),
    ('10-cargo.png',(3,front*1.15,.45),Vector((cx,center.y,lo.z+.425*h)),h*.33,850,850),
    ('06-game-distance.png',(2,front*3,2.4),front_target,h*3.1,900,900),
    ('05-shoes.png',(1.0,front*3,1.1),Vector((center.x,center.y,lo.z+.06*h)),h*.31,850,650),
]:
    if quick_groom and name not in ('04-face.png','11-face-profile.png','13-face-three-quarter.png','09-hair-back.png'):continue
    frame(offset,target,scale,w,ht)
    scene.render.filepath = str(OUT/name)
    print('Rendering',name,flush=True)
    bpy.ops.render.render(write_still=True)
# A second visual evaluation in a more natural stance. The saved .blend remains in rest pose.
# Only arms are posed; this also provides a first visual check of equipment weight transfer.
def align_bone(name,direction):
    pb=rig.pose.bones.get(name)
    if pb is None:return False
    current=(pb.tail-pb.head).normalized()
    target=(rig.matrix_world.inverted().to_3x3()@Vector(direction)).normalized()
    q=current.rotation_difference(target)
    m=pb.matrix.copy();r=q.to_matrix()@m.to_3x3()
    for a in range(3):
        for b in range(3):m[a][b]=r[a][b]
    pb.matrix=m;bpy.context.view_layer.update();return True
arm_names=['upperarm_l','upperarm_r','lowerarm_l','lowerarm_r']
if not quick_groom and all(rig.pose.bones.get(n) for n in arm_names):
    for suffix in ('l','r'):
        bone=rig.pose.bones['upperarm_'+suffix]
        sign=1 if (rig.matrix_world@bone.head).x>cx else -1
        align_bone('upperarm_'+suffix,(sign*.16,front*.04,-.986))
        align_bone('lowerarm_'+suffix,(sign*.055,front*.23,-.972))
    for name,offset,size,w,ht in [('07-natural-stance.png',(1.8,front*3,1.65),h*1.23,900,1000),('08-game-stance.png',(2,front*3,2.4),h*3.1,900,900)]:
        frame(offset,front_target,size,w,ht);scene.render.filepath=str(OUT/name)
        print('Rendering',name,flush=True);bpy.ops.render.render(write_still=True)
    frame((1.2,front*3,.45),Vector((cx,center.y,lo.z+.65*h)),h*.53,850,850)
    scene.render.filepath=str(OUT/'12-shirt-detail.png');print('Rendering 12-shirt-detail.png',flush=True);bpy.ops.render.render(write_still=True)
else:print('Natural stance skipped: quick groom or bone names differ',flush=True)
print('DONE:',OUT,flush=True)
