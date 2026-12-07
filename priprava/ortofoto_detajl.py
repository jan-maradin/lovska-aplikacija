"""Ortofoto v izvorni ločljivosti (0,16 m) za okolico pogona (2×2 km), za močno povečavo.

Vsak list 1 km razdeli na 4×4 podkose po 250 m → demo/karta/orto16_X_Y_i_j.jpg (EPSG:3857)
in kazalo demo/karta/orto16.js (window.ORTO16 = [{id, meje}, ...]).
Zaženi po karta.py (uporablja njegove funkcije, ne spreminja karta.js).
Uporaba:  python priprava/ortofoto_detajl.py
"""
import json
import math

import numpy as np
from PIL import Image
from rasterio.merge import merge
from rasterio.transform import from_origin

from karta import IZHOD, LAT_C, d96_v_wm, ll_meje, najdi, v_wm

LISTI = [(448, 81), (448, 82), (449, 81), (449, 82)]
RES = 0.16
RES_WM = RES / math.cos(math.radians(LAT_C))
DEL = 250        # m, velikost podkosa
ROB = 10         # m roba za rotacijo D96 → 3857


def mreza(x0, y0, x1, y1):
    xs, ys = zip(*[d96_v_wm.transform(x, y) for x in (x0, x1) for y in (y0, y1)])
    mx0, my1 = min(xs), max(ys)
    w = math.ceil((max(xs) - mx0) / RES_WM)
    h = math.ceil((my1 - min(ys)) / RES_WM)
    return from_origin(mx0, my1, RES_WM, RES_WM), w, h, (mx0, my1 - h * RES_WM, mx0 + w * RES_WM, my1)


if __name__ == "__main__":
    kazalo, skupaj = [], 0
    for kx, ky in LISTI:
        pof = [f for f in (najdi("POF", x, y, ".tif") for x in (kx - 1, kx, kx + 1) for y in (ky - 1, ky, ky + 1)) if f]
        if not najdi("POF", kx, ky, ".tif"):
            raise SystemExit(f"Manjka POF_{kx}_{ky}")
        for i in range(1000 // DEL):
            for j in range(1000 // DEL):
                x0, y0 = kx * 1000 + i * DEL, ky * 1000 + j * DEL
                arr, tr = merge([str(f) for f in pof], bounds=(x0 - ROB, y0 - ROB, x0 + DEL + ROB, y0 + DEL + ROB),
                                res=RES)
                dst_tr, w, h, b = mreza(x0, y0, x0 + DEL, y0 + DEL)
                o = np.stack([v_wm(arr[c], tr, dst_tr, w, h) for c in range(3)], -1)
                ime = f"{kx}_{ky}_{i}_{j}"
                pot = IZHOD / f"orto16_{ime}.jpg"
                Image.fromarray(o).save(pot, quality=75, optimize=True)
                skupaj += pot.stat().st_size
                kazalo.append({"id": ime, "meje": ll_meje(b)})
        print(f"  list {kx}_{ky}: 16 podkosov, skupaj {skupaj / 1e6:.1f} MB")
    (IZHOD / "orto16.js").write_text("window.ORTO16 = " + json.dumps(kazalo) + ";\n", encoding="utf-8")
    print(f"Končano: {len(kazalo)} podkosov, {skupaj / 1e6:.1f} MB")
