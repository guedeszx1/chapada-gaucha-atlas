// Atlas: o mapa é o produto principal. Abas por tema, ano compartilhado, gráfico ao lado sincronizado e clique para consultar.
function mapa(D, B) {
  const bounds = B.bounds, [[S, W], [N, E]] = bounds, GW = 2762, GH = 3363;
  const map = L.map("map", { zoomControl: true, scrollWheelZoom: true, preferCanvas: true }).fitBounds(bounds, { padding: [10, 10] });
  const claro = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa: Esri, HERE, Garmin, © OpenStreetMap" }).addTo(map);
  const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, attribution: "Imagem: Esri, Maxar" });
  const topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "© OpenTopoMap" });
  L.control.layers({ "Mapa claro": claro, "Satélite": sat, "Relevo (OpenTopoMap)": topo }, null, { position: "topleft" }).addTo(map);
  L.control.scale({ imperial: false, position: "bottomright" }).addTo(map);
  const st = document.createElement("style"); st.textContent = ".leaflet-image-layer{image-rendering:pixelated}"; document.head.appendChild(st);

  let opac = 0.85, ano = 2025, modo = "uso", chuvaMedia = false;
  const ov = {
    uso: L.imageOverlay("img/uso/2025.png", bounds, { opacity: opac }),
    fogo: L.imageOverlay("img/fogo/2025.png", bounds, { opacity: 1 }),
    fogoFreq: L.imageOverlay("img/mapas/fogo_frequencia.png", bounds, { opacity: opac }),
    relevo: L.imageOverlay("img/mapas/relevo.png", bounds, { opacity: opac }),
  };
  const pre = d => ANOS.forEach(a => { const i = new Image(); i.src = `img/${d}/${a}.png`; });
  pre("uso");

  const get = u => fetch(u).then(r => r.json());
  let mun, ucs, rios, solos, geo, grade, estacoes, est;
  get("data/municipio.geojson").then(g => { mun = L.geoJSON(g, { style: { color: "#1f2a24", weight: 2, fill: false, dashArray: "6 4" }, interactive: false }).addTo(map); });
  get("data/ucs.geojson").then(g => {
    ucs = L.geoJSON(g, { style: f => ({ color: /RDS/.test(f.properties.nome) ? "#c98a00" : "#0b7a75", weight: 2.5, fillOpacity: modo === "protecao" ? .12 : 0, fillColor: /RDS/.test(f.properties.nome) ? "#ffd54a" : "#2ec4b6" }),
      onEachFeature: (f, l) => { l.bindTooltip(f.properties.nome, { sticky: true }); l.on("click", e => { L.DomEvent.stopPropagation(e); infoUC(f.properties); }); } });
    if ($("#cUcs").checked) ucs.addTo(map);
  });
  $("#cUcs").addEventListener("change", e => ucs && (e.target.checked ? ucs.addTo(map) : map.removeLayer(ucs)));
  $("#cRios").addEventListener("change", async e => { if (!rios) rios = L.geoJSON(await get("data/drenagem.geojson"), { style: { color: "#2e86c1", weight: 1.1, opacity: .8 }, interactive: false }); e.target.checked ? rios.addTo(map) : map.removeLayer(rios); });
  $("#opac").addEventListener("input", e => { opac = e.target.value / 100; ["uso", "fogoFreq", "relevo"].forEach(k => ov[k].setOpacity(opac)); if (grade) grade.setStyle(estiloGrade); });

  // ---------- consulta de pixel (lê a cor da imagem na posição clicada)
  const cv = {};
  function pixel(url, ll) {
    return new Promise(res => {
      const x = Math.floor((ll.lng - W) / (E - W) * GW), y = Math.floor((N - ll.lat) / (N - S) * GH);
      if (x < 0 || y < 0 || x >= GW || y >= GH) return res(null);
      const done = c => { const p = c.getImageData(x, y, 1, 1).data; res(p[3] < 10 ? null : "#" + [p[0], p[1], p[2]].map(v => v.toString(16).padStart(2, "0")).join("")); };
      if (cv[url]) return done(cv[url]);
      const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = GW; c.height = GH; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); for (const k in cv) delete cv[k]; cv[url] = g; done(g); }; im.src = url;
    });
  }
  const perto = (hex, lista) => { if (!hex) return null; const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const a = h(hex); let m = null, d = 1e9; lista.forEach(([c, t]) => { const b = h(c.toLowerCase()); const e = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (e < d) { d = e; m = t; } }); return d < 900 ? m : null; };
  const pop = L.popup({ maxWidth: 280 });
  map.on("click", async e => {
    const ll = e.latlng; let h = "";
    if (modo === "uso" || modo === "protecao") { const c = perto(await pixel(`img/uso/${ano}.png`, ll), LEG_MAPA); h = c ? `Em <b>${ano}</b>, aqui havia:<br><b style="font-size:1.1em">${c}</b>` : "Fora do município."; }
    if (modo === "fogo") {
      const q = await pixel(`img/fogo/${ano}.png`, ll), fq = await pixel("img/mapas/fogo_frequencia.png", ll), leg = window._legFogo;
      const vezes = fq && leg ? perto(fq, leg.classes.map(c => [c.cor, c.classe])) : null;
      h = `${q ? `${ic("fogo")} <b>Queimou em ${ano}</b>` : `Não queimou em ${ano}`}<br>Entre 1985 e 2025 este ponto queimou em <b>${vezes ? vezes + (vezes === "1" ? " ano" : " anos") : "nenhum ano"}</b>.`;
    }
    if (modo === "relevo") { h = "Use as camadas de solos e geologia ao lado e clique nas manchas coloridas para ver o nome."; }
    if (modo === "chuva") return; // a grade trata o clique
    if (h) pop.setLatLng(ll).setContent(h).openOn(map);
  });

  // ---------- chuva: grade CHIRPS por célula + estações
  const RS = [[600, [255, 241, 196]], [900, [199, 233, 180]], [1100, [127, 205, 187]], [1300, [65, 182, 196]], [1500, [34, 94, 168]], [1800, [8, 29, 88]]];
  const rampa = v => { if (v <= RS[0][0]) return `rgb(${RS[0][1]})`; for (let i = 1; i < RS.length; i++) if (v <= RS[i][0]) { const [a, ca] = RS[i - 1], [b, cb] = RS[i], t = (v - a) / (b - a); return `rgb(${ca.map((c, k) => Math.round(c + t * (cb[k] - c))).join(",")})`; } return `rgb(${RS[RS.length - 1][1]})`; };
  const valGrade = f => chuvaMedia ? f.properties.media : f.properties[ano];
  const estiloGrade = f => ({ color: "#ffffff", weight: .4, fillColor: rampa(valGrade(f)), fillOpacity: opac * .85 });
  get("data/chuva_grade.geojson").then(g => {
    grade = L.geoJSON(g, { style: estiloGrade, onEachFeature: (f, l) => {
      l.on("mouseover", () => l.setStyle({ weight: 2, color: "#1f2a24" })); l.on("mouseout", () => grade.resetStyle(l));
      l.bindTooltip(() => `<b>${fmt(valGrade(f))} mm</b> ${chuvaMedia ? "por ano (média 1991–2020)" : "em " + ano}`, { sticky: true });
      l.on("click", () => grafCelula(f.properties)); } });
    if (modo === "chuva") ativar("chuva");
  });
  Promise.all([get("data/estacoes_ana.json"), get("data/estacao.json")]).then(([L1, E1]) => {
    est = E1;
    estacoes = L.layerGroup(L1.map(s => { const prin = s.codigo === E1.codigo;
      return L.circleMarker([s.lat, s.lon], { radius: prin ? 10 : 6, color: "#fff", weight: 2, fillColor: prin ? "#c0392b" : "#34495e", fillOpacity: 1 })
        .bindTooltip(`${prin ? ic("estrela") + " " : ""}Estação ${s.nome} (${s.operador})`, { direction: "top" })
        .on("click", e => { L.DomEvent.stopPropagation(e); if (prin) grafEstacao(); L.popup().setLatLng([s.lat, s.lon]).setContent(`<b>Estação pluviométrica ${s.nome}</b><br>Código ANA ${s.codigo} · ${s.operador}${s.inicio ? " · desde " + s.inicio : ""}${prin ? "<br><i>Série medida mostrada no gráfico ao lado.</i>" : ""}`).openOn(map); }); }));
    if (modo === "chuva") ativar("chuva");
  });

  // ---------- gráfico ao lado
  const gm = echarts.init($("#graMapa")); charts.push(gm);
  gm.on("click", p => { const a = +p.name || +p.value?.[0]; if (a >= 1985 && a <= 2025) setAno(a); });
  const base = { textStyle: FONTE, grid: { left: 48, right: 14, top: 62, bottom: 30 }, animationDuration: 400 };
  const tit = (t, s) => ({ text: t, subtext: s, left: 0, textStyle: { fontSize: 13, fontWeight: 600 }, subtextStyle: { fontSize: 11 }, itemGap: 6 });
  const marca = () => ({ symbol: "none", label: { show: false }, lineStyle: { color: "#1f2a24", width: 1.5 }, data: [{ xAxis: String(ano) }] });
  function grafUso() {
    const U = D.uso_anual, nat = U.anos.map((_, i) => NATIVAS.reduce((s, c) => s + U.classes[c][i], 0)), agr = U.anos.map((_, i) => ["Pastagem", "Agricultura (inclui soja)", "Mosaico de usos"].reduce((s, c) => s + U.classes[c][i], 0));
    gm.setOption(Object.assign({}, base, { title: tit("Vegetação nativa × lavoura e pasto", "km² · clique num ano para ir até ele"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v) + " km²" }, legend: { show: false },
      xAxis: { type: "category", data: U.anos.map(String) }, yAxis: { type: "value", axisLabel: { formatter: v => fmt(v) } },
      series: [{ name: "Vegetação nativa", type: "line", data: nat, color: "#1f8d49", symbol: "none", lineStyle: { width: 3 }, markLine: marca() }, { name: "Lavoura e pasto", type: "line", data: agr, color: "#d35400", symbol: "none", lineStyle: { width: 3 } }, { name: "Soja", type: "line", data: U.soja, color: "#8e44ad", symbol: "none", lineStyle: { width: 2, type: "dashed" } }] }), true);
  }
  function grafFogo() {
    const Z = D.fogo_30m_por_zona["Município"];
    gm.setOption(Object.assign({}, base, { title: tit("Parte do município que queimou", "% por ano · clique numa barra"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" },
      xAxis: { type: "category", data: ANOS.map(String) }, yAxis: { type: "value", axisLabel: { formatter: v => v + "%" } },
      series: [{ type: "bar", data: ANOS.map(a => ({ value: Z[a], itemStyle: { color: a === ano ? "#7f0000" : "#f0a46b" } })), markLine: marca() }] }), true);
  }
  function grafEstacao() {
    if (!est) return;
    const anosE = ANOS.filter(a => a >= est.inicio);
    gm.setOption(Object.assign({}, base, { title: tit(`Chuva por ano na estação ${est.nome}`, "medida no pluviômetro (ANA) × estimada por satélite (CHIRPS)"), tooltip: { trigger: "axis", valueFormatter: v => v == null ? "sem dado completo" : fmt(v) + " mm" },
      legend: { bottom: 0, itemWidth: 12, textStyle: { fontSize: 11 } }, grid: { left: 48, right: 14, top: 66, bottom: 44 },
      xAxis: { type: "category", data: anosE.map(String) }, yAxis: { type: "value", name: "mm" },
      series: [{ name: "Medida na estação", type: "bar", color: "#2166ac", data: anosE.map(a => est.anual[a] ?? null), markLine: marca() }, { name: "Satélite no mesmo ponto", type: "line", color: "#e67e22", symbolSize: 5, data: anosE.map(a => est.chirps_no_ponto[a]) }] }), true);
    $("#anoResumo").innerHTML = resumoChuva();
  }
  function grafCelula(p) {
    gm.setOption(Object.assign({}, base, { title: tit("Chuva por ano neste quadrado do mapa", `satélite CHIRPS (~5 km) · média 1991–2020: ${fmt(p.media)} mm`), tooltip: { trigger: "axis", valueFormatter: v => fmt(v) + " mm" },
      xAxis: { type: "category", data: ANOS.map(String) }, yAxis: { type: "value", name: "mm" },
      series: [{ type: "bar", data: ANOS.map(a => ({ value: p[a], itemStyle: { color: rampa(p[a]) } })), markLine: { symbol: "none", label: { formatter: "média" }, lineStyle: { color: "#1f2a24", type: "dashed" }, data: [{ yAxis: p.media }] } }] }), true);
    $("#anoResumo").innerHTML = `<button class="pill" id="voltaEst">${ic("voltar")} Voltar para a estação</button>`; $("#voltaEst").onclick = grafEstacao;
  }
  function grafRelevo() {
    const R = D.lavoura_terreno.filter(r => r.corte === "posição"), anos = [...new Set(R.map(r => r.ano))], fx = [...new Set(R.map(r => r.faixa))];
    gm.setOption(Object.assign({}, base, { title: tit("Onde fica a lavoura", "% de toda a lavoura do município"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0, textStyle: { fontSize: 11 } }, grid: { left: 40, right: 10, top: 62, bottom: 46 },
      xAxis: { type: "category", data: anos }, yAxis: { type: "value", max: 100, axisLabel: { formatter: v => v + "%" } },
      series: fx.map((f, i) => ({ name: f, type: "bar", stack: "t", color: ["#b08850", "#f2c14e", "#2b8a3e"][i], data: anos.map(a => n(R.find(r => r.ano === a && r.faixa === f).pct_da_agricultura_municipal)) })) }), true);
  }
  function grafProtecao() {
    const pal = { Z1_PI: "#0b7a75", Z2_US: "#c98a00", Z3_APP: "#519799", Z4_SP: "#7f0000" };
    gm.setOption(Object.assign({}, base, { title: tit("Vegetação nativa que sobrou", "% de cada área · clique num ano"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0, textStyle: { fontSize: 10 }, itemWidth: 10 }, grid: { left: 40, right: 10, top: 62, bottom: 56 },
      xAxis: { type: "category", data: ANOS.map(String) }, yAxis: { type: "value", min: 50, max: 100, axisLabel: { formatter: v => v + "%" } },
      series: Object.keys(pal).map((z, k) => { const Sx = D.uso_por_zona[z], tot = a => Object.values(Sx).reduce((s, c) => s + (c[a] || 0), 0);
        return { name: zn(z), type: "line", symbol: "none", lineStyle: { width: 2.5 }, color: pal[z], data: ANOS.map(a => +(100 * NATIVAS.reduce((s, c) => s + (Sx[c]?.[a] || 0), 0) / tot(a)).toFixed(1)), markLine: k === 0 ? marca() : undefined }; }) }), true);
  }
  function infoUC(p) {
    const k = { "PARNA Grande Sertão Veredas": "PARNA Grande Sertão Veredas", "Parque Estadual da Serra das Araras": "Parque Estadual da Serra das Araras", "RDS Veredas do Acari": "RDS Veredas do Acari" }[p.nome];
    const Sx = k && D.uso_por_zona[k]; let txt = "";
    if (Sx) { const nat = a => NATIVAS.reduce((s, c) => s + (Sx[c]?.[a] || 0), 0); txt = `<br>Vegetação nativa na parte dentro do município: <b>${fmt(nat(1985))} km²</b> em 1985 → <b>${fmt(nat(2025))} km²</b> em 2025.`;
      const fz = D.fogo_por_zona.find(r => r.zona === k); if (fz) txt += `<br>Queima em média <b>${fmt(n(fz.media_anual_pct_2001_2022), 1)}%</b> da área por ano (2001–2022).`; }
    L.popup({ maxWidth: 300 }).setLatLng(map.getCenter()).setContent(`<b>${p.nome}</b><br>${p.categoria || ""}<br><small>${p.ato || ""}</small>${txt}`).openOn(map);
  }

  // ---------- textos e resumo por modo
  const MODOS = {
    uso: ["Uso da terra, ano a ano", "Cada cor é um tipo de cobertura (MapBiomas, 30 m). Aperte o botão de animar para ver o Cerrado virar lavoura e pasto. Clique no mapa para saber o que havia num ponto."],
    fogo: ["Onde e quando queimou", "Em laranja, o que queimou no ano escolhido. Ligue “Somar todos os anos” para ver os lugares que queimam com mais frequência."],
    chuva: ["Chuva acumulada no ano", "Cada quadrado (~5 km) mostra a chuva do ano estimada por satélite (CHIRPS). O ponto vermelho é a estação Gaúchos (ANA), que mede a chuva no chão. Clique num quadrado ou na estação."],
    relevo: ["Relevo, solos e rochas", "Verde nas partes baixas, marrom nas altas. O topo plano da chapada é onde a lavoura se instalou. Ligue solos e geologia e clique nas manchas."],
    protecao: ["Áreas protegidas", "Parques (verde-água) e a Reserva de Desenvolvimento Sustentável (amarelo). Compare o uso da terra dentro e fora delas. Clique numa área para ver os números."],
  };
  const resumoAno = () => { const U = D.uso_anual, i = U.anos.indexOf(ano), nat = NATIVAS.reduce((s, c) => s + U.classes[c][i], 0), agr = ["Pastagem", "Agricultura (inclui soja)", "Mosaico de usos"].reduce((s, c) => s + U.classes[c][i], 0);
    return `<b>Em ${ano}</b>: ${ic("arvore")} ${fmt(nat)} km² de vegetação nativa (${fmt(100 * nat / 3255.19, 1)}%) · ${ic("broto")} ${fmt(agr)} km² de lavoura e pasto · ${ic("grao")} ${fmt(U.soja[i])} km² de soja`; };
  const resumoChuva = () => { if (!est) return ""; const v = est.anual[ano], c = est.chirps_no_ponto[ano]; const m = D.clima_anual.find(r => +r.ano === ano);
    return chuvaMedia ? "Mostrando a <b>média de 1991 a 2020</b>: cerca de 1.230 mm por ano no município." : `<b>${ano}</b> · estação Gaúchos: ${v != null ? "<b>" + fmt(v) + " mm</b>" : "sem ano completo"} · satélite no ponto: ${fmt(c)} mm${m ? ` · município: ${fmt(n(m["chuva_total_mm (CHIRPS)"]))} mm (${n(m.anom_chuva_pct) > 0 ? "+" : ""}${fmt(n(m.anom_chuva_pct))}% da média)` : ""}`; };
  const resumoFogo = () => { const z = D.fogo_30m_por_zona; return `<b>Em ${ano}</b> queimou ${fmt(z["Município"][ano], 1)}% do município · ${fmt(z["Z1_PI"][ano], 1)}% dos parques · ${fmt(z["Z4_SP"][ano], 1)}% das terras sem proteção`; };

  function legenda() {
    let h = "";
    if (modo === "uso" || modo === "protecao") h += LEG_MAPA.map(([c, t]) => `<div><i style="background:${c}"></i>${t}</div>`).join("");
    if (modo === "fogo") h += $("#cFreq")?.checked && window._legFogo ? `<b>Quantos anos queimou (1985–2025)</b>` + window._legFogo.classes.map(c => `<div><i style="background:${c.cor}"></i>${c.classe}</div>`).join("") : `<div><i style="background:#e8470f"></i>Queimou em ${ano}</div>`;
    if (modo === "chuva") h += `<b>Chuva no ano (mm)</b>` + `<div style="height:12px;border-radius:4px;background:linear-gradient(90deg,${[600, 900, 1100, 1300, 1500, 1800].map(rampa).join(",")})"></div><div style="display:flex;justify-content:space-between;font-size:.8rem"><span>600</span><span>900</span><span>1.100</span><span>1.300</span><span>1.500</span><span>1.800</span></div>` + `<div><i style="background:#c0392b;border-radius:50%"></i>Estação Gaúchos (ANA)</div><div><i style="background:#34495e;border-radius:50%"></i>Outras estações de chuva</div>`;
    if (modo === "relevo") { const r = window._legRel; if (r) h += `<b>Altitude</b><div style="height:12px;border-radius:4px;background:linear-gradient(90deg,${r.cores.join(",")})"></div><div style="display:flex;justify-content:space-between"><span>${fmt(r.min)} m</span><span>${fmt(r.max)} m</span></div>`;
      if ($("#cSolos")?.checked) h += `<b>Solos</b>` + Object.entries(SOLO).map(([k, c]) => `<div><i style="background:${c}"></i>${SOLO_TXT[k]}</div>`).join("");
      if ($("#cGeo")?.checked) h += `<b>Geologia</b>` + Object.entries(geoCor).map(([k, c]) => `<div><i style="background:${c}"></i>${k}</div>`).join(""); }
    if ($("#cUcs").checked) h += `<b>Limites</b><div><i style="background:#0b7a75"></i>Parques</div><div><i style="background:#c98a00"></i>RDS (uso sustentável)</div>`;
    $("#legenda").innerHTML = h;
  }
  get("img/mapas/fogo_frequencia_legenda.json").then(j => { window._legFogo = j; });
  get("img/mapas/relevo_legenda.json").then(j => { window._legRel = j; if (modo === "relevo") legenda(); });
  const SOLO = { LATOSSOLO: "#c0392b", NEOSSOLO: "#f4d03f", CAMBISSOLO: "#d68910", GLEISSOLO: "#2e86c1" };
  const SOLO_TXT = { LATOSSOLO: "Latossolo: profundo, bom para lavoura", NEOSSOLO: "Neossolo: raso ou arenoso", CAMBISSOLO: "Cambissolo: pouco desenvolvido", GLEISSOLO: "Gleissolo: encharcado (veredas)" };
  const PAL = ["#8c510a", "#d8b365", "#5ab4ac", "#01665e", "#b2abd2", "#5e3c99", "#e08214", "#80cdc1", "#f6e8c3"], geoCor = {};

  function extras() {
    const x = $("#extras");
    if (modo === "fogo") x.innerHTML = `<label><input type="checkbox" id="cFreq"> Somar todos os anos (frequência)</label>`;
    else if (modo === "relevo") x.innerHTML = `<label><input type="checkbox" id="cSolos"> Solos (IBGE)</label><label><input type="checkbox" id="cGeo"> Geologia (IBGE)</label>`;
    else if (modo === "chuva") x.innerHTML = `<label><input type="checkbox" id="cEst" checked> Estações de chuva</label>`;
    else x.innerHTML = "";
    $("#cFreq")?.addEventListener("change", e => { if (e.target.checked) { map.removeLayer(ov.fogo); ov.fogoFreq.addTo(map); } else { map.removeLayer(ov.fogoFreq); ov.fogo.addTo(map); } legenda(); });
    $("#cSolos")?.addEventListener("change", async e => { if (!solos) solos = L.geoJSON(await get("data/pedologia.geojson"), { style: f => ({ color: "#555", weight: .6, fillColor: SOLO[f.properties.ordem] || "#aaa", fillOpacity: .55 }), onEachFeature: (f, l) => l.bindPopup(`<b>${SOLO_TXT[f.properties.ordem] || f.properties.ordem}</b><br><small>${f.properties.legenda || ""}</small>`) }); e.target.checked ? solos.addTo(map) : map.removeLayer(solos); legenda(); });
    $("#cGeo")?.addEventListener("change", async e => { if (!geo) geo = L.geoJSON(await get("data/geologia.geojson"), { style: f => { const u = f.properties.nm_unidade; if (!geoCor[u]) geoCor[u] = PAL[Object.keys(geoCor).length % PAL.length]; return { color: "#555", weight: .6, fillColor: geoCor[u], fillOpacity: .55 }; }, onEachFeature: (f, l) => l.bindPopup(`<b>${f.properties.nm_unidade}</b><br><small>${f.properties.nm_tempo_g || ""}</small>`) }); e.target.checked ? geo.addTo(map) : map.removeLayer(geo); legenda(); });
    $("#cEst")?.addEventListener("change", e => estacoes && (e.target.checked ? estacoes.addTo(map) : map.removeLayer(estacoes)));
  }

  function ativar(m) {
    modo = m; map.closePopup();
    document.querySelectorAll(".abas button").forEach(b => b.classList.toggle("ativa", b.dataset.modo === m));
    [ov.uso, ov.fogo, ov.fogoFreq, ov.relevo, grade, estacoes, solos, geo].forEach(l => l && map.removeLayer(l));
    extras();
    $("#anoCtrl").style.display = m === "relevo" ? "none" : "flex";
    $("#media").hidden = m !== "chuva"; if (m !== "chuva") { chuvaMedia = false; $("#media").classList.remove("on"); }
    if (m === "uso" || m === "protecao") ov.uso.addTo(map);
    if (m === "fogo") { ov.fogo.addTo(map); pre("fogo"); }
    if (m === "relevo") ov.relevo.addTo(map);
    if (m === "chuva") { grade && grade.addTo(map); estacoes && estacoes.addTo(map); }
    if (ucs) { ucs.setStyle(f => ({ fillOpacity: m === "protecao" ? .12 : 0 })); if ($("#cUcs").checked) ucs.addTo(map).bringToFront(); }
    mun && mun.bringToFront();
    $("#modoTit").textContent = MODOS[m][0]; $("#modoTxt").textContent = MODOS[m][1];
    $("#clique").innerHTML = ic("clique") + " " + { uso: "Clique no mapa para ver o que havia em cada ponto no ano escolhido.", fogo: "Clique para saber se o ponto queimou e quantas vezes.", chuva: "Clique num quadrado para ver a chuva dele ano a ano, ou na estação vermelha.", relevo: "Ligue solos ou geologia ao lado e clique nas manchas.", protecao: "Clique numa área protegida para ver os números dela." }[m];
    ({ uso: grafUso, fogo: grafFogo, chuva: grafEstacao, relevo: grafRelevo, protecao: grafProtecao })[m]();
    setAno(ano, true); legenda();
  }
  function setAno(a, sem) {
    ano = +a; $("#anoTxt").textContent = ano; $("#ano").value = ano;
    if (chuvaMedia && !sem) { chuvaMedia = false; $("#media").classList.remove("on"); }
    ov.uso.setUrl(`img/uso/${ano}.png`); ov.fogo.setUrl(`img/fogo/${ano}.png`);
    if (grade && modo === "chuva") grade.setStyle(estiloGrade);
    $("#anoResumo").innerHTML = modo === "chuva" ? resumoChuva() : modo === "fogo" ? resumoFogo() : modo === "relevo" ? "Em 2025, 97,5% da lavoura do município estava no topo plano da chapada (era 85,2% em 1985)." : resumoAno();
    if (!sem) { const o = gm.getOption(); if (modo === "fogo") grafFogo(); else if (o && o.series && o.series[0] && o.series[0].markLine) { gm.setOption({ series: [{ markLine: marca() }] }); } }
    if (modo === "uso" || modo === "fogo") legenda();
    if (window._pizza) window._pizza(ano);
  }
  document.querySelectorAll(".abas button").forEach(b => b.addEventListener("click", () => ativar(b.dataset.modo)));
  $("#ano").addEventListener("input", e => setAno(e.target.value));
  $("#media").addEventListener("click", () => { chuvaMedia = !chuvaMedia; $("#media").classList.toggle("on", chuvaMedia); grade && grade.setStyle(estiloGrade); $("#anoResumo").innerHTML = resumoChuva(); });
  let timer = null;
  $("#play").addEventListener("click", () => {
    if (timer) { clearInterval(timer); timer = null; $("#play").innerHTML = ic("play"); return; }
    let a = ano >= 2025 ? 1984 : ano; $("#play").innerHTML = ic("pausa");
    timer = setInterval(() => { a++; setAno(a); if (a >= 2025) { clearInterval(timer); timer = null; $("#play").innerHTML = ic("play"); } }, 500);
  });
  $("#play").innerHTML = ic("play");
  ativar("uso");
  window._atlas = { ativar, setAno };
}
