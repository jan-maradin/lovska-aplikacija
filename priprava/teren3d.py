"""Višinska mreža za 3D pogled: DMR prevzorčen na isto mrežo EPSG:3857 kot slike,
zmanjšan na KORAK_PX (privzeto 4 px = 2 m), zapisan kot Int16 v decimetrih.

Izhod: demo/podatki/teren.bin  (vrstica za vrstico, od severa proti jugu)
       demo/podatki/teren.json (širina, višina, korak v metrih, min/max)
"""
import base64
import json

import numpy as np
import rasterio
from rasterio.warp import Resampling, reproject

from mreza import DEMO, PODATKI, TALNA_LOCLJIVOST_M, ciljna_mreza

KORAK_PX = 4

if __name__ == "__main__":
    tr, w, h, _, _ = ciljna_mreza()
    with rasterio.open(PODATKI / "dmr_d96.tif") as src:
        z = np.full((h, w), np.nan, dtype=np.float32)
        reproject(src.read(1), z, src_transform=src.transform, src_crs=src.crs,
                  dst_transform=tr, dst_crs="EPSG:3857", resampling=Resampling.bilinear,
                  dst_nodata=np.nan)
    if np.isnan(z).mean() > 0.001:
        raise SystemExit("DMR ne pokriva mreže slik")
    z = np.where(np.isnan(z), np.nanmean(z), z)
    # povprečje blokov KORAK_PX × KORAK_PX
    hh, ww = h // KORAK_PX, w // KORAK_PX
    zm = z[:hh * KORAK_PX, :ww * KORAK_PX].reshape(hh, KORAK_PX, ww, KORAK_PX).mean(axis=(1, 3))
    dm = np.round(zm * 10).astype("<i2")
    (DEMO / "podatki" / "teren.b64.txt").write_text(base64.b64encode(dm.tobytes()).decode())
    meta = {"sirina": ww, "visina": hh, "korak_m": KORAK_PX * TALNA_LOCLJIVOST_M,
            "slika_px": [w, h], "korak_px": KORAK_PX,
            "min": float(zm.min()), "max": float(zm.max())}
    (DEMO / "podatki" / "teren.json").write_text(json.dumps(meta, indent=2))
    print(f"Teren {ww}×{hh} točk, korak {meta['korak_m']} m, višine {meta['min']:.1f}–{meta['max']:.1f} m,"
          f" {dm.nbytes / 1e6:.2f} MB")

    # --- širše območje 5×5 km (grobo, ~8 m), na mejah preglednih slik karte ---
    import json as _json
    import math
    from pyproj import Transformer
    from rasterio.transform import from_bounds as _from_bounds
    karta = _json.loads((DEMO / "karta" / "karta.js").read_text(encoding="utf-8").split("=", 1)[1].rstrip(";\n "))
    (lat0, lon0), (lat1, lon1) = karta["meje"]
    t = Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
    mx0, my0 = t.transform(lon0, lat0)
    mx1, my1 = t.transform(lon1, lat1)
    KORAK_V = 8.0  # m na terenu
    res_wm = KORAK_V / math.cos(math.radians((lat0 + lat1) / 2))
    vw, vh = int(round((mx1 - mx0) / res_wm)) + 1, int(round((my1 - my0) / res_wm)) + 1
    zv = np.full((vh, vw), np.nan, dtype=np.float32)
    with rasterio.open(PODATKI / "dmr5_d96.tif") as src:
        reproject(rasterio.band(src, 1), zv, dst_transform=_from_bounds(mx0, my0, mx1, my1, vw, vh), dst_crs="EPSG:3857",
                  resampling=Resampling.average, dst_nodata=np.nan)
    if np.isnan(zv).any():
        zv = np.where(np.isnan(zv), np.nanmin(zv), zv)
    (DEMO / "podatki" / "teren_sirse.b64.txt").write_text(base64.b64encode(np.round(zv * 10).astype("<i2").tobytes()).decode())
    (DEMO / "podatki" / "teren_sirse.json").write_text(_json.dumps(
        {"sirina": vw, "visina": vh, "meje": karta["meje"], "min": float(zv.min()), "max": float(zv.max())}, indent=2))
    print(f"Širši teren {vw}×{vh} točk (~{KORAK_V} m), {vw * vh * 2 / 1e6:.2f} MB")
