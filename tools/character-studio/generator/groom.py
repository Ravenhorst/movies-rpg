"""Original V14 sculpt and grooming fields, in body-height units.
Front is positive y, z is relative to the measured eye centres.
No Blender dependency, so anatomical constraints can be tested independently.
"""
import math

def smooth(v):
    v=max(0.,min(1.,v)); return v*v*(3-2*v)

def g(x,c,w): return math.exp(-((x-c)/w)**2)

def face_delta_v13(x,y,z,eye_x=.023,eye_y=.045):
    """Localized adult facial planes, retaining the eyes and original body.
    No rescaling of the skull, limbs or neck. All deltas are in height units.
    """
    a=abs(x); sign=1 if x>=0 else -1
    front=smooth((y-.002)/.032)
    # Widen the lower mandible; preserve nose, lips and eyelids.
    jaw=g(a,.036,.018)*g(z,-.049,.016)*smooth((y+.012)/.023)
    chin=g(a,0,.020)*g(z,-.057,.012)*front
    cheek=g(a,.039,.012)*g(z,-.014,.009)*front
    hollow=g(a,.033,.011)*g(z,-.031,.010)*front
    brow=g(a,eye_x,.022)*g(z,.012,.007)*front
    bridge=g(a,0,.008)*g(z,-.006,.020)*front
    # Keep displacement tiny in the orbital opening and on the lip edges.
    lid=g(a,eye_x,.016)*g(z,0,.005)*g(y,eye_y,.012)
    lip=g(a,0,.021)*g(z,-.040,.006)
    safe=(1-.95*lid)*(1-.9*lip)
    dx=sign*(.0040*jaw+.0011*cheek)*safe
    dy=(.0028*brow+.0020*cheek-.0025*hollow+.0021*chin+.0014*bridge)*safe
    dz=(-.0018*chin-.0009*jaw)*safe
    # Reduce the overly protruding lip pad without moving the mouth opening vertically.
    mouth_pad=g(a,0,.020)*g(z,-.040,.010)*front
    dy-=.0015*mouth_pad
    return dx,dy,dz

def face_delta(x,y,z,eye_x=.023,eye_y=.045):
    """Adult face with defined midface planes, less round cheeks and a calmer mouth.
    Keep the eye socket opening fixed; the lower face remains close to V13 so
    the approved beard pattern can be regenerated against the same anatomy.
    """
    dx,dy,dz=face_delta_v13(x,y,z,eye_x,eye_y)
    a=abs(x); sign=1 if x>=0 else -1
    front=smooth((y-.005)/.027)
    # Stronger cheekbone with a distinct plane below, not an inflated cheek.
    zyg=g(a,.036,.012)*g(z,-.009,.010)*front
    buccal=g(a,.030,.016)*g(z,-.022,.010)*front
    temple=g(a,.047,.012)*g(z,.018,.018)*front
    brow=g(a,eye_x,.018)*g(z,.013,.008)*front
    # Nasal bridge and tip have different profiles, protecting the nostril/lips.
    nasal=g(a,0,.008)*g(z,-.011,.016)*front
    tip=g(a,0,.010)*g(z,-.022,.006)*front
    # Eyeballs and the innermost eyelid contour are not scaled or translated.
    orbital=g(a,eye_x,.015)*g(z,0,.006)*g(y,eye_y,.015)
    safe=1-.99*orbital
    # Protect sideburns and the lower cheek while defining the central midface.
    midface=smooth((z+.038)/.014)*(1-smooth((a-.042)/.012))
    dx+=sign*(.0017*zyg-.0014*buccal-.0014*temple)*safe*midface
    dy+=(.0024*zyg-.0038*buccal+.0021*brow+.0020*nasal-.0012*tip)*safe*midface
    dz+=.0013*zyg*safe*midface
    # Subtle reduction of the protruding upper/lower lip pad, with no change
    # to the mouth opening height. Beard roots are fitted after this morph.
    mouth=g(a,0,.017)*g(z,-.041,.008)*front
    dy-=.0010*mouth
    return dx,dy,dz


def hairline(theta):
    # Front is lower in the middle; recessed temples and a distinct undercut
    # above the ear. The nape is a soft taper, not one circular cap perimeter.
    a=abs(math.atan2(math.sin(theta),math.cos(theta)))
    knots=((0,.031),(.24,.032),(.50,.039),(.78,.046),(1.0,.047),(1.30,.044),(1.55,.041),(1.80,.030),(2.05,.017),(2.35,.003),(2.70,-.007),(math.pi,-.011))
    for (x,y),(xx,yy) in zip(knots,knots[1:]):
        if a<=xx:
            t=smooth((a-x)/(xx-x)); z=y+(yy-y)*t; break
    else: z=knots[-1][1]
    return z+.0016*math.sin(theta)+.00085*math.sin(3*theta+.6)+.00042*math.sin(11*theta-.4)

