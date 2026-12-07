"""Območje lovišča: vogali WGS84 -> D96/TM (EPSG:3794) in seznam listov CLSS 1x1 km."""
import json
import math
from pathlib import Path

from pyproj import Transformer


def dms(d, m, s):
    return d + m / 60 + s / 3600


# Vogala, kot ju je podal uporabnik
LZ = (dms(45, 53, 4.49), dms(14, 20, 14.65))   # lat, lon levo zgoraj
DS = (dms(45, 52, 31.97), dms(14, 21, 10.38))  # lat, lon desno spodaj
ROB_M = 30  # rob okoli območja v metrih (30 m, da zadostujejo 4 listi namesto 6)

to_d96 = Transformer.from_crs("EPSG:4326", "EPSG:3794", always_xy=True)


def bbox_d96():
    xs, ys = [], []
    for lat in (LZ[0], DS[0]):
        for lon in (LZ[1], DS[1]):
            x, y = to_d96.transform(lon, lat)
            xs.append(x)
            ys.append(y)
    return (min(xs) - ROB_M, min(ys) - ROB_M, max(xs) + ROB_M, max(ys) + ROB_M)


def listi(bbox):
    x0, y0, x1, y1 = bbox
    return [
        (kx, ky)
        for kx in range(math.floor(x0 / 1000), math.floor(x1 / 1000) + 1)
        for ky in range(math.floor(y0 / 1000), math.floor(y1 / 1000) + 1)
    ]


if __name__ == "__main__":
    bb = bbox_d96()
    ls = listi(bb)
    print("Vogala WGS84 (lat, lon):", LZ, DS)
    print("Bbox D96/TM z robom: x %.0f–%.0f, y %.0f–%.0f (%.0f × %.0f m)"
          % (bb[0], bb[2], bb[1], bb[3], bb[2] - bb[0], bb[3] - bb[1]))
    print("Listi 1×1 km (spodnji levi vogal v km):")
    for kx, ky in ls:
        print(f"  {kx}_{ky}")
    out = Path(__file__).resolve().parent.parent / "podatki" / "obmocje.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"bbox_d96": bb, "listi": ls}, indent=2))
