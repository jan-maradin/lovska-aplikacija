"""Karta 5×5 km po kosih (1 km = 1 list CLSS), za hiter prikaz na telefonu.

Za vsak list, za katerega obstajajo podatki, izdela v demo/karta/:
  relief_X_Y.jpg, ortofoto_X_Y.jpg, vegetacija_X_Y.jpg, plastnice_X_Y.png  (EPSG:3857, ~0,5 m)
ter pregledne slike celega območja (pregled_*.jpg/png, ~2 m) in kazalo karta.js.

Manjkajoči listi se preskočijo – skripto lahko poženeš znova, ko so preneseni vsi.
Uporaba:  python priprava/karta.py [--na-novo]
"""
import json
import math
import sys
import time

import laspy
import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.merge import merge
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from rasterio.windows import from_bounds
from scipy import ndimage

from mreza import DEMO, PODATKI, SUROVI
from sloji import plastnice_rgba, relief_rgb, vegetacija_rgb

LISTI_X = range(447, 452)
LISTI_Y = range(80, 85)
RES = 0.5                 # m na terenu
ROB = 40                  # m roba okoli lista za izračun (filtri, rotacija D96 -> 3857)
PREGLED_FAKTOR = 4        # pregled = 2 m
D96, WM = "EPSG:3794", "EPSG:3857"
IZHOD = DEMO / "karta"
MOZAIK = PODATKI / "dmr5_d96.tif"

d96_v_wm = Transformer.from_crs(D96, WM, always_xy=True)
wm_v_ll = Transformer.from_crs(WM, "EPSG:4326", always_xy=True)
X0, Y0 = LISTI_X[0] * 1000, LISTI_Y[0] * 1000
X1, Y1 = (LISTI_X[-1] + 1) * 1000, (LISTI_Y[-1] + 1) * 1000
_, LAT_C = Transformer.from_crs(D96, "EPSG:4326", always_xy=True).transform((X0 + X1) / 2, (Y0 + Y1) / 2)
RES_WM = RES / math.cos(math.radians(LAT_C))


def najdi(predpona, kx, ky, konc):
    for f in SUROVI.rglob(f"*{kx}_{ky}*{konc}"):
        if f.name.lower().startswith(predpona.lower()):
            return f
    return None


def zgradi_mozaik(na_novo):
    """En DMR mozaik za celo območje (D96, 0,5 m); NaN, kjer lista ni."""
    listi = [(kx, ky) for kx in LISTI_X for ky in LISTI_Y if najdi("DMR", kx, ky, ".laz")]
    meta = PODATKI / "dmr5_listi.json"
    if MOZAIK.exists() and not na_novo and meta.exists() and json.loads(meta.read_text()) == listi:
        print(f"DMR mozaik že obstaja ({len(listi)} listov)")
        return listi
    w, h = int((X1 - X0) / RES), int((Y1 - Y0) / RES)
    z = np.full((h, w), np.nan, dtype=np.float32)
    for kx, ky in listi:
        las = laspy.read(najdi("DMR", kx, ky, ".laz"))
        col = np.floor((np.asarray(las.x) - X0) / RES).astype(np.int64)
        row = np.floor((Y1 - np.asarray(las.y)) / RES).astype(np.int64)
        ok = (col >= 0) & (col < w) & (row >= 0) & (row < h)
        z[row[ok], col[ok]] = np.asarray(las.z, dtype=np.float32)[ok]
        print(f"  DMR {kx}_{ky}")
    with rasterio.open(MOZAIK, "w", driver="GTiff", width=w, height=h, count=1, dtype="float32", crs=D96,
                       transform=from_origin(X0, Y1, RES, RES), nodata=np.nan, compress="deflate",
                       tiled=True, blockxsize=512, blockysize=512, BIGTIFF="IF_SAFER") as d:
        d.write(z, 1)
    meta.write_text(json.dumps(listi))
    return listi


