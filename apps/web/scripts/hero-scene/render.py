"""Renders the home page's pictures from a 3D scene that follows the sample prompt.

    pip install bpy pillow scipy fonttools brotli
    python -c "from fontTools.ttLib import TTFont; f = TTFont('../../src/app/fonts/rozha-one-latin.woff2'); f.flavor = None; f.save('rozha.ttf')"
    mkdir renders
    python render.py wide 2400 140 renders/wide.png          # also: wide-depth 800 8
    python render.py tall 1080 64 renders/tall.png           # also: tall-depth 450 8
    python render.py close 1900 56 renders/close.png
    python render.py closetall 1000 56 renders/closetall.png
    python render.py glass 760 72 renders/glass.png          # sill 1400, pane 1400, bulb 640
    python finish.py wide tall close closetall steam glass sill pane bulb

Arguments: shot, width, samples, file. "-depth" makes the grey picture the page uses for depth.
"""
import bpy, os, sys, math, random
shot, W, S, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
depth = shot.endswith('-depth'); shot = shot.replace('-depth','')
FONT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'rozha.ttf')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; col=sc.collection
def srgb(h): 
    v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in v)+(1,)
def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m,m.node_tree,b
def add(o,m=None):
    col.objects.link(o)
    if m: o.data.materials.append(m)
    return o
def lathe(name,pts,m,seg=160):
    vs=[];fs=[];n=len(pts)
    for i in range(seg):
        a=2*math.pi*i/seg
        vs+=[(r*math.cos(a),r*math.sin(a),z) for r,z in pts]
    for i in range(seg):
        j=(i+1)%seg
        for k in range(n-1): fs.append((i*n+k,j*n+k,j*n+k+1,i*n+k+1))
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.polygons.foreach_set('use_smooth',[True]*len(fs)); me.update()
    return add(bpy.data.objects.new(name,me),m)
def box(name,size,loc,m,bev=.02):
    x,y,z=[s/2 for s in size]
    v=[(a*x,b*y,c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    o=add(bpy.data.objects.new(name,me),m); o.location=loc
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4
    return o
def sphere(name,loc,scale,m,sub=4):
    import bmesh
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=add(bpy.data.objects.new(name,me),m); o.location=loc; o.scale=scale; return o
def area(loc,target,size,power,color):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=srgb(color)[:3]
    o=add(bpy.data.objects.new('a',l)); o.location=loc
    from mathutils import Vector
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o

# materials
wood,nt,b=mat('wood',Roughness=.3,Specular_IOR_Level=.6)
N=nt.nodes.new; L=nt.links.new
tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.55,7,7)
nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.2; nz.inputs['Detail'].default_value=9; nz.inputs['Distortion'].default_value=.7
cr=N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[1].position=.75
cr.color_ramp.elements[0].color=srgb('1d120c'); cr.color_ramp.elements[1].color=srgb('6b4228')
L(tc.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],nz.inputs['Vector']); L(nz.outputs[0],cr.inputs[0]); L(cr.outputs[0],b.inputs['Base Color'])
wet=N('ShaderNodeTexNoise'); wet.inputs['Scale'].default_value=.9; wet.inputs['Detail'].default_value=3; L(tc.outputs['Object'],wet.inputs['Vector'])
wr=N('ShaderNodeMapRange'); wr.inputs[1].default_value=.42; wr.inputs[2].default_value=.58; wr.inputs[3].default_value=.06; wr.inputs[4].default_value=.42
L(wet.outputs[0],wr.inputs[0]); L(wr.outputs[0],b.inputs['Roughness'])
bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.18; bp.inputs['Distance'].default_value=.03; L(nz.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])

