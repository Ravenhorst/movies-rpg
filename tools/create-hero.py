"""Original hand-shaped mesh generator. Coordinates in meters, Y up, +Z forward.
Only used to author the asset; no Python dependency at game runtime.
"""
import json, math
from collections import defaultdict
from pathlib import Path
import numpy as np
from math import sin,cos,pi
ROOT=Path(__file__).resolve().parents[1]
# Articulation pivots in rest space. Meshes are converted to LOCAL coordinates once.
rig={'torso':(None,(0,0,0)), 'head':('torso',(0,1.61,0)), 'waist':('torso',(0,.96,0))}
for sign,side in [(-1,'L'),(1,'R')]:
 rig['upperArm'+side]=('torso',(sign*.277,1.455,0))
 rig['forearm'+side]=('upperArm'+side,(sign*.335,1.137,0))
 rig['hand'+side]=('forearm'+side,(sign*.347,.875,.025))
 rig['thigh'+side]=(None,(sign*.119,.94,0))
 rig['shin'+side]=('thigh'+side,(sign*.124,.52,0))
 rig['foot'+side]=('shin'+side,(sign*.124,.115,0))
rig['mainHand']=('handR',(.347,.875,.025));rig['offHand']=('handL',(-.347,.875,.025))
# Material definition: sRGB, roughness, metallic.
palette={
 'skin':('#b78a70',.79,0),'skinShade':('#805b4e',.9,0),'lips':('#98635a',.84,0),'hair':('#38291f',.94,0),'hairLight':('#493528',.88,0),'eye':('#c3b9a2',.72,0),'iris':('#373b31',.65,0),
 'cloth':('#30363c',.97,0),'clothLight':('#45494c',.96,0),'leather':('#563b2b',.86,0),'leatherDark':('#33271f',.85,0),'leatherEdge':('#876044',.81,0),'steel':('#7a8588',.45,.38),'steelDark':('#465056',.6,.24),'steelEdge':('#b5bdba',.4,.4),'bronze':('#b28b52',.51,.3),'bronzeDark':('#765631',.65,.2),'red':('#652f32',.94,0),'redEdge':('#8b4845',.92,0),'blade':('#b1c0c4',.29,.43),'bladeEdge':('#e2e8e4',.28,.45), 'bladeDark':('#65767d',.5,.32)}
parts=defaultdict(lambda:[[],[]])
def add(group,slot,mat,verts,faces):
 p,f=parts[(group,slot,mat)]; start=len(p);p.extend([list(v) for v in verts]); f.extend([[i+start for i in t] for t in faces])
def ringmesh(group,slot,mat,rings,n=24,warp=None):
 # rings: y, center x, center z, half width, half depth
 verts=[]
 for j,(y,x,z,rx,rz) in enumerate(rings):
  for i in range(n):
   t=2*pi*i/n; q=[x+rx*sin(t),y,z+rz*cos(t)]
   if warp:q=warp(q,t,j)
   verts.append(q)
 faces=[]
 for j in range(len(rings)-1):
  for i in range(n):
   a=j*n+i;b=j*n+(i+1)%n;c=b+n;d=a+n;faces.extend([(a,b,d),(b,c,d)])
 # ring order ascending y, normals outward (front at z+)
 for j,rev in [(0,True),(len(rings)-1,False)]:
  p=np.mean(verts[j*n:(j+1)*n],axis=0);k=len(verts);verts.append(p)
  for i in range(n):
   a=j*n+i;b=j*n+(i+1)%n;faces.append((k,b,a) if rev else (k,a,b))
 add(group,slot,mat,verts,faces)
def ell(group,slot,mat,c,r,n=20,m=12):
 x,y,z=c;rx,ry,rz=r
 ringmesh(group,slot,mat,[(y+ry*sin(t),x,z,max(.0001,rx*cos(t)),max(.0001,rz*cos(t))) for t in np.linspace(-pi/2,pi/2,m+1)],n)