def mreza_lista(kx, ky):
    """Pravokotnik v EPSG:3857, ki zajame list (kx, ky)."""
    xs, ys = zip(*[d96_v_wm.transform(x, y) for x in (kx * 1000, kx * 1000 + 1000)
                   for y in (ky * 1000, ky * 1000 + 1000)])
    mx0, my1 = min(xs), max(ys)
    w = math.ceil((max(xs) - mx0) / RES_WM)
    h = math.ceil((my1 - min(ys)) / RES_WM)
    return from_origin(mx0, my1, RES_WM, RES_WM), w, h, (mx0, my1 - h * RES_WM, mx0 + w * RES_WM, my1)


def v_wm(arr, src_tr, dst_tr, w, h, resampling=Resampling.bilinear, dtype=None):
    """Prevzorči 2D ali (H, W, 3) polje iz D96 v EPSG:3857."""
    if arr.ndim == 3:
        return np.stack([v_wm(arr[..., b], src_tr, dst_tr, w, h, resampling) for b in range(arr.shape[2])], -1)
    out = np.zeros((h, w), dtype=dtype or arr.dtype)
    reproject(arr, out, src_transform=src_tr, src_crs=D96, dst_transform=dst_tr, dst_crs=WM, resampling=resampling)
    return out


def ll_meje(b):
    lon0, lat0 = wm_v_ll.transform(b[0], b[1])
    lon1, lat1 = wm_v_ll.transform(b[2], b[3])
    return [[lat0, lon0], [lat1, lon1]]


def obdelaj_list(kx, ky, mozaik, z_meje):
    t0 = time.time()
    bx0, by0, bx1, by1 = kx * 1000 - ROB, ky * 1000 - ROB, kx * 1000 + 1000 + ROB, ky * 1000 + 1000 + ROB
    win = from_bounds(bx0, by0, bx1, by1, mozaik.transform).round_offsets().round_lengths()
    z = mozaik.read(1, window=win, boundless=True, fill_value=np.nan)
    src_tr = mozaik.window_transform(win)
    manjka = ~np.isfinite(z)
    if manjka.all():
        return None
    if manjka.any():
        z = z[tuple(ndimage.distance_transform_edt(manjka, return_distances=False, return_indices=True))]
    dst_tr, w, h, b = mreza_lista(kx, ky)
    ime = f"{kx}_{ky}"
    ima = {"relief": True, "plastnice": True, "ortofoto": False, "vegetacija": False}

    rgb = v_wm(relief_rgb(z, RES, z_meje), src_tr, dst_tr, w, h)
    Image.fromarray(rgb).save(IZHOD / f"relief_{ime}.jpg", quality=80, optimize=True)
    siva = rgb.mean(axis=2) / 255

    z_wm = v_wm(z.astype(np.float32), src_tr, dst_tr, w, h)
    plastnice_rgba(z_wm, RES).save(IZHOD / f"plastnice_{ime}.png", optimize=True)

    pof = [f for f in (najdi("POF", x, y, ".tif") for x in (kx - 1, kx, kx + 1) for y in (ky - 1, ky, ky + 1)) if f]
    if najdi("POF", kx, ky, ".tif"):
        arr, tr = merge([str(f) for f in pof], bounds=(bx0 + 30, by0 + 30, bx1 - 30, by1 - 30), res=0.32,
                        resampling=Resampling.average)
        o = np.stack([v_wm(arr[i], tr, dst_tr, w, h) for i in range(3)], -1)
        Image.fromarray(o).save(IZHOD / f"ortofoto_{ime}.jpg", quality=78, optimize=True)
        ima["ortofoto"] = True

    ndmp = [f for f in (najdi("nDMP", x, y, ".tif") for x in (kx - 1, kx, kx + 1) for y in (ky - 1, ky, ky + 1)) if f]
    if najdi("nDMP", kx, ky, ".tif"):
        arr, tr = merge([str(f) for f in ndmp], bounds=(bx0, by0, bx1, by1), resampling=Resampling.nearest)
        v = v_wm(arr[0].astype(np.float32), tr, dst_tr, w, h, Resampling.nearest)
        Image.fromarray(vegetacija_rgb(v, RES, siva)).save(IZHOD / f"vegetacija_{ime}.jpg", quality=80, optimize=True)
        ima["vegetacija"] = True

    print(f"  list {ime}: {w}×{h}, {', '.join(k for k, v in ima.items() if v)} ({time.time() - t0:.0f} s)")
    return {"id": ime, "meje": ll_meje(b), "b3857": b, "ima": ima}


