"""Draws the UI screens used as textures on the 3D panels and phones (cairo, antialiased)."""
import cairocffi as cairo, math, os
from PIL import ImageFont  # only to make sure fonts exist
OUT = '/home/claude/forge/r3d/tex'
FD = '/home/claude/forge/r3d'
INK, BLUE, LIME, SKY, CREAM = (0x0a/255, 0x0f/255, 0x2c/255), (0x12/255, 0x38/255, 1.0), (0xc6/255, 1.0, 0x2e/255), (0xd6/255, 0xe9/255, 1.0), (0xfb/255, 0xf6/255, 0xec/255)
WHITE = (1, 1, 1); DARK = (0.075, 0.078, 0.09); GREY = (0.55, 0.57, 0.62)

# cairo "toy" font face can't load files; use FreeType via cairocffi? Simplest: render text with PIL onto cairo surface.
from PIL import Image, ImageDraw
def font(w, size): return ImageFont.truetype(f'{FD}/manrope-{w}.ttf', size)

def rr(c, x, y, w, h, r):
    c.new_sub_path(); c.arc(x+w-r, y+r, r, -math.pi/2, 0); c.arc(x+w-r, y+h-r, r, 0, math.pi/2)
    c.arc(x+r, y+h-r, r, math.pi/2, math.pi); c.arc(x+r, y+r, r, math.pi, 1.5*math.pi); c.close_path()

class Canvas:
    def __init__(s, w, h, bg=None, radius=0):
        s.w, s.h = w, h
        s.surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h); s.c = cairo.Context(s.surf)
        s.texts = []
        if bg:
            s.c.set_source_rgb(*bg)
            if radius: rr(s.c, 0, 0, w, h, radius); s.c.fill()
            else: s.c.paint()
    def box(s, x, y, w, h, r, col, a=1.0):
        s.c.set_source_rgba(*col, a); rr(s.c, x, y, w, h, r); s.c.fill()
    def stroke(s, x, y, w, h, r, col, a=1.0, lw=2):
        s.c.set_source_rgba(*col, a); s.c.set_line_width(lw); rr(s.c, x, y, w, h, r); s.c.stroke()
    def circle(s, x, y, r, col, a=1.0):
        s.c.set_source_rgba(*col, a); s.c.arc(x, y, r, 0, 2*math.pi); s.c.fill()
    def text(s, x, y, t, size, col=WHITE, w=500, a=1.0, anchor='la'):
        s.texts.append((x, y, t, size, col, w, a, anchor))
    def curve(s, pts, col, lw=6, a=1.0, fill_to=None):
        c = s.c
        c.move_to(*pts[0])
        for i in range(1, len(pts)):
            x0, y0 = pts[i-1]; x1, y1 = pts[i]; mx = (x0+x1)/2
            c.curve_to(mx, y0, mx, y1, x1, y1)
        if fill_to is not None:
            path = c.copy_path(); c.line_to(pts[-1][0], fill_to); c.line_to(pts[0][0], fill_to); c.close_path()
            g = cairo.LinearGradient(0, min(p[1] for p in pts), 0, fill_to); g.add_color_stop_rgba(0, *col, 0.35*a); g.add_color_stop_rgba(1, *col, 0)
            c.set_source(g); c.fill(); c.append_path(path)
        c.set_source_rgba(*col, a); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    def save(s, name):
        p = f'{OUT}/{name}.png'; s.surf.write_to_png(p)
        if s.texts:
            im = Image.open(p).convert('RGBA'); d = ImageDraw.Draw(im)
            for x, y, t, size, col, w, a, anchor in s.texts:
                d.text((x, y), t, font=font(w, size), fill=tuple(int(v*255) for v in col)+(int(a*255),), anchor=anchor)
            im.save(p)
        return p

def star(cv, x, y, r, col):
    c = cv.c; c.set_source_rgb(*col)
    for i in range(10):
        a = -math.pi/2 + i*math.pi/5; rad = r if i % 2 == 0 else r*0.45
        (c.move_to if i == 0 else c.line_to)(x+rad*math.cos(a), y+rad*math.sin(a))
    c.close_path(); c.fill()
def stars(cv, x, y, r, col=(1, .74, .15)):
    for i in range(5): star(cv, x+r+i*r*2.3, y, r, col)