def tube(group,slot,mat,points,r=.006,n=8):
 # Round trim, straps' edging, sculpted detail.
 pts=np.array(points,float); verts=[];faces=[]
 for i,p in enumerate(pts):
  v=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)];v/=np.linalg.norm(v)
  axis=np.array([0.,1.,0.]) if abs(v[1])<.9 else np.array([1.,0.,0.]);u=np.cross(v,axis);u/=np.linalg.norm(u);w=np.cross(v,u)
  for j in range(n):verts.append(p+r*(u*cos(j*2*pi/n)+w*sin(j*2*pi/n)))
 for i in range(len(pts)-1):
  for j in range(n):a=i*n+j;b=i*n+(j+1)%n;faces.extend([(a,b,a+n),(b,b+n,a+n)])
 add(group,slot,mat,verts,faces)
def panel(group,slot,mat,rows,trim=None,thick=.008,n=24):
 # Curved sheet, each row = y, x center, z center, half width, curvature, front/back sign.
 # Rows bottom to top. Front arched, bevelled endpoints, actual folded shell.
 vs=[]
 for y,x,z,w,curve,sgn in rows:
  for i in range(n+1):
   u=2*i/n-1; vs.append([x+w*u,y,z+sgn*curve*(1-u*u)])
 f=[]; k=n+1
 for j in range(len(rows)-1):
  for i in range(n):a=j*k+i;b=a+1;f.extend([(a,b,a+k),(b,b+k,a+k)])
 if rows[0][-1]<0:f=[t[::-1] for t in f]
 # double-sided via thin backing plus edge closure, not coplanar
 L=len(vs); vs2=[[x,y,z-rows[0][-1]*thick] for x,y,z in vs]; faces=f+[[i+L for i in t[::-1]] for t in f]
 edge=list(range(k))+[j*k+n for j in range(1,len(rows))]+list(range(L-2,L-k-1,-1))+[j*k for j in range(len(rows)-2,0,-1)]
 for a,b in zip(edge,edge[1:]+edge[:1]):faces.extend([(a,a+L,b),(b,a+L,b+L)])
 add(group,slot,mat,vs+vs2,faces)
 if trim:
  tube(group,slot,trim,[vs[i] for i in edge+[edge[0]]],.005,6)
def rivet(g,s,x,y,z,r=.008):ell(g,s,'bronze',(x,y,z),(r,r,.004),10,6)
# Anatomical torso, fitted undershirt and pelvis. Tapered waist, broad back and shoulders.
ringmesh('torso','body','cloth',[(.88,0,0,.139,.105),(.95,0,0,.175,.113),(1.04,0,0,.159,.112),(1.13,0,0,.163,.116),(1.24,0,0,.198,.136),(1.36,0,-.006,.232,.127),(1.44,0,-.01,.248,.111),(1.49,0,-.008,.184,.092),(1.535,0,0,.076,.065)],32)
ringmesh('torso','body','skin',[(1.49,0,0,.063,.058),(1.55,0,.005,.066,.059),(1.62,0,.012,.07,.065)],24)
# Head: sculpted contour with cheek, brow, eye sockets and chin.
def facewarp(q,t,j):
 x,y,z=q; front=max(0,cos(t))**8
 # push cheek planes, depress eye region, shape brow
 cheek=.013*math.exp(-((y-1.715)/.035)**2)*math.exp(-((abs(x)-.060)/.026)**2)
 socket=-.012*math.exp(-((y-1.76)/.018)**2)*math.exp(-((abs(x)-.042)/.021)**2)
 brow=.011*math.exp(-((y-1.79)/.017)**2)
 return [x,y,z+front*(cheek+socket+brow)]
