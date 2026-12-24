"""Renders the Lockd logo as mirror-faced chrome (800x800, transparent).

    uv run --with numpy --with pillow --with scipy scripts/lockd/render.py
"""
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
N=2000
src=np.asarray(Image.open('public/assets/lockd_logo.png').convert('L')).astype(float)/255
# Stand the flat logo in the same three-quarter pose as the old render: logo point -> picture point
FROM=np.array([(64,132),(64,180),(243.5,116),(261,180),(226,180)],float)
TO=np.array([(97,316),(99,466),(664,289),(722,523),(607,514)],float)*N/800
A=[];B=[]
for (x,y),(X,Y) in zip(TO,FROM):               # solved backwards, picture -> logo
    A+=[[x,y,1,0,0,0,-X*x,-X*y],[0,0,0,x,y,1,-Y*x,-Y*y]]; B+=[X,Y]
h=np.append(np.linalg.lstsq(np.array(A)/1,np.array(B),rcond=None)[0],1)
yy,xx=np.mgrid[0:N,0:N].astype(float); w=h[6]*xx+h[7]*yy+1
m=nd.map_coordinates(src,[(h[3]*xx+h[4]*yy+h[5])/w,(h[0]*xx+h[1]*yy+h[2])/w],order=3)
m=nd.gaussian_filter(m,6)
# fatten slightly so the letters hold a highlight
raw=m>.5
sd=nd.gaussian_filter(nd.distance_transform_edt(raw)-nd.distance_transform_edt(~raw),6)
mask=sd>-N*.005
def norm(a,b,c):
    l=np.sqrt(a*a+b*b+c*c)+1e-9; return a/l,b/l,c/l
st=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
img=np.zeros((N,N,3)); al=np.zeros((N,N))
D=np.array([.034,-.010])*N; steps=int(np.hypot(*D))
sy,sx=np.gradient(nd.gaussian_filter(sd,5)); wx,wy,_=norm(-sx,-sy,0*sx)
# Sides stay dark so the bright faces read as letters
wall=(.10+.20*st(.1,1,-wy)+.14*np.exp(-.5*((wy-.25)/.16)**2)*(wx>0))[...,None]*np.array([.93,.97,1.12])
for i in range(steps,0,-1):
    dx,dy=np.round(D*i/steps).astype(int)
    mm=np.roll(mask,(dy,dx),(0,1)); side=np.roll(wall,(dy,dx),(0,1))
    img[mm]=side[mm]*(1-.45*i/steps); al[mm]=1
# The face is one flat mirror: a single reflection runs across the whole word, crisp but always
# bright, so the letters stay readable against their dark sides.
inside=sd+N*.005; bev=N*.0042
v=((h[3]*xx+h[4]*yy+h[5])/w-116)/64            # 0 at the logo's top, 1 at its baseline
q=(h[0]*xx+h[1]*yy+h[2])/w                     # across the logo
v=v+.03*np.sin(q/13)                           # the horizon ripples a little
face=np.interp(v,[0,.35,.615,.63,.80,1],[.90,.97,1.03,.74,.88,1.0])
d=(q+.6*64*v)%62                               # slanted window glints: one wide, one thin
glint=st(20,21,d)*st(31,30,d)+st(34,34.8,d)*st(37.5,36.7,d)
face=face+(1.06-face)*.85*glint
lit=-.55*wx-.83*wy                             # +1 faces the light at top left
edge=np.interp(lit,[-1,-.3,.1,.5,1],[.55,.62,.9,1.08,1.08])
t=st(bev*1.2,bev*.8,inside)
f=(face*(1-t)+edge*t)[...,None]*np.array([.955,.98,1.04])
img[mask]=f[mask]; al[mask]=1
pm=np.dstack([np.clip(img,0,1)*al[...,None],al])
o=nd.zoom(nd.gaussian_filter(pm,(1.0,1.0,0)),(.4,.4,1),order=1)
rgb=o[...,:3]/np.maximum(o[...,3:],1e-4)
im=Image.fromarray((np.clip(np.dstack([rgb,o[...,3]]),0,1)*255+.5).astype('u1'))
im.save(sys.argv[1] if len(sys.argv)>1 else 'public/new/3d-lockd.webp',quality=90)
