"""DMR (.laz, mreža točk 0,5 m) -> mozaik DMR (GeoTIFF, D96/TM) -> reliefna slika v EPSG:3857.

Uporaba:  python priprava/relief.py [varianta]
Varianta: F (privzeto), A–G – za primerjavo nastavitev. Izpiše tudi predogled.
"""
import sys

import laspy
import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy import ndimage

from mreza import DEMO, PODATKI, SUROVI, bbox_d96, ciljna_mreza, zapisi_mrezo

RES = 0.5
CRS_D96 = "EPSG:3794"


def mozaik_dmr():
    x0, y0, x1, y1 = bbox_d96()
    # poravnaj na mrežo 0,5 m
    x0 = np.floor(x0 / RES) * RES
    y1 = np.ceil(y1 / RES) * RES
    w = int(np.ceil((x1 - x0) / RES))
    h = int(np.ceil((y1 - y0) / RES))
    z = np.full((h, w), np.nan, dtype=np.float32)
    datoteke = sorted(SUROVI.glob("DMR_*.laz"))
    if not datoteke:
        sys.exit("Ni datotek DMR_*.laz v podatki/surovi")
    for f in datoteke:
        las = laspy.read(f)
        px = np.asarray(las.x)
        py = np.asarray(las.y)
        pz = np.asarray(las.z, dtype=np.float32)
        col = np.floor((px - x0) / RES).astype(np.int64)
        row = np.floor((y1 - py) / RES).astype(np.int64)
        ok = (col >= 0) & (col < w) & (row >= 0) & (row < h)
        z[row[ok], col[ok]] = pz[ok]
        print(f"  {f.name}: {ok.sum():,} točk v območju")
    manjka = np.isnan(z)
    if manjka.mean() > 0.01:
        sys.exit(f"DMR pokriva le {100 * (1 - manjka.mean()):.1f} % območja – manjka list?")
    if manjka.any():  # posamezne luknje zapolni z najbližjo vrednostjo
        idx = ndimage.distance_transform_edt(manjka, return_distances=False, return_indices=True)
        z = z[tuple(idx)]
    transform = from_origin(x0, y1, RES, RES)
    with rasterio.open(PODATKI / "dmr_d96.tif", "w", driver="GTiff", width=w, height=h, count=1,
                       dtype="float32", crs=CRS_D96, transform=transform, compress="deflate") as d:
        d.write(z, 1)
    print(f"DMR mozaik {w}×{h}, višine {np.nanmin(z):.1f}–{np.nanmax(z):.1f} m")
    return z, transform


def senci(z, az_deg, alt_deg, dzdx, dzdy):
    az, alt = np.radians(az_deg), np.radians(alt_deg)
    lx, ly, lz = np.sin(az) * np.cos(alt), np.cos(az) * np.cos(alt), np.sin(alt)
    n = np.sqrt(dzdx ** 2 + dzdy ** 2 + 1)
    return np.clip((-dzdx * lx - dzdy * ly + lz) / n, 0, 1)


VARIANTE = {
    # utež lokalnega reliefa, sigma glajenja (m), meja LRM (m), utež naklona, barvanje
    "A": dict(lrm_utez=0.45, lrm_sigma=12, lrm_meja=1.0, naklon_utez=0.35, barva=True),
    "B": dict(lrm_utez=0.65, lrm_sigma=8, lrm_meja=0.7, naklon_utez=0.30, barva=True),
    "C": dict(lrm_utez=0.30, lrm_sigma=20, lrm_meja=1.5, naklon_utez=0.45, barva=False),
    # D/E: močnejši kontrast, ozek lokalni relief za poti in stečine
    "D": dict(lrm_utez=0.9, lrm_sigma=5, lrm_meja=0.4, naklon_utez=0.20, barva=True, raztegni=True),
    "E": dict(lrm_utez=1.2, lrm_sigma=4, lrm_meja=0.3, naklon_utez=0.15, barva=True, raztegni=True),
    # F/G: kot D, a z glajenjem DMR (odstrani trikotniški šum interpolacije), svetlejše
    "F": dict(lrm_utez=0.9, lrm_sigma=5, lrm_meja=0.35, naklon_utez=0.20, barva=True, raztegni=True,
              gladi_m=0.8, gama=0.8),
    "G": dict(lrm_utez=1.1, lrm_sigma=6, lrm_meja=0.35, naklon_utez=0.15, barva=True, raztegni=True,
              gladi_m=1.2, gama=0.75),
}


