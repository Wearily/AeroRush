"""Bake lit cumulus sprites from seeded 3D density fields."""
import numpy as np
from scipy.ndimage import zoom,gaussian_filter
from PIL import Image
rng=np.random.default_rng(174)
for seed in range(3):
 shape=(68,192,384)
 z,y,x=np.ogrid[-1:1:68j,-1:1:192j,-1:1:384j]
 density=np.zeros(shape,dtype=np.float32)
 for i in range(44):
  a=rng.uniform(-.7,.7);b=rng.uniform(-.32+.52*abs(a),.27)
  radius=min(.82-abs(a),rng.uniform(.11,.24))
  density=np.maximum(density,1-np.sqrt(((x-a)/radius)**2+((y-b)/(radius*1.87))**2+((z-rng.uniform(-.3,.3))/(radius*2.7))**2))
 for n in [3,6,12,24,48,96]:
  noise=rng.standard_normal((max(2,n//2),n,2*n)).astype('f')
  density+=zoom(noise,[i/j for i,j in zip(shape,noise.shape)],order=1)*.225*(3/n)**.48
 density=np.clip((density-.12)*1.2,0,.78)
 density*=np.clip((.993-np.maximum(abs(x),abs(y)))*19,0,1)
 optical=np.zeros_like(density)
 for j in range(1,192):
  optical[:,j]=np.roll(optical[:,j-1]+density[:,j-1],(1,1),(0,1))
 rgb=np.zeros((192,384,3))
 alpha=np.zeros((192,384))
 for j in reversed(range(68)):
  v=np.exp(-optical[j]*.21)
  c=np.array([.36,.58,.89])+v[...,None]*np.array([.83,.77,.52])
  a=density[j]
  rgb=rgb*(1-a[...,None])+c*a[...,None]
  alpha=alpha*(1-a)+a
 rgb/=np.maximum(alpha[...,None],.0001)
 Image.fromarray((np.clip(np.dstack([rgb**.49,alpha*np.clip((.89-x*x-y*y)[0]*2.1,0,1)**2]),0,1)*255).astype('uint8')).save('game/data/cloud%d.png'%seed)
