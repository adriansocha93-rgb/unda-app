"""Przygotowanie zasobów prototypu Unda (ZL-002).
Uruchom z folderu Projects/Unda:  python3 03-prototyp/app/tools/prepare_assets.py
Źródła: 01-materialy/blender (rendery, klatki etui), 01-materialy/Muzyka, assets/app-icon/icon-1024.png (Figma 426:1059).
"""
import os, shutil, glob
from PIL import Image

ROOT = os.getcwd()
SRC = os.path.join(ROOT, '01-materialy')
APP = os.path.join(ROOT, '03-prototyp', 'app')
A = os.path.join(APP, 'assets')
os.makedirs(os.path.join(A, 'img'), exist_ok=True)
os.makedirs(os.path.join(A, 'case-open'), exist_ok=True)
os.makedirs(os.path.join(A, 'music'), exist_ok=True)

# Rendery (1400x900 RGBA) -> WebP 2x do wyświetlania ok. 390 px szerokości
for name, out in [('render_sluchawki_v34', 'buds'), ('render_etui_v3', 'case-closed'), ('render_etui_otwarte_v2', 'case-open')]:
    im = Image.open(os.path.join(SRC, 'blender', name + '.png')).convert('RGBA')
    im = im.resize((800, 514), Image.LANCZOS)
    im.save(os.path.join(A, 'img', out + '.webp'), 'WEBP', quality=88, method=6)

# Klatki otwierania etui (700x450, 30 kl./s) -> WebP z alfą (Safari iOS nie odtwarza WebM z przezroczystością)
frames = sorted(glob.glob(os.path.join(SRC, 'blender', 'anim_etui', 'frame_*.png')))
for i, f in enumerate(frames, 1):
    Image.open(f).convert('RGBA').save(os.path.join(A, 'case-open', 'f%02d.webp' % i), 'WEBP', quality=85, method=6)
print('frames', len(frames))

# Muzyka (bez zmian)
for src, dst in [('berrydeep-funky-jazz-upbeat-565440.mp3', 'track1.mp3'),
                 ('iepmusic-house-house-music-631939.mp3', 'track2.mp3'),
                 ('u_y21m457ekh-nie-pytaj-421522.mp3', 'track3.mp3')]:
    shutil.copyfile(os.path.join(SRC, 'Muzyka', src), os.path.join(A, 'music', dst))

# Ikony aplikacji z ramki Figmy 426:1059 (1024, bez zaokrągleń). Tło pełne, logo w strefie bezpiecznej (maskable OK).
ic = Image.open(os.path.join(A, 'app-icon', 'icon-1024.png')).convert('RGBA')
bg = Image.new('RGBA', ic.size, ic.getpixel((4, 4)))
flat = Image.alpha_composite(bg, ic).convert('RGB')
for s, n in [(180, 'apple-touch-icon.png'), (192, 'icon-192.png'), (512, 'icon-512.png'), (512, 'icon-512-maskable.png')]:
    flat.resize((s, s), Image.LANCZOS).save(os.path.join(A, 'app-icon', n), optimize=True)
# Mini ikona etui do pigułki baterii
Image.open(os.path.join(SRC, 'blender', 'render_etui_v3.png')).convert('RGBA').crop((298, 158, 1102, 737)).resize((96, 69), Image.LANCZOS).save(os.path.join(A, 'img', 'case-mini.webp'), 'WEBP', quality=90)
print('ok')
