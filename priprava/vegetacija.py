"""Višina vegetacije (nDMP .tif) -> barvni sloj na isti mreži EPSG:3857 kot relief.

Razredi so izbrani za lovca: kje je odprto, kje gošča/mladje (kritje), kje visok gozd.
Barve so pomešane z reliefom, da ostane oblika terena vidna.
Izhod: demo/slike/vegetacija.jpg  (+ izpiše delež razredov)
"""
import sys

import numpy as np
from PIL import Image
from rasterio.merge import merge
from rasterio.warp import Resampling, reproject
from scipy import ndimage

from mreza import DEMO, SUROVI, TALNA_LOCLJIVOST_M, bbox_d96, ciljna_mreza

# (zgornja meja višine v m, barva RGB, ime) – zadnji razred nima meje
RAZREDI = [
    (0.5, (242, 236, 208), "odprto (jasa, travnik, pot)"),
    (3.0, (245, 176, 65), "podrast, grmovje 0,5–3 m"),
    (8.0, (214, 84, 43), "gošča, mladje 3–8 m"),
    (18.0, (143, 194, 122), "srednji gozd 8–18 m"),
    (None, (47, 107, 58), "visok gozd nad 18 m"),
]

if __name__ == "__main__":
    datoteke = sorted(SUROVI.glob("nDMP_*.tif")) or sorted(SUROVI.glob("*nDMP*.tif")) or sorted(SUROVI.glob("NDMP_*.tif"))
    if not datoteke:
        sys.exit("Ni datotek nDMP_*.tif v podatki/surovi")
    x0, y0, x1, y1 = bbox_d96()
    arr, src_tr = merge([str(f) for f in datoteke], bounds=(x0, y0, x1, y1), resampling=Resampling.nearest)
    h_src = arr[0].astype(np.float32)
    h_src[~np.isfinite(h_src) | (h_src < -5) | (h_src > 80)] = 0  # nodata in napake -> brez vegetacije
    h_src = np.clip(h_src, 0, None)

    dst_tr, w, h, _, _ = ciljna_mreza()
    v = np.zeros((h, w), dtype=np.float32)
    reproject(h_src, v, src_transform=src_tr, src_crs="EPSG:3794", dst_transform=dst_tr,
              dst_crs="EPSG:3857", resampling=Resampling.nearest)
    # brez interpolacije (ta ustvari lažne vmesne višine ob robu krošenj):
    # največja višina v ~3 m zapre luknje med krošnjami, mediana razredov v ~4 m odstrani robove
    # Gošča je površina, ne rob krošnje: na mreži 2 m vzamemo največjo višino v celici,
    # nato mediano v okolici ~10 m. Tako rob jase (postopen padec krošnje) ne postane »gošča«.
    B = int(2 / TALNA_LOCLJIVOST_M)
    hb, wb = h // B, w // B
    vb = v[:hb * B, :wb * B].reshape(hb, B, wb, B).max(axis=(1, 3))
    vb = ndimage.median_filter(vb, size=5)

    razred_b = np.full(vb.shape, len(RAZREDI) - 1, dtype=np.uint8)
    for i in reversed(range(len(RAZREDI) - 1)):
        razred_b[vb < RAZREDI[i][0]] = i
    razred = np.full((h, w), razred_b[-1, -1], dtype=np.uint8)
    razred[:hb * B, :wb * B] = np.repeat(np.repeat(razred_b, B, axis=0), B, axis=1)
    razred[hb * B:, :] = razred[hb * B - 1:hb * B, :]
    razred[:, wb * B:] = razred[:, wb * B - 1:wb * B]
    razred = ndimage.median_filter(razred, size=B * 2 + 1)  # zgladi stopnice
    barve = np.array([r[1] for r in RAZREDI], dtype=np.float32) / 255

    relief = np.asarray(Image.open(DEMO / "slike" / "relief.jpg").convert("L"), dtype=np.float32) / 255
    if relief.shape != v.shape:
        sys.exit("Relief in vegetacija nimata iste mreže – najprej zaženi relief.py")
    senca = 0.45 + 0.55 * relief
    rgb = barve[razred] * senca[..., None]
    pot = DEMO / "slike" / "vegetacija.jpg"
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).save(pot, quality=86, optimize=True)
    print(f"Vegetacija: {pot}, {pot.stat().st_size / 1e6:.1f} MB")
    for i, (_, _, ime) in enumerate(RAZREDI):
        print(f"  {ime:<30} {100 * (razred == i).mean():5.1f} %")
