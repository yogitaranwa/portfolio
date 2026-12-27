#!/usr/bin/env python3
"""Download and prepare the Chronophoto set.

Every image is a public-domain or CC0 photograph from Wikimedia Commons. The
manifest this writes (src/js/arcade/data/chronophoto.json) records the file page,
the licence and the date for each one, so the game can credit what it shows.

  python3 tools/chrono-fetch.py download
"""
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image

API = "https://commons.wikimedia.org/w/api.php"
UA = "PortfolioArcadeBuild/1.0 (educational game; contact: yogita2004ranwa@gmail.com)"
OUT = "assets/arcade/chrono"
MANIFEST = "src/js/arcade/data/chronophoto.json"

# (id, Commons file title, year the photograph was taken, short caption, place)
CHOSEN = [
    ("boulevard", "File:Boulevard du Temple by Daguerre.jpg", 1838,
     "Boulevard du Temple", "Paris"),
    ("lincoln", "File:Abraham Lincoln O-74 by A Gardner, 1863.jpg", 1863,
     "Abraham Lincoln", "Washington"),
    ("sphinx", "File:Giza, Sphynx and funerary temple of Khafre, 19th century pictures, 1875-1888, photo 9 of 9 - Archivio fotografico Museo Egizio, Turin INV02 003.jpg", 1880,
     "The Sphinx and the temple of Khafre", "Giza"),
    ("eiffel", "File:Louis-Emile Durandelle, The Eiffel Tower - State of the Construction, 1888.jpg", 1888,
     "The Eiffel Tower under construction", "Paris"),
    ("bombay", "File:Bombay. Pydownee Street LCCN2017658169.jpg", 1890,
     "Pydownee Street", "Bombay"),
    ("madras", "File:Chepauk Palace, Madras in the 1890s.jpg", 1893,
     "Chepauk Palace", "Madras"),
    ("expo", "File:Exposition universelle de Paris, 1900.jpg", 1900,
     "The Paris Exposition", "Paris"),
    ("delhi", "File:Elephant Procession at Delhi Durbar 1903.jpg", 1903,
     "The Delhi Durbar procession", "Delhi"),
    ("flight", "File:First flight2.jpg", 1903,
     "The first powered flight", "Kitty Hawk"),
    ("ellis", "File:Immigrants at Ellis Island LCCN97501640.jpg", 1907,
     "New arrivals at Ellis Island", "New York"),
    ("parade", "File:Easter Parade, Fifth Ave., New York LCCN2014684592.jpg", 1910,
     "The Easter parade on Fifth Avenue", "New York"),
    ("titanic", "File:Titanic in Southampton.jpg", 1912,
     "RMS Titanic at Southampton", "Southampton"),
    ("migrant", "File:Migrant Mother (LOC fsa.8b29516).jpg", 1936,
     "Migrant Mother", "Nipomo, California"),
    ("earthrise", "File:NASA-Apollo8-Dec24-Earthrise.jpg", 1968,
     "Earthrise", "Lunar orbit"),
    ("marble", "File:The Blue Marble, AS17-148-22727.jpg", 1972,
     "The Blue Marble", "en route to the Moon"),
]


def strip_tags(value):
    text = re.sub(r"<[^>]+>", "", value or "")
    return html.unescape(text).strip()


def info(title):
    params = {
        "action": "query", "format": "json", "titles": title,
        "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": "1400",
    }
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    pages = data.get("query", {}).get("pages", {})
    page = next(iter(pages.values()))
    if "imageinfo" not in page:
        raise RuntimeError("no imageinfo for " + title)
    ii = page["imageinfo"][0]
    meta = ii.get("extmetadata", {})
    return {
        "title": page.get("title"),
        "thumb": ii.get("thumburl"),
        "page": ii.get("descriptionurl"),
        "license": strip_tags((meta.get("LicenseShortName") or {}).get("value", "")),
        "artist": strip_tags((meta.get("Artist") or {}).get("value", "")),
        "date": strip_tags((meta.get("DateTimeOriginal") or {}).get("value", "")),
        "credit": strip_tags((meta.get("Credit") or {}).get("value", "")),
    }


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    entries = []
    for ident, title, year, caption, place in CHOSEN:
        try:
            meta = info(title)
        except Exception as exc:  # noqa: BLE001
            print("skip", ident, exc, file=sys.stderr)
            time.sleep(8)
            continue
        time.sleep(2.5)
        raw = "/tmp/chrono-" + ident
        req = urllib.request.Request(meta["thumb"], headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=120) as r, open(raw, "wb") as fh:
            fh.write(r.read())
        im = Image.open(raw).convert("RGB")
        scale = min(1.0, 1000 / im.width, 760 / im.height)
        if scale < 1.0:
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        target = os.path.join(OUT, ident + ".webp")
        im.save(target, "WEBP", quality=74, method=6)
        entries.append({
            "id": ident,
            "file": "/assets/arcade/chrono/" + ident + ".webp",
            "year": year,
            "caption": caption,
            "place": place,
            "width": im.width,
            "height": im.height,
            "source": meta["page"],
            "sourceFile": meta["title"],
            "credit": meta["artist"] or meta["credit"] or "Unknown photographer",
            "license": meta["license"],
            "archiveDate": meta["date"],
        })
        print(ident, im.size, os.path.getsize(target) // 1024, "kB", meta["license"])
    entries.sort(key=lambda e: e["year"])
    with open(MANIFEST, "w") as fh:
        json.dump({
            "note": "Public-domain and CC0 photographs from Wikimedia Commons. The year is when the photograph was taken; archiveDate is the date the archive records.",
            "retrieved": "2026-12-28",
            "photos": entries,
        }, fh, indent=1)
    print("wrote", MANIFEST, len(entries), "photos")


if __name__ == "__main__":
    main()