def tick(cv, x, y, s, col, lw):
    c = cv.c; c.set_source_rgb(*col); c.set_line_width(lw); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.move_to(x-s, y); c.line_to(x-s*0.3, y+s*0.7); c.line_to(x+s, y-s*0.7); c.stroke()
def tri_up(cv, x, y, s, col):
    c = cv.c; c.set_source_rgb(*col); c.move_to(x, y-s); c.line_to(x+s, y+s*0.8); c.line_to(x-s, y+s*0.8); c.close_path(); c.fill()

def logo(cv, x, y, s, ink=WHITE, tri=BLUE):
    c = cv.c
    def poly(pts, col):
        c.set_source_rgb(*col); c.move_to(x+pts[0][0]*s, y+pts[0][1]*s)
        for px, py in pts[1:]: c.line_to(x+px*s, y+py*s)
        c.close_path(); c.fill()
    poly([(376, 8), (648, 8), (279, 1037), (6, 1037)], ink)
    poly([(538, 466), (918, 466), (852, 649), (472, 649)], ink)
    poly([(724, 5), (1222, 5), (973, 520)], tri)

# ---------- glass cards for the hero (dark, like trading cards) ----------
def card_chart(name='c_chart'):
    cv = Canvas(1000, 620, DARK, 56)
    cv.text(60, 70, 'Enquiries', 40, GREY, 500)
    tri_up(cv, 84, 160, 20, LIME); cv.text(120, 120, 'this month', 64, WHITE, 500)
    pts = [(40, 520), (200, 500), (340, 470), (470, 480), (600, 400), (720, 330), (840, 220), (960, 90)]
    cv.curve(pts, LIME, 7, 1, fill_to=620)
    cv.circle(840, 220, 22, LIME, 0.25); cv.circle(840, 220, 11, LIME)
    for i, l in enumerate(['1W', '1M', '3M', 'YTD']):
        x = 60 + i*130
        if l == '1M': cv.stroke(x-22, 540, 104, 54, 27, WHITE, 0.35, 2)
        cv.text(x+30, 567, l, 30, WHITE if l == '1M' else GREY, 500, anchor='mm')
    return cv.save(name)

def card_booking(name='c_book'):
    cv = Canvas(900, 420, DARK, 48)
    cv.box(50, 50, 96, 96, 28, LIME); tick(cv, 98, 98, 22, INK, 9)
    cv.text(180, 62, 'New booking', 46, WHITE, 600)
    cv.text(180, 120, 'Saturday · 10:30 AM', 34, GREY, 500)
    cv.box(50, 210, 800, 2, 1, WHITE, 0.08)
    cv.text(50, 250, 'Booked from your website', 32, GREY, 500)
    cv.box(50, 310, 360, 66, 33, WHITE); cv.text(230, 343, 'Confirm', 30, INK, 700, anchor='mm')
    cv.stroke(430, 310, 300, 66, 33, WHITE, 0.25, 2); cv.text(580, 343, 'Reschedule', 30, WHITE, 600, anchor='mm')
    return cv.save(name)

def card_chat(name='c_chat'):
    cv = Canvas(860, 640, DARK, 48)
    cv.circle(90, 90, 36, BLUE); cv.text(90, 90, 'AI', 28, WHITE, 700, anchor='mm')
    cv.text(146, 64, 'Forge agent', 38, WHITE, 600); cv.text(146, 108, 'online · replies in seconds', 28, LIME, 500)
    cv.box(50, 180, 520, 96, 30, WHITE, 0.10); cv.text(80, 228, 'Are you open on Sunday?', 32, WHITE, 500, anchor='lm')
    cv.box(250, 300, 560, 140, 30, LIME); cv.text(280, 340, 'Yes, 10 AM to 6 PM.', 32, INK, 600, anchor='lm'); cv.text(280, 396, 'Shall I book you a slot?', 32, INK, 600, anchor='lm')
    cv.box(50, 470, 280, 96, 30, WHITE, 0.10); cv.text(80, 518, 'Yes please', 32, WHITE, 500, anchor='lm')
    return cv.save(name)

