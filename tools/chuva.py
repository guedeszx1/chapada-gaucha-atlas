"""Chuva: grade CHIRPS (acumulado anual por célula, 1985–2025, e média 1991–2020) e série medida na estação ANA 1545004 (Gaúchos)."""
import json, sys, re
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np, rasterio
R = Path(__file__).resolve().parents[1]
C = Path.home() / "projetos/pessoais/agente-pessoal/pontuais/trabalho-geo-brasil/dados/clima/chirps/cache"
ANOS = range(1985, 2026)
tot = {}
for a in ANOS:
    s = None
    for m in range(1, 13):
        with rasterio.open(C / f"chirps_{a}_{m:02d}.tif") as r:
            x = r.read(1).astype(float); x[x < 0] = np.nan; tr = r.transform
        s = x if s is None else s + x
    tot[a] = s
media = np.nanmean([tot[a] for a in range(1991, 2021)], axis=0)
h, w = media.shape
feats = []
for i in range(h):
    for j in range(w):
        if np.isnan(media[i, j]): continue
        x0, y0 = tr * (j, i); x1, y1 = tr * (j + 1, i + 1)
        p = {"media": round(float(media[i, j]))}
        for a in ANOS: p[str(a)] = round(float(tot[a][i, j]))
        feats.append({"type": "Feature", "properties": p, "geometry": {"type": "Polygon", "coordinates": [[[round(x0, 4), round(y0, 4)], [round(x1, 4), round(y0, 4)], [round(x1, 4), round(y1, 4)], [round(x0, 4), round(y1, 4)], [round(x0, 4), round(y0, 4)]]]}})
(R / "data/chuva_grade.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": feats}, separators=(",", ":")))

# estação ANA
xml = Path(sys.argv[1])
ns = ""
best = {}
for t in ET.parse(xml).iter():
    if t.tag != "SerieHistorica": continue
    d = {c.tag: (c.text or "").strip() for c in t}
    ano, mes = int(d["DataHora"][:4]), int(d["DataHora"][5:7])
    nc = int(d.get("NivelConsistencia") or 1)
    dias = [d.get(f"Chuva{k:02d}") for k in range(1, 32)]
    tot_m = d.get("Total")
    val = float(tot_m) if tot_m not in (None, "") else None
    if (ano, mes) not in best or nc > best[(ano, mes)][0]:
        best[(ano, mes)] = (nc, val)
anual = {}
for a in sorted({k[0] for k in best}):
    vs = [best.get((a, m), (0, None))[1] for m in range(1, 13)]
    anual[a] = round(sum(vs), 1) if all(v is not None for v in vs) else None
clim = []
for m in range(1, 13):
    vs = [best[(a, m)][1] for a in range(1991, 2021) if (a, m) in best and best[(a, m)][1] is not None]
    clim.append({"mes": m, "mm": round(float(np.mean(vs)), 1) if vs else None, "n": len(vs)})
# CHIRPS na célula da estação
lat, lon = -15.295, -45.6267
with rasterio.open(C / "chirps_2020_01.tif") as r: row, col = r.index(lon, lat)
chirps_pt = {a: round(float(tot[a][row, col])) for a in ANOS}
est = {"codigo": "1545004", "nome": "Gaúchos", "operador": "ANA", "lat": lat, "lon": lon, "inicio": min(k[0] for k in best),
       "anual": {str(a): v for a, v in anual.items()}, "clim_1991_2020": clim, "chirps_no_ponto": {str(a): v for a, v in chirps_pt.items()},
       "meses_com_dado": sum(1 for v in best.values() if v[1] is not None)}
(R / "data/estacao.json").write_text(json.dumps(est, ensure_ascii=False))
print("células", len(feats), "média min/max", np.nanmin(media).round(), np.nanmax(media).round())
print("estação: anos", est["inicio"], "→", max(anual), "anos completos", sum(v is not None for v in anual.values()))
print({a: anual[a] for a in list(anual)[-12:]}); print(clim)
