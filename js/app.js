// Chapada Gaúcha 1985–2025 · mapa e painéis
const n = v => { if (v == null) return null; if (typeof v === "number") return v; const s = String(v).trim(); if (s === "" || s === "—") return null; const x = parseFloat(s.includes(",") && !s.includes(".") ? s.replace(",", ".") : s); return isNaN(x) ? null : x; };
const fmt = (v, d = 0) => v == null ? "–" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const $ = s => document.querySelector(s);
const ANOS = Array.from({ length: 41 }, (_, i) => 1985 + i);

const CLASSES = [
  ["Formação florestal", "#1f8d49", "Mata"],
  ["Formação savânica", "#7dc975", "Cerrado típico (savana)"],
  ["Formação campestre", "#d6bc74", "Campo nativo"],
  ["Campo alagado e vereda", "#519799", "Vereda e campo úmido"],
  ["Pastagem", "#edde8e", "Pasto"],
  ["Agricultura", "#E974ED", "Lavoura (inclui soja)"],
  ["Mosaico de usos", "#ffefc3", "Mistura de lavoura e pasto"],
  ["Outras", "#9e9e9e", "Outros (água, cidade, solo exposto)"],
];
const COR = Object.fromEntries(CLASSES.map(c => [c[0], c[1]]));
const NOME = Object.fromEntries(CLASSES.map(c => [c[0], c[2]]));
const norm = c => c.startsWith("Agricultura") ? "Agricultura" : c;
const NATIVAS = ["Formação florestal", "Formação savânica", "Formação campestre", "Campo alagado e vereda"];
const AGRO = ["Pastagem", "Agricultura", "Mosaico de usos"];
const LEG_MAPA = [["#1f8d49", "Mata"], ["#7dc975", "Cerrado típico (savana)"], ["#d6bc74", "Campo nativo"], ["#519799", "Vereda e campo úmido"], ["#edde8e", "Pasto"], ["#c59ff4", "Soja"], ["#E974ED", "Outras lavouras"], ["#ffefc3", "Mistura de lavoura e pasto"], ["#2532e4", "Água"], ["#d4271e", "Cidade e estradas"], ["#9e9e9e", "Outros"]];
const ZONA_NOME = {
  "Município": "Município inteiro", "Z1_PI": "Parques (proteção integral)", "Z2_US": "RDS Veredas do Acari (uso sustentável)",
  "Z3_APP": "Beiras de rios e veredas (APP)", "Z4_SP": "Terras sem proteção", "Protegido (Z1+Z2)": "Dentro das áreas protegidas",
  "Não protegido (Z3+Z4)": "Fora das áreas protegidas", "PARNA Grande Sertão Veredas": "Parque Nacional Grande Sertão Veredas",
  "Parque Estadual da Serra das Araras": "Parque Estadual da Serra das Araras", "RDS Veredas do Acari": "RDS Veredas do Acari",
};
const zn = z => ZONA_NOME[z] || z;
const FONTE = { fontFamily: "Public Sans, sans-serif" };
const charts = [];
function chart(id, opt) {
  const el = document.getElementById(id); if (!el) return;
  let c = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: "canvas" });
  if (!charts.includes(c)) charts.push(c);
  c.setOption(Object.assign({ textStyle: FONTE, animationDuration: 600, grid: { left: 60, right: 24, top: 56, bottom: 48 } }, opt), true);
  return c;
}
window.addEventListener("resize", () => charts.forEach(c => c.resize()));
const titulo = (t, s) => ({ text: t, subtext: s || "", left: 0, textStyle: { fontSize: 15, fontWeight: 600, color: "#1f2a24" }, subtextStyle: { color: "#5b6660" } });
const fonte = t => ({ graphic: [{ type: "text", right: 8, bottom: 4, style: { text: "Fonte: " + t, fill: "#8a918c", fontSize: 11 } }] });

Promise.all(["data/dados.json", "data/textos.json", "data/downloads.json", "img/bounds.json"].map(u => fetch(u).then(r => r.json())))
  .then(([D, T, DL, B]) => { textos(T); kpis(D); mapa(D, B); uso(D); sankey(D); fogo(D); clima(D); terreno(D); protecao(D); downloads(DL); navAtiva(); })
  .catch(e => { document.body.insertAdjacentHTML("afterbegin", `<p style="padding:20px;background:#fdd">Erro ao carregar os dados: ${e}</p>`); });

