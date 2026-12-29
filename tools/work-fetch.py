#!/usr/bin/env python3
"""Prepare the Renderello stills used by the cabinets built on my own work.

Every file here is real output from Renderello's 29-30 November 2026 runs, taken
from the Drive folder "Renderello images to upload to Canva (29-30 Nov, source +
output)". The names below are the Drive file names, so the provenance of each
image can be checked against the folder. Nothing is invented and nothing is
stock: the sources are the product photographs the pipeline was given, and the
outputs are what it produced.

  python3 tools/work-fetch.py
"""
import json
import os

from PIL import Image

SRC = "/workspace/rl"  # the downloads, kept out of the repository
OUT = "assets/arcade/work"
MANIFEST = "src/js/arcade/data/work.json"
FOLDER = "1TrAivh3sESkI4IqLGG-7nIDipbx6smaE"

# key: (local file, drive file name, drive id, kind, product, stage, note)
FILES = [
    ("skincare-source", "skincare_9496225.jpg",
     "1K9AzEpEa6aLkqt3dyJXA7vQIyKcyIAUw", "photograph", "skincare bottle",
     "Source", "The product photograph the pipeline was given."),
    ("skincare-raw", "raw_skincare_9496225.png",
     "1dp9RXzxQO__HPjmgdfx73ap30ZCAE-YN", "render", "skincare bottle",
     "BiRefNet cutout, raw paste", "Cutout pasted into the scene with no harmonisation."),
    ("skincare-harm", "harm_skincare_9496225.png",
     "1Vr0u8UZJ4pedSEx_q2AUS1K4ecS6fPDx", "render", "skincare bottle",
     "PCTNet harmonisation", "Lighting and colour matched to the scene."),
    ("skincare-shadow", "shadowgen_skincare_9496225.png",
     "1iwY222jg2k0n03jBFk74VJJuwDuHwSdy", "render", "skincare bottle",
     "ShadowGenerationModel", "Shadow re-rendered; the model also repainted parts of the scene."),
    ("watch-source", "watch_4061280.jpg",
     "1tX5FsdzD_S5LvR-xYMWL0CSym0eJReJV", "photograph", "watch",
     "Source", "The product photograph the pipeline was given."),
    ("watch-composite", "cutout_watch_4061280.png",
     "1NaPQ1zXvOAVf-jPF0sNVXLqdXbdFdZHZ", "render", "watch",
     "Composite", "Cutout and paste with edge and lighting code; no scene."),
    ("watch-ring", "composite_ring_watch_4061280.png",
     "1_dSMcHsx2s-QOODLklZd9rHR3hfpxNQX", "render", "watch",
     "SDXL ring blend", "Pasted into a generated scene and blended with SDXL inpainting."),
    ("stuffedtoy-source", "stuffedtoy_11582260.jpg",
     "1vNDqAms26Ea02Od9nylrOl3scZIHo1Ck", "photograph", "teddy bear",
     "Source", "The product photograph the pipeline was given."),
    ("stuffedtoy-raw", "raw_stuffedtoy_11582260.png",
     "1MNtLLw35CI1CRkq3uGoAx0TIXJ90huzM", "render", "teddy bear",
     "BiRefNet cutout, raw paste", "Cutout pasted into the scene with no harmonisation."),
    ("stuffedtoy-harm", "harm_stuffedtoy_11582260.png",
     "1Tfo2nVGwymCCD17pL9yfFzWczvZc1erQ", "render", "teddy bear",
     "PCTNet harmonisation", "Lighting and colour matched to the scene."),
    ("cosmetics-raw", "raw_cosmetics_6037594.png",
     "1xfTaS7Sq2dbFSczahN7bDY0vFHxe5iAD", "render", "cosmetics",
     "BiRefNet cutout, raw paste", "Cutout pasted into the scene with no harmonisation."),
    ("cosmetics-harm", "harm_cosmetics_6037594.png",
     "1i846EGqt8WWsh4o-FH1yZjcedZuv_Hxr", "render", "cosmetics",
     "PCTNet harmonisation", "Lighting and colour matched to the scene."),
]


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    entries = []
    for key, drive_name, drive_id, kind, product, stage, note in FILES:
        source = os.path.join(SRC, key + os.path.splitext(drive_name)[1])
        if not os.path.exists(source):
            raise SystemExit("missing " + source)
        im = Image.open(source).convert("RGB")
        scale = min(1.0, 1100 / im.width)
        if scale < 1.0:
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        target = os.path.join(OUT, key + ".webp")
        im.save(target, "WEBP", quality=80, method=6)
        entries.append({
            "id": key,
            "file": "/assets/arcade/work/" + key + ".webp",
            "width": im.width,
            "height": im.height,
            "kind": kind,
            "product": product,
            "stage": stage,
            "note": note,
            "drive": {"folder": FOLDER, "name": drive_name, "id": drive_id},
        })
        print(key, im.size, os.path.getsize(target) // 1024, "kB")
    with open(MANIFEST, "w") as fh:
        json.dump({
            "note": "Real Renderello output, 29-30 November 2026. kind 'photograph' is the product photograph the pipeline was given; kind 'render' is what the pipeline produced. Every file is named by its Drive file name and id in the folder Renderello images to upload to Canva (29-30 Nov, source + output).",
            "folder": FOLDER,
            "assets": entries,
        }, fh, indent=1)
    print("wrote", MANIFEST, len(entries), "stills")


if __name__ == "__main__":
    main()
