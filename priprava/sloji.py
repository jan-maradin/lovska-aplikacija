"""Izris slojev (relief, vegetacija, plastnice) z GLOBALNIMI parametri,
da se kosi karte (1×1 km) na mejah ne razlikujejo.

Parametri so izmerjeni na izbrani varianti F (glej relief.py).
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

# --- relief (varianta F) ---
F = dict(lrm_utez=0.9, lrm_sigma=5, lrm_meja=0.35, naklon_utez=0.20, gladi_m=0.8, gama=0.8)
HS_MEJE = (0.468, 0.725)   # p1/p99 surovega večsmernega senčenja (izmerjeno na DMR 0,5 m)
SMERI = [(315, 0.30), (270, 0.20), (0, 0.20), (225, 0.10), (45, 0.10), (135, 0.10)]


def _senci(az_deg, alt_deg, dzdx, dzdy):
    az, alt = np.radians(az_deg), np.radians(alt_deg)
    lx, ly, lz = np.sin(az) * np.cos(alt), np.cos(az) * np.cos(alt), np.sin(alt)
    n = np.sqrt(dzdx ** 2 + dzdy ** 2 + 1)
    return np.clip((-dzdx * lx - dzdy * ly + lz) / n, 0, 1)


def relief_rgb(z, res, z_meje, p=F):
    """z: DMR (m) na mreži z ločljivostjo res (m). z_meje: (min, max) višin celotnega območja."""
    z = ndimage.gaussian_filter(z.astype(np.float64), p["gladi_m"] / res)
    dzdy_row, dzdx = np.gradient(z, res)
    dzdy = -dzdy_row
    hs = sum(u * _senci(a, 40, dzdx, dzdy) for a, u in SMERI)
    hs = np.clip((hs - HS_MEJE[0]) / (HS_MEJE[1] - HS_MEJE[0]), 0, 1)
    naklon = np.degrees(np.arctan(np.hypot(dzdx, dzdy)))
    naklon_s = 1 - np.clip(naklon / 50, 0, 1) ** 0.8
    siva = (1 - p["naklon_utez"]) * hs + p["naklon_utez"] * naklon_s
    lrm = np.clip((z - ndimage.gaussian_filter(z, p["lrm_sigma"] / res)) / p["lrm_meja"], -1, 1)
    siva = np.clip(siva * (1 + p["lrm_utez"] * lrm * 0.6), 0, 1)
    siva = 0.12 + 0.88 * siva ** p["gama"]
    t = np.clip((z - z_meje[0]) / max(z_meje[1] - z_meje[0], 1), 0, 1)
    nizko, visoko = np.array([0.86, 0.91, 0.80]), np.array([0.97, 0.93, 0.85])
    tint = nizko * (1 - t[..., None]) + visoko * t[..., None]
    tint = tint * (1 - 0.10 * np.clip(-lrm, 0, 1))[..., None]
    return (np.clip(tint * siva[..., None], 0, 1) * 255).astype(np.uint8)


# --- vegetacija ---
RAZREDI = [
    (0.5, (242, 236, 208)),   # odprto
    (3.0, (245, 176, 65)),    # podrast 0,5–3 m
    (8.0, (214, 84, 43)),     # gošča, mladje 3–8 m
    (18.0, (143, 194, 122)),  # srednji gozd 8–18 m
    (None, (47, 107, 58)),    # visok gozd
]


def vegetacija_rgb(v, res, relief_siva):
    """v: višina vegetacije (m) na mreži res; relief_siva: 0..1 iste oblike (za senco)."""
    v = np.where(np.isfinite(v) & (v > -5) & (v < 80), v, 0).clip(0)
    v = ndimage.maximum_filter(v, size=max(1, int(3 / res)))
    B = max(1, int(2 / res))
    h, w = v.shape
    hb, wb = h // B, w // B
    vb = v[:hb * B, :wb * B].reshape(hb, B, wb, B).max(axis=(1, 3))
    vb = ndimage.median_filter(vb, size=5)
    rb = np.full(vb.shape, len(RAZREDI) - 1, dtype=np.uint8)
    for i in reversed(range(len(RAZREDI) - 1)):
        rb[vb < RAZREDI[i][0]] = i
    r = np.full((h, w), len(RAZREDI) - 1, dtype=np.uint8)
    r[:hb * B, :wb * B] = np.repeat(np.repeat(rb, B, axis=0), B, axis=1)
    if hb * B < h:
        r[hb * B:, :] = r[hb * B - 1:hb * B, :]
    if wb * B < w:
        r[:, wb * B:] = r[:, wb * B - 1:wb * B]
    r = ndimage.median_filter(r, size=B * 2 + 1)
    barve = np.array([c for _, c in RAZREDI], dtype=np.float32) / 255
    rgb = barve[r] * (0.45 + 0.55 * relief_siva)[..., None]
    return (np.clip(rgb, 0, 1) * 255).astype(np.uint8)


# --- plastnice ---
def plastnice_rgba(z, res, ekvidistanca=5, glavna=25, oznake=True):
    z = ndimage.gaussian_filter(z, 3 / res)

    def crte(korak):
        k = np.floor(z / korak)
        m = np.zeros(k.shape, dtype=bool)
        m[:, 1:] |= k[:, 1:] != k[:, :-1]
        m[1:, :] |= k[1:, :] != k[:-1, :]
        return m

    rgba = np.zeros(z.shape + (4,), dtype=np.uint8)
    rgba[crte(ekvidistanca)] = (120, 60, 20, 150)
    gl = crte(glavna)
    rgba[ndimage.binary_dilation(gl, iterations=1)] = (110, 50, 10, 230)
    slika = Image.fromarray(rgba, "RGBA")
    if oznake:
        d = ImageDraw.Draw(slika)
        try:
            font = ImageFont.truetype("arialbd.ttf", 22)
        except OSError:
            font = ImageFont.load_default()
        ys, xs = np.nonzero(gl)
        h, w = z.shape
        zasedeno = []
        for i in np.random.default_rng(1).permutation(len(xs))[:3000]:
            x, y = int(xs[i]), int(ys[i])
            if x < 40 or y < 20 or x > w - 60 or y > h - 20:
                continue
            if any(abs(x - a) < 300 and abs(y - b) < 300 for a, b in zasedeno):
                continue
            d.text((x, y), str(int(round(z[y, x] / glavna) * glavna)), font=font, fill=(90, 40, 5, 255),
                   anchor="mm", stroke_width=4, stroke_fill=(255, 255, 255, 220))
            zasedeno.append((x, y))
    return slika
