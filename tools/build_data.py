"""Junta as tabelas da pesquisa num só data/dados.json para os painéis e copia planilhas e figuras para downloads/."""
import csv, json, shutil
from pathlib import Path
E = Path.home() / "projetos/pessoais/agente-pessoal/entregas/trabalho-geo-brasil"
R = Path(__file__).resolve().parents[1]

def rd(p):
    p = E / p
    txt = p.read_text(encoding="utf-8-sig")
    sep = ";" if txt.split("\n")[0].count(";") > txt.split("\n")[0].count(",") else ","
    rows = list(csv.DictReader(txt.splitlines(), delimiter=sep))
    return rows
def num(v):
    if v is None: return None
    v = v.strip()
    if v == "" or v == "—": return None
    try: return float(v.replace(",", ".")) if (";" or True) and v.count(",") <= 1 and "." not in v.replace(",", "", 1) or v.count(",") == 1 else float(v)
    except ValueError: return v
def n2(v):
    if v is None or v.strip() in ("", "—"): return None
    s = v.strip()
    if "," in s and "." not in s: s = s.replace(",", ".")
    try: return float(s)
    except ValueError: return s

D = {}
# uso anual
U = rd("F2-uso-cobertura/tabela_anual_chapada.csv")
cls = ["Formação florestal", "Formação savânica", "Formação campestre", "Campo alagado e vereda", "Pastagem", "Agricultura (inclui soja)", "Mosaico de usos", "Outras"]
D["uso_anual"] = {"anos": [int(r["ano"]) for r in U],
                  "classes": {c: [n2(r[f"{c} (km²)"]) for r in U] for c in cls},
                  "soja": [n2(r["Soja, contida em Agricultura (km²)"]) for r in U]}
# uso por zona (30 m)
Z = rd("F6-diagnostico-parte2/uso_por_zona_serie_30m.csv")
uz = {}
for r in Z:
    uz.setdefault(r["zona"], {}).setdefault(r["classe"], {})[int(r["ano"])] = n2(r["km2"])
D["uso_por_zona"] = uz
# transições
T = rd("F6-diagnostico-parte2/transicoes_2periodos_long.csv")
D["transicoes"] = [{"zona": r["zona"], "periodo": r["periodo"], "de": r["de"], "para": r["para"], "km2": n2(r["km2"])} for r in T]
D["taxas"] = rd("F6-diagnostico-parte1/taxas_conversao_por_periodo.csv")
# fogo
D["fogo_modis_anual"] = rd("F3-fogo/serie_anual_area_queimada.csv")
F30 = rd("F6-diagnostico-parte2/fogo_30m_serie_por_zona.csv")
f30 = {}
for r in F30:
    f30.setdefault(r["zona"], {})[int(r["ano"])] = n2(r["pct_queimada"])
D["fogo_30m_por_zona"] = f30
D["focos_inpe"] = rd("F3-fogo/focos_inpe_serie_anual.csv")
D["fogo_mensal"] = rd("F3-fogo/sazonalidade_mensal_2000_2025.csv")
D["fogo_por_zona"] = rd("F6c-areas-protegidas/fogo_por_zona_modis.csv")
D["fogo_x_classe"] = rd("F3b-fogo-30m/fogo_30m_x_classe_por_zona.csv")
D["fogo_dentro_fora_resumo"] = rd("F6-diagnostico-parte1/fogo_dentro_fora_antes_depois_2004.csv")
D["correlacoes"] = rd("F6-diagnostico-parte1/correlacoes_fogo_clima.csv")
# clima
D["clima_anual"] = rd("F4-clima/serie_anual_1985_2025.csv")
D["clima_mensal"] = rd("F4-clima/clim_mensal_1991_2020.csv")
# terreno
D["solos"] = rd("F5-terreno/solos_por_zona.csv")
D["declividade"] = rd("F5-terreno/declividade_embrapa_zonas.csv")
D["lavoura_terreno"] = rd("F6-diagnostico-parte2/lavoura_x_terreno_30m.csv")
D["zonas"] = rd("F1b-areas-protegidas/areas_protegidas_zonas.csv")
D["numeros"] = rd("numeros-chave.csv")
(R / "data/dados.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

# downloads: planilhas e figuras
DL = R / "downloads"
if DL.exists(): shutil.rmtree(DL)
lista = []
for p in sorted(E.rglob("*")):
    rel = p.relative_to(E)
    if p.is_dir() or rel.parts[0] in ("gee", "slides", "final", "textos", "f5b-terreno") or p.name == "Thumbs.db": continue
    if p.suffix.lower() not in (".csv", ".png", ".pdf"): continue
    if p.stat().st_size > 15_000_000: continue
    dst = DL / rel; dst.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, dst)
    lista.append({"pasta": str(rel.parent), "arquivo": p.name, "tipo": p.suffix[1:].lower(), "kb": round(p.stat().st_size / 1024)})
(R / "data/downloads.json").write_text(json.dumps(lista, ensure_ascii=False), encoding="utf-8")
print("dados.json", (R / "data/dados.json").stat().st_size, "downloads", len(lista), sum(x["kb"] for x in lista), "KB")