ringmesh('head','body','skin',[(1.595,0,.02,.031,.034),(1.622,0,.012,.065,.060),(1.65,0,.005,.091,.076),(1.688,0,0,.096,.088),(1.73,0,-.003,.103,.096),(1.772,0,-.005,.101,.099),(1.812,0,-.01,.097,.097),(1.854,0,-.013,.079,.081),(1.875,0,-.014,.042,.048),(1.883,0,-.015,.009,.009)],40,facewarp)
ringmesh('head','body','skin',[(1.699,0,.097,.018,.012),(1.712,0,.110,.021,.022),(1.729,0,.109,.016,.026),(1.758,0,.095,.013,.016),(1.785,0,.087,.011,.007)],18)
for s in [-1,1]:
 ell('head','body','skin',(s*.103,1.716,-.005),(.017,.036,.023),16,10)
 ell('head','body','skinShade',(s*.109,1.716,.010),(.009,.021,.009),12,8)
 ell('head','body','skinShade',(s*.041,1.756,.086),(.027,.010,.008),18,8)
 ell('head','body','eye',(s*.041,1.756,.092),(.015,.0045,.004),16,6)
 ell('head','body','iris',(s*.04,1.756,.096),(.005,.0045,.0025),10,6)
 tube('head','body','hair',[(s*.019,1.779,.097),(s*.039,1.782,.095),(s*.062,1.778,.083)],.004,7)
 tube('head','body','skinShade',[(s*.006,1.701,.115),(s*.013,1.701,.114)],.003,6)
tube('head','body','lips',[(-.026,1.674,.084),(-.012,1.677,.093),(0,1.675,.095),(.012,1.677,.093),(.026,1.674,.084)],.003,8)
# Hair cap follows skull, front hairline raised and swept; authored locks.
def hairwarp(q,t,j):
 x,y,z=q
 if j==0:y+=.105*max(0,cos(t))**1.5
 if j==1:y+=.046*max(0,cos(t))
 return [x*1.025,y,z+.024*max(0,cos(t))**1.5]
ringmesh('head','hair','hair',[(1.69,0,-.019,.10,.094),(1.79,0,-.018,.107,.099),(1.836,0,-.017,.104,.097),(1.876,0,-.02,.08,.08),(1.902,0,-.024,.028,.03),(1.906,0,-.025,.003,.003)],32,hairwarp)
for i in range(11):
 x=-.078+i*.015
 tube('head','hair','hairLight',[(x,1.807+.019*(1-abs(x)/.09),.073),(x*.86+.013,1.871,.041),(x*.65+.016,1.887,-.024),(x*.7,1.84,-.093)],.0045,6)
# Leather gambeson (slot chest), curving steel chest plate, articulated overlapping lower bands.
ringmesh('torso','chest','leather',[(.995,0,0,.166,.122),(1.065,0,0,.171,.128),(1.16,0,0,.183,.14),(1.28,0,0,.223,.149),(1.40,0,-.006,.244,.134),(1.46,0,-.008,.213,.105)],32)
panel('torso','chest','steel',[(1.135,0,.121,.128,.045,1),(1.20,0,.130,.183,.059,1),(1.33,0,.123,.218,.073,1),(1.405,0,.116,.209,.06,1),(1.455,0,.104,.142,.037,1)],'steelEdge')
# raised central ridge and embossed shallow ribs
for s in [-1,1]:
 tube('torso','chest','steelDark',[(s*.025,1.16,.172),(s*.071,1.23,.188),(s*.145,1.31,.166),(s*.185,1.38,.145)],.0055)
 tube('torso','chest','bronze',[(s*.025,1.415,.174),(s*.075,1.396,.176),(s*.135,1.374,.165)],.004)
 for x,y,z in [(s*.132,1.2,.162),(s*.188,1.34,.156),(s*.135,1.423,.145)]:rivet('torso','chest',x,y,z)
for i in range(3):
 y=1.032+i*.037
 panel('torso','chest','steelDark',[(y,0,.115,.149+i*.004,.043,1),(y+.047,0,.119,.164+i*.004,.053,1)],'steelEdge',n=18)