// ---------- textos
function textos(T) {
  $("#titulo").textContent = T.titulo; $("#subtitulo").textContent = T.subtitulo; $("#pergunta").textContent = T.pergunta;
  $("#resumo").innerHTML = T.resumo.map(x => `<li>${x}</li>`).join("");
  for (const [k, s] of Object.entries(T.secoes)) {
    const sec = document.getElementById(k === "lugar" ? "mapa" : k); if (!sec) continue;
    if (k === "lugar") { sec.querySelector(".intro").insertAdjacentHTML("beforebegin", `<div class="txt">${s.texto.map(p => `<p>${p}</p>`).join("")}</div>`); continue; }
    const h = sec.querySelector("h2"); if (h) h.textContent = s.titulo;
    const t = sec.querySelector(".txt"); if (t) t.innerHTML = s.texto.map(p => `<p>${p}</p>`).join("");
    const c = sec.querySelector(".como"); if (c && s.como_ler) c.textContent = s.como_ler;
  }
  $("#linha").innerHTML = T.linha_do_tempo.map(x => `<li><b>${x.ano}</b><span>${x.texto}</span></li>`).join("");
  $("#gloss").innerHTML = T.glossario.map(g => `<div><dt>${g.termo}</dt><dd>${g.def}</dd></div>`).join("");
  $("#fontesL").innerHTML = T.fontes.map(f => `<li><b>${f.nome}</b>${f.uso ? " — " + f.uso : ""}</li>`).join("");
}

function kpis(D) {
  const nk = t => D.numeros.find(r => r.indicador.startsWith(t.ind) && (!t.per || r.periodo === t.per));
  const k = [
    [fmt(-n(nk({ ind: "Perda líquida" }).valor)) + " km²", "de Cerrado nativo perdidos de 1985 a 2025", "terra"],
    ["96% → 78%", "do município coberto por vegetação nativa (1985 → 2025)"],
    [fmt(n(nk({ ind: "Soja (contida em agricultura), 2025", per: "2025" }).valor)) + " km²", "de soja em 2025 (era zero em 1985)", "terra"],
    [fmt(n(nk({ ind: "Área do município queimada" }).valor), 1).replace(",0", "") + "%", "do município queimou ao menos uma vez (2000–2025, MODIS)", "terra"],
    [fmt(n(nk({ ind: "Chuva média anual" }).valor)) + " mm", "de chuva por ano, em média (1991–2020)"],
    ["+" + fmt(n(nk({ ind: "Tendência de temperatura" }).valor), 2) + " °C", "por década: a região está esquentando"],
  ];
  $("#kpis").innerHTML = k.map(([v, t, c]) => `<div class="kpi ${c || ""}"><b>${v}</b><span>${t}</span></div>`).join("");
}

