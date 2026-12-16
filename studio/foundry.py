import bpy,bmesh,random,os
from math import sin,cos,tau,exp,sqrt,pi
from mathutils import Vector as V
from collections import defaultdict
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(72)
R=random.random
path=os.path.abspath("game/data")
geo=defaultdict(lambda:[[],[]])
colors=dict(lens=0xaf0015,trim=0x232531,pearl=0xe9f6ff,lacquer=0xef371b,obsidian=0x0b0e18,glass=0x091828,rubber=0x13151a,alloy=0xa1a9bf,titanium=0x373849,brass=0xca823d,red=0xf40818,brake=0xff2631,ice=0xbfffff,amber=0xff911e,motor=0x124172,white=0xf5eee2,coat=0x32415d,skin=0xb57863,pants=0x151524,lime=0x8fffba,teal=0x07e9fa)
mats={}
for name,c in colors.items():
    m=bpy.data.materials.new(name);m.diffuse_color=[((c>>i&255)/255)**2.2 for i in [16,8,0]]+[1]
    m.metallic=.85 if name in ['alloy','brass','titanium'] else .35
    m.roughness=.18 if name in ['lacquer','glass'] else .38
    mats[name]=m
def finish(name):
    vertices=[];polys=[];indices=[]
    for i,(m,(v,f)) in enumerate(geo.items()):
        offset=len(vertices);vertices.extend(v)
        polys.extend([tuple(offset+k for k in face) for face in f]);indices.extend([i]*len(f))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],polys)
    for key in geo:mesh.materials.append(mats[key])
    mesh.polygons.foreach_set('material_index',indices)
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.00003)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    for f in bm.faces:f.smooth=True
    for e in bm.edges:e.smooth=not e.is_manifold or e.calc_face_angle()<.705
    bm.to_mesh(mesh);bm.free();mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
    geo.clear();return ob
def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('studio/'+name+'.blend'))
    bpy.ops.export_scene.gltf(filepath=path+'/'+name+'.glb',export_format='GLB',export_yup=True)
    for obj in list(bpy.data.objects):bpy.data.objects.remove(obj,do_unlink=True)
def surface(m,n,l,sampler):
    v,f=geo[m]
    for j in range(l+1):
        for i in range(n+1):
            x,y,z=sampler(i/n,j/l)
            k=len(v);v.append((x,-z,y))
            if j and i:f.append((k-n-2,k-1,k,k-n-1))