# Back and collar
panel('torso','chest','steelDark',[(1.08,0,-.10,.14,.037,-1),(1.27,0,-.12,.195,.037,-1),(1.43,0,-.10,.178,.035,-1)],'leatherEdge')
ringmesh('torso','chest','leatherDark',[(1.465,0,0,.137,.095),(1.49,0,0,.106,.08),(1.52,0,0,.09,.075)],28)
# belt and buckle, overlapping tassets attached to upper body independently of legs
ringmesh('waist','belt','leatherDark',[(.93,0,0,.179,.125),(.948,0,0,.181,.127),(1.005,0,0,.174,.126),(1.014,0,0,.171,.124)],32)
for y in [.949,1.001]:tube('waist','belt','leatherEdge',[(.18*sin(t),y,.128*cos(t)) for t in np.linspace(0,2*pi,41)],.0045)
for x in [-.034,.034]:tube('waist','belt','bronze',[(x,.953,.133),(x,.998,.133)],.007)
for y in [.953,.998]:tube('waist','belt','bronze',[(-.034,y,.133),(.034,y,.133)],.007)
tube('waist','belt','bronze',[(0,.953,.142),(0,.998,.142)],.004)
# front cloth tabard with shaped hem and metal tassets
panel('waist','legs','red',[(.62,0,.105,.069,.023,1),(.72,0,.107,.092,.032,1),(.89,0,.11,.103,.03,1),(.95,0,.115,.11,.025,1)],'redEdge')
for s in [-1,1]:
 panel('waist','legs','steelDark',[(.78,s*.125,.079,.061,.035,1),(.84,s*.127,.085,.067,.041,1),(.94,s*.122,.095,.066,.038,1)],'bronzeDark',n=14)
# Half-cloak, custom curved cloth folds rather than a slab. Rear drape in its own slot.
verts=[];faces=[]; n=36; rows=18
for j in range(rows+1):
 t=j/rows; y=1.45-.83*t; w=.20+.105*sin(t*pi/2)
 for i in range(n+1):
  u=2*i/n-1; x=w*u+.018*sin(t*4)*t; z=-.145-.08*t-.065*(1-u*u)+.014*cos(u*5*pi+t)*(.4+t); yy=y+.035*t*(abs(u)**1.5)+.008*t*cos(u*4*pi)
  verts.append([x,yy,z])
for j in range(rows):
 for i in range(n):a=j*(n+1)+i;b=a+1;c=a+n+1;faces.extend([(a,c,b),(b,c,c+1)])
# double-sided winding (renderer disables backface only for cape material)
add('torso','cape','red',verts,faces)
for i in [0,n]:tube('torso','cape','redEdge',[verts[j*(n+1)+i] for j in range(rows+1)],.004)
tube('torso','cape','redEdge',verts[-(n+1):],.005)
for s in [-1,1]:
 tube('torso','cape','leatherDark',[(s*.17,1.445,-.12),(s*.176,1.46,.01),(s*.13,1.40,.142)],.013)
 rivet('torso','cape',s*.13,1.4,.155,.014)