// ---------- mapa
function mapa(D, B) {
  const bounds = B.bounds;
  const map = L.map("map", { zoomControl: true, scrollWheelZoom: false }).fitBounds(bounds);
  const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, attribution: "Imagem: Esri, Maxar" }).addTo(map);
  const ruas = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" });
  L.control.layers({ "Satélite": sat, "Mapa de ruas": ruas }, null, { position: "topleft" }).addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
  map.on("click", () => map.scrollWheelZoom.enable());

  const style = document.createElement("style"); style.textContent = ".leaflet-image-layer{image-rendering:pixelated}"; document.head.appendChild(style);
  let opac = 0.85;
  const uso = L.imageOverlay("img/uso/2025.png", bounds, { opacity: opac }).addTo(map);
  const fogo = L.imageOverlay("img/mapas/fogo_frequencia.png", bounds, { opacity: opac });
  ANOS.forEach(a => { const i = new Image(); i.src = `img/uso/${a}.png`; });

  const get = u => fetch(u).then(r => r.json());
  get("data/municipio.geojson").then(g => L.geoJSON(g, { style: { color: "#fff", weight: 2.5, fill: false, dashArray: "6 4" }, interactive: false }).addTo(map));
  let ucs, solos, geo, rios;
  get("data/ucs.geojson").then(g => {
    ucs = L.geoJSON(g, { style: f => ({ color: f.properties.zona && f.properties.zona.includes("2") ? "#ffd54a" : "#00e5ff", weight: 2.5, fillOpacity: 0.05 }),
      onEachFeature: (f, l) => l.bindPopup(`<b>${f.properties.nome}</b><br>${f.properties.categoria || ""}<br><small>${f.properties.ato || ""}</small>`) });
    if ($("#cUcs").checked) ucs.addTo(map);
  });
  const PAL = ["#8c510a", "#d8b365", "#5ab4ac", "#01665e", "#c7eae5", "#f6e8c3", "#b2abd2", "#5e3c99", "#e08214", "#80cdc1"];
  const SOLO = { LATOSSOLO: "#c0392b", NEOSSOLO: "#f4d03f", CAMBISSOLO: "#d68910", GLEISSOLO: "#2e86c1" };
  const SOLO_TXT = { LATOSSOLO: "Latossolo: profundo, bom para lavoura", NEOSSOLO: "Neossolo: raso ou arenoso", CAMBISSOLO: "Cambissolo: pouco desenvolvido", GLEISSOLO: "Gleissolo: encharcado (veredas)" };
  const layerToggle = (chk, url, make) => $(chk).addEventListener("change", async e => {
    const cur = { "#cSolos": () => solos, "#cGeo": () => geo, "#cRios": () => rios }[chk]();
    if (!e.target.checked) { if (cur) map.removeLayer(cur); legenda(); return; }
    if (!cur) { const g = await get(url); const l = make(g); if (chk === "#cSolos") solos = l; if (chk === "#cGeo") geo = l; if (chk === "#cRios") rios = l; }
    ({ "#cSolos": () => solos, "#cGeo": () => geo, "#cRios": () => rios }[chk]()).addTo(map); legenda();
  });
  const geoCor = {};
  layerToggle("#cSolos", "data/pedologia.geojson", g => L.geoJSON(g, { style: f => ({ color: "#333", weight: .6, fillColor: SOLO[f.properties.ordem] || "#aaa", fillOpacity: .6 }), onEachFeature: (f, l) => l.bindPopup(`<b>${SOLO_TXT[f.properties.ordem] || f.properties.ordem}</b><br><small>${f.properties.legenda || ""}</small>`) }));
  layerToggle("#cGeo", "data/geologia.geojson", g => L.geoJSON(g, { style: f => { const u = f.properties.nm_unidade; if (!geoCor[u]) geoCor[u] = PAL[Object.keys(geoCor).length % PAL.length]; return { color: "#333", weight: .6, fillColor: geoCor[u], fillOpacity: .6 }; }, onEachFeature: (f, l) => l.bindPopup(`<b>${f.properties.nm_unidade}</b><br><small>${f.properties.nm_tempo_g || ""}</small>`) }));
  layerToggle("#cRios", "data/drenagem.geojson", g => L.geoJSON(g, { style: { color: "#4fc3f7", weight: 1.2 }, interactive: false }));
  $("#cUcs").addEventListener("change", e => { if (ucs) e.target.checked ? ucs.addTo(map) : map.removeLayer(ucs); legenda(); });

  let fundo = "uso";
  document.querySelectorAll("input[name=fundo]").forEach(r => r.addEventListener("change", e => {
    fundo = e.target.value; map.removeLayer(uso); map.removeLayer(fogo);
    if (fundo === "uso") uso.addTo(map); if (fundo === "fogo") fogo.addTo(map); legenda();
  }));
  $("#opac").addEventListener("input", e => { opac = e.target.value / 100; uso.setOpacity(opac); fogo.setOpacity(opac); });

  const U = D.uso_anual;
  function setAno(a) {
    $("#anoTxt").textContent = a; $("#ano").value = a; uso.setUrl(`img/uso/${a}.png`);
    const i = U.anos.indexOf(+a);
    const nat = NATIVAS.reduce((s, c) => s + U.classes[c][i], 0);
    const agro = ["Pastagem", "Agricultura (inclui soja)", "Mosaico de usos"].reduce((s, c) => s + U.classes[c][i], 0);
    $("#anoResumo").innerHTML = `<b>Em ${a}</b>, o município tinha:<br>🌳 <b>${fmt(nat)} km²</b> de vegetação nativa (${fmt(100 * nat / 3255.19, 1)}%)<br>🌾 <b>${fmt(agro)} km²</b> de lavoura e pasto (${fmt(100 * agro / 3255.19, 1)}%)<br>🫘 <b>${fmt(U.soja[i])} km²</b> de soja`;
    if (window._pizza) window._pizza(+a);
  }
  $("#ano").addEventListener("input", e => setAno(e.target.value));
  let timer = null;
  $("#play").addEventListener("click", () => {
    if (timer) { clearInterval(timer); timer = null; $("#play").textContent = "▶"; return; }
    if (fundo !== "uso") document.querySelector("input[name=fundo][value=uso]").click();
    let a = +$("#ano").value; if (a >= 2025) a = 1984;
    $("#play").textContent = "❚❚";
    timer = setInterval(() => { a++; setAno(a); if (a >= 2025) { clearInterval(timer); timer = null; $("#play").textContent = "▶"; } }, 450);
  });

  let legFogo = null; fetch("img/mapas/fogo_frequencia_legenda.json").then(r => r.json()).then(j => { legFogo = j; legenda(); });
  function legenda() {
    let h = "";
    if (fundo === "uso") h += `<b>Uso da terra</b>` + LEG_MAPA.map(([c, t]) => `<div><i style="background:${c}"></i>${t}</div>`).join("");
    if (fundo === "fogo" && legFogo) h += `<b>Quantos anos queimou (1985–2025)</b>` + legFogo.classes.map(c => `<div><i style="background:${c.cor}"></i>${c.classe} ${c.classe === "1" ? "ano" : "anos"}</div>`).join("") + `<div><i style="background:transparent"></i>sem cor = não queimou</div>`;
    if ($("#cUcs").checked) h += `<b style="margin-top:6px">Áreas protegidas</b><div><i style="background:#00e5ff"></i>Parques (proteção integral)</div><div><i style="background:#ffd54a"></i>RDS (uso sustentável)</div>`;
    if ($("#cSolos").checked) h += `<b style="margin-top:6px">Solos</b>` + Object.entries(SOLO).map(([k, c]) => `<div><i style="background:${c}"></i>${SOLO_TXT[k]}</div>`).join("");
    if ($("#cGeo").checked) h += `<b style="margin-top:6px">Geologia</b>` + Object.entries(geoCor).map(([k, c]) => `<div><i style="background:${c}"></i>${k}</div>`).join("");
    $("#legenda").innerHTML = h;
  }
  setAno(2025); legenda();
}

