#!/usr/bin/env python3
"""cinema-frames.py — rebuild the painted mountain's frame sequence.

The twelve painted plates (six landscape at 1672x941, six portrait at 941x1672) are not
shipped inside this package, to keep it small: drop them in assets/cinema/plates/ and
assets/cinema/plates-tall/ with the names listed below to rebuild the sequence. Each plate holds for 12 frames with a slow push-in, then cross-dissolves
into the next over 7 frames, so the whole film is one ordered sequence the page can
index straight from the scroll position.

    python3 tools/cinema-frames.py     # writes assets/cinema/{wide,small,tall}/f000..f106.webp

Tiers: wide 1280x720 for a desktop window, small 640x360 for a small landscape
window, tall 450x800 for a phone held upright.

Turn the six painted plates into one continuous scroll-scrubbed frame sequence.

Each plate holds for H frames with a slow push-in and drift, then cross-dissolves
into the next over D frames. The result is a single ordered sequence, so the page
can index it directly from scroll position (pear.no's mechanism), with no runtime
blending needed to stay smooth.

Writes two tiers of WebP plus a poster still for each tier.
"""
import os, sys
from PIL import Image, ImageFilter

SRC = "assets/cinema/plates"
OUT = "assets/cinema"
PLATES_TALL = [
    "portrait-00-doorway.png",
    "portrait-01-flags.png",
    "portrait-02-face.png",
    "portrait-03-avalanche.png",
    "portrait-04-whiteout.png",
    "portrait-05-summit.png",
]
TALL_SRC = "assets/cinema/plates-tall"
PLATES = [
    "plate-00-doorway.png",
    "plate-01-flags.png",
    "plate-02-face.png",
    "plate-03-avalanche.png",
    "plate-04-whiteout.png",
    "plate-05-summit.png",
]
H = 12   # hold frames per plate
D = 7    # dissolve frames between plates
TIERS = [("wide", 1280, 720, 66), ("small", 640, 360, 62), ("tall", 450, 800, 62)]
POSTER = 0  # frame used as the still / reduced-motion image


def camera(u, sign):
    """Slow push in and a small drift, u in 0..1 across the plate's lifetime."""
    zoom = 1.0 + 0.085 * u
    px = (u - 0.5) * 0.028 * sign
    py = (u - 0.5) * 0.016
    return zoom, px, py


def crop_resize(img, u, sign, W, Hh):
    zoom, px, py = camera(u, sign)
    iw, ih = img.size
    cw, ch = iw / zoom, ih / zoom
    # cover: the crop box keeps the target aspect
    target = W / Hh
    if cw / ch > target:
        cw = ch * target
    else:
        ch = cw / target
    cx = iw * (0.5 + px)
    cy = ih * (0.5 + py)
    x0 = min(max(0, cx - cw / 2), iw - cw)
    y0 = min(max(0, cy - ch / 2), ih - ch)
    return img.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch))).resize((W, Hh), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    for t in TIERS:
        os.makedirs(os.path.join(OUT, t[0]), exist_ok=True)

    sets = {
        "land": [Image.open(os.path.join(SRC, p)).convert("RGB") for p in PLATES],
        "tall": [Image.open(os.path.join(TALL_SRC, p)).convert("RGB") for p in PLATES_TALL],
    }
    n = len(PLATES)

    # timeline: list of (a, b, t, ua, ub)
    timeline = []
    for i in range(n):
        life = H + (D if i < n - 1 else 0)
        for j in range(H):
            timeline.append((i, i, 0.0, j / life, j / life))
        if i < n - 1:
            for k in range(D):
                t = (k + 1) / (D + 1)
                timeline.append((i, i + 1, t, (H + k) / life, k / (H + D)))

    total = len(timeline)
    print(f"{total} frames")

    signs = [1 if i % 2 == 0 else -1 for i in range(n)]
    for name, W, Hh, q in TIERS:
        plates = sets["tall" if name == "tall" else "land"]
        for idx, (a, b, t, ua, ub) in enumerate(timeline):
            A = crop_resize(plates[a], ua, signs[a], W, Hh)
            if t > 0:
                B = crop_resize(plates[b], ub, signs[b], W, Hh)
                A = Image.blend(A, B, t)
            A.save(os.path.join(OUT, name, f"f{idx:03d}.webp"), "WEBP", quality=q, method=6)
        # poster still
        A = crop_resize(sets["tall" if name == "tall" else "land"][POSTER], 0.35, signs[POSTER], W, Hh)
        A.save(os.path.join(OUT, f"poster-{name}.webp"), "WEBP", quality=82, method=6)
        print(name, "done")

    # a tiny blurred wash of the first plate, shown before any frame decodes
    A = crop_resize(sets["land"][0], 0.3, 1, 320, 180).filter(ImageFilter.GaussianBlur(18))
    A.save(os.path.join(OUT, "wash.webp"), "WEBP", quality=60, method=6)
    print("total", total)


if __name__ == "__main__":
    main()
