"""Renders the Hermes mark as polished chrome (800x800, transparent).

    uv run --with numpy --with pillow --with scipy scripts/hermes/render.py
"""
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
N=2000
src=np.asarray(Image.open('public/assets/hermes_logo.png').convert('L')).astype(float)/255
src=src[40:350,110:290]                       # just the mark
k=N*.845/275
big=nd.zoom(src,k,order=3); big=nd.gaussian_filter(big,k*.9)
m=np.zeros((N,N)); y0=int(N*.065-18*k); x0=int(N*.285-25*k)
ys=slice(max(y0,0),min(y0+big.shape[0],N)); xs=slice(max(x0,0),min(x0+big.shape[1],N))
m[ys,xs]=big[ys.start-y0:ys.stop-y0, xs.start-x0:xs.stop-x0]
# fatten slightly so the thin tips hold a highlight
raw=m>.5
sd=nd.gaussian_filter(nd.distance_transform_edt(raw)-nd.distance_transform_edt(~raw),6)
mask=sd>-N*.007
# Inflate: solve laplace(u)=-1 inside; the surface is sqrt(u), so normals stay smooth to the rim
idx=-np.ones((N,N),int); p=np.argwhere(mask); n=len(p); idx[mask]=np.arange(n)
r=[np.arange(n)];c=[np.arange(n)];v=[np.full(n,4.)]
for d in ((1,0),(-1,0),(0,1),(0,-1)):
    j=idx[p[:,0]+d[0],p[:,1]+d[1]]; ok=j>=0
    r.append(np.arange(n)[ok]);c.append(j[ok]);v.append(np.full(ok.sum(),-1.))
u=np.zeros((N,N)); u[mask]=spsolve(coo_matrix((np.concatenate(v),(np.concatenate(r),np.concatenate(c))),(n,n)).tocsc(),np.ones(n))
gy,gx=np.gradient(nd.gaussian_filter(u,2.5))
nx,ny,nz=-gx,-gy,np.sqrt(np.maximum(u,0))*1.25
def norm(a,b,c):
    l=np.sqrt(a*a+b*b+c*c)+1e-9; return a/l,b/l,c/l
st=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def env(a,b,c):
    # turn the object a little, then look up a studio: bright sky, black horizon, cool floor, softboxes
    t=.38; a,c=a*np.cos(t)-c*np.sin(t), a*np.sin(t)+c*np.cos(t)
    a,b,c=norm(a,b,c); rx,ry,rz=2*c*a,2*c*b,2*c*c-1
    e=-ry+.22*rx                               # up is positive
    e=e+.05*np.sin(rx*5)
    s=np.interp(e,[-1,-.62,-.3,-.07,0,.05,.22,.5,.78,1],[.16,.42,.86,.60,.05,.07,.52,.80,.97,.70])
    box=st(.30,.38,rx)*st(.80,.70,rx)*st(-.75,-.6,e)*st(.55,.45,e)
    s=s*(1-.55*box)+.02*box
    key=st(-.72,-.66,rx)*st(-.38,-.46,rx)*st(-.2,0,e)
    s=s+(1.05-s)*key
    cool=np.stack([s*.95,s*.985,np.minimum(s*1.07+.012,1.1)],-1)
    warm=(st(-.5,-.3,e)*st(-.05,-.15,e))[...,None]
    return cool*(1-warm*np.array([0,.025,.07]))
img=np.zeros((N,N,3)); al=np.zeros((N,N))
D=np.array([.036,.006])*N; steps=int(np.hypot(*D))
sy,sx=np.gradient(nd.gaussian_filter(sd,5)); wx,wy,_=norm(-sx,-sy,0*sx)
wall=env(wx,wy,np.full_like(wx,.34))*.72
for i in range(steps,0,-1):
    dx,dy=np.round(D*i/steps).astype(int)
    mm=np.roll(mask,(dy,dx),(0,1)); w=np.roll(wall,(dy,dx),(0,1))
    img[mm]=w[mm]*(1-.45*i/steps); al[mm]=1
f=env(nx,ny,nz); img[mask]=f[mask]; al[mask]=1
pm=np.dstack([np.clip(img,0,1)*al[...,None],al])
o=nd.zoom(nd.gaussian_filter(pm,(1.0,1.0,0)),(.4,.4,1),order=1)
rgb=o[...,:3]/np.maximum(o[...,3:],1e-4)
im=Image.fromarray((np.clip(np.dstack([rgb,o[...,3]]),0,1)*255+.5).astype('u1'))
im.save('public/new/3d-hermes.webp',quality=90)