// ---------- uso da terra
function usoZona(D, z) {
  if (z === "Município") { const U = D.uso_anual; return Object.fromEntries(CLASSES.map(([c]) => [c, U.classes[c === "Agricultura" ? "Agricultura (inclui soja)" : c]])); }
  const Z = D.uso_por_zona[z]; const o = {};
  for (const [c, s] of Object.entries(Z)) o[norm(c)] = ANOS.map(a => s[a] ?? null);
  return o;
}
function uso(D) {
  const zonas = ["Município", ...Object.keys(D.uso_por_zona).filter(z => z !== "Município")];
  $("#zonaUso").innerHTML = zonas.map(z => `<option value="${z}">${zn(z)}</option>`).join("");
  let anoP = 2025;
  const desenha = () => {
    const z = $("#zonaUso").value, S = usoZona(D, z);
    chart("gUso", Object.assign({
      title: titulo("Área de cada tipo de cobertura, ano a ano", zn(z) + " · km²"),
      tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + " km²" },
      legend: { bottom: 0, data: CLASSES.map(c => NOME[c[0]]) },
      grid: { left: 60, right: 20, top: 70, bottom: 70 },
      xAxis: { type: "category", data: ANOS, boundaryGap: false },
      yAxis: { type: "value", name: "km²", axisLabel: { formatter: v => fmt(v) } },
      series: CLASSES.filter(([c]) => S[c]).map(([c, cor]) => ({ name: NOME[c], type: "line", stack: "t", areaStyle: { opacity: .9 }, symbol: "none", lineStyle: { width: 0 }, color: cor, data: S[c] })),
    }, fonte("MapBiomas Coleção 11 (30 m)")));
    const nat = ANOS.map((_, i) => NATIVAS.reduce((s, c) => s + (S[c]?.[i] || 0), 0));
    const agro = ANOS.map((_, i) => AGRO.reduce((s, c) => s + (S[c]?.[i] || 0), 0));
    chart("gNativaAgro", Object.assign({
      title: titulo("Vegetação nativa × lavoura e pasto", "Quando uma cai, a outra sobe"),
      tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + " km²" }, legend: { bottom: 0 },
      xAxis: { type: "category", data: ANOS }, yAxis: { type: "value", name: "km²", axisLabel: { formatter: v => fmt(v) } },
      series: [{ name: "Vegetação nativa", type: "line", data: nat, color: "#1f8d49", symbol: "none", lineStyle: { width: 3 }, markLine: { symbol: "none", label: { formatter: "{b}" }, lineStyle: { color: "#333", type: "dashed" }, data: [{ xAxis: "1989", name: "Parque criado" }, { xAxis: "2004", name: "Parque ampliado" }] } },
        { name: "Lavoura e pasto", type: "line", data: agro, color: "#d35400", symbol: "none", lineStyle: { width: 3 } }],
    }, fonte("MapBiomas Coleção 11")));
    pizza(anoP);
  };
  function pizza(a) {
    anoP = a; const z = $("#zonaUso").value, S = usoZona(D, z), i = ANOS.indexOf(a);
    chart("gUsoPizza", {
      title: titulo(`Como era a cobertura em ${a}`, zn(z) + " · mude o ano no mapa acima"),
      tooltip: { trigger: "item", formatter: p => `${p.name}<br><b>${fmt(p.value, 1)} km²</b> (${fmt(p.percent, 1)}%)` },
      series: [{ type: "pie", radius: ["38%", "70%"], center: ["50%", "58%"], itemStyle: { borderColor: "#fff", borderWidth: 2 }, label: { formatter: p => p.percent >= 3 ? `${p.name}\n${fmt(p.percent, 0)}%` : "" },
        data: CLASSES.filter(([c]) => S[c]).map(([c, cor]) => ({ name: NOME[c], value: S[c][i], itemStyle: { color: cor } })) }],
    });
  }
  window._pizza = pizza;
  $("#zonaUso").addEventListener("change", desenha); desenha();
}

