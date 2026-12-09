"""Gera PNGs transparentes (uso da terra e frequencia de fogo) para overlay Leaflet (EPSG:4326).

Saidas em img/: uso/{ano}.png, mapas/fogo_frequencia.png,
mapas/fogo_frequencia_legenda.json, bounds.json.
"""
import json
import math
import os

import geopandas as gpd
import numpy as np
import rasterio
from PIL import Image
from rasterio.features import geometry_mask

BASE = "/home/rafael/projetos/pessoais/agente-pessoal/pontuais/trabalho-geo-brasil"
RAS = f"{BASE}/dados/mapbiomas/raster_gee"
LIM = f"{BASE}/dados/limites/limites.gpkg"
OUT = "/home/rafael/projetos/pessoais/chapada-gaucha-atlas/img"
ANOS = list(range(1985, 2026))

# Grupos de uso (Colecao 11). Indice da paleta = posicao + 1; 0 = transparente.
GRUPOS = [
    ("Formação florestal", [3], "#1f8d49"),
    ("Formação savânica", [4], "#7dc975"),
    ("Formação campestre", [12], "#d6bc74"),
    ("Campo alagado e vereda", [11], "#519799"),
    ("Pastagem", [15], "#edde8e"),
    ("Soja", [39], "#c59ff4"),
    ("Outras lavouras", [18, 19, 20, 35, 36, 40, 41, 46, 47, 48, 62], "#E974ED"),
    ("Mosaico de usos", [21], "#ffefc3"),
    ("Água", [31, 33], "#2532e4"),
    ("Área urbana/infra", [24], "#d4271e"),
]
OUTRAS_NOME = "Outras"
OUTRAS_COR = "#9e9e9e"


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb2hex(c):
    return "#%02x%02x%02x" % tuple(int(round(v)) for v in c)


def save_paletted(idx, pal_rgb, path):
    """idx: uint8 (linhas, colunas); 0 = transparente. pal_rgb: lista de cores para indices 1..N."""
    pal = np.zeros((256, 3), dtype=np.uint8)
    for i, c in enumerate(pal_rgb, start=1):
        pal[i] = c
    h, w = idx.shape
    im = Image.frombytes("P", (w, h), np.ascontiguousarray(idx, dtype=np.uint8).tobytes())
    im.putpalette(pal.flatten().tobytes())
    im.save(path, format="PNG", transparency=0, optimize=True)


def main():
    os.makedirs(f"{OUT}/uso", exist_ok=True)
    os.makedirs(f"{OUT}/mapas", exist_ok=True)

    with rasterio.open(f"{RAS}/uso_classification_2025.tif") as ref:
        transform = ref.transform
        H, W = ref.height, ref.width
        crs = ref.crs

    # Mascara do municipio (True = dentro)
    gdf = gpd.read_file(LIM, layer="municipio")
    if gdf.crs is None or gdf.crs.to_epsg() != 4326:
        gdf = gdf.to_crs("EPSG:4326")
    geom = gdf.geometry.union_all()
    mask = geometry_mask([geom], out_shape=(H, W), transform=transform, invert=True)

    # Tabela de classes de uso
    lut = np.zeros(256, dtype=np.uint8)
    lut[1:] = len(GRUPOS) + 1  # Outras
    for i, (_, codigos, _) in enumerate(GRUPOS, start=1):
        for c in codigos:
            lut[c] = i
    pal_uso = [hex2rgb(g[2]) for g in GRUPOS] + [hex2rgb(OUTRAS_COR)]
    nomes_uso = [g[0] for g in GRUPOS] + [OUTRAS_NOME]

    # Area do pixel em km2 (pela latitude central)
    a, e = transform.a, transform.e
    lat_c = transform.f + e * H / 2
    pixel_km2 = abs(a) * 111.320 * math.cos(math.radians(lat_c)) * abs(e) * 110.574

    contagem = {}
    for ano in ANOS:
        with rasterio.open(f"{RAS}/uso_classification_{ano}.tif") as src:
            arr = src.read(1)
        idx = lut[arr]
        idx[~mask] = 0
        save_paletted(idx, pal_uso, f"{OUT}/uso/{ano}.png")
        if ano in (1985, 2025):
            cnt = np.bincount(idx.ravel(), minlength=len(nomes_uso) + 1)
            contagem[str(ano)] = {
                nomes_uso[i - 1]: round(float(cnt[i]) * pixel_km2, 3)
                for i in range(1, len(nomes_uso) + 1)
            }
            contagem[str(ano) + "_pixels"] = {
                nomes_uso[i - 1]: int(cnt[i]) for i in range(1, len(nomes_uso) + 1)
            }
        print("uso", ano, flush=True)

    # Frequencia de fogo
    freq = np.zeros((H, W), dtype=np.uint8)
    for ano in ANOS:
        with rasterio.open(f"{RAS}/fogo_burned_coverage_{ano}.tif") as src:
            arr = src.read(1)
        freq += (arr > 0).astype(np.uint8)
    # Classes: 1, 2, 3, 4-5, 6-9, 10+
    faixas = [("1", 1, 1), ("2", 2, 2), ("3", 3, 3), ("4-5", 4, 5), ("6-9", 6, 9), ("10+", 10, 255)]
    anc = [hex2rgb("#fee08b"), hex2rgb("#f46d43"), hex2rgb("#7f0000")]
    n = len(faixas)
    cores_fogo = []
    for k in range(n):
        t = k / (n - 1)
        if t <= 0.5:
            p, q, u = anc[0], anc[1], t / 0.5
        else:
            p, q, u = anc[1], anc[2], (t - 0.5) / 0.5
        cores_fogo.append(rgb2hex([p[j] + (q[j] - p[j]) * u for j in range(3)]))
    lut_f = np.zeros(256, dtype=np.uint8)
    for k, (_, lo, hi) in enumerate(faixas, start=1):
        lut_f[lo:hi + 1] = k
    idx_f = lut_f[freq]
    idx_f[~mask] = 0
    idx_f[freq == 0] = 0
    save_paletted(idx_f, [hex2rgb(c) for c in cores_fogo], f"{OUT}/mapas/fogo_frequencia.png")
    legenda = {
        "titulo": "Anos com fogo, 1985-2025",
        "classes": [
            {"classe": lab, "anos_min": lo, "anos_max": hi, "cor": cores_fogo[k]}
            for k, (lab, lo, hi) in enumerate(faixas)
        ],
    }
    with open(f"{OUT}/mapas/fogo_frequencia_legenda.json", "w", encoding="utf-8") as f:
        json.dump(legenda, f, ensure_ascii=False, indent=2)
    print("fogo ok", flush=True)

    # bounds
    west = transform.c
    north = transform.f
    east = transform.c + transform.a * W
    south = transform.f + transform.e * H
    bounds = {
        "bounds": [[south, west], [north, east]],
        "formato": "[[sul, oeste], [norte, leste]] EPSG:4326",
        "grade_linhas_colunas": [H, W],
        "pixel_km2_aprox": round(pixel_km2, 5),
        "area_km2_por_classe": contagem,
    }
    with open(f"{OUT}/bounds.json", "w", encoding="utf-8") as f:
        json.dump(bounds, f, ensure_ascii=False, indent=2)
    print("bounds", bounds["bounds"])


if __name__ == "__main__":
    main()
