"""Forge scroll sequence, assembly v2.
usage: python3 assemble2.py dk|mb [--dry]
dk: stitch dark 0..151 + land 151..239 with a fine blue dot-dissolve (12px dots, peak ~85% coverage,
    never a flat blue frame), encode seq-dk.mp4, export rest0..4 (+ hero-env from rest0, closing image from rest3).
mb: frames 0..151 are a moving 9:16 crop of final_dk; frames 0..14 open on the phone hero still
    (hero-env-ph) and push-dissolve into the crop so the still and the clip match at frame 0;
    frames 152..239 are the portrait land renders. Encodes seq-mb.mp4, exports the phone rests.
"""
import sys, os, subprocess, numpy as np
from PIL import Image
DEV = sys.argv[1]; DRY = '--dry' in sys.argv
R = '/home/claude/forge/seq/real'
REPO = '/home/claude/forge-business'; IMG = f'{REPO}/assets/img/fg'
BLUE = np.array([18, 56, 255], np.float32)
def sstep(t): t = min(1.0, max(0.0, t)); return t*t*(3-2*t)

def dotmask(W, H, cell, seed=7):
    gy, gx = np.mgrid[0:H, 0:W]
    cx = (gx//cell)*cell + cell/2; cy = (gy//cell)*cell + cell/2
    dist = np.sqrt((gx-cx)**2 + (gy-cy)**2)/(cell*0.72)
    jit = np.random.default_rng(seed).random((H//cell+2, W//cell+2))[gy//cell, gx//cell]*0.5
    def m(k):  # k 0..1; radius capped at .74 => ~85% coverage at the peak, the picture always shows through
        r = np.clip(k*1.6 - jit, 0, 0.74)
        return np.clip((r - dist)*7 + 0.5, 0, 1)[..., None]
    return m

def save(a, p): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(p, quality=93)
def enc(src, out, crf):
    if DRY: print('dry: skip encode', out); return
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', f'{src}/f%03d.jpg', '-c:v', 'libx264', '-preset', 'slow',
                    '-crf', str(crf), '-g', '4', '-bf', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], check=True)
    print('video', out, os.path.getsize(out))
def webp(im, p, q=86):
    if DRY: p = '/tmp/dry_' + os.path.basename(p)
    im.save(p, 'WEBP', quality=q, method=6); print('img', p, im.size)

# dissolve timing: in over 146..151, out over 152..157 (peak = 150..153)
def kin(i): return sstep((i-145)/5)
def kout(i): return sstep(1-(i-152)/5)

if DEV == 'dk':
    OUT = '/home/claude/forge/seq/final_dk'; os.makedirs(OUT, exist_ok=True)
    W, H = 1280, 720; dm = dotmask(W, H, 12)
    fr = lambda s, i: np.asarray(Image.open(f'{R}/dk/{s}/f{i:03d}.jpg').convert('RGB'), np.float32)
    for i in range(240):
        if i < 146: a = fr('dark', i)
        elif i <= 151: m = dm(kin(i)); a = fr('dark', i)*(1-m) + BLUE*m
        elif i <= 157: m = dm(kout(i)); a = fr('land', i)*(1-m) + BLUE*m
        else: a = fr('land', i)
        save(a, f'{OUT}/f{i:03d}.jpg')
    enc(OUT, f'{REPO}/assets/video/seq-dk.mp4', 21)
    for k in range(5):
        p = f'{R}/rest{k}.png'
        if not os.path.exists(p): print('missing', p); continue
        im = Image.open(p).convert('RGB')
        if k == 0:
            webp(im, f'{IMG}/hero-env.webp', 84); webp(im.resize((1600, 900), Image.LANCZOS), f'{IMG}/hero-env-1600.webp', 84)
        else:
            webp(im, f'{IMG}/rest{k}.webp')
        if k == 3:  # closing section background
            big = im.resize((2880, 1620), Image.LANCZOS).crop((0, 10, 2880, 1610))
            webp(big, f'{IMG}/foot.webp', 82); webp(big.resize((1600, 889), Image.LANCZOS), f'{IMG}/foot-1600.webp', 82)
    sys.exit(0)

# ---------------- phone ----------------
SRC = '/home/claude/forge/seq/final_dk'; OUTM = '/home/claude/forge/seq/final_mb'; os.makedirs(OUTM, exist_ok=True)
MBL = f'{R}/mb/land'
def _path(keys, i):
    for (a, va), (b, vb) in zip(keys, keys[1:]):
        if a <= i <= b: return va + (vb-va)*sstep((i-a)/(b-a))
    return keys[0][1] if i < keys[0][0] else keys[-1][1]
# crop centre (fraction of the desktop frame width). Two tracks in A: one follows the mark as the camera
# flies past it, one waits on the phone cluster; frames 14..26 dissolve from the first to the second (no empty frames).
KEYS = [(0, .655), (10, .60), (14, .80), (20, .82), (26, .78), (30, .74), (40, .70), (52, .66), (71, .63), (82, .64), (92, .66),
        (108, .64), (119, .64), (138, .58), (151, .50)]
KEYS_F = [(0, .655), (8, .58), (14, .46), (20, .36), (26, .30)]
def cxf(i): return _path(KEYS, i) if i >= 14 else _path(KEYS_F, i)
def xfade(i): return sstep((i-14)/12) if 14 <= i <= 26 else (0.0 if i < 14 else 1.0)
def crop_at(im, cx):
    w, h = im.size; cw = round(h*9/16); x = max(0, min(w-cw, round(cx*w - cw/2)))
    return im.crop((x, 0, x+cw, h)).resize((540, 960), Image.LANCZOS)
def crop(i):
    im = Image.open(f'{SRC}/f{i:03d}.jpg')
    if 14 <= i <= 26:
        k = xfade(i)
        a = np.asarray(crop_at(im, _path(KEYS_F, i)), np.float32); b = np.asarray(crop_at(im, _path(KEYS, i)), np.float32)
        return Image.fromarray(np.clip(a*(1-k) + b*k, 0, 255).astype(np.uint8))
    return crop_at(im, cxf(i))
def tri_box(a):  # the mark's blue triangle: saturated blue pixels
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (b > 150) & (r < 90) & (b - g > 70)
    ys, xs = np.nonzero(m)
    if len(xs) < 30: return None
    x0, x1 = np.percentile(xs, [2, 98]); y0, y1 = np.percentile(ys, [2, 98])
    return (x0+x1)/2, (y0+y1)/2, max(1.0, x1-x0)
hero = Image.open(f'{IMG}/hero-env-ph.webp').convert('RGB').resize((540, 960), Image.LANCZOS)
# mark geometry (centre x, centre y, width) in 540x960: the still from #sgCards data-mb, the clip's frame 0 from data-dk through the crop
hb = (0.509*540, 0.516*960, 0.338*540)
_x0 = 0.655*1280 - 202.5; cb = ((0.664*1280 - _x0)*540/405, 0.51*720*960/720, 0.247*1280*540/405)
CB0 = cb; MX0 = None
print('still mark', hb, 'clip mark', cb)
mdm = dotmask(540, 960, 13, seed=11)
N = 14
LIM = int(os.environ.get('LIM', '240'))
for i in range(LIM):
    if i >= 152:
        a = np.asarray(Image.open(f'{MBL}/f{i:03d}.jpg').convert('RGB'), np.float32)
        if i <= 157: m = mdm(kout(i)); a = a*(1-m) + BLUE*m
        save(a, f'{OUTM}/f{i:03d}.jpg'); continue
    if 72 <= i <= 151 and os.path.exists(f'{R}/mb/dark/f{i:03d}.jpg'):  # phone-framed render of step 2 (same camera through a 9:16 window, pulled back at the rest)
        a = np.asarray(Image.open(f'{R}/mb/dark/f{i:03d}.jpg').convert('RGB'), np.float32)
        if i >= 146: m = mdm(kin(i)); a = a*(1-m) + BLUE*m
        save(a, f'{OUTM}/f{i:03d}.jpg'); continue
    c = crop(i)
    if i >= 146:  # crop fallback keeps the dissolve
        ca = np.asarray(c, np.float32); m = mdm(kin(i)); save(ca*(1-m) + BLUE*m, f'{OUTM}/f{i:03d}.jpg'); continue
    if i <= N and hb:
        ca = np.asarray(c, np.float32)
        e = sstep(i/N)
        def medx(arr):
            rr, bb = arr[..., 0], arr[..., 2]; mm = (bb > 170) & (bb - rr > 45); mm[700:] = False
            xs = np.nonzero(mm)[1]; return float(np.median(xs)) if len(xs) > 200 else None
        if i == 0: MX0 = medx(ca)
        mi = medx(ca); dx = (mi - MX0) if (mi is not None and MX0 is not None) else 0.0
        cb = (CB0[0] + dx, CB0[1], CB0[2])
        s_full = cb[2]/hb[2]; s = 1 + (s_full-1)*e  # scale the still about its triangle, slide it onto the clip's triangle
        tx = hb[0] + (cb[0]-hb[0])*e; ty = hb[1] + (cb[1]-hb[1])*e
        # affine: out(x,y) samples hero at ((x-tx)/s + hb.x, (y-ty)/s + hb.y)
        A = (1/s, 0, hb[0]-tx/s, 0, 1/s, hb[1]-ty/s)
        hw = np.asarray(hero.transform((540, 960), Image.AFFINE, A, resample=Image.BICUBIC), np.float32)
        a = hw*(1-e) + ca*e
        save(a, f'{OUTM}/f{i:03d}.jpg')
        if i in (0, 7, 14): print('open', i, 'clip tri', tuple(round(v, 1) for v in cb), 'e', round(e, 2))
        continue
    c.save(f'{OUTM}/f{i:03d}.jpg', quality=93)
if LIM < 240: sys.exit(0)
enc(OUTM, f'{REPO}/assets/video/seq-mb.mp4', 22)
for k, f in {1: 71, 2: 119, 3: 179, 4: 239}.items():
    pm = f'{R}/rest{k}-ph.png'
    if k >= 2 and os.path.exists(pm):
        im = Image.open(pm).convert('RGB'); webp(im, f'{IMG}/rest{k}-ph.webp')
        if k == 3 and not os.path.exists(f'{R}/foot-ph.png'): webp(im.resize((1000, 1778), Image.LANCZOS), f'{IMG}/foot-ph.webp', 82)
        continue
    p = f'{R}/rest{k}.png'
    if os.path.exists(p):
        im = Image.open(p).convert('RGB'); w, h = im.size; cw = round(h*9/16); x = max(0, min(w-cw, round(cxf(f)*w - cw/2)))
        webp(im.crop((x, 0, x+cw, h)), f'{IMG}/rest{k}-ph.webp')
if os.path.exists(f'{R}/foot-ph.png'):  # closing section on phones: mark up and left, clear of the phone stack
    webp(Image.open(f'{R}/foot-ph.png').convert('RGB').resize((1000, 1778), Image.LANCZOS), f'{IMG}/foot-ph.webp', 82)
print('mb done')