def relief_rgb(z, p):
    if p.get("gladi_m"):
        z = ndimage.gaussian_filter(z, p["gladi_m"] / RES)
    dzdy_row, dzdx = np.gradient(z.astype(np.float64), RES)
    dzdy = -dzdy_row  # vrstice gredo proti jugu
    # večsmerno senčenje (utežena mešanica azimutov)
    smeri = [(315, 0.30), (270, 0.20), (0, 0.20), (225, 0.10), (45, 0.10), (135, 0.10)]
    hs = sum(u * senci(z, a, 40, dzdx, dzdy) for a, u in smeri)
    hs = hs / max(hs.max(), 1e-6)
    # naklon: strmejše temneje
    naklon = np.degrees(np.arctan(np.hypot(dzdx, dzdy)))
    naklon_s = 1 - np.clip(naklon / 50, 0, 1) ** 0.8
    if p.get("raztegni"):
        lo, hi = np.percentile(hs, [1, 99])
        hs = np.clip((hs - lo) / (hi - lo), 0, 1)
    siva = (1 - p["naklon_utez"]) * hs + p["naklon_utez"] * naklon_s
    # lokalni relief (jarki, stečine, gozdne poti)
    lrm = z - ndimage.gaussian_filter(z, p["lrm_sigma"] / RES)
    lrm = np.clip(lrm / p["lrm_meja"], -1, 1)
    siva = np.clip(siva * (1 + p["lrm_utez"] * lrm * 0.6), 0, 1)
    siva = 0.12 + 0.88 * siva ** p.get("gama", 1.0)  # ne povsem črno
    if p["barva"]:
        t = (z - z.min()) / max(z.max() - z.min(), 1)
        nizko = np.array([0.86, 0.91, 0.80])   # zelenkasto
        visoko = np.array([0.97, 0.93, 0.85])  # svetlo rjavkasto
        tint = nizko[None, None] * (1 - t[..., None]) + visoko[None, None] * t[..., None]
        # vdolbine rahlo modrikasto-temne
        tint = tint * (1 - 0.10 * np.clip(-lrm, 0, 1))[..., None]
        rgb = tint * siva[..., None]
    else:
        rgb = np.repeat(siva[..., None], 3, axis=2)
    return (np.clip(rgb, 0, 1) * 255).astype(np.uint8)


def v_3857(rgb, src_transform):
    dst_transform, w, h, _, _ = ciljna_mreza()
    out = np.zeros((3, h, w), dtype=np.uint8)
    for b in range(3):
        reproject(rgb[..., b], out[b], src_transform=src_transform, src_crs=CRS_D96,
                  dst_transform=dst_transform, dst_crs="EPSG:3857", resampling=Resampling.bilinear)
    return np.moveaxis(out, 0, -1)


if __name__ == "__main__":
    var = (sys.argv[1] if len(sys.argv) > 1 else "F").upper()
    z, tr = mozaik_dmr()
    rgb = relief_rgb(z, VARIANTE[var])
    slika = Image.fromarray(v_3857(rgb, tr))
    bll = zapisi_mrezo()
    (DEMO / "slike").mkdir(parents=True, exist_ok=True)
    pot = DEMO / "slike" / "relief.jpg" if len(sys.argv) <= 2 else PODATKI / f"relief_{var}.jpg"
    slika.save(pot, quality=88, optimize=True)
    print(f"Varianta {var}: {pot} {slika.size}, {pot.stat().st_size / 1e6:.1f} MB, meje {bll}")