def ell(m,x,y,z,a,b,c,n=12):
    surface(m,n,n//2,lambda u,t:(x+a*sin(t*pi)*cos(tau*u),y+b*cos(t*pi),z+c*sin(t*pi)*sin(tau*u)))
def mix(a,b,t):return a+t*(b-a)
def stick(m,start,end,r,q=None,n=8,cap=True):
    a,b=V(start),V(end);q=r if q is None else q
    d=(b-a).normalized();x=d.orthogonal().normalized();y=d.cross(x)
    def point(u):return cos(u*tau)*x+sin(u*tau)*y
    surface(m,n,1,lambda u,t:a+(b-a)*t+point(u)*mix(r,q,t))
    if cap:
        for pos,radius in [(a,r),(b,q)]:surface(m,n,1,lambda u,t:pos+point(u)*(t*radius))
def curve(seq,t):
    a=min(1,max(0,t))*(len(seq)-1);i=min(len(seq)-2,int(a));f=a-i
    P,Q,U,W=[V(seq[min(max(k,0),len(seq)-1)]) for k in range(i-1,i+3)]
    return Q+.5*f*(U-P+f*(2*P-5*Q+4*U-W+f*(3*(Q-U)+W-P)))
def tube(m,seq,r,q=None,sides=6,count=None):
    q=r if q is None else q
    def fn(u,v):
        t=(curve(seq,v+.0001)-curve(seq,v-.0001)).normalized()
        a=t.cross(V((0,1,.01))).normalized()
        return curve(seq,v)+mix(r,q,v)*(a*cos(u*tau)+t.cross(a)*sin(u*tau))
    surface(m,sides,count or len(seq)*3,fn)
def box(m,x,y,z,w,h,d,r=.01):
    r=min(r,w*.493,h*.493,d*.493)
    ring=[]
    for i in range(4):
        for j in range(4):
            a=pi*.5*(i+j/3)
            ring.append(((w/2-r)*(1 if i in [0,3] else -1),(h/2-r)*(1 if i<2 else -1),cos(a),sin(a)))
    ring.append(ring[0])
    def sample(u,t):
        px,py,c,s=ring[round(16*u)]
        zz,k=[(-d/2,.05),(-d/2+r*.27,.72),(-d/2+r,1),(d/2-r,1),(d/2-r*.27,.72),(d/2,.05)][round(t*5)]
        return x+px+c*k*r,y+py+s*k*r,z+zz
    surface(m,16,5,sample)
    for t in [0,1]:surface(m,16,1,lambda u,f:V((x,y,z+(t-.5)*d)).lerp(V(sample(u,t)),f))
def g(x,s):return exp(-((x/s)**2))
def tyre(side):
    def revolve(m,path,n=48):
        def fn(u,v):
            x,r=path[round(v*(len(path)-1))]
            return side*x,sin(tau*u)*r,cos(tau*u)*r
        surface(m,n,len(path)-1,fn)
    revolve('rubber',[(-.135,.246),(-.151,.306),(-.123,.348),(-.104,.355),(.106,.355),(.13,.346),(.145,.313),(.141,.267)])
    for j in range(4):revolve('obsidian',[(j*.052-.081,.356),(j*.052-.074,.356)])
    revolve('alloy',[(.12,.249),(.149,.26),(.155,.28),(.138,.284),(.13,.26)])
    revolve('obsidian',[(.122,.259),(-.11,.259),(-.11,0)])
    revolve('alloy',[(.157,.258),(.164,.263),(.163,.274),(.155,.278)],64)
    revolve('titanium',[(.102,0),(.102,.22),(.079,.22)])
    revolve('alloy',[(.127,.052),(.16,.056),(.166,0)])
    ell('red',side*.113,.035,.184,.022,.113,.049)
    for i in range(5):
        a=tau*i/5
        for s in [-1,1]:
            def fn(u,v):
                th=a+s*(.094+.083*v)+(u-.5)*(.32-.196*v)+v*.045
                r=.042+.226*v
                return side*(.156+.015*sin(pi*v)+.006*sin(pi*u)),r*sin(th),r*cos(th)
            surface('alloy',4,7,fn)
            for u in [0,1]:surface('titanium',7,1,lambda v,t:V(fn(u,v))-V((side*t*.021,0,0)))
    for i in range(5):ell('obsidian',side*.167,.038*cos(tau*i/5),.038*sin(tau*i/5),.008,.009,.009,8)
    for i in range(28):ell('obsidian',side*.103,.18*cos(tau*i/28),.18*sin(tau*i/28),.003,.006,.006,6)
    finish('Right' if side>0 else 'Left')
for s in [-1,1]:tyre(s)
for model in range(2):
    fast=model==1
    axle=1.39 if fast else 1.32
    length=2.285 if fast else 2.188
    def width(z):return .956+fast*.035+.116*g(z-axle,.61)+.081*g(z+axle,.53)-.038*g(abs(z)-length,.38)
    def height(z):return .856+.135*g(z-1.49,.86)-.184*g(z+length,.426)+.054*g(z+axle,.5)-fast*.039
    def top(t,z):
        a=abs(t)
        return t*width(z),height(z)-.038*a**14+.032*g(a-.82,.154)+.045*g(z+1.3,.67)*a*a,z
    def bottom(z):
        d=abs(abs(z)-axle)
        return .36+sqrt(.393**2-d*d) if d<.393 else max(.137,.356-(d-.393)*4.7)
    def flank(s,t,z):
        x,y,z=top(s,z)
        k,q=curve([(0,0),(.026,.083),(.023,.161),(.018,.246),(-.014,.51),(-.023,.789),(.014,.955),(.008,1)],t)
        near=g(z-length,.31)
        return x+s*(k+near*q*.025),mix(y,bottom(z),q),z
    surface('lacquer',64,116,lambda u,v:top(u*2-1,(v*2-1)*length))
    for s in [-1,1]:
        surface('lacquer',19,270,lambda u,v:flank(s,u,(v*2-1)*length))
        for z in [-axle,axle]:
            pts=[(s*(width(z+.393*cos(j*pi/34))+.009),.355+.397*sin(j*pi/34),z+.393*cos(j*pi/34)) for j in range(35)]
            tube('lacquer',pts,.024,count=52)
            tube('obsidian',[(x-s*.043,y-.037,c) for x,y,c in pts],.052,count=44)
        tube('obsidian',[(s*1.022,.135,-.99),(s*(.977+.034*model),.115,0),(s*1.069,.151,1)],.048)
        tube('lacquer',[(s*1.03,.206,-.91),(s*(.979+.025*model),.17,-.08),(s*1.065,.239,.977)],.043)
        tube('obsidian',[flank(s,t,z) for t,z in [(.05,-.81),(.34,-.79),(.72,-.76),(.832,-.502),(.822,.48),(.62,.713),(.19,.734),(.027,.752)]],.0035)
        ell('titanium',s*(width(.506)+.013),.736,.506,.022,.015,.101)
        if fast:
            def duct(u,v):
                z=.256+.65*v-.102*u
                h=.258+.232*v+(.063+.103*v)*u
                return s*(width(z)-.002+.025*v),h,z
            surface('trim',8,18,duct)
            for j in [.22,.55,.87]:tube('alloy',[duct(j,k/9) for k in range(10)],.006)
            tube('lacquer',[duct(1,k/9) for k in range(10)],.023)
        for i in range(3):
            z=-1.48+.083*i
            tube('obsidian',[top(s*k,z) for k in [.356,.49,.603]],.013)
    roof=[(-1.221,.825,.848),(-.962,.982,.769),(-.449,1.333,.681),(-.265,1.384,.671),(.16,1.415,.658),(.568,1.365,.677),(1.122,1.164,.748),(1.472,.939,.807)]
    if fast:roof=[(-1.434,.791,.826),(-1.081,.967,.744),(-.624,1.215,.683),(-.348,1.282,.659),(.015,1.301,.656),(.442,1.262,.668),(.97,1.112,.732),(1.695,.913,.82)]
    def hood(t,v):
        z,y,w=curve(roof,v)
        return w*t,y-.068*t*t-.023*t**6,z+.152*cos(pi*v)*t*t
    surface('glass',44,60,lambda u,v:hood(2*u-1,v))
    for j in range(7):
        v=.713+.031*j
        tube('trim',[V(hood(i/10*.955,v))+V((0,.003,.003)) for i in range(-10,11)],.0019,sides=4,count=22)
    # Small roof fin and windscreen gasket.
    tube('trim',[hood(i/12,.687) for i in range(-12,13)],.009,count=26)
    z0,y0,_=curve(roof,.624)
    tube('lacquer',[(0,y0-.006,z0-.118),(0,y0+.021,z0),(0,y0+.079,z0+.033)],.042,.012)

    for s in [-1,1]:
        def side(t,v):
            x,y,z=hood(s,v)
            return mix(x,s*.929,t)+s*.018*sin(pi*t),mix(y,top(.93/width(z),z)[1]-.018,t),z
        surface('glass',14,28,lambda u,v:side(u,v*(.744-.041*u)))
        surface('lacquer',14,19,lambda u,v:side(u,mix(.744-.041*u,1,v)))
        tube('lacquer',[hood(s,j/20) for j in range(21)],.021, .034)
        tube('trim',[hood(s*.969,j/20) for j in range(21)],.009)
        tube('obsidian',[side(.932,j/30) for j in range(2,22)],.011)
        tube('obsidian',[side(k,.59-.028*k) for k in [0,.5,1]],.024)
        stick('obsidian',(s*.891,.913,-.72),(s*1.081,1.002,-.694),.037,.021)
        ell('lacquer',s*1.103,1.025,-.696,.137,.064,.082,20)
        ell('glass',s*1.103,1.026,-.655,.117,.052,.051,18)
    # Twin edge pinstripes on the turquoise center band.
    for dx,w in ([(0,.213)] if not fast else [(-.089,.092),(.089,.092)]):
        def ribbon(u,v):
            z=(2*v-1)*length
            return V(top((dx+w*(u-.5))/width(z),z))+V((0,.003,0))
        surface('teal',3,126,ribbon)
        if fast:surface('teal',3,16,lambda u,v:V(hood((dx+w*(u-.5))/.678,.402+.294*v))+V((0,.013,0)))
    # Round the body corners into the tail panel and form the lower valance,
    # the registration recess and exhaust apertures directly in the skin.
    def step(a,b,x):
        t=max(0,min(1,(x-a)/(b-a)))
        return t*t*(3-2*t)
    profile=[(0,0,0),(.032,.026,.066),(.043,.078,.092),(.052,.173,.079),(.062,.32,.074),(.072,.404,.09),(.079,.452,.126),(.084,.504,.161),(.083,.588,.168),(.079,.71,.161),(.079,.89,.129),(.088,.957,.141),(.067,1,.109)]
    def bumper(t,u,sign):
        w=width(sign*length)
        y=top(t,sign*length)[1]
        dx,f,d=curve(profile if sign>0 else [(0,0,0),(.028,.14,.047),(.049,.39,.085),(.05,.6,.11),(.045,1,.067)],u)
        ry=mix(y,.147,f)
        x=t*(w+dx)
        ax=abs(x)
        if sign>0:
            aperture=step(.21,.108,abs(ax-.634))
            ry+=(.178*aperture+.081*step(.57,.39,ax))*f**5
            pocket=step(.379,.289,ax)*step(.168,.089,abs(ry-.417))
            d-=pocket*.071
            d-=step(.034,0,abs(ry-.595))*.016
            d+=.015*g(ax-.75,.2)*g(ry-.69,.112)
        inset=step(.738,1,abs(t))
        x=mix(x,flank(1 if t>0 else -1,u,sign*length)[0],inset*.26)
        return x,ry,sign*(length+d*(1-.77*abs(t)**6))
    for sign in [-1,1]:
        # The nose is a smooth four-span spline. Reserve the dense grid for
        # the cutouts and plate recess on the rear bumper.
        surface('lacquer',144 if sign>0 else 80,72 if sign>0 else 28,lambda u,v:bumper(2*u-1,v,sign))
        for side_ in [-1,1]:
            def seam(u,v):
                a=V(flank(side_,v,sign*length));b=V(bumper(side_,v,sign))
                return a.lerp(b,u)+V((.006*side_,0,.005*sign))*sin(pi*u)
            surface('lacquer',6,72,seam)
        for dx,w in ([(0,.202)] if not fast else [(-.086,.089),(.086,.089)]):surface('teal',8,72,lambda u,v:V(bumper(dx+w*(u-.5),v,sign))+V((0,.0018,sign*.003)))
    z=length
    panelY=.708 if fast else .729
    # Enamel winged droplet badge and brushed-metal surround
    for s in [-1,1]:
        tube('alloy',[(s*.015,.729,z+.154),(s*.093,.762,z+.142),(s*.179,.769,z+.129)],.012,.003)
    ell('alloy',0,.724,z+.131,.061,.054,.018,24)
    ell('obsidian',0,.724,z+.148,.052,.046,.009,24)
    ell('teal',0,.721,z+.16,.027,.032,.006,16)
    ell('ice',-.009,.734,z+.166,.009,.009,.002,8)
    if fast:box('obsidian',0,panelY,z+.095,1.907,.205,.044,.019)
    for s in [-1,1]:
        if fast:
            tube('alloy',[(s*.13,.81,z+.123),(s*.73,.811,z+.123),(s*.934,.79,z+.122)],.005)
            for i in range(3):
                x=s*(.528+.143*i)
                tube('brake',[(x-.032*s,.648,z+.127),(x,.692,z+.132),(x+.068*s,.758,z+.134)],.017)
            tube('red',[(s*.121,.762,z+.133),(s*.531,.767,z+.133),(s*.917,.763,z+.133)],.009)
        else:
            # Set both LED projectors into a shared smoked capsule.
            box('trim',s*.679,.733,z+.079,.226,.219,.041,.016)
            for cx in [.573,.79]:
                stick('trim',(cx*s,.734,z+.018),(cx*s,.734,z+.1),.11,n=32)
            for j in range(2):
                x=s*(.576+j*.214);y=.735;r=.099 if j else .092
                for m,scale,offset in [('trim',1.066,.107),('alloy',1.023,.108),('lens',1,.112),('brake',.884,.115),('lens',.694,.116),('trim',.54,.119),('red',.36,.12)]:
                    stick(m,(x,y,z+.04),(x,y,z+offset),r*scale,None,48)
                for k in range(28):
                    a=tau*k/28
                    ell('brake',x+.769*r*cos(a),y+.769*r*sin(a),z+.117,.005,.005,.003,6)
                    stick('lens',(x+.16*r*cos(a),y+.16*r*sin(a),z+.121),(x+.647*r*cos(a),y+.647*r*sin(a),z+.12),.001,.0024,4)
                ell('brake',x,y,z+.121,.019,.019,.004,12)
                # Convex jewel lens with a polished catchlight and fine trim.
                ell('lens',x,y,z+.124,.052,.052,.011,16)
                ell('red',x,y,z+.13,.042,.042,.009,16)
                ell('pearl',x-.016,y+.024,z+.139,.012,.005,.002,8)
                ell('pearl',x-.028,y+.062,z+.12,.017,.004,.002,8)
        if fast:box('amber',s*.87,.724,z+.12,.057,.018,.011)

        for j in range(2 if fast else 1):
            x=s*(.636+j*.153);r=.07 if fast else .087
            # Hollow tips, rolled chrome edge and recessed soot-dark baffle.
            stick('titanium',(x,.218,z-.034),(x,.218,z+.181),r,n=36,cap=False)
            stick('obsidian',(x,.218,z+.114),(x,.218,z+.174),r*.85,n=32,cap=False)
            stick('obsidian',(x,.218,z+.106),(x,.218,z+.115),r*.87,n=24)
            surface('alloy',36,6,lambda u,v:(x+(r*.924+.008*cos(tau*v))*sin(tau*u),.218+(r*.924+.008*cos(tau*v))*cos(tau*u),z+.18+.009*sin(tau*v)))
        # Radiused surround flows from the exhaust recess into the outer sill.
        lip=[(s*x,y,z+d) for x,y,d in [(.408,.16,.158),(.478,.273,.162),(.523,.313,.164),(.646,.327,.164),(.764,.313,.143),(.842,.224,.116),(.89,.158,.106)]]
        tube('titanium',lip,.009,count=28)
        tube('lacquer',[(x,y+.013,k-.006) for x,y,k in lip],.016,count=28)
        # Bumper blade reflectors and a low trailing lip.
        tube('trim',[(s*.754,.428,z+.141),(s*.865,.43,z+.115),(s*.962,.456,z+.065)],.022,.016)
        tube('brake',[(s*.766,.43,z+.16),(s*.866,.432,z+.133),(s*.948,.454,z+.086)],.012,.007)
        tube('trim',[(s*.853,.147,z+.085),(s*.978,.129,z+.037),(s*1.008,.139,z-.249)],.024,.016)
        tube('teal',[(s*.853,.158,z+.106),(s*.984,.145,z+.045),(s*1.021,.155,z-.249)],.006)
        tube('teal',[(s*1.051,.192,-.89),(s*(1.012+.025*model),.159,0),(s*1.096,.226,.9)],.009,.016)
        # Curved headlamp housing with a swept light guide and twin projector optics.
        def lamp(u,v):
            x=.429+.51*u
            y=.494+.073*u+v*(.113+.036*sin(pi*u)-.034*u**6)-fast*.031
            return s*x,y,-z-.102+.035*u**4-.012*sin(v*pi)
        surface('trim',32,8,lamp)
        for v in [0,1]:tube('alloy',[lamp(i/14,v) for i in range(15)],.007)
        tube('ice',[V(lamp(i/14,.146))+V((0,0,-.013)) for i in range(15)],.009)
        for j in range(3):
            x,y,k=lamp(.19+j*.259,.59)
            ell('alloy',x,y,k,.052,.046,.012,16)
            ell('motor',x,y,k-.009,.043,.038,.011,16)
            ell('ice',x,y,k-.016,.031,.027,.013,16)
        def inlet(u,v):
            return s*(.591+.31*u-.053*v),.197+.043*u+v*(.18+.059*u),-z-.121+.047*u**3-.016*v
        surface('obsidian',8,8,inlet)
        for l in [0,1]:tube('lacquer',[inlet(l,k/7) for k in range(8)],.027)
        for j in range(3):tube('titanium',[V(inlet(k/7,.21+.26*j))+V((0,0,-.008)) for k in range(8)],.01)
        tube('lacquer',[(s*.986,.201,-z+.122),(s*.968,.186,-z-.073),(s*.652,.148,-z-.114),(s*.514,.153,-z-.127)],.045,sides=9)
    def grille(u,v):
        t=u*2-1
        return (.509-.094*v)*t,.171+.231*v+.024*t*t,-z-.133-.033*(1-t*t)
    surface('obsidian',32,8,grille)
    for j in range(7):tube('trim',[V(grille(i/12,.071+j*.141))+V((0,0,-.004)) for i in range(13)],.006)
    for l in [0,1]:tube('lacquer',[grille(l,j/6) for j in range(7)],.038)
    tube('titanium',[grille(j/15,1) for j in range(16)],.011)
    surface('trim',36,12,lambda u,v:(2.01*(u-.5),.127+.021*sin(v*tau)+.049*(2*u-1)**4,-z-.055+.163*cos(v*tau)+.105*(2*u-1)**4))
    box('obsidian',0,.141,0,1.762,.084,4.2)
    box('obsidian',0,.238,z+.018,1.557,.175,.164,.066)
    box('titanium',0,.202,z+.087,.89,.089,.041,.019)
    for j in range(4):box('trim',0,.174+j*.017,z+.114,.835,.009,.013,.003)
    for s in [-1,1]:
        tube('trim',[(x*s,.593,z+.094*(1-.64*x**6)) for x in [0,.23,.43,.69,.85,.92,.971]],.003)
        tube('trim',[(s*.944,.595,z+.055),(s*.918,.679,z+.054),(s*.911,.82,z+.059),(s*.842,.903,z+.036),(s*.827,.964,z-.26)],.003)
        box('obsidian',s*.638,.243,z+.073,.273,.176,.075,.034)
    # Rising diffuser floor with six swept vertical strakes.
    surface('trim',24,5,lambda u,v:((u-.5)*(1.74+.04*v),.075+.046*v**2+.032*(2*u-1)**6,z-.395+.542*v))
    for x in [-.481,-.332,-.158,.158,.332,.481]:
        surface('titanium',3,6,lambda u,v:(x*(.91+.09*v),.071+.117*u+.022*(1-v),z-.392+v*(.57-.039*u)))
        stick('trim',(x,.076,z+.175),(x,.193,z+.138),.009,.006,6)
    box('trim',0,.417,z+.105,.513,.187,.015,.007)
    box('white',0,.417,z+.116,.494,.172,.013,.006)
    if fast:
        tube('obsidian',[(i/12,.958-.028*(i/12)**2,z+.047-.08*(i/12)**2) for i in range(-12,13)],.033)
    else:
        # Continuous arched, airfoil-section wing with swept supports.
        def foil(u,v):
            t=2*u-1
            x=.841*t
            y=1.06-.107*t**14+.012*t*t
            ch=.14+.072*t**10
            return x+.042*t**13*sin(tau*v),y+(.022+.025*t**10)*sin(tau*v),z-.191+ch*cos(tau*v)-.031*t*t
        surface('lacquer',112,24,foil)
        for s in [-1,1]:
            ell('lacquer',s*.826,.968,z-.209,.069,.032,.194,24)
        tube('titanium',[(.79*t,1.055-.058*t**16,z-.048-.018*t*t) for t in [i/14 for i in range(-14,15)]],.009,count=36)
        box('brake',0,1.06,z-.049,.523,.014,.017)
    if fast:
        for s in [-1,1]:
            tube('lacquer',[(s*.848,.811,z-.27),(s*.804,.913,z-.221),(s*.743,.985,z-.139)],.064,.049)
        surface('obsidian',52,16,lambda u,v:(1.81*(u-.5),.998+.028*sin(v*tau)+.047*(2*u-1)**2,z-.119+.134*cos(v*tau)+.099*(2*u-1)**2))
    finish('Pelago' if fast else 'Cirrus')
save('motors')