// ---------- sankey
function sankey(D) {
  const zonas = ["Município", "Protegido (Z1+Z2)", "Não protegido (Z3+Z4)", "Z1_PI", "Z2_US", "Z3_APP", "Z4_SP", "PARNA Grande Sertão Veredas", "Parque Estadual da Serra das Araras", "RDS Veredas do Acari"];
  $("#zonaSk").innerHTML = zonas.map(z => `<option value="${z}">${zn(z)}</option>`).join("");
  const desenha = () => {
    const z = $("#zonaSk").value, p = $("#perSk").value, so = $("#soMud").checked;
    const [a0, a1] = p.split("-");
    const fl = {};
    D.transicoes.filter(r => r.periodo === p && (z === "Município" ? ["Protegido (Z1+Z2)", "Não protegido (Z3+Z4)"].includes(r.zona) : r.zona === z))
      .forEach(r => { const k = norm(r.de) + "|" + norm(r.para); fl[k] = (fl[k] || 0) + r.km2; });
    const links = Object.entries(fl).map(([k, v]) => { const [de, para] = k.split("|"); return { de, para, v }; })
      .filter(l => l.v >= 0.05 && (!so || l.de !== l.para));
    const nos = new Set(); links.forEach(l => { nos.add(l.de + " " + a0); nos.add(l.para + " " + a1); });
    const mudou = links.filter(l => l.de !== l.para).reduce((s, l) => s + l.v, 0);
    const nat2uso = links.filter(l => NATIVAS.includes(l.de) && AGRO.includes(l.para)).reduce((s, l) => s + l.v, 0);
    chart("gSankey", {
      title: titulo(`De ${a0} para ${a1}: o que virou o quê`, `${zn(z)} · ${fmt(nat2uso, 1)} km² de vegetação nativa viraram lavoura ou pasto · ${fmt(mudou, 1)} km² mudaram no total`),
      tooltip: { trigger: "item", formatter: q => q.dataType === "edge" ? `${NOME[q.data.source.replace(/ \d{4}$/, "")]} → ${NOME[q.data.target.replace(/ \d{4}$/, "")]}<br><b>${fmt(q.data.value, 1)} km²</b>` : `${NOME[q.name.replace(/ \d{4}$/, "")]} (${q.name.slice(-4)})<br><b>${fmt(q.value, 1)} km²</b>` },
      series: [{ type: "sankey", top: 70, bottom: 20, left: 10, right: 10, nodeGap: 14, nodeWidth: 18, layoutIterations: 0, emphasis: { focus: "adjacency" },
        data: CLASSES.flatMap(([c, cor]) => [c + " " + a0, c + " " + a1].filter(x => nos.has(x)).map(x => ({ name: x, itemStyle: { color: cor, borderColor: "#666", borderWidth: .5 } }))),
        links: links.map(l => ({ source: l.de + " " + a0, target: l.para + " " + a1, value: +l.v.toFixed(2), lineStyle: { color: COR[l.de], opacity: l.de === l.para ? .35 : .7 } })),
        label: { formatter: q => `${NOME[q.name.replace(/ \d{4}$/, "")]} ${q.name.slice(-4)}`, fontSize: 12 }, lineStyle: { curveness: .5 } }],
    });
  };
  ["#zonaSk", "#perSk", "#soMud"].forEach(s => $(s).addEventListener("change", desenha)); desenha();
}