steel,nt,b=mat('steel',Base_Color=srgb('d9d6d0'),Metallic=1,Roughness=.17,Anisotropic=.6)
N=nt.nodes.new; L=nt.links.new
tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,90); nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=3
L(tc.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],nz.inputs['Vector'])
bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.05; bp.inputs['Distance'].default_value=.01; L(nz.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
chai,nt,b=mat('chai',Base_Color=srgb('b06a34'),Roughness=.16,Subsurface_Weight=.35,Subsurface_Scale=.05)
N=nt.nodes.new; L=nt.links.new
tc=N('ShaderNodeTexCoord'); nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=3.5; nz.inputs['Detail'].default_value=8; nz.inputs['Distortion'].default_value=1.6
cr=N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.35; cr.color_ramp.elements[1].position=.72
cr.color_ramp.elements[0].color=srgb('9a5526'); cr.color_ramp.elements[1].color=srgb('cf9058')
L(tc.outputs['Object'],nz.inputs['Vector']); L(nz.outputs[0],cr.inputs[0]); L(cr.outputs[0],b.inputs['Base Color'])
foam,_,_=mat('foam',Base_Color=srgb('e0b184'),Roughness=.25,Subsurface_Weight=.5,Subsurface_Scale=.03)
letter,_,_=mat('letter',Base_Color=srgb('ede4d3'),Roughness=.42,Coat_Weight=.3)
water,_,_=mat('water',Roughness=.0,IOR=1.33,Transmission_Weight=1)
bead=bpy.data.materials.new('bead'); bead.use_nodes=True; n=bead.node_tree; n.nodes.clear()
_t=n.nodes.new('ShaderNodeBsdfTransparent'); _g=n.nodes.new('ShaderNodeBsdfGlossy'); _g.inputs['Roughness'].default_value=.03; _f=n.nodes.new('ShaderNodeFresnel'); _f.inputs[0].default_value=1.5
_x=n.nodes.new('ShaderNodeMixShader'); _o=n.nodes.new('ShaderNodeOutputMaterial')
n.links.new(_f.outputs[0],_x.inputs[0]); n.links.new(_t.outputs[0],_x.inputs[1]); n.links.new(_g.outputs[0],_x.inputs[2]); n.links.new(_x.outputs[0],_o.inputs[0])
dew,_,_=mat('dew',Base_Color=srgb('cfe3e6'),Roughness=.04,Alpha=.34,IOR=1.45,Specular_IOR_Level=1)
glassm,_,_=mat('glass',Roughness=.0,IOR=1.45,Transmission_Weight=1,Base_Color=srgb('dfeeee'))
brass,_,_=mat('brass',Base_Color=srgb('c98a3c'),Metallic=1,Roughness=.25)
bisc,_,_=mat('bisc',Base_Color=srgb('c98b4b'),Roughness=.7)
green,_,_=mat('green',Base_Color=srgb('6f7d3a'),Roughness=.6)
def emit(c,s):
    m=bpy.data.materials.new('e'); m.use_nodes=True; n=m.node_tree; n.nodes.clear()
    e=n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=srgb(c); e.inputs[1].default_value=s
    o=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(e.outputs[0],o.inputs[0]); return m

def tumbler():
    p=[(0,.0),(.285,0),(.30,.012)]
    def r(z): return .30+.115*(z/1.12)
    for z0 in (.30,.36,.80,.86):  # engraved rings
        p+=[(r(z0-.012),z0-.012),(r(z0)-.012,z0),(r(z0+.012),z0+.012)]
    p+=[(r(1.1),1.10),(r(1.1)+.016,1.108),(r(1.1)+.02,1.124),(r(1.1)+.006,1.136),(r(1.1)-.012,1.126),(r(1.05)-.014,1.05),(r(.1)-.014,.06),(0,.05)]
    # dense walls so the smooth shading stays clean
    q=[]
    for a,bb in zip(p,p[1:]):
        n=max(1,int(math.dist(a,bb)/.03)); q+=[(a[0]+(bb[0]-a[0])*i/n,a[1]+(bb[1]-a[1])*i/n) for i in range(n)]
    lathe('tumbler',q+[p[-1]],steel)
    R=r(.99)-.014
    lathe('chai',[(0,.99),(R*.5,.99),(R*.85,.991),(R*.95,.995),(R,1.006)],chai)
    random.seed(4)
    for i in range(90):
        a=random.gauss(2.4,.9); d=R*(1-abs(random.gauss(0,.05))-.03); s=random.uniform(.006,.02)
        sphere('f',(d*math.cos(a),d*math.sin(a),.995),(s,s,s*.5),foam,2)
def drops(n,w,h,z0,y,seed=1,flat=False,x0=0):
    random.seed(seed)
    for i in range(n):
        s=random.choice([.008,.012,.016,.022,.03])*random.uniform(.8,1.4)
        x=x0+random.uniform(-w,w); z=random.uniform(0,h)
        if flat: sphere('d',(x,z,z0),(s*1.7,s*1.7,s*.9),dew,3)
        else: sphere('d',(x,y,z0+z),(s,s*.5,s*random.uniform(1,1.9)),water,3)
def text(size,loc,width=None,tall=1,word='PROMPT'):
    cu=bpy.data.curves.new('t','FONT'); cu.font=bpy.data.fonts.load(FONT); cu.body=word; cu.size=size; cu.extrude=.07; cu.bevel_depth=.012; cu.bevel_resolution=3
    cu.align_x='CENTER'; cu.space_character=1.02
    o=add(bpy.data.objects.new('t',cu),letter); o.rotation_euler=(math.pi/2,0,0); o.location=loc
    bpy.context.view_layer.update()
    if width:
        k=width/o.dimensions.x; o.scale=(k,k*tall,1)
    return o
def sill(w=14,d=3.2,y=.1): box('sill',(w,d,.22),(0,y,-.11),wood,.035)

world=bpy.data.worlds.new('w'); sc.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=srgb('16303a'); world.node_tree.nodes['Background'].inputs[1].default_value=.25
cam=bpy.data.cameras.new('c'); co=add(bpy.data.objects.new('c',cam)); sc.camera=co
def look(loc,tgt,lens,f=None,focus=None):
    from mathutils import Vector
    co.location=loc; co.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); cam.lens=lens
    cam.sensor_fit='HORIZONTAL'
    if f and not depth:
        cam.dof.use_dof=True; cam.dof.aperture_fstop=f; cam.dof.focus_distance=(Vector(focus)-Vector(loc)).length
