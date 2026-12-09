"""Gera PNGs para overlay Leaflet (EPSG:4326), mesma grade de img/bounds.json.

Saidas em img/: fogo/{ano}.png (1985-2025, paleta unica #e8470f),
mapas/relevo.png (RGBA, hipsometria + sombreamento) e mapas/relevo_legenda.json.
"""
import json
import math
import os

import geopandas as gpd
import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.features import geometry_mask
from rasterio.warp import reproject

BASE = "/home/rafael/projetos/pessoais/agente-pessoal/pontuais/trabalho-geo-brasil"
RAS = f"{BASE}/dados/mapbiomas/raster_gee"
DEM = f"{BASE}/dados/terreno/dem/dem_chapada_wgs84.tif"
LIM = f"{BASE}/dados/limites/limites.gpkg"
OUT = "/home/rafael/projetos/pessoais/chapada-gaucha-atlas/img"
ANOS = list(range(1985, 2026))

COR_FOGO = "#e8470f"
COR_RELEVO = [(0.0, "#2b8a3e"), (0.5, "#f2e394"), (1.0, "#b08850")]
AZIMUTE = 315.0
ALTITUDE = 45.0
FATOR_SOMBRA = 0.35


def hex2rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)


def mascara_municipio(transform, H, W, crs):
    gdf = gpd.read_file(LIM, layer="municipio")
    if gdf.crs is None or gdf.crs.to_epsg() != 4326:
        gdf = gdf.to_crs("EPSG:4326")
    geom = gdf.geometry.union_all()
    return geometry_mask([geom], out_shape=(H, W), transform=transform, invert=True)


def ler_na_grade(path, dst_transform, dst_crs, H, W, resampling, nodata_dst):
    """Le a banda 1 de path; se a grade nao bater com a de referencia, reprojeta."""
    with rasterio.open(path) as src:
        if (src.transform == dst_transform and src.height == H and src.width == W
                and src.crs == dst_crs):
            return src.read(1)
        dst = np.full((H, W), nodata_dst, dtype=np.float32 if resampling != Resampling.nearest else src.dtypes[0])
        reproject(
            source=rasterio.band(src, 1), destination=dst,
            src_transform=src.transform, src_crs=src.crs,
            dst_transform=dst_transform, dst_crs=dst_crs,
            resampling=resampling, src_nodata=src.nodata, dst_nodata=nodata_dst,
        )
        return dst


def salvar_paletizado(idx, pal_rgb, path):
    pal = np.zeros((256, 3), dtype=np.uint8)
    for i, c in enumerate(pal_rgb, start=1):
        pal[i] = c
    h, w = idx.shape
    im = Image.frombytes("P", (w, h), np.ascontiguousarray(idx, dtype=np.uint8).tobytes())
    im.putpalette(pal.flatten().tobytes())
    im.save(path, format="PNG", transparency=0, optimize=True)


def interpolar_rampa(t):
    """t: array 0..1 -> RGB (n,m,3) pela rampa COR_RELEVO."""
    t = np.clip(t, 0.0, 1.0)
    out = np.zeros(t.shape + (3,), dtype=float)
    for (t0, c0), (t1, c1) in zip(COR_RELEVO[:-1], COR_RELEVO[1:]):
        sel = (t >= t0) & (t <= t1)
        u = ((t - t0) / (t1 - t0))[sel]
        out[sel] = hex2rgb(c0) + (hex2rgb(c1) - hex2rgb(c0)) * u[:, None]
    return out


def hillshade(z, dx_m, dy_m, az_deg, alt_deg):
    """z: altitude (m) com NaN fora. Retorna sombreamento 0..1."""
    z0 = np.where(np.isnan(z), np.nanmean(z), z)
    gy, gx = np.gradient(z0)          # gy: linhas (sul->norte invertido), gx: colunas
    dzdx = gx / dx_m
    dzdy = -gy / dy_m                  # linhas crescem para o sul; y cresce para o norte
    slope = np.arctan(np.hypot(dzdx, dzdy))
    aspect = np.arctan2(dzdy, -dzdx)
    zen = math.radians(90.0 - alt_deg)
    az_math = math.radians((450.0 - az_deg) % 360.0)
    hs = math.cos(zen) * np.cos(slope) + math.sin(zen) * np.sin(slope) * np.cos(az_math - aspect)
    return np.clip(hs, 0.0, 1.0)


def main():
    os.makedirs(f"{OUT}/fogo", exist_ok=True)
    os.makedirs(f"{OUT}/mapas", exist_ok=True)

    with rasterio.open(f"{RAS}/uso_classification_2025.tif") as ref:
        transform = ref.transform
        H, W = ref.height, ref.width
        crs = ref.crs

    mask = mascara_municipio(transform, H, W, crs)

    # Fogo: pixel > 0 = cor opaca; resto transparente (indice 0)
    for ano in ANOS:
        arr = ler_na_grade(f"{RAS}/fogo_burned_coverage_{ano}.tif", transform, crs, H, W,
                           Resampling.nearest, 0)
        idx = np.where((arr > 0) & mask, 1, 0).astype(np.uint8)
        salvar_paletizado(idx, [hex2rgb(COR_FOGO)], f"{OUT}/fogo/{ano}.png")
        print("fogo", ano, int((idx > 0).sum()), flush=True)

    # Relevo: DEM reamostrado para a grade de referencia
    dem = ler_na_grade(DEM, transform, crs, H, W, Resampling.bilinear, np.nan).astype(float)
    dem[~mask] = np.nan
    dem[~np.isfinite(dem)] = np.nan
    valid = np.isfinite(dem)
    if not valid.any():
        raise SystemExit("DEM sem valores dentro do municipio")
    zmin = float(np.nanmin(dem))
    zmax = float(np.nanmax(dem))

    lat_c = transform.f + transform.e * H / 2
    dx_m = abs(transform.a) * 111320.0 * math.cos(math.radians(lat_c))
    dy_m = abs(transform.e) * 110574.0
    hs = hillshade(dem, dx_m, dy_m, AZIMUTE, ALTITUDE)

    t = (dem - zmin) / (zmax - zmin) if zmax > zmin else np.zeros_like(dem)
    rgb = interpolar_rampa(np.nan_to_num(t, nan=0.0))
    fator = (1.0 - FATOR_SOMBRA) + FATOR_SOMBRA * hs
    rgb = rgb * fator[..., None]
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[..., :3] = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
    rgba[..., 3] = np.where(valid, 255, 0).astype(np.uint8)
    Image.fromarray(rgba, mode="RGBA").save(f"{OUT}/mapas/relevo.png", format="PNG", optimize=True)

    legenda = {
        "min": round(zmin, 1),
        "max": round(zmax, 1),
        "cores": [c for _, c in COR_RELEVO],
    }
    with open(f"{OUT}/mapas/relevo_legenda.json", "w", encoding="utf-8") as f:
        json.dump(legenda, f, ensure_ascii=False, indent=2)
    print("relevo ok", legenda, flush=True)


if __name__ == "__main__":
    main()