// ---------- fogo
function fogo(D) {
  const Z = D.fogo_30m_por_zona, zonas = Object.keys(Z);
  const sel = $("#zonaFogo"); sel.removeAttribute("multiple"); sel.removeAttribute("size");
  sel.innerHTML = `<option value="todas">Todas as áreas</option>` + zonas.map(z => `<option value="${z}">${zn(z)}</option>`).join("");
  const cores = { "Município": "#b5441b", "Z1_PI": "#1f8d49", "Z2_US": "#e6a700", "Z3_APP": "#519799", "Z4_SP": "#7f0000" };
  const desenha = () => {
    const v = sel.value, mostra = v === "todas" ? zonas : [v];
    chart("gFogoAno", Object.assign({
      title: titulo("Parte da área que queimou em cada ano", "% da área · MapBiomas Fogo (30 m)"),
      tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + "%" }, legend: { bottom: 0 },
      xAxis: { type: "category", data: ANOS }, yAxis: { type: "value", name: "%", axisLabel: { formatter: x => x + "%" } },
      series: mostra.map(z => ({ name: zn(z), type: mostra.length === 1 ? "bar" : "line", color: cores[z], symbol: "none", lineStyle: { width: z === "Município" ? 3.5 : 1.8 }, data: ANOS.map(a => Z[z][a]) })),
    }, fonte("MapBiomas Fogo, 30 m")));
  };
  sel.addEventListener("change", desenha); desenha();

  const M = D.fogo_mensal;
  chart("gFogoMes", Object.assign({
    title: titulo("Em que mês o fogo acontece", "% de toda a área queimada de 2000 a 2025"),
    tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + "%" },
    xAxis: { type: "category", data: M.map(r => r.mes) }, yAxis: { type: "value", axisLabel: { formatter: x => x + "%" } },
    series: [{ type: "bar", data: M.map(r => ({ value: n(r.municipio_pct_do_total), itemStyle: { color: n(r.municipio_pct_do_total) > 20 ? "#b5441b" : "#f0a46b" } })), barWidth: "65%" }],
  }, fonte("MODIS MCD64A1 (NASA)")));

  const FZ = D.fogo_por_zona;
  chart("gFogoZona", Object.assign({
    title: titulo("Quanto queima por ano, em média, em cada área", "% da área por ano · 2001–2022"),
    tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 2) + "%" }, grid: { left: 210, right: 40, top: 60, bottom: 40 },
    xAxis: { type: "value", axisLabel: { formatter: x => x + "%" } }, yAxis: { type: "category", data: FZ.map(r => zn(r.zona)), axisLabel: { width: 190, overflow: "truncate" } },
    series: [{ type: "bar", data: FZ.map(r => ({ value: n(r.media_anual_pct_2001_2022), itemStyle: { color: r.zona.startsWith("Z4") ? "#7f0000" : r.zona.startsWith("Z1") || r.zona.startsWith("PARNA") || r.zona.startsWith("Parque") ? "#1f8d49" : "#e6a700" } })), label: { show: true, position: "right", formatter: p => fmt(p.value, 1) + "%" } }],
  }, fonte("MODIS MCD64A1 (NASA)")));

  const F = D.focos_inpe;
  chart("gFocos", Object.assign({
    title: titulo("Focos de calor detectados por satélite", "número de focos por ano · INPE"),
    tooltip: { trigger: "axis" }, legend: { bottom: 0 },
    xAxis: { type: "category", data: F.map(r => r.ano) }, yAxis: { type: "value" },
    series: [{ name: "Fora do parque", type: "bar", stack: "f", color: "#b5441b", data: F.map(r => n(r.focos_fora)) }, { name: "Dentro do parque", type: "bar", stack: "f", color: "#1f8d49", data: F.map(r => n(r.focos_dentro)) }],
  }, fonte("INPE BDQueimadas")));

  const FC = D.fogo_x_classe.filter(r => r.zona === "Município");
  chart("gFogoClasse", Object.assign({
    title: titulo("O que mais queima", "% da área de cada cobertura que queima por ano · município"),
    tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 2) + "%" }, grid: { left: 200, right: 50, top: 60, bottom: 40 },
    xAxis: { type: "value", axisLabel: { formatter: x => x + "%" } },
    yAxis: { type: "category", data: FC.map(r => NOME[norm(r.classe_cobertura)] || r.classe_cobertura) },
    series: [{ type: "bar", data: FC.map(r => ({ value: n(r.pct_media_anual_da_classe_queimada), itemStyle: { color: COR[norm(r.classe_cobertura)] || "#999", borderColor: "#888" } })), label: { show: true, position: "right", formatter: p => fmt(p.value, 1) + "%" } }],
  }, fonte("MapBiomas Fogo, 30 m")));
}

