exec(open('studio/foundry.py').read().split('for s in [-1,1]:tyre')[0])
# Curved observation towers. Each module is stacked to make a different silhouette.
for variant in range(3):
 h=9
 def wall(u,t):
    a=tau*u
    r=8+.37*sin(t*pi)
    if variant==1:r*=1+.105*cos(3*a)
    if variant==2:r*=1+.072*cos(4*a)
    return r*cos(a),t*h,r*sin(a)
 surface('glass',32,4,wall)
 for j in range(12):tube('alloy',[wall(j/12,k/4) for k in range(5)],.044,sides=3,count=2)
 for j in [0,.333,.666,1]:
    tube('white' if j in [0,1] else 'teal',[wall(k/64,j) for k in range(65)],.225 if j in [0,1] else .049,sides=3,count=28)
 finish('Atrium'+str(variant))
stick('white',(0,0,0),(0,.367,0),9.33,9.74,48)
stick('motor',(0,.367,0),(0,.51,0),8.74,None,48)
ell('glass',0,.62,0,5.348,1.374,5.348,26)
for i in range(10):
 a=tau*i/10
 stick('white',(7.64*cos(a),.24,7.64*sin(a)),(8.63*cos(a),2.06,8.63*sin(a)),.127,.084)
tube('white',[(8.63*cos(i*tau/48),2.03,8.63*sin(i*tau/48)) for i in range(49)],.138,count=48)
finish('Terrace')
# Wind turbine with independent rotor hub
stick('white',(0,0,0),(0,38,0),1.13,.47,20)
ell('white',0,38,-.48,1.066,1.103,2.41,20)
finish('Mast')
ell('white',0,0,0,1.261,1.261,1.87,22)
for j in range(3):
 a=tau*j/3
 def blade(u,v):
    r=17.3*v;w=(1-v*.83)*(.48+.51*sin(pi*v))
    s=w*cos(tau*u)-.41*v
    return r*cos(a)-s*sin(a),r*sin(a)+s*cos(a),w*.24*sin(tau*u)+s*.22
 surface('white',10,14,blade)
finish('Rotor')
# Manta body and separately animated wings
ell('motor',0,0,0,1.415,.523,2.183,32)
ell('white',0,-.185,-.104,1.402,.407,2.103,26)
tube('motor',[(0,0,1.51),(0,-.073,3.457),(.14,.163,5.943),(.422,.524,7.691)],.15,.012)
for s in [-1,1]:
 tube('motor',[(s*.83,0,-1.37),(s*.861,0,-2.099),(s*.609,.084,-2.69)],.183,.042)
 ell('obsidian',s*.914,0,-1.54,.094,.094,.109)
 for j in range(5):tube('motor',[(s*.554,-.569,-.821+j*.19),(s*.692,-.518,-.707+j*.19),(s*.891,-.447,-.61+j*.19)],.031)
finish('Ray')
for s in [-1,1]:
 def wing(u,v):
    return s*(.854+v*4.657),.22*cos(v*pi*1.64)-.24+.146*sin(u*pi),mix(-1.675+2.7*v,1.592-.52*v,u)
 surface('motor',12,24,wing)
 surface('white',12,24,lambda u,v:V(wing(u,v))-V((0,.317*(1-v)*sin(u*pi),0)))
 finish('FinL' if s<0 else 'FinR')
# Leaping dolphins
def dolphin(u,t):
 z,y,r=curve([(-1.58,.021,.027),(-1.285,.054,.085),(-1.092,.12,.166),(-.853,.186,.283),(-.426,.203,.321),(.131,.168,.268),(.645,.028,.146),(1.181,-.217,.061),(1.426,-.25,.038)],t)
 return r*cos(tau*u),y+r*sin(tau*u),z
surface('motor',28,38,dolphin)
surface('white',12,32,lambda u,v:V(dolphin(.588+.32*u,v))-V((0,.012,0)))
stick('alloy',(0,.321,-.078),(0,.801,.251),.166,.017)
for s in [-1,1]:
 stick('alloy',(s*.166,.161,-.601),(s*.553,-.076,-.181),.115,.006)
 stick('alloy',(0,-.23,1.209),(s*.437,-.188,1.522),.121,.008)
 ell('obsidian',s*.221,.175,-.99,.032,.028,.034)
finish('Dolphin')
# Reef colonies
def fan(a,theta,r,length,depth):
 b=a+length*V((sin(theta),cos(theta),R()*.5-.25))
 stick('white',a,b,r,r*.652,5,False)
 if depth:
    for s in [-1,1]:fan(b,theta*.72+s*(.28+R()*.51),r*.682,length*(.644+R()*.22),depth-1)
for j in range(3):fan(V((0,0,0)),(j-1)*.794,.079,.689,3)
finish('Fan')
for j in range(6):
 a=j*tau/6;h=2+R()*4
 def kelp(u,v):
    d=v*.604+.27*sin(v*9+a)+(u-.5)*.362*(1-v**8)
    w=.19*sin(v*18+a)+.12*(u-.5)**2
    return d*sin(a)+w*cos(a),v*h,d*cos(a)-w*sin(a)
 surface('lime',3,19,kelp)
