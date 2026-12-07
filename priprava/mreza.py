"""Skupna ciljna mreža v EPSG:3857 (Web Mercator), da se slike v Leafletu ne zamaknejo.

Rastre iz D96/TM prevzorčimo na to mrežo; imageOverlay v Leafletu jo nato
prikaže brez rotacije (pravokotnik v 3857 = pravokotnik v lat/lon).
"""
import json
import math
from pathlib import Path

from pyproj import Transformer
from rasterio.transform import from_origin

KOREN = Path(__file__).resolve().parent.parent
PODATKI = KOREN / "podatki"
SUROVI = PODATKI / "surovi"
DEMO = KOREN / "demo"

TALNA_LOCLJIVOST_M = 0.5  # metrov na piksel na terenu


def bbox_d96():
    return tuple(json.loads((PODATKI / "obmocje.json").read_text())["bbox_d96"])


def ciljna_mreza():
    """Vrne (transform, width, height, bounds_3857, bounds_latlon) za EPSG:3857."""
    x0, y0, x1, y1 = bbox_d96()
    t = Transformer.from_crs("EPSG:3794", "EPSG:3857", always_xy=True)
    xs, ys = zip(*[t.transform(x, y) for x in (x0, x1) for y in (y0, y1)])
    # Notranji pravokotnik, da ni praznih robov po rotaciji
    mx0, mx1 = sorted(xs)[1], sorted(xs)[2]
    my0, my1 = sorted(ys)[1], sorted(ys)[2]
    lon_c, lat_c = Transformer.from_crs("EPSG:3857", "EPSG:4326", always_xy=True).transform(
        (mx0 + mx1) / 2, (my0 + my1) / 2)
    res = TALNA_LOCLJIVOST_M / math.cos(math.radians(lat_c))
    w = int((mx1 - mx0) / res)
    h = int((my1 - my0) / res)
    transform = from_origin(mx0, my1, res, res)
    b3857 = (mx0, my1 - h * res, mx0 + w * res, my1)
    inv = Transformer.from_crs("EPSG:3857", "EPSG:4326", always_xy=True)
    lon0, lat0 = inv.transform(b3857[0], b3857[1])
    lon1, lat1 = inv.transform(b3857[2], b3857[3])
    return transform, w, h, b3857, ((lat0, lon0), (lat1, lon1))


def zapisi_mrezo():
    _, w, h, b3857, bll = ciljna_mreza()
    (PODATKI / "mreza.json").write_text(json.dumps(
        {"sirina": w, "visina": h, "bounds_3857": b3857, "bounds_latlon": bll}, indent=2))
    return bll
