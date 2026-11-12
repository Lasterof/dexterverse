import os
from PIL import Image

src_path = 'public/dexter-avatar.png'
if not os.path.exists(src_path):
    raise FileNotFoundError(f"Source image {src_path} not found")

im = Image.open(src_path).convert('RGBA')

# Target sizes according to Google Search Central and modern web standards
# Google specifically requires: square 1:1, multiple of 48px (48x48, 96x96, 144x144, 192x192)
png_sizes = [
    ('public/favicon-48x48.png', (48, 48)),
    ('public/favicon-96x96.png', (96, 96)),
    ('public/favicon-144x144.png', (144, 144)),
    ('public/favicon-192x192.png', (192, 192)),
    ('public/favicon-512x512.png', (512, 512)),
    ('public/apple-touch-icon.png', (180, 180)),
    ('app/icon.png', (512, 512)),
    ('app/apple-icon.png', (180, 180)),
]

for out_path, size in png_sizes:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    resized = im.resize(size, Image.Resampling.LANCZOS)
    resized.save(out_path, format='PNG', optimize=True)
    print(f"Generated {out_path} ({size[0]}x{size[1]})")

# Multi-resolution ICO: 16x16, 32x32, 48x48, 64x64
ico_path = 'public/favicon.ico'
im.save(ico_path, format='ICO', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
print(f"Generated multi-resolution {ico_path} with sizes 16, 32, 48, 64")

# Also copy favicon.ico to app/favicon.ico so Next.js static asset handler finds it natively
app_ico_path = 'app/favicon.ico'
im.save(app_ico_path, format='ICO', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
print(f"Generated {app_ico_path}")
