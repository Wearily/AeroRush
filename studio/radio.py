"""Render two original stereo scores offline with numpy, scipy and ffmpeg."""
import numpy as np
from scipy.signal import butter,sosfilt
from subprocess import run
from pathlib import Path
R=44100
def filt(x,hz,kind='low'):
    return sosfilt(butter(2,hz,kind,fs=R,output='sos'),x,axis=0)
def render(name,bpm,chords,leads,fast):
    rng=np.random.default_rng(bpm)
    beat=60/bpm
    bars=48
    n=round((bars*4+6)*beat*R)
    music=np.zeros((n,2),'f')
    drums=np.zeros_like(music)
    echoes=np.zeros_like(music)
    def hit(at,x,volume,pan=0,target=music):
        i=round(at*beat*R)
        x=x[:n-i]*volume
        target[i:i+len(x),0]+=x*np.sqrt(1-pan)
        target[i:i+len(x),1]+=x*np.sqrt(1+pan)
    def note(at,key,length,vol,kind='bell',pan=0):
        d=length*beat
        t=np.arange(round((d+.85)*R))/R
        p=2*np.pi*440*2**((key-69)/12)*t
        env=np.exp(-np.maximum(t-d,0)*8)
        if kind=='pad':
            for side in [-1,1]:
                q=p*(1+side*.003)+.26*np.sin(t*3.7+side)
                x=np.sin(q)+.31*np.sin(2*q)+.18*np.sin(3*q)+.08*np.sin(5*q)
                hit(at,x*env*(1-np.exp(-t*4)),vol,side*.72)
            return
        if kind=='bass':
            x=np.sin(p+.38*np.sin(p)*np.exp(-t*7))+.26*np.sin(2*p)+.13*np.sin(3*p)
            env=np.exp(-np.maximum(t-d,0)*30)*(1-np.exp(-t*96))
        elif kind=='keys':
            x=np.sin(p+1.4*np.exp(-t*10)*np.sin(p*2.001))+.43*np.sin(p*.998)+.2*np.sin(p*3.006)
            env*=np.exp(-t*1.5)*(1-np.exp(-t*260))
        else:
            x=np.sin(p+.58*np.sin(p*3.01)*np.exp(-t*9))+.27*np.sin(p*2.003)+.17*np.sin(p*4.21)*np.exp(-t*13)
            env*=np.exp(-t*(3.9 if kind=='drop' else 1.76))*(1-np.exp(-t*85))
        hit(at,x*env,vol,pan)
        if kind!='bass':hit(at,x*env,vol,-pan,echoes)
    def noise(seconds):return rng.normal(size=round(R*seconds))
    t=np.arange(round(.52*R))/R
    kick=np.sin(2*np.pi*(48*t+3.35*(1-np.exp(-t*37))))*np.exp(-t*10)
    snare=(filt(noise(.52),[1120,9320],'bandpass')*.55+np.sin(t*1187)*np.exp(-t*18))*np.exp(-t*14)
    hat=filt(noise(.52),8700,'high')
    for bar in range(bars):
        a=bar*4; section=bar//8;j=bar%8
        root,*ch=chords[(j+(4 if section==3 else 0))%8]
        strong=section in (1,2,4)
        for k,key in enumerate(ch):
            note(a,key,3.98,.026,'pad')
            note(a+.023*k,key,2,.054,'keys',.13*(k-2))
        if section in (0,3,5):note(a,root,3.55,.102,'bass')
        else:
            for off,d,up in [(0,1.27,0),(1.5,.41,12),(2,.64,0),(2.75,.45,7),(3.49,.38,12)]:
                note(a+off,root+up,d,.157,'bass')
        if section in (0,1,3,4,5):
            for off,key in leads[j]:
                note(a+off,key-(12 if section==3 else 0),1.13,.105 if section!=5 else .067,'bell',.28*np.sin(a+off))
        if strong or section==3 and j>=4:
            for k,idx in enumerate([0,2,3,1,2,3,2,1]):
                note(a+.25+.5*k,ch[idx]+12,.32,.045+.015*(k%3==1),'drop',.74*np.sin(k*2.2))
        if strong or section==5 and j<4:
            for k in ([0,1,2,3] if fast else [0,1.75,2.5]):
                hit(a+k,kick,.48,target=drums)
            for k in [1,3]:hit(a+k,snare,.205,target=drums)
            if j in (3,7):hit(a+3.73,snare,.085,.29,drums)
        if strong or section==0 and j>=4:
            for k in range(8):
                hit(a+k*.5,hat*np.exp(-t*(14 if k%2 else 52)),.054 if k%2 else .026,.33*(-1)**k,drums)
        if j==7:
            length=round(beat*4*R)
            ramp=np.linspace(0,1,length)
            hit(a,filt(noise(length/R),[1180,6400],'bandpass')*ramp**3,.09,-.25)
    for k,gain in enumerate([.33,.21,.13,.08,.052],1):
        lag=round(.75*k*beat*R)
        music[lag:]+=gain*echoes[:-lag,::(-1 if k%2==0 else 1)]
    for k in range(12):
        lag=round((.044+.039*k)*R)
        music[lag:]+=echoes[:-lag]*rng.uniform(.022,.052,2)
    for bar in list(range(8,24))+list(range(32,40)):
        for k in range(4):
            i=round((bar*4+k)*beat*R)
            music[i:i+len(t)]*=(1-.39*np.exp(-t*8))[:,None]
    y=np.tanh(1.48*(music+drums))
    y[-R*4:]*=np.linspace(1,0,R*4)[:,None]
    path=Path('game/music')/(name+'.mp3')
    run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a','192k',str(path)],input=y.astype('<f').tobytes(),check=True)
render('sunstream',126,[
 (38,54,57,61,64),(37,52,56,59,64),(35,50,54,57,61),(33,52,56,59,61),
 (31,50,54,57,59),(33,52,57,59,62),(35,54,57,61,62),(40,52,56,59,62)],
 [[(0,76),(.75,73),(2.5,69)],[(.5,71),(2,68),(3,64)],[(0,66),(1.5,73),(2.25,74)],[(0,73),(2,71)],[(0,69),(.75,71),(1.5,74),(3,78)],[(0,76),(2.5,74)],[(.25,73),(1.5,69),(2,66)],[(.5,68),(1,71),(3.5,73)]],True)
render('tidal-glass',94,[
 (34,53,57,60,62),(36,55,58,62,65),(33,52,55,60,64),(38,53,57,60,65),
 (31,50,53,57,58),(36,52,55,58,62),(29,53,57,60,64),(33,52,55,58,61)],
 [[(.5,77),(2,72),(3,69)],[(0,70),(2.75,67)],[(0,64),(1.5,67),(3,72)],[(.75,69),(2.5,65)],[(0,62),(1,65),(2,69)],[(0,70),(2,74),(3,76)],[(0,77),(1.5,72)],[(.25,70),(1.5,69),(3,73)]],False)
