"""Izmišljen testni pogon: stojišča, zbirališče, poti in pot gonjačev.

Točke so podane v pikslih slike demo/slike/relief.jpg (postavljene ročno po
vidnih vlakah na reliefu) in pretvorjene v WGS84. Vsaki točki se iz DMR
vzorči nadmorska višina (tretja koordinata). Izhod:
  demo/podatki/pogon.geojson  in  demo/podatki/pogon.js (za odpiranje prek file://)
"""
import json
import math
import sys

import numpy as np
import rasterio
from pyproj import Transformer

from mreza import DEMO, PODATKI

M = json.loads((PODATKI / "mreza.json").read_text())
W, H = M["sirina"], M["visina"]
BX0, BY0, BX1, BY1 = M["bounds_3857"]
to_ll = Transformer.from_crs("EPSG:3857", "EPSG:4326", always_xy=True)
to_d96 = Transformer.from_crs("EPSG:3857", "EPSG:3794", always_xy=True)

# --- pogon v pikslih slike (x desno, y navzdol) ---
ZBIRALISCE = (1612, 1815)
# vlaka od zbirališča proti severu; stojišča so vozlišča te poti
VLAKA = [ZBIRALISCE, (1602, 1700), "S1", (1542, 1520), (1493, 1472), "S2", (1412, 1362),
         (1407, 1287), "S3", (1425, 1100), "S4", (1470, 920), "S5", (1470, 740), "S6"]
STOJISCA = {  # št. 1 = skrajno levo, ko lovec gleda proti pogonu (zahod)
    "S1": (1583, 1595), "S2": (1442, 1422), "S3": (1410, 1200),
    "S4": (1440, 1020), "S5": (1500, 830), "S6": (1440, 640),
}
GONJACI = [(1000, 1850), (960, 1550), (990, 1250), (1060, 950), (1180, 700)]
GOSTOTA_M = 5  # zgostitev poti za višinski profil


def px_v_3857(p):
    x, y = p
    return BX0 + (x + 0.5) / W * (BX1 - BX0), BY1 - (y + 0.5) / H * (BY1 - BY0)


dmr = rasterio.open(PODATKI / "dmr_d96.tif")
z_arr = dmr.read(1)


def visina(mx, my):
    ex, ey = to_d96.transform(mx, my)
    r, c = dmr.index(ex, ey)
    if not (0 <= r < z_arr.shape[0] and 0 <= c < z_arr.shape[1]) or np.isnan(z_arr[r, c]):
        sys.exit(f"Ni višine DMR za točko {ex:.1f}, {ey:.1f}")
    return round(float(z_arr[r, c]), 1)


def tocka(p):
    mx, my = px_v_3857(p)
    lon, lat = to_ll.transform(mx, my)
    return [round(lon, 7), round(lat, 7), visina(mx, my)]


def crta(pts_px):
    """Zgosti črto na ~GOSTOTA_M in vrne koordinate z višinami."""
    out = []
    for a, b in zip(pts_px[:-1], pts_px[1:]):
        n = max(1, int(math.dist(a, b) * 0.5 / GOSTOTA_M))  # 1 px = 0,5 m
        for i in range(n):
            t = i / n
            out.append(tocka((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))))
    out.append(tocka(pts_px[-1]))
    return out


def feature(geom_type, coords, **props):
    return {"type": "Feature", "properties": props, "geometry": {"type": geom_type, "coordinates": coords}}


if __name__ == "__main__":
    vlaka_px = [STOJISCA[v] if isinstance(v, str) else v for v in VLAKA]
    feats = [feature("Point", tocka(ZBIRALISCE), vrsta="zbiralisce", ime="Zbirališče")]
    for kljuc, p in STOJISCA.items():
        st = int(kljuc[1:])
        feats.append(feature("Point", tocka(p), vrsta="stojisce", st=st, ime=f"Stojišče {st}"))
        do = VLAKA.index(kljuc) + 1
        feats.append(feature("LineString", crta(vlaka_px[:do]), vrsta="pot", st=st,
                             ime=f"Pot do stojišča {st}"))
    feats.append(feature("LineString", crta(GONJACI), vrsta="gonjaci", ime="Pot gonjačev"))
    gj = {"type": "FeatureCollection", "features": feats,
          "meje": M["bounds_latlon"]}
    (DEMO / "podatki").mkdir(parents=True, exist_ok=True)
    besedilo = json.dumps(gj, ensure_ascii=False)
    (DEMO / "podatki" / "pogon.geojson").write_text(besedilo, encoding="utf-8")
    (DEMO / "podatki" / "pogon.js").write_text("window.POGON = " + besedilo + ";\n", encoding="utf-8")
    for f in feats:
        if f["geometry"]["type"] == "Point":
            lon, lat, z = f["geometry"]["coordinates"]
            print(f"{f['properties']['ime']:<14} {lat:.6f}, {lon:.6f}  {z} m")