H=W
if shot in('wide','tall','close','closetall'):
    tall='tall' in shot
    sill(14,7,-1.6) if tall else sill()
    tumbler()
    # rain that reached the sill
    random.seed(9)
    for i in range(150):
        s=random.choice([.01,.016,.024,.04])*random.uniform(.7,1.3); x=random.uniform(-3.2,3.2); y=random.uniform(-1.3,1.3)
        if math.hypot(x,y)>.36: sphere('p',(x,y,0),(s*1.3,s*1.2,s*.35),bead,3)
    if shot=='tall': text(1,(0,.75,.9),2.02,2.5)
    elif shot=='wide': text(1,(-1.25,.75,.02),1.98,1.75,'PRO'); text(1,(1.3,.75,.02),2.08,1.75,'MPT')
    drops(420 if not tall else 300,3.6 if not tall else 1.6,4.4,0,1.87,3)
    random.seed(21)  # the lane outside, far out of focus
    for i in range(70):
        c=random.choice(['f2a93b','f2a93b','ffce7a','7fb7c9','4f8fa6','e8dcc4'])
        sphere('k',(random.uniform(-9,9),random.uniform(9,15),random.uniform(.2,6.2)),(random.uniform(.08,.3),)*3,emit(c,random.uniform(6,22)),2)
    bk=box('back',(60,.1,30),(0,19,6),emit('1d4350',.55))
    # very near the lens
    if not tall:
        sphere('kettle',(-1.5,-2.5,.42),(.5,.5,.42),brass,5)
        for i in range(7): box('bis',(.62,.42,.07),(1.36+.03*i,-2.45,.05+.085*i),bisc,.03).rotation_euler=(0,0,.5+.15*i)
        for i,(x,y) in enumerate([(.95,-2.1),(1.05,-2.45),(-.85,-2.6)]): sphere('el',(x,y,.05),(.1,.05,.05),green,3).rotation_euler=(0,0,i*1.1)
    else:
        sphere('kettle',(-1.12,-1.9,.25),(.42,.42,.36),brass,5)
        for i in range(3): box('bis',(.5,.34,.06),(1.0+.02*i,-1.85,.04+.07*i),bisc,.03).rotation_euler=(0,0,.5+.15*i)
    area((-3.6,-1.3,3.6),(0,.3,.6),.55,330,'ffb45a')   # the lamp
    area((3.2,.9,2.2),(0,0,.6),1.8,120,'6fb4cc'); area((-2.6,-3.2,1.2),(0,0,.6),.9,60,'ffc27a')
    area((0,-3.4,3.4),(0,0,.6),3,14,'ffd9a8')
    if shot=='wide': look((0,-6.3,1.95),(0,0,.86),50,1.0,(0,-.35,.8)); H=W*11//16
    elif shot=='tall': look((0,-6.0,1.5),(0,0,.98),80,1.5,(0,-.35,.8)); H=W*16//9
    elif shot=='close': look((-.35,-2.35,2.0),(-.55,.05,.98),42,1.8,(0,-.2,1.0)); H=W*9//16
    else: look((.15,-2.6,2.2),(0,.05,.93),84,2.2,(0,-.2,1.0)); H=W*16//9