// ---------- clima
function clima(D) {
  const M = D.clima_mensal, k = Object.keys(M[0]);
  chart("gClimaMes", Object.assign({
    title: titulo("O ano típico: chuva e temperatura", "média de 1991 a 2020"),
    tooltip: { trigger: "axis" }, legend: { bottom: 0 }, grid: { left: 55, right: 55, top: 60, bottom: 48 },
    xAxis: { type: "category", data: M.map(r => r.mes) },
    yAxis: [{ type: "value", name: "mm" }, { type: "value", name: "°C", min: 18, max: 28 }],
    series: [{ name: "Chuva (mm)", type: "bar", color: "#2e86c1", data: M.map(r => n(r[k[1]])) }, { name: "Temperatura (°C)", type: "line", yAxisIndex: 1, color: "#c0392b", lineStyle: { width: 3 }, data: M.map(r => n(r[k[2]])) }],
  }, fonte("CHIRPS e ERA5-Land")));
  const A = D.clima_anual;
  chart("gChuvaAno", Object.assign({
    title: titulo("Choveu mais ou menos que o normal?", "diferença em relação à média, mm"),
    tooltip: { trigger: "axis", valueFormatter: x => (x > 0 ? "+" : "") + fmt(x) + " mm" },
    xAxis: { type: "category", data: A.map(r => r.ano) }, yAxis: { type: "value", name: "mm" },
    series: [{ type: "bar", data: A.map(r => ({ value: n(r.anom_chuva_mm), itemStyle: { color: n(r.anom_chuva_mm) >= 0 ? "#2e86c1" : "#d35400" } })) }],
  }, fonte("CHIRPS")));
  const tk = "temp_media_C (ERA5-Land)", ys = A.map(r => n(r[tk])), xs = A.map(r => +r.ano);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  chart("gTemp", Object.assign({
    title: titulo("A temperatura média de cada ano", "°C · a linha tracejada mostra a tendência de aquecimento"),
    tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + " °C" },
    xAxis: { type: "category", data: xs }, yAxis: { type: "value", min: 22, name: "°C" },
    series: [{ name: "Temperatura", type: "line", color: "#c0392b", data: ys, symbolSize: 6 }, { name: "Tendência", type: "line", symbol: "none", lineStyle: { type: "dashed", color: "#333" }, data: xs.map(x => +(my + b * (x - mx)).toFixed(2)) }],
  }, fonte("ERA5-Land")));
  const FA = D.fogo_modis_anual.filter(r => r.status === "completo");
  const pts = FA.map(r => { const c = A.find(x => x.ano === r.ano); return c ? [n(c.anom_chuva_mm), n(r.municipio_pct), r.ano] : null; }).filter(Boolean);
  chart("gFogoChuva", Object.assign({
    title: titulo("Ano mais seco = mais fogo? Não exatamente", "cada ponto é um ano: chuva × área queimada (2001–2022). Os pontos não formam uma linha."),
    tooltip: { formatter: p => `${p.data[2]}<br>Chuva: ${p.data[0] > 0 ? "+" : ""}${fmt(p.data[0])} mm<br>Queimou: ${fmt(p.data[1], 1)}%` },
    grid: { left: 60, right: 30, top: 70, bottom: 50 },
    xAxis: { type: "value", name: "chuva acima/abaixo da média (mm)", nameLocation: "middle", nameGap: 30 }, yAxis: { type: "value", name: "% queimado", axisLabel: { formatter: x => x + "%" } },
    series: [{ type: "scatter", symbolSize: 13, color: "#b5441b", data: pts, label: { show: true, formatter: p => p.data[2], position: "top", fontSize: 10, color: "#666" } }],
  }, fonte("MODIS + CHIRPS · correlação ≈ 0")));
}

// ---------- terreno
function terreno(D) {
  const LT = D.lavoura_terreno;
  const desenha = () => {
    const c = $("#corteT").value, R = LT.filter(r => r.corte === c), faixas = [...new Set(R.map(r => r.faixa))], anos = [...new Set(R.map(r => r.ano))];
    const pal = ["#1f6b3f", "#7dc975", "#d6bc74", "#b5441b", "#2e86c1", "#8e44ad"];
    chart("gLavTerreno", Object.assign({
      title: titulo("Onde fica a lavoura", "% de toda a lavoura do município em cada tipo de terreno"),
      tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + "%" }, legend: { bottom: 0 },
      xAxis: { type: "category", data: anos }, yAxis: { type: "value", max: 100, axisLabel: { formatter: x => x + "%" } },
      series: faixas.map((f, i) => ({ name: f, type: "bar", stack: "t", color: pal[i % pal.length], data: anos.map(a => n((R.find(r => r.ano === a && r.faixa === f) || {}).pct_da_agricultura_municipal)) })),
    }, fonte("MapBiomas + Copernicus DEM + IBGE")));
  };
  $("#corteT").addEventListener("change", desenha); desenha();
  const ZT = { municipio: "Município", dentro: "Dentro do parque", fora: "Fora do parque" };
  const barras = (id, rows, campo, t, s, f) => {
    const cl = [...new Set(rows.map(r => r[campo]))], zs = Object.keys(ZT);
    const pal = ["#c0392b", "#f4d03f", "#d68910", "#2e86c1", "#7dc975", "#1f6b3f", "#8e44ad"];
    chart(id, Object.assign({
      title: titulo(t, s), tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + "%" }, legend: { bottom: 0, type: "scroll" },
      grid: { left: 130, right: 20, top: 60, bottom: 60 },
      xAxis: { type: "value", max: 100, axisLabel: { formatter: x => x + "%" } }, yAxis: { type: "category", data: zs.map(z => ZT[z]) },
      series: cl.map((c, i) => ({ name: c.charAt(0) + c.slice(1).toLowerCase(), type: "bar", stack: "t", color: pal[i % pal.length], data: zs.map(z => n((rows.find(r => r.zona === z && r[campo] === c) || {}).pct_zona)) })),
    }, fonte(f)));
  };
  barras("gSolos", D.solos, "classe", "Tipos de solo", "% da área", "IBGE BDiA 1:250.000");
  barras("gDecliv", D.declividade, "classe_embrapa", "Inclinação do terreno", "% da área (classes Embrapa)", "Copernicus DEM 30 m");
}

