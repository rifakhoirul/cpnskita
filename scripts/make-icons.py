#!/usr/bin/env python3
"""Render ikon CPNS Kita dari SVG (cairosvg + Pillow). Jalankan dari root repo."""
import io, os
import cairosvg
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def render(src, dst, w, h, bg=None):
    cairosvg.svg2png(url=src, write_to=dst, output_width=w, output_height=h, background_color=bg)

def main():
    fav = os.path.join(ROOT, 'favicon.svg')
    mask = os.path.join(ROOT, 'assets/icons/icon-maskable.svg')
    for size in (192, 512):
        render(fav, os.path.join(ROOT, 'icon-%d.png' % size), size, size)
    render(mask, os.path.join(ROOT, 'icon-maskable-512.png'), 512, 512)
    render(fav, os.path.join(ROOT, 'apple-touch-icon.png'), 180, 180)
    imgs = []
    for s in (16, 32, 48):
        b = cairosvg.svg2png(url=fav, output_width=s, output_height=s)
        imgs.append(Image.open(io.BytesIO(b)))
    imgs[2].save(os.path.join(ROOT, 'favicon.ico'), sizes=[(16,16),(32,32),(48,48)])
    print('ok')

if __name__ == '__main__':
    main()
