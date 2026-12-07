"""POF ortofoto (.tif, D96/TM, 16 cm) -> slika na isti mreži EPSG:3857 kot relief."""
import sys

import numpy as np
from PIL import Image
from rasterio.merge import merge
from rasterio.warp import Resampling, reproject

from mreza import DEMO, SUROVI, bbox_d96, ciljna_mreza

if __name__ == "__main__":
    datoteke = sorted(SUROVI.glob("POF_*.tif"))
    if not datoteke:
        sys.exit("Ni datotek POF_*.tif v podatki/surovi")
    x0, y0, x1, y1 = bbox_d96()
    # mozaik na 0,32 m (dovolj za končnih 0,5 m, pol manj pomnilnika)
    arr, src_tr = merge([str(f) for f in datoteke], bounds=(x0, y0, x1, y1), res=0.32,
                        resampling=Resampling.average)
    dst_tr, w, h, _, _ = ciljna_mreza()
    out = np.zeros((3, h, w), dtype=np.uint8)
    for b in range(3):
        reproject(arr[b], out[b], src_transform=src_tr, src_crs="EPSG:3794",
                  dst_transform=dst_tr, dst_crs="EPSG:3857", resampling=Resampling.bilinear)
    if (out.sum(axis=0) == 0).mean() > 0.01:
        sys.exit("Ortofoto ne pokriva celotnega območja – manjka list?")
    pot = DEMO / "slike" / "ortofoto.jpg"
    Image.fromarray(np.moveaxis(out, 0, -1)).save(pot, quality=85, optimize=True)
    print(f"Ortofoto: {pot} {w}×{h}, {pot.stat().st_size / 1e6:.1f} MB")