// ---------- proteção
function protecao(D) {
  const T = D.taxas, per = [...new Set(T.map(r => r.periodo))];
  chart("gTaxas", Object.assign({
    title: titulo("Ritmo da perda de Cerrado nativo", "km² perdidos por ano, em cada período"),
    tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + " km²/ano" },
    xAxis: { type: "category", data: ["Antes do parque\n1985–1989", "Parque criado\n1989–2004", "Depois da ampliação\n2004–2025"] }, yAxis: { type: "value", name: "km²/ano" },
    series: [{ type: "bar", barWidth: "55%", data: per.map(p => -n(T.find(r => r.periodo === p && r.classe === "nativa").taxa_media_km2_ano)), itemStyle: { color: p => p.dataIndex === 1 ? "#1f8d49" : "#b5441b" }, label: { show: true, position: "top", formatter: p => fmt(p.value, 1) } }],
  }, fonte("MapBiomas Coleção 11")));
  const zs = ["Z1_PI", "Z2_US", "Z3_APP", "Z4_SP"], pal = { Z1_PI: "#1f8d49", Z2_US: "#e6a700", Z3_APP: "#519799", Z4_SP: "#7f0000" };
  chart("gZonasNativa", Object.assign({
    title: titulo("Quanto da vegetação nativa sobrou em cada área", "% da área de cada zona coberta por vegetação nativa"),
    tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + "%" }, legend: { bottom: 0, type: "scroll" },
    xAxis: { type: "category", data: ANOS }, yAxis: { type: "value", min: 50, max: 100, axisLabel: { formatter: x => x + "%" } },
    series: zs.map(z => { const S = D.uso_por_zona[z]; const tot = a => Object.values(S).reduce((s, c) => s + (c[a] || 0), 0);
      return { name: zn(z), type: "line", symbol: "none", lineStyle: { width: 3 }, color: pal[z], data: ANOS.map(a => +(100 * NATIVAS.reduce((s, c) => s + (S[c]?.[a] || 0), 0) / tot(a)).toFixed(2)) }; }),
  }, fonte("MapBiomas Coleção 11 (30 m)")));
  const Zn = D.zonas.filter(r => r.ordem !== "99");
  chart("gZonasArea", Object.assign({
    title: titulo("Quanto do município é protegido", "km² e % do município"),
    tooltip: { trigger: "item", formatter: p => `${p.name}<br><b>${fmt(p.value, 0)} km²</b> (${fmt(p.percent, 1)}%)<br><small>${Zn[p.dataIndex].observacao}</small>`, extraCssText: "max-width:360px;white-space:normal" },
    series: [{ type: "pie", radius: ["40%", "70%"], center: ["50%", "58%"], label: { formatter: p => `${p.name.replace(/Zona \d — /, "")}\n${fmt(p.percent, 1)}%` },
      data: Zn.map((r, i) => ({ name: r.zona, value: n(r.area_km2), itemStyle: { color: Object.values(pal)[i] } })) }],
  }, fonte("ICMBio, IEF-MG, IBGE, BHO/ANA")));
}

// ---------- downloads
function downloads(L) {
  const nomeP = p => ({ "F1b-areas-protegidas": "Áreas protegidas", "F2-uso-cobertura": "Uso da terra", "F2b-transicoes": "Mudanças (Sankey)", "F3-agua": "Água", "F3-fogo": "Fogo (MODIS e INPE)", "F3b-fogo-30m": "Fogo (30 m)", "F4-clima": "Clima", "F5-terreno": "Terreno", "F6-diagnostico-parte1": "Diagnóstico 1", "F6-diagnostico-parte2": "Diagnóstico 2", "F6c-areas-protegidas": "Áreas protegidas (fogo e solo)", "MAPAS": "Mapas prontos", "f1-limites": "Limites", ".": "Números-chave" }[p.split("/")[0]] || p);
  const desenha = () => {
    const q = $("#busca").value.toLowerCase(), t = $("#tipoDl").value;
    $("#dl").innerHTML = L.filter(x => (!t || x.tipo === t) && (x.arquivo + nomeP(x.pasta)).toLowerCase().includes(q)).map(x => {
      const url = `downloads/${x.pasta === "." ? "" : x.pasta + "/"}${x.arquivo}`;
      const ic = x.tipo === "png" ? `<img loading="lazy" src="${url}" alt="">` : `<span class="ico ${x.tipo}">${x.tipo.toUpperCase()}</span>`;
      return `<a href="${encodeURI(url)}" download>${ic}<span>${x.arquivo.replace(/_/g, " ").replace(/\.\w+$/, "")}<small>${nomeP(x.pasta)} · ${x.kb >= 1024 ? fmt(x.kb / 1024, 1) + " MB" : x.kb + " KB"}</small></span></a>`;
    }).join("") || "<p>Nenhum arquivo encontrado.</p>";
  };
  $("#busca").addEventListener("input", desenha); $("#tipoDl").addEventListener("change", desenha); desenha();
}

function navAtiva() {
  const links = [...document.querySelectorAll(".topo nav a")];
  const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle("ativo", a.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-40% 0px -55% 0px" });
  document.querySelectorAll("main section[id]").forEach(s => obs.observe(s));
}