def pregled(kosi):
    """Pregledne slike celega območja (~2 m) iz kosov."""
    gx0 = min(k["b3857"][0] for k in kosi)
    gy0 = min(k["b3857"][1] for k in kosi)
    gx1 = max(k["b3857"][2] for k in kosi)
    gy1 = max(k["b3857"][3] for k in kosi)
    r = RES_WM * PREGLED_FAKTOR
    W, H = math.ceil((gx1 - gx0) / r), math.ceil((gy1 - gy0) / r)
    for sloj, ozadje in (("relief", (60, 64, 60)), ("ortofoto", (60, 64, 60)), ("vegetacija", (60, 64, 60)),
                         ("plastnice", None)):
        platno = Image.new("RGBA" if ozadje is None else "RGB", (W, H), (0, 0, 0, 0) if ozadje is None else ozadje)
        for k in kosi:
            pot = IZHOD / f"{sloj}_{k['id']}.{'png' if sloj == 'plastnice' else 'jpg'}"
            if not pot.exists() or (sloj in k["ima"] and not k["ima"][sloj]):
                continue
            x0, y0, x1, y1 = k["b3857"]
            im = Image.open(pot)
            im = im.resize((round((x1 - x0) / r), round((y1 - y0) / r)), Image.LANCZOS)
            xy = (round((x0 - gx0) / r), round((gy1 - y1) / r))
            if ozadje is None:
                platno.alpha_composite(im.convert("RGBA"), xy)
            else:
                platno.paste(im.convert("RGB"), xy)
        pot = IZHOD / f"pregled_{sloj}.{'png' if ozadje is None else 'jpg'}"
        platno.save(pot, **({"optimize": True} if ozadje is None else {"quality": 82, "optimize": True}))
    return ll_meje((gx0, gy0, gx0 + W * r, gy0 + H * r))


if __name__ == "__main__":
    IZHOD.mkdir(parents=True, exist_ok=True)
    listi = zgradi_mozaik("--na-novo" in sys.argv)
    if not listi:
        sys.exit("Ni DMR listov v podatki/surovi")
    with rasterio.open(MOZAIK) as moz:
        vzorec = moz.read(1, out_shape=(moz.height // 20, moz.width // 20))
        z_meje = (float(np.nanpercentile(vzorec, 0.5)), float(np.nanpercentile(vzorec, 99.5)))
        print(f"{len(listi)} listov, višine {z_meje[0]:.0f}–{z_meje[1]:.0f} m")
        kosi = [k for k in (obdelaj_list(kx, ky, moz, z_meje) for kx, ky in listi) if k]
    meje = pregled(kosi)
    kazalo = {"meje": meje, "kosi": [{k: v for k, v in x.items() if k != "b3857"} for x in kosi],
              "vir": "GURS, CLSS 2023–2025, CC BY 4.0"}
    (IZHOD / "karta.js").write_text("window.KARTA = " + json.dumps(kazalo, ensure_ascii=False) + ";\n", encoding="utf-8")
    velikost = sum(f.stat().st_size for f in IZHOD.iterdir()) / 1e6
    print(f"Končano: {len(kosi)} kosov, {len(list(IZHOD.iterdir()))} datotek, {velikost:.1f} MB, meje {meje}")