def card_ad(name='c_ad'):
    cv = Canvas(760, 900, DARK, 48)
    g = cairo.LinearGradient(0, 0, 760, 560); g.add_color_stop_rgb(0, *BLUE); g.add_color_stop_rgb(1, 0.03, 0.08, 0.45)
    cv.c.set_source(g); rr(cv.c, 30, 30, 700, 540, 34); cv.c.fill()
    logo(cv, 240, 150, 0.24, WHITE, LIME)
    cv.text(60, 610, 'Sponsored · Reels', 30, GREY, 500)
    cv.text(60, 660, 'Your offer, in the', 44, WHITE, 600); cv.text(60, 716, 'right feed.', 44, WHITE, 600)
    cv.box(60, 790, 640, 74, 37, WHITE); cv.text(380, 827, 'Learn more', 32, INK, 700, anchor='mm')
    return cv.save(name)

def card_search(name='c_search'):
    cv = Canvas(1000, 460, DARK, 48)
    cv.box(50, 50, 900, 84, 42, WHITE, 0.09); cv.text(100, 92, 'best gym near me', 34, WHITE, 500, anchor='lm')
    cv.circle(890, 92, 20, LIME)
    cv.text(60, 190, 'yourbusiness.com', 28, LIME, 600)
    cv.text(60, 236, 'Your Business — Book a free trial', 42, WHITE, 600)
    cv.text(60, 300, 'Open today · Directions · Call', 30, GREY, 500)
    stars(cv, 60, 380, 17)
    return cv.save(name)

def card_site(name='c_site'):
    cv = Canvas(1280, 820, (0.985, 0.985, 0.99), 40)
    cv.box(0, 0, 1280, 70, 0, (0.93, 0.94, 0.96))
    for i, col in enumerate([(1, .37, .34), (1, .74, .18), (.16, .78, .25)]): cv.circle(44+i*34, 35, 11, col)
    cv.box(180, 18, 560, 36, 18, WHITE); cv.text(210, 36, 'yourbrand.com', 22, GREY, 500, anchor='lm')
    logo(cv, 70, 110, 0.04, INK, BLUE); cv.text(130, 128, 'Your brand', 28, INK, 700, anchor='lm')
    cv.box(1060, 104, 160, 50, 25, INK); cv.text(1140, 129, 'Book', 24, WHITE, 700, anchor='mm')
    cv.text(70, 230, 'Open for business,', 76, INK, 700); cv.text(70, 320, 'day and night.', 76, BLUE, 700)
    cv.text(70, 430, 'Book, order or enquire in two taps.', 30, GREY, 500)
    cv.box(70, 500, 250, 70, 35, BLUE); cv.text(195, 535, 'Get started', 28, WHITE, 700, anchor='mm')
    g = cairo.LinearGradient(760, 200, 1220, 700); g.add_color_stop_rgb(0, *SKY); g.add_color_stop_rgb(1, 0.55, 0.65, 1)
    cv.c.set_source(g); rr(cv.c, 760, 200, 460, 400, 30); cv.c.fill()
    logo(cv, 880, 300, 0.18, INK, BLUE)
    for i in range(3):
        cv.box(70+i*390, 640, 360, 150, 24, (0.94, 0.95, 0.97))
        cv.box(100+i*390, 670, 60, 60, 16, [BLUE, LIME, INK][i]); cv.box(180+i*390, 680, 180, 18, 9, (0.8, 0.82, 0.86)); cv.box(180+i*390, 712, 120, 14, 7, (0.87, 0.88, 0.9))
    return cv.save(name)

# ---------- phone screens 1170x2532 scaled to 780x1688 ----------
PW, PH = 780, 1688
def status(cv, dark=False):
    col = WHITE if dark else INK
    cv.text(80, 62, '9:41', 30, col, 700, anchor='lm')
    cv.box(290, 30, 200, 60, 30, (0, 0, 0))
    for i in range(3): cv.box(600+i*16, 70-i*8-14, 10, 14+i*8, 3, col)
    cv.box(660, 50, 50, 24, 7, col, 0.9)