finish('Kelp')
ell('amber',0,0,0,.154,.292,.49,12)
stick('amber',(0,0,.318),(0,0,.671),.038,.221,3)
ell('white',0,0,-.122,.163,.294,.072)
for s in [-1,1]:ell('obsidian',s*.108,.054,-.32,.035,.042,.047,8)
finish('Fish')
# Pedestrian articulated at hips and shoulders
ell('coat',0,1.21,0,.212,.357,.147)
ell('skin',0,1.634,0,.112,.143,.114)
ell('pants',0,1.702,0,.119,.109,.121)
stick('skin',(0,1.41,0),(0,1.55,0),.063)
finish('Walker')
stick('pants',(0,0,0),(0,-.822,0),.089,.046)
ell('white',0,-.843,-.03,.064,.057,.127)
finish('Leg')
stick('coat',(0,0,0),(0,-.287,0),.071,.057)
stick('skin',(0,-.282,0),(0,-.57,-.061),.055,.042)
finish('Arm')
# Shelving coral with scalloped rims, folded tubes and acropora thickets
for i in range(7):
 a=i*2.399;r=.26+.46*R();x=cos(a)*.62;y=.17+i*.119;z=sin(a)*.62
 def shelf(u,v):
    t=u*tau;d=v*r*(1+.067*cos(t*9)+.033*sin(t*14+i))
    return x+cos(t)*d,y+d*(.27+.052*cos(t*8)+.17*sin(t*2)),z+sin(t)*d
 surface('white',19,3,shelf)
finish('PlateCoral')
for i in range(10):
 a=i*2.4;r=.112+R()*.14;d=R()**.5*.89;h=.53+R()*.89
 def sponge(u,v):
    y,w=[(0,.54),(.58,1),(.96,1.14),(1,.96),(.91,.64),(.47,.1)][round(v*5)]
    return cos(a)*d*(.8+y*.29)+r*w*cos(u*tau),h*y+r*.1*sin(3*u*tau),sin(a)*d*(.8+.29*y)+r*w*sin(u*tau)
 surface('white',8,5,sponge)
finish('Sponge')
for i in range(11):
 a=i*2.4
 d=.24+.51*R()
 h=1.42-.64*d+R()*.16
 p=V((d*cos(a),h,d*sin(a)))
 stick('white',p*.09,p,.127,.066,5,False)
 for j in range(4):
    b=a+1.6*j;tip=p*(.45+.122*j)+V((.176*cos(b),.399,.176*sin(b)))
    stick('white',p*(.29+.122*j),tip,.074,.032,4,False)
finish('Thicket')
# Weathered volcanic stone
def lava(u,v):
 a=u*tau;d=sin(pi*v)**.54*(1+.08*sin(5*a+v*3)+.107*sin(a*7-2*v)+.041*cos(14*a+v*13))
 return d*cos(a),cos(pi*v)+.17*d*cos(a*4)+.04*sin(a*8)*d,d*sin(a)
surface('white',22,12,lava)
finish('Lava')
# Cruising catamaran
for s in [-1,1]:
 ell('white',s*1.433,.359,0,.376,.571,4.71,18)
 ell('motor',s*1.433,.512,0,.376,.221,4.77,18)
box('white',0,.839,0,3.31,.23,5.4)
stick('white',(0,0,-.47),(0,12,-.47),.08,.038)
for i in range(2):
 def sail(u,v):
    f=(1-v)*u
    return (.81 if i==0 else -.49)*sin(pi*u)*(1-v),1.47+v*(10 if i==0 else 8),-.47+(.2+f*4.11)*(1 if i==0 else -1)
 surface('white',9,8,sail)
 surface('teal',9,1,lambda u,v:V(sail(u,.214+v*.057))+V((.02,0,0)))
finish('Catamaran')
# Curved tropical fronds with separated leaflets
tube('brass',[(0,0,0),(.28,2.55,0),(.22,4.8,0),(.67,6.36,0)],.17,.084,count=9)
for i in range(12):
 a=i*2.4;h=R()*2.31
 def palm(u,v):
    d=3.23*v
    w=(u-.5)*sin(pi*v)**.56*.98
    return .67+d*cos(a)+w*sin(a),6.36+h*v+sin(pi*v)*1.04-2.11*v*v-.45*abs(w),d*sin(a)-w*cos(a)
 for j in range(9):
    surface('lime',2,1,lambda u,v:palm(u,(j+.91*v+.45*abs(u-.5))/9.3))
finish('Palm')
# Close ornamental palms in the showroom. Each pinna folds down from
# a central rib, curves forward and tapers to a distinct tip.
tube('brass',[(0,0,0),(.28,2.55,0),(.22,4.8,0),(.67,6.36,0)],.17,.084,count=16)
for i in range(16):
 a=i*2.4;h=R()*2.86
 tube('lime',[palm(.5,j/20) for j in range(21)],.038,.006,count=20,sides=4)
 for side in [-1,1]:
    for j in range(17):
        t=.075+.052*j
        w=(.41+R()*.22)*sin(t*pi)**.55
        def pinna(u,v):
            return V(palm(.5,t+.085*v+.044*(u-.5)*(1-v*.84)))+V((side*sin(a)*v*w,-w*v*(.16+.64*v),-side*cos(a)*v*w))
        surface('lime',1,3,pinna)
finish('Areca')

save('vista')
