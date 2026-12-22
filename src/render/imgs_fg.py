"""Convert Blender renders to web images (WebP) at the sizes index.html uses."""
from PIL import Image, ImageEnhance
import numpy as np
def grade(im, b=0.86, c=1.12):
    a=np.asarray(im.convert('RGB')).astype(np.float32)/255
    a=np.clip((a-0.5)*c+0.5,0,1)**1.12*b
    a=a*np.array([1.0,1.0,1.0])
    h=a.shape[0]; v=np.linspace(0.8,1.0,h)[:,None,None]  # darker sky at the top for header/text contrast
    a=np.clip(a*v,0,1)
    return Image.fromarray((a*255).astype(np.uint8))
import os
O='/home/claude/forge/r3d/out'; D='/home/claude/forge-business/assets/img/fg'; os.makedirs(D,exist_ok=True)
def rgb(p):
    im=Image.open(p); return im.convert('RGB') if im.mode!='RGBA' else im
def save(im,name,w=None,q=82,crop=None):
    if crop: im=im.crop(crop)
    if w and im.width!=w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(f'{D}/{name}','WEBP',quality=q,method=6); return f'{D}/{name}'
def portrait(im,cx,ratio=9/16):
    h=im.height; w=round(h*ratio); x=max(0,min(im.width-w,round(cx*im.width-w/2))); return im.crop((x,0,x+w,h))
done=[]
def have(f): return os.path.exists(f'{O}/{f}')
if have('hero_dk.png'):
    im=rgb(f'{O}/hero_dk.png').convert('RGB'); save(im,'hero.webp',2560,90); save(im,'hero-1600.webp',1600,90); done.append('hero')
if have('hero_ph.png'):
    im=rgb(f'{O}/hero_ph.png').convert('RGB'); save(im,'hero-ph.webp',1080,90); save(im,'hero-ph-720.webp',720,88); done.append('hero-ph')
for k,src,cx in [('step1','step1.png',.6),('step2','step2.png',.55),('step3','land_step3.png',.62)]:
    if have(src):
        im=rgb(f'{O}/{src}').convert('RGB')
        if k=='step3': im=grade(im)
        save(im,f'{k}.webp',2560,88)
        if not (k=='step2' and have('step2ph.png')): save(portrait(im,cx),f'{k}-ph.webp',900,88); done.append(k)
if have('step2ph.png'):
    im=rgb(f'{O}/step2ph.png').convert('RGB'); save(im,'step2-ph.webp',900,88); done.append('step2-ph')
if have('land_foot.png'):
    im=grade(rgb(f'{O}/land_foot.png').convert('RGB')); save(im,'foot.webp',2880,88); save(im,'foot-1600.webp',1600,88); save(portrait(im,.45),'foot-ph.webp',1000,88); done.append('foot')
if have('claim.png'):
    im=Image.open(f'{O}/claim.png').convert('RGBA'); bb=im.getbbox(); im=im.crop(bb); save(im,'claim.webp',None if im.width<1100 else 1100,84); done.append('claim')
for n in ['fees','menu','pickup','studio','store','forge']:
    if have(f'ph_{n}.png'):
        im=Image.open(f'{O}/ph_{n}.png').convert('RGBA'); im=im.crop(im.getbbox()); save(im,f'ph-{n}.webp',500,84); done.append('ph-'+n)
for n in ['gym','cafe','recycle','studio','store']:
    if have(f'ind_{n}.png'):
        save(rgb(f'{O}/ind_{n}.png').convert('RGB'),f'ind-{n}.webp',688,82); done.append('ind-'+n)
print(done)
