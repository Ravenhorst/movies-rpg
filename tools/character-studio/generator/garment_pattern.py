"""Original parametric two-leg shorts pattern, independent of Blender.
Coordinates: X lateral, Y forward, Z up; all measured in body heights.
"""
import math
from collections import Counter


def shorts_pattern(section, n=48):
    if n % 4: raise ValueError('Ring resolution must be divisible by 4')
    hem, waist, crotch = .326, .544, .451
    wx0, wx1, wy0, wy1 = section(waist)
    wc = (wy0+wy1)/2
    wrx = max(abs(wx0),abs(wx1))+.010
    wry = (wy1-wy0)/2+.010
    verts, faces, shared = [], [], {}
    levels=(0,.045,.16,.34,.53,.70,.84,.94,1.)
    def smooth(a):
        a=max(0,min(1,a));return a*a*(3-2*a)
    for sign in (-1,1):
        rings=[]
        for t in levels:
            # Measure each thigh in its own cross section. Upper hip and crotch use the pattern.
            sample=hem+(min(t,.72)/.72)*(.443-hem)
            x0,x1,y0,y1=section(sample,sign)
            lc=sign*(x0+x1)/2;ly=(y0+y1)/2
            rx=(x1-x0)/2+.010;ry=(y1-y0)/2+.012
            ring=[]
            for j in range(n):
                theta=2*math.pi*j/n;co=math.cos(theta);si=math.sin(theta)
                inner=co<=1e-8
                # The two pieces share the rise seam from front waist, down under
                # the crotch and back to the rear waist. Outer semicircles form waist opening.
                topx=0. if inner else sign*wrx*co**.84
                topy=wc+wry*math.copysign(abs(si)**.86,si)
                topz=waist-(waist-crotch)*max(0,-co)**.78
                if inner and t==1. and j in shared:
                    ring.append(shared[j]);continue
                # The lower legs have separate loose oval cross sections, upper panels
                # smoothly merge into the waist and rise instead of tracing bare anatomy.
                blend=smooth((t-.45)/.55)
                lx=sign*(lc+rx*co); y=ly+ry*si
                x=lx*(1-blend)+topx*blend;y=y*(1-blend)+topy*blend
                z=hem+(topz-hem)*t
                # Controlled fold lobes near the hips, tapering at cuffs and waist.
                if t<1:
                    fold=.0022*math.sin(math.pi*t)**2*math.sin(3*theta+7*t+sign*.8)
                    x+=sign*co*fold;y+=si*fold
                    # Keep inner surfaces on their own side until the stitched rise.
                    x=sign*max(.0015*(1-t),sign*x)
                idx=len(verts);verts.append((x,y,z));ring.append(idx)
                if inner and t==1.:shared[j]=idx
            rings.append(ring)
        for a,b in zip(rings,rings[1:]):
            for j in range(n):
                k=(j+1)%n;f=(a[j],a[k],b[k],b[j])
                faces.append(f if sign>0 else tuple(reversed(f)))
    # Validate that there are precisely three open loops (waist and both cuffs).
    edgecounts=Counter(tuple(sorted((a,b))) for f in faces for a,b in zip(f,f[1:]+f[:1]))
    if max(edgecounts.values())!=2:raise RuntimeError('Invalid shorts edge incidence')
    boundary={e for e,count in edgecounts.items() if count==1}
    adj={}
    for a,b in boundary:adj.setdefault(a,set()).add(b);adj.setdefault(b,set()).add(a)
    if any(len(v)!=2 for v in adj.values()):raise RuntimeError('Open garment seam')
    unseen=set(adj);loops=0
    while unseen:
        todo=[unseen.pop()];loops+=1
        while todo:
            for v in adj[todo.pop()]:
                if v in unseen:unseen.remove(v);todo.append(v)
    if loops!=3:raise RuntimeError(f'Expected three garment openings, found {loops}')
    return verts,faces
