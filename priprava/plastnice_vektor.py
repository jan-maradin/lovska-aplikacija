"""Plastnice kot vektorske črte (ostre pri vsaki povečavi), po listih 1 km.

Izhod: demo/karta/plastnice_X_Y.js →
  window.PLASTNICE['X_Y'] = [[višina, glavna(0/1), [lat, lon, lat, lon, ...]], ...]
Pravila kot plastnice_rgba v sloji.py: glajenje σ = 3 m, ekvidistanca 5 m, glavne 25 m.
Potrebuje mozaik podatki/dmr5_d96.tif (naredi ga karta.py).
Uporaba:  python priprava/plastnice_vektor.py
"""
import json

import contourpy
import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.windows import from_bounds
from scipy import ndimage

from karta import IZHOD, MOZAIK, RES, ROB

EKVIDISTANCA, GLAVNA = 5, 25
TOLERANCA_M = 0.25         # Douglas–Peucker, v metrih D96
CILJ_MB = 0.5
d96_v_ll = Transformer.from_crs("EPSG:3794", "EPSG:4326", always_xy=True)


def dp(t, tol):
    """Douglas–Peucker za polilinijo t (N×2) v metrih; vrne poenostavljeno polilinijo."""
    if len(t) < 3:
        return t
    obdrzi = np.zeros(len(t), dtype=bool)
    obdrzi[[0, -1]] = True
    sklad = [(0, len(t) - 1)]
    while sklad:
        a, b = sklad.pop()
        if b - a < 2:
            continue
        p, q = t[a], t[b]
        d = q - p
        n = np.hypot(*d)
        seg = t[a + 1:b]
        if n == 0:
            r = np.hypot(*(seg - p).T)
        else:
            r = np.abs(d[0] * (seg[:, 1] - p[1]) - d[1] * (seg[:, 0] - p[0])) / n
        i = int(np.argmax(r))
        if r[i] > tol:
            m = a + 1 + i
            obdrzi[m] = True
            sklad += [(a, m), (m, b)]
    return t[obdrzi]


def list_plastnic(moz, kx, ky):
    bx0, by0, bx1, by1 = kx * 1000 - ROB, ky * 1000 - ROB, kx * 1000 + 1000 + ROB, ky * 1000 + 1000 + ROB
    win = from_bounds(bx0, by0, bx1, by1, moz.transform).round_offsets().round_lengths()
    z = moz.read(1, window=win, boundless=True, fill_value=np.nan)
    manjka = ~np.isfinite(z)
    if manjka.all():
        return None
    if manjka.any():
        z = z[tuple(ndimage.distance_transform_edt(manjka, return_distances=False, return_indices=True))]
    z = ndimage.gaussian_filter(z.astype(np.float64), 3 / RES)
    tr = moz.window_transform(win)
    # obreži na list + 1 piko čez rob, da se črte sosednjih listov stikajo
    c0 = int(round((kx * 1000 - tr.c) / RES)) - 1
    r0 = int(round((tr.f - (ky * 1000 + 1000)) / RES)) - 1
    n = int(1000 / RES) + 2
    z = z[r0:r0 + n, c0:c0 + n]
    xs = tr.c + (c0 + np.arange(z.shape[1]) + 0.5) * RES
    ys = tr.f - (r0 + np.arange(z.shape[0]) + 0.5) * RES
    gen = contourpy.contour_generator(xs, ys, z, line_type=contourpy.LineType.Separate)
    crte = []
    for h in np.arange(np.ceil(z.min() / EKVIDISTANCA) * EKVIDISTANCA, z.max(), EKVIDISTANCA):
        for t in gen.lines(h):
            t = dp(np.asarray(t), TOLERANCA_M)
            if len(t) < 2 or (len(t) == 2 and np.hypot(*(t[1] - t[0])) < 2):
                continue
            lon, lat = d96_v_ll.transform(t[:, 0], t[:, 1])
            ll = np.column_stack([np.round(lat, 6), np.round(lon, 6)]).ravel()
            crte.append([int(h), int(h % GLAVNA == 0), ll.tolist()])
    return crte


if __name__ == "__main__":
    karta = json.loads((IZHOD / "karta.js").read_text(encoding="utf-8").split("=", 1)[1].rstrip(";\n "))
    skupaj, prevelik = 0, []
    with rasterio.open(MOZAIK) as moz:
        for k in karta["kosi"]:
            kx, ky = map(int, k["id"].split("_"))
            crte = list_plastnic(moz, kx, ky)
            if crte is None:
                continue
            besedilo = ("window.PLASTNICE=window.PLASTNICE||{};PLASTNICE['%s']=%s;\n"
                        % (k["id"], json.dumps(crte, separators=(",", ":"))))
            pot = IZHOD / f"plastnice_{k['id']}.js"
            pot.write_text(besedilo, encoding="utf-8")
            mb = pot.stat().st_size / 1e6
            skupaj += mb
            if mb > CILJ_MB:
                prevelik.append(k["id"])
            print(f"  {k['id']}: {len(crte)} črt, {mb:.2f} MB")
    print(f"Skupaj {skupaj:.1f} MB")
    if prevelik:
        raise SystemExit(f"Listi nad {CILJ_MB} MB: {prevelik} – povečaj TOLERANCA_M")
