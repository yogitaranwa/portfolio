#!/usr/bin/env python3
"""Rebuild the responsive image derivatives.

The site deploys as plain static files, so the derivatives are committed. This
script regenerates them from the masters and is not needed to deploy; the build
never runs it. Python 3 plus Pillow with AVIF support:

    python3 tools/images.py            rebuild every derivative
    python3 tools/images.py --check    report what exists, write nothing

Each master becomes one ladder, and the widest AVIF in that ladder is the new
master: a single 3200 px AVIF is smaller than the WebP it replaces and is what
large screens download, while WebP stops at 1280 px as the fallback for browsers
without AVIF support. Naming is deterministic so the markup can name a file
directly:

    <base>-<width>.avif      AVIF at that width
    <base>-<width>.webp      WebP at that width

assets/img/responsive.json records every variant with its pixel size and bytes.
"""
import json
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHECK = '--check' in sys.argv

AVIF_Q = 52
WEBP_Q = 80

# master -> (avif widths, webp widths). A width equal to or above the master's
# own width means "the master itself", written as the top of the AVIF ladder.
JOBS = {}
for p in ['hero', 'base-mid', 'forest', 'forest-far', 'meadow',
          'summit', 'summit-far', 'rock', 'rock-near', 'glacier', 'glacier-far']:
    JOBS[f'assets/img/{p}-wide.webp'] = ([800, 1280, 99999], [800, 1280])
JOBS['assets/img/portrait-camp1.webp'] = ([800, 1600], [800])
for g in ['design-aiphoto', 'design-app', 'design-dashboard', 'design-ocr',
          'design-social', 'design-techfest', 'design-websites',
          'site-contact', 'site-experience', 'site-home', 'site-projects']:
    JOBS[f'assets/gallery/{g}.webp'] = ([800, 1600], [800])
for i in range(1, 7):
    JOBS[f'assets/social/post-0{i}.jpg'] = ([450, 900], [450])


def build(src, avif_widths, webp_widths):
    base = os.path.splitext(src)[0]
    im = Image.open(os.path.join(ROOT, src)).convert('RGB')
    made = []
    for fmt, widths, q in (('avif', avif_widths, AVIF_Q), ('webp', webp_widths, WEBP_Q)):
        for w in widths:
            w = min(w, im.width)
            h = round(im.height * w / im.width)
            small = im if w == im.width else im.resize((w, h), Image.LANCZOS)
            path = f'{base}-{w}.{fmt}'
            if not CHECK:
                if fmt == 'avif':
                    small.save(os.path.join(ROOT, path), 'AVIF', quality=q, speed=9)
                else:
                    small.save(os.path.join(ROOT, path), 'WEBP', quality=q, method=6)
            size = os.path.getsize(os.path.join(ROOT, path)) if os.path.exists(os.path.join(ROOT, path)) else 0
            made.append({'path': '/' + path, 'format': fmt, 'w': w, 'h': h, 'bytes': size})
    return made


manifest = {}
for src, (aw, ww) in JOBS.items():
    made = build(src, aw, ww)
    manifest[src] = {
        'master': '/' + src,
        'width': Image.open(os.path.join(ROOT, src)).width,
        'variants': made,
    }
    print(f'{src:44s} {manifest[src]["width"]:5d}w  ' +
          '  '.join(f'{v["format"]}:{v["w"]}w={v["bytes"] // 1024}K' for v in made))

if not CHECK:
    with open(os.path.join(ROOT, 'assets/img/responsive.json'), 'w') as f:
        json.dump(manifest, f, indent=1, sort_keys=True)
        f.write('\n')

total = sum(v['bytes'] for e in manifest.values() for v in e['variants'])
print(f'\n{sum(len(e["variants"]) for e in manifest.values())} variants, {total / 1024 / 1024:.1f} MB')