else:
    sc.render.film_transparent=True
    world.node_tree.nodes['Background'].inputs[1].default_value=.5
    area((-1.8,-4.5,-2.6),(0,0,.3),2,150,'ffc27a'); area((2.4,-3.6,-2.2),(0,0,.3),1,40,'8fc4d6'); area((0,1.5,4),(0,0,0),1.5,110,'ffd9a8')
    area((-3,-2.2,3.2),(0,0,.4),1.0,240,'ffb45a'); area((3,1.2,2),(0,0,.4),2,130,'5aa0b8'); area((-2.2,-4,.9),(0,0,.5),1.5,90,'ffc27a'); area((2.6,-3.4,.7),(0,0,.5),.9,26,'8fc4d6')
    if shot=='sill':
        box('s',(2.5,1.3,.2),(0,0,-.1),wood,.03); random.seed(5)
        for i in range(46):
            s=random.choice([.01,.018,.03])*random.uniform(.8,1.3); sphere('p',(random.uniform(-1.1,1.1),random.uniform(-.55,.55),0),(s*1.3,s*1.2,s*.35),bead,3)
        t=(0,0,-.1); H=W//2; w=3.0
    if shot=='glass': tumbler(); t=(0,0,.56); H=W*3//2; w=1.0
    if shot=='pane':
        sc.cycles.film_transparent_glass=True
        box('p',(2.1,1.3,.05),(0,0,0),glassm,.02); drops(120,.98,1.16,.03,0,8,True)
        for o in list(col.objects):
            if o.name.startswith('d'): o.location.y-=.58
        for s,l in(((2.24,.07,.09),(0,.68,0)),((2.24,.07,.09),(0,-.68,0)),((.07,1.3,.09),(1.09,0,0)),((.07,1.3,.09),(-1.09,0,0))): box('fr',s,l,wood,.012)
        t=(0,0,0); H=W//2; w=2.7
    if shot=='bulb':
        sc.cycles.film_transparent_glass=True
        lathe('bulb',[(0,-.30),(.12,-.285),(.22,-.22),(.275,-.1),(.28,0),(.25,.12),(.18,.24),(.125,.33),(.115,.38)],glassm)
        lathe('cap',[(.118,.37),(.125,.39),(.115,.41),(.128,.43),(.115,.45),(.128,.47),(.115,.49),(.13,.52),(.17,.55),(.17,.78),(.12,.84),(.03,.86),(.0,.861)],brass)
        import bmesh
        cu=bpy.data.curves.new('fil','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0045; sp=cu.splines.new('POLY'); sp.points.add(39)
        for i,p in enumerate(sp.points):
            a=i/39; p.co=(-.11+.22*a,.03*math.sin(a*60),.02+.07*math.cos(a*math.pi*7),1)
        add(bpy.data.objects.new('fil',cu),emit('ffa030',9))
        lathe('stem',[(.03,.36),(.025,.15),(.01,.1)],glassm)
        t=(0,0,.27); H=W*5//4; w=1.05
    look((0,-9,4.3+t[2]),t,50); cam.type='ORTHO'; cam.ortho_scale=w
    if W<H: cam.sensor_fit='HORIZONTAL'
r=sc.render; r.engine='CYCLES'; r.resolution_x=W; r.resolution_y=H; r.resolution_percentage=100
c=sc.cycles; c.samples=S; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=10; c.transmission_bounces=8; c.transparent_max_bounces=8; c.sample_clamp_indirect=6; c.use_adaptive_sampling=True
c.caustics_refractive=False; c.caustics_reflective=False
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=0
if depth:
    # near is white. Written by a flat material, so it needs no compositor.
    m=bpy.data.materials.new('z'); m.use_nodes=True; n=m.node_tree; n.nodes.clear()
    cd=n.nodes.new('ShaderNodeCameraData'); mr=n.nodes.new('ShaderNodeMapRange'); e=n.nodes.new('ShaderNodeEmission'); o=n.nodes.new('ShaderNodeOutputMaterial')
    from mathutils import Vector
    mr.inputs[1].default_value=3.2; mr.inputs[2].default_value=9; mr.inputs[3].default_value=1; mr.inputs[4].default_value=0
    n.links.new(cd.outputs['View Z Depth'],mr.inputs[0]); n.links.new(mr.outputs[0],e.inputs[0]); n.links.new(e.outputs[0],o.inputs[0])
    for ob in list(col.objects):
        if ob.name.startswith(('d','p')) and not ob.name.startswith('pane'): bpy.data.objects.remove(ob); continue
    bpy.context.view_layer.material_override=m
    sc.view_settings.view_transform='Raw'; sc.view_settings.look='None'; c.samples=8; c.use_denoising=False; c.max_bounces=0
r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA' if r.film_transparent else 'RGB'
r.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