# Limbs, separate equipment meshes, tapered anatomically and overlapping joints.
for s,side in [(-1,'L'),(1,'R')]:
 a='upperArm'+side;e='forearm'+side;h='hand'+side; l='thigh'+side;k='shin'+side;ft='foot'+side
 ringmesh(a,'body','cloth',[(1.10,s*.335,0,.066,.065),(1.18,s*.32,0,.078,.073),(1.30,s*.30,0,.094,.084),(1.40,s*.282,0,.099,.085),(1.48,s*.275,0,.083,.073)],24)
 ell(a,'body','cloth',(s*.275,1.435,0),(.092,.077,.085),24,12)
 # articulated pauldron: overlapping curved shells fitted to shoulder
 for i in range(3):
  y=1.32+i*.061; x=s*(.308-.010*i)
  ringmesh(a,'shoulder'+side,'steel' if i==2 else 'steelDark',[(y-.023,x,0,.094,.095),(y+.017,x,0,.120-i*.006,.115-i*.006),(y+.053,x-s*.012,0,.106-i*.004,.099),(y+.073,x-s*.018,0,.063,.068)]+([(1.55,x-s*.025,0,.025,.025),(1.556,x-s*.025,0,.005,.005)] if i==2 else []),24)
  # warm metal rim running along front of each lamella
  tube(a,'shoulder'+side,'bronze' if i==2 else 'steelEdge',[(x+(.112-i*.004)*sin(t),y+.009,.107*cos(t)) for t in np.linspace(-1.3,1.3,19)],.005)
 for dx in [-.048,.048]:rivet(a,'shoulder'+side,s*.29+dx,1.479,.088,.009)
 ringmesh(e,'body','cloth',[(.87,s*.347,.025,.048,.045),(.95,s*.345,.005,.06,.055),(1.04,s*.34,0,.078,.069),(1.135,s*.335,0,.064,.061),(1.16,s*.333,0,.059,.059)],24)
 ringmesh(e,'gloves'+side,'leather',[(.89,s*.348,.012,.055,.052),(.94,s*.346,.004,.067,.064),(1.045,s*.34,0,.083,.077),(1.10,s*.336,0,.073,.068)],24)
 panel(e,'gloves'+side,'steel',[(.92,s*.347,.064,.040,.024,1),(1.015,s*.342,.077,.068,.025,1),(1.085,s*.336,.068,.060,.023,1)],'steelEdge',n=16)
 for y in [.941,1.066]:
  tube(e,'gloves'+side,'leatherEdge',[(s*.342+.071*sin(t),y,.067*cos(t)) for t in np.linspace(0,2*pi,25)],.005)
 # Underlying bare hand is hidden by the equipped glove.
 ell(h,'body','skin',(s*.347,.858,.022),(.049,.069,.039),20,12)
 for i in range(4):ell(h,'body','skin',(s*.347+(i-1.5)*.019,.838,.043),(.012,.024,.013),12,8)
 ell(h,'body','skin',(s*.308,.871,.032),(.018,.03,.019),14,9)
 # Closed fist shaped with individual knuckles and thumb; can be replaced by glove.
 ell(h,'gloves'+side,'leatherDark',(s*.347,.858,.022),(.056,.076,.046),20,12)
 for i in range(4):ell(h,'gloves'+side,'leather',(s*.347+(i-1.5)*.021,.836,.050),(.014,.028,.016),12,8)
 ell(h,'gloves'+side,'leather',(s*.307,.871,.036),(.022,.035,.024),14,9)
 ringmesh(l,'body','cloth',[(.50,s*.124,0,.068,.069),(.62,s*.122,0,.083,.083),(.76,s*.119,-.006,.096,.091),(.89,s*.119,0,.101,.092),(.97,s*.112,0,.09,.08)],28)
 ringmesh(l,'pants','leatherDark',[(.56,s*.124,0,.076,.077),(.67,s*.122,0,.091,.09),(.81,s*.119,-.006,.109,.106),(.95,s*.115,0,.111,.105)],24)
 # Knee and shin geometry
 ringmesh(k,'body','cloth',[(.105,s*.124,0,.052,.054),(.23,s*.124,-.01,.066,.067),(.36,s*.124,-.012,.084,.085),(.46,s*.124,0,.078,.072),(.55,s*.124,0,.071,.069)],24)
 ringmesh(k,'boots'+side,'leather',[(.10,s*.124,0,.061,.062),(.22,s*.124,-.008,.072,.076),(.35,s*.124,-.01,.095,.097),(.43,s*.124,0,.082,.08)],24)
 panel(k,'boots'+side,'steel',[(.16,s*.124,.066,.037,.034,1),(.25,s*.124,.074,.059,.041,1),(.38,s*.124,.082,.067,.034,1),(.43,s*.124,.075,.058,.02,1)],'steelEdge',n=20)
 ell(k,'boots'+side,'steelDark',(s*.124,.505,.057),(.079,.067,.048),20,12)
 ell(k,'boots'+side,'bronzeDark',(s*.124,.519,.096),(.038,.037,.012),16,8)
 # Underlying foot inside the boot; available for unequipped character.
 ringmesh(ft,'body','skin',[(.016,s*.124,.047,.061,.101),(.039,s*.124,.047,.063,.105),(.081,s*.124,.02,.055,.08),(.132,s*.124,0,.048,.048)],24)
 # shaped boot toe and heel, flattened sole
 ringmesh(ft,'boots'+side,'leatherDark',[(.005,s*.124,.050,.073,.122),(.018,s*.124,.050,.078,.127),(.036,s*.124,.050,.078,.127),(.058,s*.124,.047,.075,.122),(.095,s*.124,.025,.066,.098),(.14,s*.124,0,.061,.064),(.18,s*.124,0,.058,.058)],28)
 ringmesh(ft,'boots'+side,'leatherEdge',[(.003,s*.124,.05,.077,.125),(.022,s*.124,.05,.08,.13),(.035,s*.124,.05,.077,.126)],28)
 for y,z in [(.075,.112),(.095,.075)]:tube(ft,'boots'+side,'bronzeDark',[(s*.124-.05,y,z),(s*.124,y+.009,z+.008),(s*.124+.05,y,z)],.005)
