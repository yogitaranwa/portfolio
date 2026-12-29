# Image credits

All terrain photography is from **Pexels**, used under the Pexels licence (free for commercial and personal use, no attribution required, no selling unaltered copies). Attribution given here anyway, because it is the honest thing to do and because the licence asks you not to imply the photographer endorses the site.

| file in `assets/img/` | source | photographer | original size |
|---|---|---|---|
| hero-wide / hero-tall | pexels.com/photo/34640419 | Sergio Zhukov | 7952×5304 |
| base-mid | pexels.com/photo/2714995 | Tobias Bjørkli | 5200×4160 |
| forest | pexels.com/photo/28614832 | Stephen Leonardi | 6037×4026 |
| forest-far | pexels.com/photo/769986 | Matthew Montrone | 5900×3626 |
| meadow | pexels.com/photo/32315845 | Davide Comunian | 6000×4000 |
| rock | pexels.com/photo/27255240 | Marek Piwnicki | 5472×3078 |
| rock-near | pexels.com/photo/5012192 | Karam Alani | 6016×4016 |
| glacier | pexels.com/photo/12071906 | Susanne Jutzeler, suju-foto | 5250×3503 |
| glacier-far / summit | pexels.com/photo/4385820 | Mathias Reding | 5184×3456 |

Derived layers:

- `assets/cut/ridge-rock.webp`: silhouette cut-out taken from the ridge line of the rock photo (same licence as above).
- `assets/cut/trees.svg`, `grass.svg`, `seracs.svg`, `ridge.svg`: drawn for this site, no third-party rights.

Portrait and design boards: my own, taken from my existing portfolio repository (`github.com/yogitaranwa/portfolio`, `public/pfp.jpeg` and `public/gallery/*`).

Fonts (SIL Open Font License, self-hosted): Instrument Serif (Instrument), Space Grotesk (Florian Karsten), JetBrains Mono (JetBrains).

Video: the three clips in `assets/video/` were generated outside this build and supplied directly as source media. `hero-loop.mp4` (dawn over cloud, snow ridge), `transition-glacier.mp4` (blue ice walls) and `transition-summit.mp4` (summit ridge in first light). All 1280×720, 24 fps, 10 s, silent, generator watermark cropped. Posters are frames pulled from each clip at 1280 wide.

## 3D world (src/js/terrain3d.js)

Terrain: `assets/terrain/height-dem.png` is stitched from the free Mapzen/AWS "terrarium" elevation
tiles (`s3.amazonaws.com/elevation-tiles-prod/terrarium`, zoom 12, tiles x2955-2959 y1683-1687), which
cover the Nanda Devi massif at 30.3436 N, 79.9708 E. Elevation decodes as `(R*256 + G + B/256) - 32768`,
2064 m to 7805 m across the tile. Rock, snow and ice surface scans are the existing ambientCG (CC0) maps.

The three prints left in the world (`assets/terrain/photo-*.webp`) are free stock from Wikimedia Commons:

| file | source | author | licence |
| --- | --- | --- | --- |
| photo-treeline.webp | commons.wikimedia.org/wiki/File:Panorama_of_Garhwal_Peaks_as_seen_from_Brahmatal_trek.jpg | Yash Soorma | CC BY-SA 4.0 |
| photo-camp.webp | commons.wikimedia.org/wiki/File:Mt._Nanda_Devi.jpg | Sumod K Mohan | CC BY-SA 4.0 |
| photo-glacier.webp | commons.wikimedia.org/wiki/File:Kafni_glacier.jpg | Anuragkjain | CC BY 3.0 |

Each was cropped to 4:3, resized to 720x540 and given a paper margin for the print. No portrait of
Yogita Kumari is used in any of the new work.
