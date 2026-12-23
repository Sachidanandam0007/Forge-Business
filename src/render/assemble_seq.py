"""Stitch dark + land frames into the 240-frame scroll sequence with a blue dot-dissolve, encode MP4, export rest stills.
usage: python3 assemble_seq.py dk|mb [rest]"""
import sys, os, subprocess, numpy as np
from PIL import Image
DEV = sys.argv[1]
if DEV == 'mb':  # phone clip = moving 9:16 crop of the desktop frames (follows the subject)
    import numpy as np
    SRC = '/home/claude/forge/seq/final_dk'; OUTM = '/home/claude/forge/seq/final_mb'; os.makedirs(OUTM, exist_ok=True)
    def cxf(i):
        keys = [(0, .655), (40, .66), (71, .64), (119, .6), (140, .52), (151, .50), (179, .50), (239, .52)]
        for (a, va), (b, vb) in zip(keys, keys[1:]):
            if a <= i <= b: t = (i-a)/(b-a); t = t*t*(3-2*t); return va + (vb-va)*t
        return .5
    MBL = '/home/claude/forge/seq/real/mb/land'
    mbW, mbH = 540, 960; C2 = 22
    yy, xx = np.mgrid[0:mbH, 0:mbW]; ccx = (xx//C2)*C2 + C2/2; ccy = (yy//C2)*C2 + C2/2
    dd = np.sqrt((xx-ccx)**2 + (yy-ccy)**2)/(C2*0.72); jj = np.random.default_rng(7).random((mbH//C2+2, mbW//C2+2))[yy//C2, xx//C2]*0.5
    def mdots(k): r = np.clip(k*1.6 - jj, 0, 1.2); return np.clip((r - dd)*6 + 0.5, 0, 1)[..., None]
    have_mbl = os.path.exists(f'{MBL}/f239.jpg')
    for i in range(240):
        if have_mbl and i >= 152:
            im = np.asarray(Image.open(f'{MBL}/f{i:03d}.jpg').convert('RGB'), np.float32)
            if i <= 157:
                m = mdots(1 - (i-151)/6); im = im*(1-m) + np.array([18, 56, 255], np.float32)*m
            Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(f'{OUTM}/f{i:03d}.jpg', quality=93); continue
        im = Image.open(f'{SRC}/f{i:03d}.jpg'); w, h = im.size; cw = round(h*9/16)
        x = max(0, min(w-cw, round(cxf(i)*w - cw/2)))
        im.crop((x, 0, x+cw, h)).resize((540, 960), Image.LANCZOS).save(f'{OUTM}/f{i:03d}.jpg', quality=93)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', f'{OUTM}/f%03d.jpg', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-g', '4', '-bf', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '/home/claude/forge-business/assets/video/seq-mb.mp4'], check=True)
    REST = {1: 71, 2: 119, 3: 179, 4: 239}
    for k, f in REST.items():
        pm = f'/home/claude/forge/seq/real/rest{k}-ph.png'
        if k >= 3 and os.path.exists(pm):
            Image.open(pm).convert('RGB').save(f'/home/claude/forge-business/assets/img/fg/rest{k}-ph.webp', 'WEBP', quality=86, method=6); continue
        p = f'/home/claude/forge/seq/real/rest{k}.png'
        if os.path.exists(p):
            im = Image.open(p).convert('RGB'); w, h = im.size; cw = round(h*9/16); x = max(0, min(w-cw, round(cxf(f)*w - cw/2)))
            im.crop((x, 0, x+cw, h)).save(f'/home/claude/forge-business/assets/img/fg/rest{k}-ph.webp', 'WEBP', quality=86, method=6)
    print('mb done'); sys.exit(0)
R = '/home/claude/forge/seq/real'
OUT = f'/home/claude/forge/seq/final_{DEV}'; os.makedirs(OUT, exist_ok=True)
REPO = '/home/claude/forge-business'
W, H = (1280, 720) if DEV == 'dk' else (540, 960)
BLUE = np.array([18, 56, 255], np.float32)
rng = np.random.default_rng(7)
CELL = 28 if DEV == 'dk' else 22
gy, gx = np.mgrid[0:H, 0:W]
cx = (gx // CELL) * CELL + CELL / 2; cy = (gy // CELL) * CELL + CELL / 2
dist = np.sqrt((gx - cx) ** 2 + (gy - cy) ** 2) / (CELL * 0.72)  # 0 centre .. ~1 corner
cells = rng.random((H // CELL + 2, W // CELL + 2))
jit = cells[gy // CELL, gx // CELL] * 0.5  # per-cell delay so dots don't all grow at once

def dots(k):
    """coverage mask 0..1 for dissolve amount k (0 none, 1 full)."""
    r = np.clip(k * 1.6 - jit, 0, 1.2)
    return np.clip((r - dist) * 6 + 0.5, 0, 1)[..., None]

def frame(scene, i):
    p = f'{R}/{DEV}/{scene}/f{i:03d}.jpg'
    return np.asarray(Image.open(p).convert('RGB'), np.float32)

for i in range(240):
    if i < 146: a = frame('dark', i)
    elif i <= 151:
        k = (i - 145) / 6; m = dots(k); a = frame('dark', min(i, 151)) * (1 - m) + BLUE * m
    elif i <= 157:
        k = 1 - (i - 151) / 6; m = dots(k); a = frame('land', i) * (1 - m) + BLUE * m
    else: a = frame('land', i)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{OUT}/f{i:03d}.jpg', quality=93)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', f'{OUT}/f%03d.jpg', '-c:v', 'libx264', '-preset', 'slow',
                '-crf', '21' if DEV == 'dk' else '22', '-g', '4', '-bf', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                f'{REPO}/assets/video/seq-{DEV}.mp4'], check=True)
print('video', os.path.getsize(f'{REPO}/assets/video/seq-{DEV}.mp4'))
if 'rest' in sys.argv:
    suf = '' if DEV == 'dk' else '-ph'
    for k in range(1, 5):
        p = f'{R}/rest{k}{suf}.png'
        if os.path.exists(p):
            Image.open(p).convert('RGB').save(f'{REPO}/assets/img/fg/rest{k}{suf}.webp', 'WEBP', quality=86, method=6); print('rest', k)
