"""Blurs what is near the lens, draws the steam and saves everything as WebP in public/home."""
import numpy as np, sys
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageFilter
import os
HERE=os.path.dirname(os.path.abspath(__file__)); F=HERE+'/renders/'; O=HERE+'/../../public/home/'
os.makedirs(O,exist_ok=True)
def save(i,n,q=80): i.save(O+n+'.webp',quality=q,method=6); print(n,i.size,os.path.getsize(O+n+'.webp')//1024,'KB')
def near(n,edge):
    """Things close to the lens get a real, heavy blur that also spreads over what is behind."""
    im=Image.open(F+n+'.png').convert('RGB'); d=Image.open(F+n+'-depth.png').convert('L').resize(im.size)
    a=np.asarray(im,float)/255; W=im.width
    m=Image.fromarray(((np.asarray(d)>edge*255)*255).astype('uint8'))
    r=W/60
    w=np.asarray(m.filter(ImageFilter.GaussianBlur(r)),float)/255
    pre=(a**2.2)*(np.asarray(m,float)[...,None]/255)
    b=gaussian_filter(pre.astype('float32'),(r,r,0))
    # what the blurred object uncovers is filled from a wide blur of its surroundings
    bg=np.asarray(im.filter(ImageFilter.GaussianBlur(r)),float)/255
    hard=np.asarray(m,float)[...,None]/255
    base=a*(1-hard)+bg*hard
    out=(base**2.2)*(1-w[...,None])+b
    return Image.fromarray((np.clip(out,0,1)**(1/2.2)*255).astype('uint8')), d
def depth(n):
    d=Image.open(F+n+'-depth.png').convert('L').resize((600,600*Image.open(F+n+'-depth.png').height//Image.open(F+n+'-depth.png').width)).filter(ImageFilter.GaussianBlur(3))
    save(d.convert('RGB'),f'hero-{n}-depth',80)
def steam():
    rng=np.random.default_rng(3); n=480
    def noise(f):
        g=rng.random((f+3,f+3)).astype('float32'); return np.asarray(Image.fromarray(g).resize((n*(f+3)//f,)*2,Image.BICUBIC))[:n,:n]
    y,x=np.mgrid[0:n,0:n]/n
    w1=sum(noise(f)*a for f,a in((3,.6),(6,.3),(12,.1))); w2=sum(noise(f)*a for f,a in((3,.6),(6,.3),(12,.1)))
    f=0; up=1-y
    for cx,ph,wd,st in((.5,0,.030,1),(.44,1.9,.022,.75),(.565,3.4,.020,.7),(.48,4.6,.045,.45),(.55,.9,.05,.4)):
        path=cx+(.05+.10*up)*np.sin(up*5.2+ph)*up**.6+.05*np.sin(up*11+ph*2)*up
        w=wd*(.6+2.2*up); q=(x-path)/w
        f=f+st*np.exp(-q*q)*(.55+.45*np.sin(up*7+ph*1.7))*(.6+.6*w1)
    env=np.clip(y/.45,0,1)**1.4*np.clip((1-y)/.10,0,1)
    al=np.asarray(Image.fromarray((np.clip(f*env,0,1)*190).astype('uint8')).filter(ImageFilter.GaussianBlur(4)))
    rgba=np.dstack([np.full((n,n),v,'uint8') for v in(241,231,211)]+[al]); save(Image.fromarray(rgba,'RGBA'),'part-motion',80)
which=sys.argv[1:]
if 'wide' in which:
    i,_=near('wide',.77); save(i,'hero-wide',76); save(i.resize((1400,963),Image.LANCZOS),'hero-wide-1400',76); depth('wide')
if 'tall' in which: i,_=near('tall',.77); save(i,'hero-tall',78); depth('tall')
if 'close' in which: save(Image.open(F+'close.png').convert('RGB'),'hero-close',76)
if 'closetall' in which: save(Image.open(F+'closetall.png').convert('RGB'),'hero-close-tall',78)
if 'steam' in which: steam()
for a,b in(('glass','subject'),('sill','place'),('pane','weather'),('bulb','light')):
    if a in which:
        i=Image.open(F+a+'.png'); i.thumbnail((1000,1140)); save(i,'part-'+b,78)