def ph_fees(name='ph_fees'):
    cv = Canvas(PW, PH, WHITE); status(cv)
    cv.text(60, 170, 'Academy', 30, GREY, 600); cv.text(60, 210, 'Monthly fees', 58, INK, 700)
    cv.box(60, 320, 660, 330, 40, INK)
    cv.text(110, 380, 'Collected this month', 28, GREY, 500); cv.text(110, 430, 'On track', 62, WHITE, 700)
    cv.curve([(110, 600), (260, 580), (400, 540), (520, 520), (670, 460)], LIME, 7)
    rows = [('Arjun K', 'Paid', LIME), ('Meera S', 'Paid', LIME), ('Rahul V', 'Reminder sent', (1, .78, .2)), ('Divya P', 'Paid', LIME), ('Karthik R', 'Due Friday', SKY)]
    for i, (n, st, col) in enumerate(rows):
        y = 710+i*150
        cv.box(60, y, 660, 126, 30, (0.96, 0.965, 0.975))
        cv.circle(125, y+63, 34, (0.85, 0.88, 0.97)); cv.text(125, y+63, n[0], 28, BLUE, 700, anchor='mm')
        cv.text(185, y+46, n, 32, INK, 700, anchor='lm'); cv.text(185, y+88, 'Kickboxing · Batch B', 24, GREY, 500, anchor='lm')
        cv.box(470, y+40, 220, 48, 24, col, 0.25 if col != LIME else 1); cv.text(580, y+64, st, 22, INK, 700, anchor='mm')
    cv.box(60, 1500, 660, 100, 50, BLUE); cv.text(390, 1550, 'Pay with UPI', 34, WHITE, 700, anchor='mm')
    return cv.save(name)

def ph_menu(name='ph_menu'):
    cv = Canvas(PW, PH, CREAM); status(cv)
    cv.text(60, 170, 'Good morning', 30, GREY, 600); cv.text(60, 210, 'Order ahead', 58, INK, 700)
    cats = ['Coffee', 'Bakes', 'Breakfast']
    for i, cname in enumerate(cats):
        x = 60+i*220; sel = i == 0
        cv.box(x, 320, 200, 70, 35, INK if sel else WHITE); cv.text(x+100, 355, cname, 26, WHITE if sel else INK, 700, anchor='mm')
    items = [('Filter coffee', 'Rs 60'), ('Cold brew', 'Rs 140'), ('Cappuccino', 'Rs 120'), ('Iced latte', 'Rs 150')]
    for i, (n, p) in enumerate(items):
        y = 440+i*250
        cv.box(60, y, 660, 220, 36, WHITE)
        g = cairo.RadialGradient(170, y+110, 10, 170, y+110, 90); g.add_color_stop_rgb(0, 0.55, 0.35, 0.2); g.add_color_stop_rgb(1, 0.3, 0.17, 0.08)
        cv.c.set_source(g); cv.c.arc(170, y+110, 80, 0, 2*math.pi); cv.c.fill()
        cv.text(290, y+80, n, 34, INK, 700, anchor='lm'); cv.text(290, y+130, 'Freshly made', 24, GREY, 500, anchor='lm')
        cv.text(290, y+176, p, 30, INK, 700, anchor='lm')
        cv.circle(650, y+160, 36, LIME); cv.text(650, y+160, '+', 40, INK, 700, anchor='mm')
    cv.box(60, 1480, 660, 110, 55, INK); cv.text(110, 1535, '2 items', 28, GREY, 600, anchor='lm'); cv.text(670, 1535, 'Checkout', 30, WHITE, 700, anchor='rm')
    return cv.save(name)

