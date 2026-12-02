# Draws the app icons (gold pickaxe on dark ground) at every size the stores want.
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
os.makedirs(OUT, exist_ok=True)
BG, GOLD, DARK = (5, 8, 15), (250, 204, 21), (120, 82, 18)

def draw(size, pad_frac):
    s = 1024
    im = Image.new('RGBA', (s, s), BG)
    d = ImageDraw.Draw(im)
    pad = int(s * pad_frac)
    c = s // 2
    # mountain silhouette
    d.polygon([(pad, s - pad), (c - 60, pad + 260), (c + 40, pad + 380), (c + 150, pad + 300), (s - pad, s - pad)], fill=(30, 41, 59))
    # pickaxe: handle from lower-left to P, curved head centred on P, perpendicular to the handle
    import math
    P = (c + 170, c - 170)
    w = int(s * 0.06)
    d.line([(c - 230, c + 230), P], fill=DARK, width=w + 16)
    d.line([(c - 230, c + 230), P], fill=(186, 125, 45), width=w)
    R = 330
    cx, cy = P[0] - R * math.cos(math.radians(45)), P[1] + R * math.sin(math.radians(45))
    d.arc([cx - R, cy - R, cx + R, cy + R], start=262, end=368, fill=GOLD, width=int(s * 0.08))
    return im.resize((size, size), Image.LANCZOS)

for name, size, pad in [('icon-192.png', 192, 0.08), ('icon-512.png', 512, 0.08), ('maskable-512.png', 512, 0.2),
                        ('apple-touch-icon.png', 180, 0.1), ('favicon-32.png', 32, 0.04)]:
    im = draw(size, pad)
    (im.convert('RGB') if name != 'favicon-32.png' else im).save(os.path.join(OUT, name))
print('icons written')
