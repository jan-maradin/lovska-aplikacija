"""Plastnice iz DMR kot prozorna slika (PNG) na isti mreži EPSG:3857 kot relief.

Ekvidistanca 5 m, vsaka 25 m (glavna) debelejša in z oznako višine.
Izhod: demo/slike/plastnice.png
"""
import numpy as np
import rasterio
from PIL import Image, ImageDraw, ImageFont
from rasterio.warp import Resampling, reproject
from scipy import ndimage

from mreza import DEMO, PODATKI, TALNA_LOCLJIVOST_M, ciljna_mreza

EKVIDISTANCA = 5
GLAVNA = 25
GLADI_M = 3  # glajenje, da kraške drobnarije ne razdrobijo plastnic

if __name__ == "__main__":
    tr, w, h, _, _ = ciljna_mreza()
    z = np.zeros((h, w), dtype=np.float32)
    with rasterio.open(PODATKI / "dmr_d96.tif") as src:
        reproject(src.read(1), z, src_transform=src.transform, src_crs=src.crs,
                  dst_transform=tr, dst_crs="EPSG:3857", resampling=Resampling.bilinear)
    z = ndimage.gaussian_filter(z, GLADI_M / TALNA_LOCLJIVOST_M)

    def crte(korak):
        k = np.floor(z / korak)
        m = np.zeros_like(k, dtype=bool)
        m[:, 1:] |= k[:, 1:] != k[:, :-1]
        m[1:, :] |= k[1:, :] != k[:-1, :]
        return m

    vse = crte(EKVIDISTANCA)
    glavne = ndimage.binary_dilation(crte(GLAVNA), iterations=1)
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[vse] = (120, 60, 20, 150)
    rgba[glavne] = (110, 50, 10, 230)
    slika = Image.fromarray(rgba, "RGBA")

    # oznake višin na glavnih plastnicah (redko, z belo obrobo)
    d = ImageDraw.Draw(slika)
    try:
        font = ImageFont.truetype("arialbd.ttf", 22)
    except OSError:
        font = ImageFont.load_default()
    ys, xs = np.nonzero(crte(GLAVNA))
    rng = np.random.default_rng(1)
    zasedeno = []
    for i in rng.permutation(len(xs))[:4000]:
        x, y = int(xs[i]), int(ys[i])
        if x < 40 or y < 20 or x > w - 60 or y > h - 20:
            continue
        if any(abs(x - a) < 260 and abs(y - b) < 260 for a, b in zasedeno):
            continue
        visina = int(round(z[y, x] / GLAVNA) * GLAVNA)
        d.text((x, y), str(visina), font=font, fill=(90, 40, 5, 255), anchor="mm",
               stroke_width=4, stroke_fill=(255, 255, 255, 220))
        zasedeno.append((x, y))
    pot = DEMO / "slike" / "plastnice.png"
    slika.save(pot, optimize=True)
    print(f"Plastnice: {pot}, {pot.stat().st_size / 1e6:.1f} MB, {len(zasedeno)} oznak, "
          f"višine {z.min():.0f}–{z.max():.0f} m")