def ph_pickup(name='ph_pickup'):
    cv = Canvas(PW, PH, (0.93, 0.97, 0.93)); status(cv)
    cv.text(60, 170, 'Recycling', 30, GREY, 600); cv.text(60, 210, 'Book a pickup', 58, INK, 700)
    cv.box(60, 320, 660, 520, 40, (0.80, 0.90, 0.82))
    for i in range(7): cv.box(60, 360+i*70, 660, 3, 0, WHITE, 0.6)
    for i in range(6): cv.box(110+i*110, 320, 3, 520, 0, WHITE, 0.6)
    cv.circle(420, 560, 70, (0.16, 0.6, 0.3), 0.25); cv.circle(420, 560, 26, (0.16, 0.6, 0.3))
    cv.text(60, 900, 'What are we collecting?', 32, INK, 700)
    for i, (t, sel) in enumerate([('Paper', True), ('Plastic', True), ('E-waste', False), ('Metal', False)]):
        x = 60+(i % 2)*340; y = 960+(i//2)*120
        cv.box(x, y, 320, 100, 28, (0.16, 0.6, 0.3) if sel else WHITE); cv.text(x+160, y+50, t, 30, WHITE if sel else INK, 700, anchor='mm')
    cv.text(60, 1250, 'Tomorrow · 9–11 AM', 34, INK, 700); cv.text(60, 1300, 'Free doorstep pickup', 26, GREY, 500)
    cv.box(60, 1480, 660, 110, 55, INK); cv.text(390, 1535, 'Confirm pickup', 32, WHITE, 700, anchor='mm')
    return cv.save(name)

def ph_studio(name='ph_studio'):
    cv = Canvas(PW, PH, INK); status(cv, True)
    cv.text(60, 170, 'Creative studio', 30, GREY, 600); cv.text(60, 210, 'Selected work', 58, WHITE, 700)
    cols = [(1, .42, .62), (1, .72, .25), BLUE, LIME, SKY, (0.98, 0.45, 0.3)]
    for i in range(6):
        x = 60+(i % 2)*340; y = 330+(i//2)*400
        g = cairo.LinearGradient(x, y, x+320, y+370); g.add_color_stop_rgb(0, *cols[i]); g.add_color_stop_rgb(1, *[v*0.55 for v in cols[i]])
        cv.c.set_source(g); rr(cv.c, x, y, 320, 370, 30); cv.c.fill()
        cv.circle(x+268, y+52, 26, WHITE, 0.9); cv.c.set_source_rgb(*INK); cv.c.move_to(x+261, y+40); cv.c.line_to(x+281, y+52); cv.c.line_to(x+261, y+64); cv.c.close_path(); cv.c.fill()
    cv.box(60, 1540, 660, 100, 50, WHITE); cv.text(390, 1590, 'Start a project', 32, INK, 700, anchor='mm')
    return cv.save(name)

def ph_store(name='ph_store'):
    cv = Canvas(PW, PH, WHITE); status(cv)
    g = cairo.LinearGradient(0, 130, 0, 900); g.add_color_stop_rgb(0, *SKY); g.add_color_stop_rgb(1, 0.92, 0.95, 1)
    cv.c.set_source(g); rr(cv.c, 40, 130, 700, 760, 44); cv.c.fill()
    # product: rounded bottle shape
    cv.box(310, 300, 160, 420, 70, INK); cv.box(345, 250, 90, 70, 20, (0.25, 0.28, 0.4)); cv.box(330, 420, 120, 90, 20, BLUE)
    for i in range(4): cv.circle(330+i*40, 840, 9, INK if i == 0 else (0.75, 0.78, 0.86))
    cv.text(60, 950, 'Car diffuser', 54, INK, 700)
    stars(cv, 60, 1040, 16)
    cv.text(60, 1100, 'Rs 1,299', 52, INK, 700); cv.text(300, 1110, 'Free delivery', 28, (0.16, 0.6, 0.3), 700)
    for i, c in enumerate([INK, BLUE, (0.85, 0.85, 0.88)]): cv.circle(90+i*90, 1220, 30, c)
    cv.box(60, 1480, 320, 110, 55, (0.94, 0.95, 0.97)); cv.text(220, 1535, 'Add to cart', 28, INK, 700, anchor='mm')
    cv.box(400, 1480, 320, 110, 55, BLUE); cv.text(560, 1535, 'Buy now', 28, WHITE, 700, anchor='mm')
    return cv.save(name)

def ph_forge(name='ph_forge'):
    cv = Canvas(PW, PH, INK); status(cv, True)
    logo(cv, 60, 150, 0.06, WHITE, BLUE)
    cv.text(60, 300, 'Start your', 64, WHITE, 700); cv.text(60, 380, 'project', 64, LIME, 700)
    steps = [('01', 'Free 15-min call'), ('02', 'Custom written quote'), ('03', 'Design and build'), ('04', 'Launch and grow')]
    for i, (n, t) in enumerate(steps):
        y = 520+i*170
        cv.box(60, y, 660, 140, 36, WHITE, 0.07)
        cv.text(110, y+70, n, 30, LIME, 700, anchor='lm'); cv.text(200, y+70, t, 34, WHITE, 600, anchor='lm')
        cv.circle(650, y+70, 24, LIME if i == 0 else WHITE, 1 if i == 0 else 0.15)
    cv.box(60, 1480, 660, 110, 55, LIME); cv.text(390, 1535, 'Book a free call', 32, INK, 700, anchor='mm')
    return cv.save(name)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in [card_chart, card_booking, card_chat, card_ad, card_search, card_site, ph_fees, ph_menu, ph_pickup, ph_studio, ph_store, ph_forge]:
        print(f())
