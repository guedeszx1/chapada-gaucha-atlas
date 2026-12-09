// Diagnóstico: painel grande, aberto por um botão no geoportal, com os gráficos que fecham o trabalho.
function diagnostico(D, gp) {
  const mapa = document.querySelector(".gp-mapa");
  mapa.insertAdjacentHTML("beforeend", `<button class="gp-diag-btn" id="abreDiag">${ic("ok")}<span>Diagnóstico</span></button>`);
  document.body.insertAdjacentHTML("beforeend", `<div class="diag" id="diag" hidden role="dialog" aria-label="Diagnóstico ambiental">
    <div class="diag-caixa"><div class="diag-cab"><div><p class="sobre">Diagnóstico ambiental · 1985–2025</p><h2>O que mudou, quando, onde e por quê</h2></div>
      <nav class="diag-nav">${[["d1", "O que mudou"], ["d2", "Quando"], ["d3", "Onde e por quê"], ["d4", "O fogo"], ["d5", "O que isso implica"], ["d6", "Limites"]].map(([i, t]) => `<a href="#${i}">${t}</a>`).join("")}</nav>
      <button class="diag-fechar" id="fechaDiag" aria-label="Fechar">×</button></div>
      <div class="diag-corpo" id="diagCorpo"></div></div></div>`);

  const S = {
    d1: { t: "1. O que mudou", ic: "arvore", camadas: ["uso"], ano: 2025,
      txt: ["Entre 1985 e 2025, Chapada Gaúcha perdeu <b>598 km²</b> de vegetação nativa: de 96,0% para 77,6% do município. A maior perda foi no cerrado típico (savana), com −460 km².",
        "A agricultura passou de 43 para 375 km² (a soja, de 0 para 293 km²) e o pasto, de 65 para 267 km².",
        "<b>A perda foi quase toda fora das áreas protegidas.</b> As terras sem proteção respondem por 92% da perda de vegetação nativa do município."],
      g: ["dNatZona", "dClasses"] },
    d2: { t: "2. Quando", ic: "relogio", camadas: ["uso"], ano: 2004,
      txt: ["A perda de vegetação nativa foi de <b>20 km² por ano</b> antes do parque (1985–1989), caiu para <b>9 km² por ano</b> entre a criação e a ampliação (1989–2004) e voltou a <b>18 km² por ano</b> depois de 2004.",
        "Fora das áreas protegidas a mudança acelerou depois de 2010. A soja teve duas ondas: pico em 1997, queda até 2006 e nova alta depois de 2009. O salto de 2018–2021 foi troca de cultura em área que já era lavoura.",
        "A relação no tempo com o parque não prova que ele causou a desaceleração."],
      g: ["dTaxas", "dNatAgro", "dSankey"] },
    d3: { t: "3. Onde e por quê ali", ic: "montanha", camadas: ["uso", "relevo"], ano: 2025,
      txt: ["<b>A lavoura é o topo da chapada.</b> Em 2025, 97,5% da agricultura estava no topo plano (≥ 700 m e inclinação < 8%), 87,6% sobre Latossolo. O topo, que tinha 3,3% de lavoura em 1985, tinha 33,4% em 2025.",
        "Plano, alto e com solo profundo: o terreno ideal para as máquinas da soja.",
        "<b>As áreas protegidas guardam outra paisagem.</b> A RDS Veredas do Acari fica 97% em fundo de vale e patamar baixo: protege os vales e as veredas, não o topo disputado pela soja."],
      g: ["dLavTopo", "dSolos"] },
    d4: { t: "4. O fogo", ic: "fogo", camadas: ["fogofreq"], ano: 2007,
      txt: ["O fogo é recorrente: 40,2% do município queimou ao menos uma vez em 2000–2025 (MapBiomas Fogo, 30 m).",
        "<b>O fogo segue a estação seca, não o ano seco.</b> Setembro e outubro concentram 86% da área queimada, mas, ano a ano, a área queimada não acompanha a chuva (n = 22 anos). Manejo, uso do fogo e combate devem pesar mais, mas os dados não separam essas causas.",
        "Depois da ampliação de 2004, dentro do parque queimou menos que fora: 2,4% contra 4,4% da área por ano, em média."],
      g: ["dFogoMes", "dFogoChuva", "dFogoParque", "dFogoZona"] },
    d5: { t: "5. O que isso implica", ic: "escudo", camadas: ["uso", "ucs"], ano: 2025,
      txt: ["A fronteira agrícola segue ativa e acelerou depois de 2010, quase toda fora das áreas protegidas. O cerrado do topo da chapada é o mais exposto.",
        "As unidades de proteção integral mantiveram a vegetação nativa estável, mas cobrem só 8% do município. A RDS perde devagar (−4,5%) e as beiras de rios e veredas (APP) perderam 15%.",
        "A conservação depende do que acontece fora das unidades: APPs, Reserva Legal e manejo do fogo nas propriedades. Com o clima mais quente (+0,35 °C por década) e mais seco (−65 mm por década), a estação de fogo tende a ficar mais severa, e as veredas são a parte mais frágil."],
      g: ["dZonasNat", "dClima"] },
    d6: { t: "Limites: o que estes dados não dizem", ic: "alerta",
      txt: ["Os dados mostram tendências e coincidências no tempo, não causas.",
        "O fogo foi medido de duas formas: MapBiomas Fogo 30 m (40,2% do município queimado em 2000–2025) e MODIS (57,6%). O pixel grosso do MODIS conta área que não queimou; os dois não se somam.",
        "Os anos de 2024 e 2025 do MapBiomas são preliminares. O clima vem de grades de 5 a 9 km e descreve a região. Solos e geologia estão na escala 1:250.000.",
        "A Reserva Legal (CAR, autodeclarado) não entrou como área protegida. A parte do parque no município pode ter uma faixa estreita no norte que entrou só em 2004."], g: [] },
  };
  $("#diagCorpo").innerHTML = Object.entries(S).map(([id, s]) => `<section class="diag-sec" id="${id}">
    <div class="diag-txt"><h3>${ic(s.ic)}${s.t}</h3>${s.txt.map(p => `<p>${p}</p>`).join("")}
      ${s.camadas ? `<button class="pill diag-ver" data-sec="${id}">${ic("mapa")} Ver no mapa</button>` : ""}</div>
    <div class="diag-grafs">${s.g.map(g => `<div class="diag-g" id="${g}"></div>`).join("")}</div></section>`).join("");

  let feito = false;
  const abre = () => { $("#diag").hidden = false; document.body.style.overflow = "hidden"; if (!feito) { desenha(); feito = true; } setTimeout(() => charts.forEach(c => c.resize()), 30); };
  const fecha = () => { $("#diag").hidden = true; };
  $("#abreDiag").addEventListener("click", abre);
  $("#fechaDiag").addEventListener("click", fecha);
  $("#diag").addEventListener("click", e => { if (e.target.id === "diag") fecha(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") fecha(); });
  $("#diag").addEventListener("click", e => {
    const a = e.target.closest(".diag-nav a"); if (a) { e.preventDefault(); $("#" + a.getAttribute("href").slice(1)).scrollIntoView({ behavior: "smooth" }); }
    const v = e.target.closest(".diag-ver"); if (v) { const s = S[v.dataset.sec]; gp.camadas(s.camadas); gp.setAno(s.ano); fecha(); }
  });
  if (location.hash === "#diagnostico") abre();

  function desenha() {
    const P = { Z1_PI: "#0b7a75", Z2_US: "#c98a00", Z3_APP: "#519799", Z4_SP: "#7f0000" }, zs = Object.keys(P);
    const nat = (z, a) => NATIVAS.reduce((s, c) => s + (D.uso_por_zona[z][c]?.[a] || 0), 0);
    chart("dNatZona", Object.assign({ title: titulo("Vegetação nativa em cada área: 1985 × 2025", "km² · a perda está nas terras sem proteção"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + " km²" }, legend: { bottom: 0 }, grid: { left: 60, right: 20, top: 64, bottom: 56 },
      xAxis: { type: "category", data: zs.map(zn), axisLabel: { interval: 0, width: 110, overflow: "break", fontSize: 11 } }, yAxis: { type: "value", axisLabel: { formatter: v => fmt(v) } },
      series: [{ name: "1985", type: "bar", color: "#9fd39a", data: zs.map(z => +nat(z, 1985).toFixed(1)) }, { name: "2025", type: "bar", color: "#1f6b3f", data: zs.map(z => +nat(z, 2025).toFixed(1)), label: { show: true, position: "top", fontSize: 10, formatter: p => { const d = p.value - nat(zs[p.dataIndex], 1985); return (d > 0 ? "+" : "") + fmt(d) ; } } }] }, fonte("MapBiomas Coleção 11 (30 m)")));
    const U = D.uso_anual, i0 = 0, i1 = U.anos.length - 1, cl = CLASSES.map(c => c[0]);
    const val = (c, i) => U.classes[c === "Agricultura" ? "Agricultura (inclui soja)" : c][i];
    chart("dClasses", Object.assign({ title: titulo("Quanto cada cobertura ganhou ou perdeu", "km², de 1985 para 2025 · município"), tooltip: { trigger: "axis", valueFormatter: v => (v > 0 ? "+" : "") + fmt(v, 1) + " km²" }, grid: { left: 190, right: 50, top: 64, bottom: 30 },
      xAxis: { type: "value" }, yAxis: { type: "category", data: cl.map(c => NOME[c]), inverse: true },
      series: [{ type: "bar", data: cl.map(c => { const d = val(c, i1) - val(c, i0); return { value: +d.toFixed(1), itemStyle: { color: COR[c], borderColor: "#777" } }; }), label: { show: true, position: "right", fontSize: 10, formatter: p => (p.value > 0 ? "+" : "") + fmt(p.value) } }] }, fonte("MapBiomas Coleção 11")));
    const T = D.taxas, per = [...new Set(T.map(r => r.periodo))];
    chart("dTaxas", Object.assign({ title: titulo("Ritmo da perda de vegetação nativa", "km² perdidos por ano em cada período"), tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + " km²/ano" },
      xAxis: { type: "category", data: ["Antes do parque\n1985–1989", "Parque criado\n1989–2004", "Após ampliação\n2004–2025"] }, yAxis: { type: "value" },
      series: [{ type: "bar", barWidth: "55%", data: per.map((p, i) => ({ value: -n(T.find(r => r.periodo === p && r.classe === "nativa").taxa_media_km2_ano), itemStyle: { color: i === 1 ? "#1f8d49" : "#b5441b" } })), label: { show: true, position: "top", formatter: p => fmt(p.value, 1) } }] }, fonte("MapBiomas Coleção 11")));
    const natM = U.anos.map((_, i) => NATIVAS.reduce((s, c) => s + U.classes[c][i], 0)), agr = U.anos.map((_, i) => ["Pastagem", "Agricultura (inclui soja)", "Mosaico de usos"].reduce((s, c) => s + U.classes[c][i], 0));
    chart("dNatAgro", Object.assign({ title: titulo("Vegetação nativa × lavoura e pasto", "km² · com os marcos do parque"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v) + " km²" }, legend: { bottom: 0 },
      xAxis: { type: "category", data: U.anos.map(String) }, yAxis: { type: "value", axisLabel: { formatter: v => fmt(v) } },
      series: [{ name: "Vegetação nativa", type: "line", data: natM, color: "#1f8d49", symbol: "none", lineStyle: { width: 3 }, markLine: { symbol: "none", label: { formatter: "{b}", fontSize: 10 }, lineStyle: { color: "#333", type: "dashed" }, data: [{ xAxis: "1989", name: "Parque criado" }, { xAxis: "2004", name: "Parque ampliado" }] } },
        { name: "Lavoura e pasto", type: "line", data: agr, color: "#d35400", symbol: "none", lineStyle: { width: 3 } }, { name: "Soja", type: "line", data: U.soja, color: "#8e44ad", symbol: "none", lineStyle: { type: "dashed" } }] }, fonte("MapBiomas Coleção 11")));
    // Sankey 2004 → 2025, município (soma das zonas)
    const fl = {}; D.transicoes.filter(r => r.periodo === "2004-2025" && ["Protegido (Z1+Z2)", "Não protegido (Z3+Z4)"].includes(r.zona)).forEach(r => { const k = norm(r.de) + "|" + norm(r.para); fl[k] = (fl[k] || 0) + r.km2; });
    const L0 = Object.entries(fl).map(([k, v]) => { const [a, b] = k.split("|"); return { a, b, v }; }).filter(l => l.v >= 1 && l.a !== l.b);
    const nos = new Set(); L0.forEach(l => { nos.add(l.a + " 2004"); nos.add(l.b + " 2025"); });
    chart("dSankey", { title: titulo("Para onde foi a vegetação nativa, 2004 → 2025", "só o que mudou · km² · passe o mouse nas faixas"), tooltip: { trigger: "item", formatter: q => q.dataType === "edge" ? `${NOME[q.data.source.slice(0, -5)]} → ${NOME[q.data.target.slice(0, -5)]}<br><b>${fmt(q.data.value, 1)} km²</b>` : `${NOME[q.name.slice(0, -5)]}<br><b>${fmt(q.value, 1)} km²</b>` },
      series: [{ type: "sankey", top: 64, bottom: 10, left: 10, right: 120, nodeGap: 10, layoutIterations: 0, emphasis: { focus: "adjacency" }, label: { fontSize: 11, formatter: q => NOME[q.name.slice(0, -5)] + " " + q.name.slice(-4) },
        data: CLASSES.flatMap(([c, cor]) => [c + " 2004", c + " 2025"].filter(x => nos.has(x)).map(x => ({ name: x, itemStyle: { color: cor, borderColor: "#777" } }))),
        links: L0.map(l => ({ source: l.a + " 2004", target: l.b + " 2025", value: +l.v.toFixed(1), lineStyle: { color: COR[l.a], opacity: .55, curveness: .5 } })) }] });
    const LT = D.lavoura_terreno.filter(r => r.corte === "posição"), anos = [...new Set(LT.map(r => r.ano))], fx = [...new Set(LT.map(r => r.faixa))];
    chart("dLavTopo", Object.assign({ title: titulo("Onde fica a lavoura", "% de toda a lavoura do município, por posição no relevo"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0 },
      xAxis: { type: "category", data: anos }, yAxis: { type: "value", max: 100, axisLabel: { formatter: v => v + "%" } },
      series: fx.map((f, i) => ({ name: f, type: "bar", stack: "t", color: ["#b08850", "#f2c14e", "#2b8a3e"][i], data: anos.map(a => n(LT.find(r => r.ano === a && r.faixa === f).pct_da_agricultura_municipal)), label: { show: i === 0, formatter: p => fmt(p.value, 1) + "%", color: "#fff" } })) }, fonte("MapBiomas + Copernicus DEM")));
    const LS = D.lavoura_terreno.filter(r => r.corte === "solo"), fs = [...new Set(LS.map(r => r.faixa))];
    chart("dSolos", Object.assign({ title: titulo("Em que solo está a lavoura", "% de toda a lavoura do município"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0 },
      xAxis: { type: "category", data: anos }, yAxis: { type: "value", max: 100, axisLabel: { formatter: v => v + "%" } },
      series: fs.map((f, i) => ({ name: f.charAt(0) + f.slice(1).toLowerCase(), type: "bar", stack: "t", color: ({ LATOSSOLO: "#c0392b", NEOSSOLO: "#f4d03f", CAMBISSOLO: "#d68910", GLEISSOLO: "#2e86c1" })[f] || "#999", data: anos.map(a => n((LS.find(r => r.ano === a && r.faixa === f) || {}).pct_da_agricultura_municipal)) })) }, fonte("MapBiomas + IBGE BDiA")));
    const M = D.fogo_mensal;
    chart("dFogoMes", Object.assign({ title: titulo("Em que mês o fogo acontece", "% de toda a área queimada, 2000–2025"), tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + "%" },
      xAxis: { type: "category", data: M.map(r => r.mes) }, yAxis: { type: "value", axisLabel: { formatter: x => x + "%" } },
      series: [{ type: "bar", data: M.map(r => ({ value: n(r.municipio_pct_do_total), itemStyle: { color: n(r.municipio_pct_do_total) > 20 ? "#b5441b" : "#f0a46b" } })) }] }, fonte("MODIS MCD64A1")));
    const CA = D.clima_anual, pts = D.fogo_modis_anual.filter(r => r.status === "completo").map(r => { const c = CA.find(x => x.ano === r.ano); return c ? [n(c.anom_chuva_mm), n(r.municipio_pct), r.ano] : null; }).filter(Boolean);
    chart("dFogoChuva", Object.assign({ title: titulo("Ano mais seco = mais fogo? Não", "cada ponto é um ano (2001–2022): os pontos não formam uma linha"), tooltip: { formatter: p => `${p.data[2]}<br>Chuva: ${p.data[0] > 0 ? "+" : ""}${fmt(p.data[0])} mm<br>Queimou: ${fmt(p.data[1], 1)}%` },
      xAxis: { type: "value", name: "chuva acima/abaixo da média (mm)", nameLocation: "middle", nameGap: 26 }, yAxis: { type: "value", axisLabel: { formatter: x => x + "%" } },
      series: [{ type: "scatter", symbolSize: 11, color: "#b5441b", data: pts, label: { show: true, formatter: p => p.data[2], position: "top", fontSize: 9, color: "#777" } }] }, fonte("MODIS + CHIRPS")));
    const R = D.fogo_dentro_fora_resumo;
    chart("dFogoParque", Object.assign({ title: titulo("Fogo dentro × fora do parque", "média da área queimada por ano, antes e depois da ampliação"), tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + "%" }, legend: { bottom: 0 },
      xAxis: { type: "category", data: R.map(r => `${r.periodo.replace("da ampliação", "de 2004")}\n(${r.anos})`) }, yAxis: { type: "value", axisLabel: { formatter: x => x + "%" } },
      series: [{ name: "Dentro do parque", type: "bar", color: "#0b7a75", data: R.map(r => n(r.media_dentro_pct)), label: { show: true, position: "top", formatter: p => fmt(p.value, 1) + "%" } }, { name: "Fora do parque", type: "bar", color: "#b5441b", data: R.map(r => n(r.media_fora_pct)), label: { show: true, position: "top", formatter: p => fmt(p.value, 1) + "%" } }] }, fonte("MODIS · antes de 2004 só há 3 anos")));
    const FZ = D.fogo_x_classe.filter(r => r.zona === "Município");
    chart("dFogoZona", Object.assign({ title: titulo("O que mais queima", "% da área de cada cobertura queimada por ano"), tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 2) + "%" }, grid: { left: 190, right: 50, top: 64, bottom: 30 },
      xAxis: { type: "value", axisLabel: { formatter: x => x + "%" } }, yAxis: { type: "category", data: FZ.map(r => NOME[norm(r.classe_cobertura)] || r.classe_cobertura) },
      series: [{ type: "bar", data: FZ.map(r => ({ value: n(r.pct_media_anual_da_classe_queimada), itemStyle: { color: COR[norm(r.classe_cobertura)] || "#999", borderColor: "#777" } })), label: { show: true, position: "right", fontSize: 10, formatter: p => fmt(p.value, 1) + "%" } }] }, fonte("MapBiomas Fogo, 30 m")));
    chart("dZonasNat", Object.assign({ title: titulo("Vegetação nativa que sobrou em cada área", "% da área"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0, type: "scroll" },
      xAxis: { type: "category", data: ANOS.map(String) }, yAxis: { type: "value", min: 50, max: 100, axisLabel: { formatter: v => v + "%" } },
      series: zs.map(z => { const Sx = D.uso_por_zona[z], tot = a => Object.values(Sx).reduce((s, x) => s + (x[a] || 0), 0); return { name: zn(z), type: "line", symbol: "none", lineStyle: { width: 3 }, color: P[z], data: ANOS.map(a => +(100 * nat(z, a) / tot(a)).toFixed(1)) }; }) }, fonte("MapBiomas Coleção 11")));
    const tk = "temp_media_C (ERA5-Land)";
    chart("dClima", Object.assign({ title: titulo("Mais quente e mais seco", "temperatura média (linha) e chuva acima/abaixo da média (barras)"), tooltip: { trigger: "axis" }, legend: { bottom: 0 }, grid: { left: 56, right: 50, top: 64, bottom: 48 },
      xAxis: { type: "category", data: CA.map(r => r.ano) }, yAxis: [{ type: "value", name: "mm" }, { type: "value", name: "°C", min: 22, max: 26 }],
      series: [{ name: "Chuva (diferença da média, mm)", type: "bar", data: CA.map(r => ({ value: n(r.anom_chuva_mm), itemStyle: { color: n(r.anom_chuva_mm) >= 0 ? "#2e86c1" : "#e59866" } })) }, { name: "Temperatura média (°C)", type: "line", yAxisIndex: 1, color: "#c0392b", symbolSize: 4, data: CA.map(r => n(r[tk])) }] }, fonte("CHIRPS e ERA5-Land")));
  }
}