# Shared linear RGB pigment palette. All visible fibre geometry uses the same
# material instances, including the tail, eyebrows and facial growth.
FIBRE_PALETTE=((.026,.014,.0078),(.021,.011,.0062),(.031,.017,.0095),(.036,.020,.0115),(.024,.013,.0072))
FIBRE_ROUGHNESS=.83
FIBRE_SPECULAR=.22
FIBRE_WEIGHTS=(6,3,3,1,3)

def sideburn_distance(x,y,z):
    """Narrow preauricular strip, not a circular cheek patch.
    Angle changes gently with height to follow the front edge of the ear.
    """
    a=abs(x); theta=abs(math.atan2(x,y))
    t=smooth((z+.038)/.059)
    center=1.38-.12*t
    halfwidth=.235-.105*t
    lateral=(halfwidth-abs(theta-center))*.048
    return min(lateral,z+.042,.025-z,a-.033,.058-a)

def sideburn_blend(x,y,z):
    return smooth(sideburn_distance(x,y,z)/.0035)

def beard_distance(x,y,z):
    a=abs(x); theta=abs(math.atan2(x,y))
    # Natural cheek line, curving from mouth corners to the lower sideburn.
    # Lower neckline wraps under the jaw, rather than forming a rectangular patch.
    t=smooth((a-.010)/.042)
    upper=-.041+.025*t+.0005*math.sin(100*a)
    lower=-.069+.011*smooth(a/.054)+.014*smooth((theta-.65)/.95)
    rear=(1.72-theta)*.023
    jaw=min(upper-z,z-lower,rear,.061-a)
    # Soft but narrow natural mouth opening; a connected, fuller moustache.
    lip=(math.sqrt((a/.0168)**2+((z+.040)/.0048)**2)-1)*.008
    jaw=min(jaw,lip)
    centre=-.0295-.0062*(a/.025)**2
    moustache=min(.0055-abs(z-centre),.027-a,y-.012,lip)
    connector=(1-math.sqrt(((a-.021)/.0095)**2+((z+.038)/.016)**2))*.013
    connector=min(connector,lip,y-.008)
    sideburn=sideburn_distance(x,y,z)
    soul=min((1-math.sqrt((a/.010)**2+((z+.050)/.010)**2))*.008,lip,y-.006)
    return max(jaw,moustache,connector,sideburn,soul)

def follicle_density(d,fade=.007):
    return smooth(d/fade)

def lock_profile(t):
    """Smooth raised sweep from flush roots to a gathered tie."""
    t=max(0,min(1,t))
    return smooth(t/.16)*smooth((1-t)/.18)*(1-.40*t)


def scalp_taper(theta, depth):
    """A low-profile undercut at the sides, full swept lengths above it."""
    a=abs(math.atan2(math.sin(theta),math.cos(theta)))
    side=smooth((a-.60)/.55)
    return (1-side)+side*(.10+.90*smooth((depth-.004)/.037))


def scalp_volume(theta,depth,z):
    """Asymmetric swept quiff, lower sides and a rounded back.
    All lengths are fractions of body height, including the root transition.
    """
    crown=smooth((z-.026)/.038)
    rise=smooth(depth/.014)
    front=max(0.,math.cos(theta))
    # Broad swept sections, not a row of equally sized radial ridges.
    sweep=.77+.23*math.sin(theta+.55)
    section=.88+.12*math.cos(3*theta+.7)*math.cos(18*z+theta)
    front_lift=.0080*front**1.5*crown*sweep
    rear_lift=.0020*crown
    return .00012+rise*(.00065+rear_lift+front_lift)*section*(.24+.76*scalp_taper(theta,depth))


def short_root_coverage(theta,depth):
    """Wide soft undercut below the longer strands, confined to sides/nape."""
    side=smooth((abs(math.atan2(math.sin(theta),math.cos(theta)))-.66)/.49)
    return side*smooth((depth+.031)/.022)*(1-.70*smooth(depth/.020))


def guide_sweep(theta,row,u):
    """Coherent, slightly asymmetric section flow; vanishes at the tie."""
    envelope=math.sin(math.pi*max(0.,min(1.,u)))
    return envelope*(.063+.040*math.sin(2*theta+.30)+.012*math.sin(row*.9+theta))


def beard_growth(x,y,z,d):
    """Narrow facial regions need a shorter density ramp than the broad jaw."""
    a=abs(x)
    moustache=smooth((.030-a)/.008)*g(z,-.031-.004*(a/.025)**2,.009)*smooth((y-.010)/.015)
    connector=g(a,.022,.008)*g(z,-.040,.013)*smooth((y-.008)/.012)
    sideburn=sideburn_blend(x,y,z)
    narrow=max(moustache,connector,sideburn)
    fade=.0062-.0037*narrow
    density=follicle_density(d,fade)
    # The upper strip blends into the short scalp roots, rather than forming
    # a second dense beard island. Keep the lower jaw unchanged.
    upper=smooth((z+.027)/.045)
    density*=1-.62*upper*sideburn
    return density, moustache, sideburn