# Forged sword, removable. Diamond cross-section, no disconnected rotated cube tip.
x=.347; z=.025
ringmesh('mainHand','weaponMain','leatherDark',[(.80,x,z,.024,.023),(.83,x,z,.025,.024),(.94,x,z,.026,.025),(.96,x,z,.023,.023)],16)
for i in range(7):
 y=.81+i*.019;tube('mainHand','weaponMain','leatherEdge',[(x+.025*sin(t),y+.006*t/(2*pi),z+.024*cos(t)) for t in np.linspace(0,2*pi,21)],.0035,6)
ell('mainHand','weaponMain','bronze',(x,.975,z),(.042,.035,.031),18,10)
# swept guard
for s in [-1,1]:
 tube('mainHand','weaponMain','bronze',[(x,.785,z),(x+s*.065,.777,z),(x+s*.115,.79,z),(x+s*.143,.814,z)],.016,10)
 ell('mainHand','weaponMain','bronzeDark',(x+s*.143,.814,z),(.018,.021,.018),12,8)
# blade points downward, with separate facet materials
rings=[(.78,.041,.013),(.72,.058,.016),(.60,.054,.015),(.29,.048,.012),(.055,.035,.008),(-.035,.001,.001)]
# slightly tilt weapon forward so point is above ground. model y=.065 at point via shift of tip and slope.
verts=[]
for y,w,d in rings:
 y=.78-(.78-y)*.83;zz=z+(.78-y)*.22
 verts.extend([(x-w,y,zz),(x,y,zz+d),(x+w,y,zz),(x,y,zz-d)])
for i in range(len(rings)-1):
 for j in range(4):a=i*4+j;b=i*4+(j+1)%4;add('mainHand','weaponMain','bladeEdge' if j in [0,2] else 'blade',[verts[a],verts[b],verts[b+4],verts[a+4]],[(0,1,2),(0,2,3)])
# export mesh geometry with correct outward normals. Vertex winding in Babylon LH is clockwise,
# therefore runtime computes normals from reversed standard RH winding.
output={'rig':{k:{'parent':v[0],'pivot':v[1]} for k,v in rig.items()},'materials':palette,'meshes':[]}
for (g,s,m),(vs,fs) in parts.items():
 p=np.array(vs);
 if g=='head':p[:,1]-=.043
 if g=='torso' and m=='skin':p[:,1]=1.49+(p[:,1]-1.49)*.70
 p=p-np.array(rig[g][1]); f=np.array(fs);output['meshes'].append({'joint':g,'slot':s,'material':m,'positions':np.round(p.flatten(),5).tolist(),'indices':f.flatten().tolist()})
path=ROOT/'src/characters/hero-geometry.js';path.write_text('// Generated original hero geometry. Source: tools/create-hero.py\nexport default '+json.dumps(output,separators=(',',':'))+';\n',encoding='utf8')
print('mesh groups',len(parts),'triangles',sum(len(f) for v,f in parts.values()),'bytes',path.stat().st_size)
# Optional raw geometry export for offline inspection; not needed by the game.
import sys
if '--preview-json' in sys.argv:
 Path(sys.argv[sys.argv.index('--preview-json')+1]).write_text(json.dumps(output),encoding='utf8')
