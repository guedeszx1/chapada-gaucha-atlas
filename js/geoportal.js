// Geoportal: catálogo de camadas, linha do tempo, consulta por clique e painel de informações.
function geoportal(D, B, T) {
  const bounds = B.bounds, [[S, W], [N, E]] = bounds, GW = 2762, GH = 3363;
  const map = L.map("map", { zoomControl: false, preferCanvas: true }).fitBounds(bounds, { padding: [20, 20] });
  L.control.zoom({ position: "topleft" }).addTo(map);
  const bases = {
    "Mapa claro": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa: Esri, HERE, Garmin, © OpenStreetMap" }),
    "Ruas (OpenStreetMap)": L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }),
    "Satélite": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, attribution: "Imagem: Esri, Maxar" }),
    "Topográfico": L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "© OpenTopoMap" }),
  };
  bases["Mapa claro"].addTo(map);
  L.control.layers(bases, null, { position: "topright" }).addTo(map);
  L.control.scale({ imperial: false, position: "bottomright" }).addTo(map);
  const Vista = L.Control.extend({ options: { position: "topleft" }, onAdd() { const b = L.DomUtil.create("a", "leaflet-bar gp-vista"); b.href = "#"; b.title = "Ver o município inteiro"; b.innerHTML = ic("pino"); b.style.cssText = "display:grid;place-items:center;width:34px;height:34px;background:#fff;color:#1f2a24"; L.DomEvent.on(b, "click", e => { L.DomEvent.preventDefault(e); map.fitBounds(bounds, { padding: [20, 20] }); }); return b; } });
  new Vista().addTo(map);
  const st = document.createElement("style"); st.textContent = ".leaflet-image-layer{image-rendering:pixelated}"; document.head.appendChild(st);
  [["relevo", 250], ["uso", 300], ["chuva", 350], ["fogof", 400], ["fogoa", 410], ["poli", 450], ["lim", 500], ["pts", 620]].forEach(([p, z]) => { map.createPane(p).style.zIndex = z; });

  let ano = 2025, chuvaMedia = false, foco = "uso";
  const get = u => fetch(u).then(r => r.json());
  const geo = {};   // geojson carregados (para consulta)

  // ---------- leitura de pixel das imagens (consulta)
  const cv = {};
  function pixel(url, ll) {
    return new Promise(res => {
      const x = Math.floor((ll.lng - W) / (E - W) * GW), y = Math.floor((N - ll.lat) / (N - S) * GH);
      if (x < 0 || y < 0 || x >= GW || y >= GH) return res(null);
      const done = c => { const p = c.getImageData(x, y, 1, 1).data; res(p[3] < 10 ? null : "#" + [p[0], p[1], p[2]].map(v => v.toString(16).padStart(2, "0")).join("")); };
      if (cv[url]) return done(cv[url]);
      const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = GW; c.height = GH; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); const ks = Object.keys(cv); if (ks.length > 2) delete cv[ks[0]]; cv[url] = g; done(g); }; im.src = url;
    });
  }
  const perto = (hex, lista) => { if (!hex) return null; const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const a = h(hex); let m = null, d = 1e9; lista.forEach(([c, t]) => { const b = h(c.toLowerCase()); const e = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (e < d) { d = e; m = [c, t]; } }); return d < 900 ? m : null; };
  const dentroAnel = (pt, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c; } return c; };
  const dentro = (pt, g) => { if (!g) return false; const P = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []; return P.some(pol => dentroAnel(pt, pol[0]) && !pol.slice(1).some(h => dentroAnel(pt, h))); };
  const acha = (fc, ll) => fc && fc.features.find(f => dentro([ll.lng, ll.lat], f.geometry));

  // ---------- estilos e textos auxiliares
  const RS = [[600, [255, 241, 196]], [900, [199, 233, 180]], [1100, [127, 205, 187]], [1300, [65, 182, 196]], [1500, [34, 94, 168]], [1800, [8, 29, 88]]];
  const rampa = v => { if (v <= RS[0][0]) return `rgb(${RS[0][1]})`; for (let i = 1; i < RS.length; i++) if (v <= RS[i][0]) { const [a, ca] = RS[i - 1], [b, cb] = RS[i], t = (v - a) / (b - a); return `rgb(${ca.map((c, k) => Math.round(c + t * (cb[k] - c))).join(",")})`; } return `rgb(${RS[RS.length - 1][1]})`; };
  const SOLO = { LATOSSOLO: "#c0392b", NEOSSOLO: "#f4d03f", CAMBISSOLO: "#d68910", GLEISSOLO: "#2e86c1" };
  const SOLO_TXT = { LATOSSOLO: "Latossolo: profundo, bom para lavoura", NEOSSOLO: "Neossolo: raso ou arenoso", CAMBISSOLO: "Cambissolo: pouco desenvolvido", GLEISSOLO: "Gleissolo: encharcado (veredas)" };
  const PAL = ["#8c510a", "#d8b365", "#5ab4ac", "#01665e", "#b2abd2", "#5e3c99", "#e08214", "#80cdc1", "#f6e8c3"], geoCor = {};
  const corGeo = u => geoCor[u] || (geoCor[u] = PAL[Object.keys(geoCor).length % PAL.length]);
  let legFogo = null, legRel = null, est = null;
  get("img/mapas/fogo_frequencia_legenda.json").then(j => { legFogo = j; legenda(); });
  get("img/mapas/relevo_legenda.json").then(j => { legRel = j; legenda(); });
  const sw = c => `<i class="sw" style="background:${c}"></i>`;

  // ---------- catálogo de camadas
  const C = [
    { g: "Uso e cobertura da terra", gi: "arvore", id: "uso", nome: "Uso e cobertura (anual)", tempo: 1, on: 1, op: .85, fonte: "MapBiomas Coleção 11, 30 m",
      desc: "O que cobria cada pedaço do município em cada ano, de 1985 a 2025: mata, cerrado, campo, vereda, pasto, soja e outras lavouras. Use a linha do tempo para ver o Cerrado virar lavoura e pasto.",
      make: () => L.imageOverlay(`img/uso/${ano}.png`, bounds, { pane: "uso" }), ano: l => l.setUrl(`img/uso/${ano}.png`),
      leg: () => LEG_MAPA.map(([c, t]) => `<div>${sw(c)}${t}</div>`).join(""),
      q: async ll => { const r = perto(await pixel(`img/uso/${ano}.png`, ll), LEG_MAPA); return r && [`Cobertura em ${ano}`, sw(r[0]) + r[1]]; }, graf: grafUso },
    { g: "Fogo", gi: "fogo", id: "fogoano", nome: "Área queimada no ano", tempo: 1, op: 1, fonte: "MapBiomas Fogo, 30 m",
      desc: "Em laranja, tudo o que queimou no ano escolhido na linha do tempo. Setembro e outubro, no fim da seca, concentram quase todo o fogo.",
      make: () => L.imageOverlay(`img/fogo/${ano}.png`, bounds, { pane: "fogoa" }), ano: l => l.setUrl(`img/fogo/${ano}.png`),
      leg: () => `<div>${sw("#e8470f")}Queimou em ${ano}</div>`,
      q: async ll => [`Fogo em ${ano}`, (await pixel(`img/fogo/${ano}.png`, ll)) ? "Queimou" : "Não queimou"], graf: grafFogo },
    { g: "Fogo", id: "fogofreq", nome: "Frequência de fogo (1985–2025)", op: .85, fonte: "MapBiomas Fogo, 30 m",
      desc: "Quantos anos cada ponto queimou entre 1985 e 2025. Quanto mais escuro, mais vezes o fogo voltou ao mesmo lugar.",
      make: () => L.imageOverlay("img/mapas/fogo_frequencia.png", bounds, { pane: "fogof" }),
      leg: () => legFogo ? legFogo.classes.map(c => `<div>${sw(c.cor)}${c.classe} ${c.classe === "1" ? "ano" : "anos"}</div>`).join("") : "",
      q: async ll => { const r = legFogo && perto(await pixel("img/mapas/fogo_frequencia.png", ll), legFogo.classes.map(c => [c.cor, c.classe])); return ["Anos com fogo (1985–2025)", r ? r[1] : "nenhum"]; }, graf: grafFogo },
    { g: "Clima", gi: "chuva", id: "chuva", nome: "Chuva acumulada (anual)", tempo: 1, op: .8, fonte: "CHIRPS v3.0, ~5 km",
      desc: "Chuva total do ano em cada quadrado de ~5 km, estimada por satélite. O botão “Média 1991–2020” mostra o ano típico. Clique num quadrado para ver a chuva dele ano a ano.",
      make: async () => { geo.chuva = await get("data/chuva_grade.geojson"); return L.geoJSON(geo.chuva, { pane: "chuva", style: estiloChuva, onEachFeature: (f, l) => { l.on("mouseover", () => l.setStyle({ weight: 2, color: "#1f2a24" })); l.on("mouseout", () => l.setStyle(estiloChuva(f))); } }); },
      ano: l => l.setStyle(estiloChuva),
      leg: () => `<div style="height:12px;border-radius:4px;background:linear-gradient(90deg,${[600, 900, 1100, 1300, 1500, 1800].map(rampa).join(",")})"></div><div style="display:flex;justify-content:space-between;font-size:.78rem"><span>600</span><span>1.100</span><span>1.500</span><span>1.800 mm</span></div>`,
      q: async ll => { const f = acha(geo.chuva, ll); if (!f) return null; setTimeout(() => { foca("chuva"); grafCelula(f.properties); }, 0); return [chuvaMedia ? "Chuva, média 1991–2020" : `Chuva em ${ano}`, fmt(chuvaMedia ? f.properties.media : f.properties[ano]) + " mm"]; }, graf: grafEstacao },
    { g: "Clima", id: "estacoes", nome: "Estações de chuva (ANA)", on: 0, fonte: "ANA, inventário e HidroWeb",
      desc: "Pluviômetros que medem a chuva no chão. Em vermelho, a estação Gaúchos (código 1545004), com série desde 1995. Clique nela para comparar a chuva medida com a estimada por satélite.",
      make: async () => { const [L1, E1] = await Promise.all([get("data/estacoes_ana.json"), get("data/estacao.json")]); est = E1;
        return L.layerGroup(L1.map(s => { const prin = s.codigo === E1.codigo;
          return L.circleMarker([s.lat, s.lon], { pane: "pts", radius: prin ? 9 : 6, color: "#fff", weight: 2, fillColor: prin ? "#c0392b" : "#34495e", fillOpacity: 1 })
            .bindTooltip(`${prin ? ic("estrela") + " " : ""}Estação ${s.nome} (${s.operador})`, { direction: "top" })
            .on("click", e => { L.DomEvent.stopPropagation(e); foca("estacoes"); if (prin) grafEstacao(); consulta(e.latlng, [["Estação pluviométrica", s.nome], ["Código ANA", s.codigo], ["Responsável", s.operador], ["Em operação desde", s.inicio || "—"]]); }); })); },
      leg: () => `<div>${sw("#c0392b")}Estação Gaúchos (série no gráfico)</div><div>${sw("#34495e")}Outras estações</div>`, graf: grafEstacao },
    { g: "Terreno", gi: "montanha", id: "relevo", nome: "Relevo (altitude)", op: .85, fonte: "Copernicus DEM GLO-30",
      desc: "Altitude com sombreamento. As partes altas e planas (marrom-claro) são o topo da chapada, onde a lavoura se instalou. Os vales (verde) guardam as veredas.",
      make: () => L.imageOverlay("img/mapas/relevo.png", bounds, { pane: "relevo" }),
      leg: () => legRel ? `<div style="height:12px;border-radius:4px;background:linear-gradient(90deg,${legRel.cores.join(",")})"></div><div style="display:flex;justify-content:space-between;font-size:.78rem"><span>${fmt(legRel.min)} m</span><span>${fmt(legRel.max)} m</span></div>` : "", graf: grafRelevo },
    { g: "Terreno", id: "solos", nome: "Solos", op: .55, fonte: "IBGE BDiA, 1:250.000",
      desc: "Tipos de solo. O Latossolo, profundo e bem drenado, ocupa o topo da chapada e recebeu a soja. O Gleissolo é o solo encharcado das veredas.",
      make: async () => { geo.solos = await get("data/pedologia.geojson"); return L.geoJSON(geo.solos, { pane: "poli", style: f => ({ color: "#555", weight: .6, fillColor: SOLO[f.properties.ordem] || "#aaa", fillOpacity: 1 }) }); },
      leg: () => Object.entries(SOLO).map(([k, c]) => `<div>${sw(c)}${SOLO_TXT[k]}</div>`).join(""),
      q: async ll => { const f = acha(geo.solos, ll); return f && ["Solo", SOLO_TXT[f.properties.ordem] || f.properties.ordem]; }, graf: grafRelevo },
    { g: "Terreno", id: "geologia", nome: "Geologia", op: .55, fonte: "IBGE BDiA, 1:250.000",
      desc: "As rochas e os depósitos que estão por baixo do solo, com a idade geológica de cada unidade.",
      make: async () => { geo.geologia = await get("data/geologia.geojson"); return L.geoJSON(geo.geologia, { pane: "poli", style: f => ({ color: "#555", weight: .6, fillColor: corGeo(f.properties.nm_unidade), fillOpacity: 1 }) }); },
      leg: () => Object.entries(geoCor).map(([k, c]) => `<div>${sw(c)}${k}</div>`).join(""),
      q: async ll => { const f = acha(geo.geologia, ll); return f && ["Geologia", `${f.properties.nm_unidade}<br><small style="font-weight:400">${f.properties.nm_tempo_g || ""}</small>`]; }, graf: grafRelevo },
    { g: "Terreno", id: "rios", nome: "Rios e córregos", op: .9, fonte: "ANA, BHO 2017",
      desc: "A rede de rios e córregos do município.", make: async () => L.geoJSON(await get("data/drenagem.geojson"), { pane: "lim", style: { color: "#2e86c1", weight: 1.1 }, interactive: false }),
      leg: () => `<div><i class="sw" style="background:#2e86c1;height:3px;width:16px;border:0"></i>Rios e córregos</div>` },
    { g: "Limites", gi: "escudo", id: "ucs", nome: "Áreas protegidas", on: 1, fonte: "ICMBio, IEF-MG",
      desc: "Parques (proteção integral) e a Reserva de Desenvolvimento Sustentável Veredas do Acari. Clique numa delas para ver quanto de vegetação nativa ficou e quanto queima por ano.",
      make: async () => { geo.ucs = await get("data/ucs.geojson"); return L.geoJSON(geo.ucs, { pane: "lim", style: f => ({ color: /RDS/.test(f.properties.nome) ? "#c98a00" : "#0b7a75", weight: 2.5, fillOpacity: 0 }), interactive: false }); },
      leg: () => `<div><i class="sw" style="border:2px solid #0b7a75;background:none"></i>Parques (proteção integral)</div><div><i class="sw" style="border:2px solid #c98a00;background:none"></i>RDS (uso sustentável)</div>`,
      q: async ll => { const f = acha(geo.ucs, ll); return f ? ["Área protegida", f.properties.nome + ucNumeros(f.properties.nome)] : ["Área protegida", "Fora das áreas protegidas"]; }, graf: grafProtecao },
    { g: "Limites", id: "mun", nome: "Limite do município", on: 1, fonte: "IBGE, malha 2025",
      desc: "Chapada Gaúcha (MG), 3.255 km². Município criado em 1995.",
      make: async () => { geo.mun = await get("data/municipio.geojson"); return L.geoJSON(geo.mun, { pane: "lim", style: { color: "#1f2a24", weight: 2, fill: false, dashArray: "6 4" }, interactive: false }); },
      leg: () => `<div><i class="sw" style="border:2px dashed #1f2a24;background:none"></i>Chapada Gaúcha (MG)</div>` },
  ];
  const estiloChuva = f => { const c = C.find(x => x.id === "chuva"); return { color: "#fff", weight: .4, fillColor: rampa(chuvaMedia ? f.properties.media : f.properties[ano]), fillOpacity: c.op }; };
  function ucNumeros(nome) {
    const Sx = D.uso_por_zona[nome]; if (!Sx) return "";
    const nat = a => NATIVAS.reduce((s, c) => s + (Sx[c]?.[a] || 0), 0), fz = D.fogo_por_zona.find(r => r.zona === nome);
    return `<br><small style="font-weight:400">Vegetação nativa: ${fmt(nat(1985))} km² (1985) → ${fmt(nat(2025))} km² (2025)${fz ? ` · queima ${fmt(n(fz.media_anual_pct_2001_2022), 1)}% da área por ano` : ""}</small>`;
  }

  // monta o catálogo
  let html = "", g0 = "";
  C.forEach(c => {
    if (c.g !== g0) { if (g0) html += "</div>"; html += `<div class="grupo"><h3>${ic(c.gi || "camadas")}${c.g}</h3>`; g0 = c.g; }
    html += `<div class="camada" id="cam-${c.id}"><label class="camada-l"><input type="checkbox" data-id="${c.id}"${c.on ? " checked" : ""}><span class="nome">${c.nome}</span>${c.tempo ? '<span class="tag" title="Muda com a linha do tempo">anual</span>' : ""}<button class="inf" data-inf="${c.id}" title="Sobre esta camada">${ic("alerta").replace("alerta", "")}</button></label>
      ${c.op !== undefined ? `<div class="camada-o">Opacidade <input type="range" min="10" max="100" value="${Math.round(c.op * 100)}" data-op="${c.id}"></div>` : ""}</div>`;
  });
  $("#catalogo").innerHTML = html + "</div>";
  document.querySelectorAll(".camada .inf").forEach(b => b.innerHTML = ic("livro"));

  async function liga(c, on) {
    $(`#cam-${c.id}`).classList.toggle("on", on);
    if (on) { if (!c.layer) c.layer = await c.make(); c.ano && c.ano(c.layer); c.layer.addTo(map); setOp(c); foca(c.id); }
    else if (c.layer) map.removeLayer(c.layer);
    tempo(); legenda();
  }
  function setOp(c) { if (!c.layer) return; if (c.layer.setOpacity) c.layer.setOpacity(c.op); else if (c.id === "chuva") c.layer.setStyle(estiloChuva); else if (c.layer.setStyle && ["solos", "geologia"].includes(c.id)) c.layer.setStyle({ fillOpacity: c.op }); }
  const ativa = id => { const c = C.find(x => x.id === id); return c && c.layer && map.hasLayer(c.layer); };
  document.querySelectorAll("#catalogo input[type=checkbox]").forEach(i => i.addEventListener("change", e => liga(C.find(c => c.id === e.target.dataset.id), e.target.checked)));
  document.querySelectorAll("#catalogo input[type=range]").forEach(i => i.addEventListener("input", e => { const c = C.find(x => x.id === e.target.dataset.op); c.op = e.target.value / 100; setOp(c); }));
  document.querySelectorAll("#catalogo .inf").forEach(b => b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); foca(b.dataset.inf); abre("gpInfo"); }));

  // ---------- linha do tempo
  function tempo() {
    const t = C.filter(c => c.tempo && ativa(c.id));
    $("#gpTempo").style.opacity = t.length ? 1 : .55;
    $("#tempoRot").textContent = t.length ? t.map(c => c.nome.replace(" (anual)", "")).join(" · ") : "Ligue uma camada anual";
    $("#media").hidden = !ativa("chuva");
  }
  function setAno(a) {
    ano = +a; $("#anoTxt").textContent = ano; $("#ano").value = ano;
    if (chuvaMedia) { chuvaMedia = false; $("#media").classList.remove("on"); }
    C.forEach(c => c.ano && c.layer && c.ano(c.layer));
    resumo(); marcaAno(); if (ativa("fogoano")) legenda();
  }
  $("#ano").addEventListener("input", e => setAno(e.target.value));
  $("#media").addEventListener("click", () => { chuvaMedia = !chuvaMedia; $("#media").classList.toggle("on", chuvaMedia); const c = C.find(x => x.id === "chuva"); c.layer && c.layer.setStyle(estiloChuva); resumo(); });
  let timer = null; $("#play").innerHTML = ic("play");
  $("#play").addEventListener("click", () => {
    if (timer) { clearInterval(timer); timer = null; $("#play").innerHTML = ic("play"); return; }
    let a = ano >= 2025 ? 1984 : ano; $("#play").innerHTML = ic("pausa");
    ["uso", "fogo"].forEach(d => ANOS.forEach(x => { const i = new Image(); i.src = `img/${d}/${x}.png`; }));
    timer = setInterval(() => { a++; setAno(a); if (a >= 2025) { clearInterval(timer); timer = null; $("#play").innerHTML = ic("play"); } }, 550);
  });

  // ---------- legenda
  function legenda() {
    const on = C.filter(c => ativa(c.id) && c.leg);
    $("#legenda").innerHTML = on.length ? on.map(c => `<div class="leg-bloco"><b>${c.nome}${c.tempo ? ` · ${c.id === "chuva" && chuvaMedia ? "média" : ano}` : ""}</b>${c.leg()}<small style="color:#8a918c">Fonte: ${c.fonte}</small></div>`).join("") : '<p class="vazio">Nenhuma camada ligada.</p>';
  }
  document.querySelectorAll(".gp-tabs button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".gp-tabs button").forEach(x => x.classList.toggle("ativa", x === b));
    document.querySelectorAll(".gp-tab").forEach(t => t.hidden = t.id !== "tab-" + b.dataset.tab);
  }));

  // ---------- consulta por clique
  const marcador = L.circleMarker([0, 0], { pane: "pts", radius: 7, color: "#1f2a24", weight: 2, fillColor: "#fff", fillOpacity: 1 });
  function consulta(ll, linhas) {
    marcador.setLatLng(ll).addTo(map);
    $("#consulta").hidden = false;
    $("#consulta").innerHTML = `<h4>${ic("clique")}Ponto consultado <small style="font-weight:400;color:#5b6660">${ll.lat.toFixed(4)}, ${ll.lng.toFixed(4)}</small></h4><dl>${linhas.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
    abre("gpInfo");
  }
  map.on("click", async e => {
    const ll = e.latlng, out = [];
    for (const c of C) if (c.q && ativa(c.id)) { const r = await c.q(ll); if (r) out.push(r); }
    if (geo.mun && !acha(geo.mun, ll)) out.unshift(["Município", "Fora de Chapada Gaúcha"]);
    consulta(ll, out.length ? out : [["Camadas", "Ligue uma camada para consultar este ponto"]]);
  });
  map.on("mousemove", e => { $("#coord").textContent = `Lat ${e.latlng.lat.toFixed(4)} · Lon ${e.latlng.lng.toFixed(4)} · zoom ${map.getZoom()}`; });

  // ---------- painel de informações + gráficos
  const gm = echarts.init($("#graMapa")); charts.push(gm);
  gm.on("click", p => { const a = +p.name; if (a >= 1985 && a <= 2025) setAno(a); });
  const base = { textStyle: FONTE, grid: { left: 46, right: 12, top: 62, bottom: 30 }, animationDuration: 400 };
  const tit = (t, s) => ({ text: t, subtext: s, left: 0, textStyle: { fontSize: 13, fontWeight: 600 }, subtextStyle: { fontSize: 11 }, itemGap: 6 });
  const marca = () => ({ symbol: "none", label: { show: false }, lineStyle: { color: "#1f2a24", width: 1.5 }, data: [{ xAxis: String(ano) }] });
  let grafAtual = null;
  function marcaAno() { if (grafAtual === grafFogo) return grafFogo(); const o = gm.getOption(); if (o?.series?.[0]?.markLine && grafAtual !== grafCelula) gm.setOption({ series: [{ markLine: marca() }] }); }
  function foca(id) {
    const c = C.find(x => x.id === id); if (!c) return; foco = id;
    $("#infoTit").textContent = c.nome.replace(" (anual)", "");
    $("#infoTxt").textContent = c.desc;
    $("#infoExtra").innerHTML = `<p class="fonte-cam">${ic("dados")} Fonte: ${c.fonte}</p>`;
    (c.graf || grafUso)(); resumo();
  }
  function resumo() {
    const U = D.uso_anual, i = U.anos.indexOf(ano);
    if (["chuva", "estacoes"].includes(foco) && est) { const v = est.anual[ano], m = D.clima_anual.find(r => +r.ano === ano);
      $("#anoResumo").innerHTML = chuvaMedia ? "Média de 1991 a 2020: cerca de 1.230 mm por ano no município." : `<b>${ano}</b> · estação Gaúchos: ${v != null ? "<b>" + fmt(v) + " mm</b>" : "sem ano completo"}${m ? ` · município: ${fmt(n(m["chuva_total_mm (CHIRPS)"]))} mm (${n(m.anom_chuva_pct) > 0 ? "+" : ""}${fmt(n(m.anom_chuva_pct))}% da média)` : ""}`; return; }
    if (["fogoano", "fogofreq"].includes(foco)) { const z = D.fogo_30m_por_zona; $("#anoResumo").innerHTML = `<b>Em ${ano}</b> queimou ${fmt(z["Município"][ano], 1)}% do município, ${fmt(z["Z1_PI"][ano], 1)}% dos parques e ${fmt(z["Z4_SP"][ano], 1)}% das terras sem proteção.`; return; }
    if (["relevo", "solos", "geologia", "rios"].includes(foco)) { $("#anoResumo").innerHTML = "Em 2025, 97,5% da lavoura do município estava no topo plano da chapada (era 85,2% em 1985)."; return; }
    const nat = NATIVAS.reduce((s, c) => s + U.classes[c][i], 0), agr = ["Pastagem", "Agricultura (inclui soja)", "Mosaico de usos"].reduce((s, c) => s + U.classes[c][i], 0);
    $("#anoResumo").innerHTML = `<b>Em ${ano}</b>: ${ic("arvore")} ${fmt(nat)} km² de vegetação nativa (${fmt(100 * nat / 3255.19, 1)}%) · ${ic("broto")} ${fmt(agr)} km² de lavoura e pasto · ${ic("grao")} ${fmt(U.soja[i])} km² de soja`;
  }
  function grafUso() {
    grafAtual = grafUso; const U = D.uso_anual, nat = U.anos.map((_, i) => NATIVAS.reduce((s, c) => s + U.classes[c][i], 0)), agr = U.anos.map((_, i) => ["Pastagem", "Agricultura (inclui soja)", "Mosaico de usos"].reduce((s, c) => s + U.classes[c][i], 0));
    gm.setOption(Object.assign({}, base, { title: tit("Vegetação nativa × lavoura e pasto", "km² · clique num ano para ir até ele"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v) + " km²" }, legend: { bottom: 0, itemWidth: 12, textStyle: { fontSize: 11 } }, grid: { left: 46, right: 12, top: 62, bottom: 44 },
      xAxis: { type: "category", data: U.anos.map(String) }, yAxis: { type: "value", axisLabel: { formatter: v => fmt(v) } },
      series: [{ name: "Vegetação nativa", type: "line", data: nat, color: "#1f8d49", symbol: "none", lineStyle: { width: 3 }, markLine: marca() }, { name: "Lavoura e pasto", type: "line", data: agr, color: "#d35400", symbol: "none", lineStyle: { width: 3 } }, { name: "Soja", type: "line", data: U.soja, color: "#8e44ad", symbol: "none", lineStyle: { width: 2, type: "dashed" } }] }), true);
  }
  function grafFogo() {
    grafAtual = grafFogo; const Z = D.fogo_30m_por_zona["Município"];
    gm.setOption(Object.assign({}, base, { title: tit("Parte do município que queimou", "% por ano · clique numa barra"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" },
      xAxis: { type: "category", data: ANOS.map(String) }, yAxis: { type: "value", axisLabel: { formatter: v => v + "%" } },
      series: [{ type: "bar", data: ANOS.map(a => ({ value: Z[a], itemStyle: { color: a === ano ? "#7f0000" : "#f0a46b" } })) }] }), true);
  }
  async function grafEstacao() {
    grafAtual = grafEstacao; if (!est) est = await get("data/estacao.json");
    const anosE = ANOS.filter(a => a >= est.inicio);
    gm.setOption(Object.assign({}, base, { title: tit(`Chuva por ano na estação ${est.nome}`, "medida no pluviômetro (ANA) × satélite (CHIRPS)"), tooltip: { trigger: "axis", valueFormatter: v => v == null ? "sem ano completo" : fmt(v) + " mm" },
      legend: { bottom: 0, itemWidth: 12, textStyle: { fontSize: 11 } }, grid: { left: 46, right: 12, top: 62, bottom: 44 },
      xAxis: { type: "category", data: anosE.map(String) }, yAxis: { type: "value", name: "mm" },
      series: [{ name: "Medida na estação", type: "bar", color: "#2166ac", data: anosE.map(a => est.anual[a] ?? null), markLine: marca() }, { name: "Satélite no mesmo ponto", type: "line", color: "#e67e22", symbolSize: 5, data: anosE.map(a => est.chirps_no_ponto[a]) }] }), true);
    resumo();
  }
  function grafCelula(p) {
    grafAtual = grafCelula; foco = "chuva"; $("#infoTit").textContent = "Chuva neste quadrado";
    gm.setOption(Object.assign({}, base, { title: tit("Chuva por ano neste quadrado (~5 km)", `satélite CHIRPS · média 1991–2020: ${fmt(p.media)} mm`), tooltip: { trigger: "axis", valueFormatter: v => fmt(v) + " mm" },
      xAxis: { type: "category", data: ANOS.map(String) }, yAxis: { type: "value", name: "mm" },
      series: [{ type: "bar", data: ANOS.map(a => ({ value: p[a], itemStyle: { color: rampa(p[a]) } })), markLine: { symbol: "none", label: { formatter: "média" }, lineStyle: { color: "#1f2a24", type: "dashed" }, data: [{ yAxis: p.media }] } }] }), true);
  }
  function grafRelevo() {
    grafAtual = grafRelevo; const R = D.lavoura_terreno.filter(r => r.corte === "posição"), anos = [...new Set(R.map(r => r.ano))], fx = [...new Set(R.map(r => r.faixa))];
    gm.setOption(Object.assign({}, base, { title: tit("Onde fica a lavoura", "% de toda a lavoura do município"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0, textStyle: { fontSize: 11 } }, grid: { left: 40, right: 10, top: 62, bottom: 50 },
      xAxis: { type: "category", data: anos }, yAxis: { type: "value", max: 100, axisLabel: { formatter: v => v + "%" } },
      series: fx.map((f, i) => ({ name: f, type: "bar", stack: "t", color: ["#b08850", "#f2c14e", "#2b8a3e"][i], data: anos.map(a => n(R.find(r => r.ano === a && r.faixa === f).pct_da_agricultura_municipal)) })) }), true);
  }
  function grafProtecao() {
    grafAtual = grafProtecao; const pal = { Z1_PI: "#0b7a75", Z2_US: "#c98a00", Z3_APP: "#519799", Z4_SP: "#7f0000" };
    gm.setOption(Object.assign({}, base, { title: tit("Vegetação nativa que sobrou", "% de cada área · clique num ano"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0, textStyle: { fontSize: 10 }, itemWidth: 10 }, grid: { left: 40, right: 10, top: 62, bottom: 58 },
      xAxis: { type: "category", data: ANOS.map(String) }, yAxis: { type: "value", min: 50, max: 100, axisLabel: { formatter: v => v + "%" } },
      series: Object.keys(pal).map((z, k) => { const Sx = D.uso_por_zona[z], tot = a => Object.values(Sx).reduce((s, c) => s + (c[a] || 0), 0);
        return { name: zn(z), type: "line", symbol: "none", lineStyle: { width: 2.5 }, color: pal[z], data: ANOS.map(a => +(100 * NATIVAS.reduce((s, c) => s + (Sx[c]?.[a] || 0), 0) / tot(a)).toFixed(1)), markLine: k === 0 ? marca() : undefined }; }) }), true);
  }

  // ---------- painéis no celular
  const abre = id => { if (innerWidth <= 860) $("#" + id).classList.add("aberto"); };
  document.querySelectorAll("[data-abre]").forEach(b => b.addEventListener("click", () => $("#" + b.dataset.abre).classList.add("aberto")));
  document.querySelectorAll("[data-fecha]").forEach(b => b.addEventListener("click", () => $("#" + b.dataset.fecha).classList.remove("aberto")));

  // início
  (async () => { for (const c of C) if (c.on) await liga(c, true); foca("uso"); setAno(2025); })();
  $("#infoTxt").textContent = T.pergunta;
}
