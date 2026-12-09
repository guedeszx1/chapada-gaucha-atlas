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
      q: async ll => { const r = perto(await pixel(`img/uso/${ano}.png`, ll), LEG_MAPA); return r && [`Cobertura em ${ano}`, sw(r[0]) + r[1]]; } },
    { g: "Fogo", gi: "fogo", id: "fogoano", nome: "Área queimada no ano", tempo: 1, op: 1, fonte: "MapBiomas Fogo, 30 m",
      desc: "Em laranja, tudo o que queimou no ano escolhido na linha do tempo. Setembro e outubro, no fim da seca, concentram quase todo o fogo.",
      make: () => L.imageOverlay(`img/fogo/${ano}.png`, bounds, { pane: "fogoa" }), ano: l => l.setUrl(`img/fogo/${ano}.png`),
      leg: () => `<div>${sw("#e8470f")}Queimou em ${ano}</div>`,
      q: async ll => [`Fogo em ${ano}`, (await pixel(`img/fogo/${ano}.png`, ll)) ? "Queimou" : "Não queimou"] },
    { g: "Fogo", id: "fogofreq", nome: "Frequência de fogo (1985–2025)", op: .85, fonte: "MapBiomas Fogo, 30 m",
      desc: "Quantos anos cada ponto queimou entre 1985 e 2025. Quanto mais escuro, mais vezes o fogo voltou ao mesmo lugar.",
      make: () => L.imageOverlay("img/mapas/fogo_frequencia.png", bounds, { pane: "fogof" }),
      leg: () => legFogo ? legFogo.classes.map(c => `<div>${sw(c.cor)}${c.classe} ${c.classe === "1" ? "ano" : "anos"}</div>`).join("") : "",
      q: async ll => { const r = legFogo && perto(await pixel("img/mapas/fogo_frequencia.png", ll), legFogo.classes.map(c => [c.cor, c.classe])); return ["Anos com fogo (1985–2025)", r ? r[1] : "nenhum"]; } },
    { g: "Clima", gi: "chuva", id: "chuva", nome: "Chuva acumulada (anual)", tempo: 1, op: .8, fonte: "CHIRPS v3.0, ~5 km",
      desc: "Chuva total do ano em cada quadrado de ~5 km, estimada por satélite. O botão “Média 1991–2020” mostra o ano típico. Clique num quadrado para ver a chuva dele ano a ano.",
      make: async () => { geo.chuva = await get("data/chuva_grade.geojson"); return L.geoJSON(geo.chuva, { pane: "chuva", style: estiloChuva, onEachFeature: (f, l) => { l.on("mouseover", () => l.setStyle({ weight: 2, color: "#1f2a24" })); l.on("mouseout", () => l.setStyle(estiloChuva(f))); } }); },
      ano: l => l.setStyle(estiloChuva),
      leg: () => `<div style="height:12px;border-radius:4px;background:linear-gradient(90deg,${[600, 900, 1100, 1300, 1500, 1800].map(rampa).join(",")})"></div><div style="display:flex;justify-content:space-between;font-size:.78rem"><span>600</span><span>1.100</span><span>1.500</span><span>1.800 mm</span></div>`,
      q: async ll => { const f = acha(geo.chuva, ll); if (!f) return null; setTimeout(() => grafCelula(f.properties), 0); return [chuvaMedia ? "Chuva, média 1991–2020" : `Chuva em ${ano}`, fmt(chuvaMedia ? f.properties.media : f.properties[ano]) + " mm"]; } },
    { g: "Clima", id: "estacoes", nome: "Estações de chuva (ANA)", on: 0, fonte: "ANA, inventário e HidroWeb",
      desc: "Pluviômetros que medem a chuva no chão. Em vermelho, a estação Gaúchos (código 1545004), com série desde 1995. Clique nela para comparar a chuva medida com a estimada por satélite.",
      make: async () => { const [L1, E1] = await Promise.all([get("data/estacoes_ana.json"), get("data/estacao.json")]); est = E1;
        return L.layerGroup(L1.map(s => { const prin = s.codigo === E1.codigo;
          return L.circleMarker([s.lat, s.lon], { pane: "pts", radius: prin ? 9 : 6, color: "#fff", weight: 2, fillColor: prin ? "#c0392b" : "#34495e", fillOpacity: 1 })
            .bindTooltip(`${prin ? ic("estrela") + " " : ""}Estação ${s.nome} (${s.operador})`, { direction: "top" })
            .on("click", e => { L.DomEvent.stopPropagation(e); foca("estacoes"); if (prin && cards.chuva) { cards.chuva.f.vis = "estacao"; cards.chuva.el.querySelectorAll("[data-f=vis] button").forEach(x => x.classList.toggle("on", x.dataset.v === "estacao")); grafEstacao(cards.chuva); } consulta(e.latlng, [["Estação pluviométrica", s.nome], ["Código ANA", s.codigo], ["Responsável", s.operador], ["Em operação desde", s.inicio || "—"]]); }); })); },
      leg: () => `<div>${sw("#c0392b")}Estação Gaúchos (série no gráfico)</div><div>${sw("#34495e")}Outras estações</div>` },
    { g: "Terreno", gi: "montanha", id: "relevo", nome: "Relevo (altitude)", op: .85, fonte: "Copernicus DEM GLO-30",
      desc: "Altitude com sombreamento. As partes altas e planas (marrom-claro) são o topo da chapada, onde a lavoura se instalou. Os vales (verde) guardam as veredas.",
      make: () => L.imageOverlay("img/mapas/relevo.png", bounds, { pane: "relevo" }),
      leg: () => legRel ? `<div style="height:12px;border-radius:4px;background:linear-gradient(90deg,${legRel.cores.join(",")})"></div><div style="display:flex;justify-content:space-between;font-size:.78rem"><span>${fmt(legRel.min)} m</span><span>${fmt(legRel.max)} m</span></div>` : "" },
    { g: "Terreno", id: "solos", nome: "Solos", op: .55, fonte: "IBGE BDiA, 1:250.000",
      desc: "Tipos de solo. O Latossolo, profundo e bem drenado, ocupa o topo da chapada e recebeu a soja. O Gleissolo é o solo encharcado das veredas.",
      make: async () => { geo.solos = await get("data/pedologia.geojson"); return L.geoJSON(geo.solos, { pane: "poli", style: f => ({ color: "#555", weight: .6, fillColor: SOLO[f.properties.ordem] || "#aaa", fillOpacity: 1 }) }); },
      leg: () => Object.entries(SOLO).map(([k, c]) => `<div>${sw(c)}${SOLO_TXT[k]}</div>`).join(""),
      q: async ll => { const f = acha(geo.solos, ll); return f && ["Solo", SOLO_TXT[f.properties.ordem] || f.properties.ordem]; } },
    { g: "Terreno", id: "geologia", nome: "Geologia", op: .55, fonte: "IBGE BDiA, 1:250.000",
      desc: "As rochas e os depósitos que estão por baixo do solo, com a idade geológica de cada unidade.",
      make: async () => { geo.geologia = await get("data/geologia.geojson"); return L.geoJSON(geo.geologia, { pane: "poli", style: f => ({ color: "#555", weight: .6, fillColor: corGeo(f.properties.nm_unidade), fillOpacity: 1 }) }); },
      leg: () => Object.entries(geoCor).map(([k, c]) => `<div>${sw(c)}${k}</div>`).join(""),
      q: async ll => { const f = acha(geo.geologia, ll); return f && ["Geologia", `${f.properties.nm_unidade}<br><small style="font-weight:400">${f.properties.nm_tempo_g || ""}</small>`]; } },
    { g: "Terreno", id: "rios", nome: "Rios e córregos", op: .9, fonte: "ANA, BHO 2017",
      desc: "A rede de rios e córregos do município.", make: async () => L.geoJSON(await get("data/drenagem.geojson"), { pane: "lim", style: { color: "#2e86c1", weight: 1.1 }, interactive: false }),
      leg: () => `<div><i class="sw" style="background:#2e86c1;height:3px;width:16px;border:0"></i>Rios e córregos</div>` },
    { g: "Limites", gi: "escudo", id: "ucs", nome: "Áreas protegidas", on: 1, fonte: "ICMBio, IEF-MG",
      desc: "Parques (proteção integral) e a Reserva de Desenvolvimento Sustentável Veredas do Acari. Clique numa delas para ver quanto de vegetação nativa ficou e quanto queima por ano.",
      make: async () => { geo.ucs = await get("data/ucs.geojson"); return L.geoJSON(geo.ucs, { pane: "lim", style: f => ({ color: /RDS/.test(f.properties.nome) ? "#c98a00" : "#0b7a75", weight: 2.5, fillOpacity: 0 }), interactive: false }); },
      leg: () => `<div><i class="sw" style="border:2px solid #0b7a75;background:none"></i>Parques (proteção integral)</div><div><i class="sw" style="border:2px solid #c98a00;background:none"></i>RDS (uso sustentável)</div>`,
      q: async ll => { const f = acha(geo.ucs, ll); return f ? ["Área protegida", f.properties.nome + ucNumeros(f.properties.nome)] : ["Área protegida", "Fora das áreas protegidas"]; } },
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
    if (on) { if (!c.layer) c.layer = await c.make(); c.ano && c.ano(c.layer); c.layer.addTo(map); setOp(c); }
    else if (c.layer) map.removeLayer(c.layer);
    tempo(); legenda(); atualizaCards(); if (on) foca(c.id);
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
  $("#media").addEventListener("click", () => { chuvaMedia = !chuvaMedia; $("#media").classList.toggle("on", chuvaMedia); const c = C.find(x => x.id === "chuva"); c.layer && c.layer.setStyle(estiloChuva); resumo(); legenda(); });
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
    $("#legenda").innerHTML = on.length ? on.map(c => `<div class="leg-bloco"><b>${c.nome}${c.tempo ? ` <span class="leg-ano">${c.id === "chuva" && chuvaMedia ? "média" : ano}</span>` : ""}</b><div class="leg-itens">${c.leg()}</div><small>Fonte: ${c.fonte}</small></div>`).join("") : '<p class="vazio">Ligue uma camada para ver a legenda.</p>';
  }
  $("#legMin").addEventListener("click", () => {
    const min = $("#gpLeg").classList.toggle("min");
    $("#legMin").textContent = min ? "+" : "−"; $("#legMin").setAttribute("aria-expanded", !min);
    $("#legMin").title = $("#legMin").ariaLabel = min ? "Mostrar legenda" : "Recolher legenda";
  });
  if (matchMedia("(max-width:900px)").matches) $("#legMin").click();
  ["click", "dblclick", "wheel", "mousedown", "touchstart"].forEach(ev => $("#gpLeg").addEventListener(ev, e => e.stopPropagation(), { passive: true }));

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

  // ---------- painel da direita: filtros gerais + um cartão (com filtros próprios) para cada tema das camadas ligadas
  const GK = { uso: "uso", fogoano: "fogo", fogofreq: "fogo", chuva: "chuva", estacoes: "chuva", relevo: "terreno", solos: "terreno", geologia: "terreno", ucs: "protecao" };
  const F = { zona: "Município", de: 1985, ate: 2025, unid: "km2" };
  const ZONAS = [["Município", "Município inteiro"], ["Z1_PI", "Parques (proteção integral)"], ["Z2_US", "RDS Veredas do Acari"], ["Z3_APP", "Beiras de rios e veredas (APP)"], ["Z4_SP", "Terras sem proteção"], ["PARNA Grande Sertão Veredas", "Parque Nacional G. S. Veredas"], ["Parque Estadual da Serra das Araras", "Parque Estadual Serra das Araras"], ["RDS Veredas do Acari", "RDS (só a reserva)"]];
  const opt = (lista, v) => lista.map(([k, t]) => `<option value="${k}"${k == v ? " selected" : ""}>${t}</option>`).join("");
  const anosF = () => ANOS.filter(a => a >= F.de && a <= F.ate);
  $("#filtrosG").innerHTML = `<div class="fg-linha"><label>Área<select data-g="zona">${opt(ZONAS, F.zona)}</select></label></div>
    <div class="fg-linha"><label>De<select data-g="de">${opt(ANOS.map(a => [a, a]), F.de)}</select></label><label>Até<select data-g="ate">${opt(ANOS.map(a => [a, a]), F.ate)}</select></label>
    <div class="seg" data-g="unid"><button data-v="km2" class="on">km²</button><button data-v="pct">%</button></div></div>
    <div class="fg-linha chips">${[["1985-2025", "Tudo"], ["1985-1989", "Antes do parque"], ["1989-2004", "Parque criado"], ["2004-2025", "Após ampliação"]].map(([v, t]) => `<button class="chip" data-per="${v}">${t}</button>`).join("")}</div>`;
  $("#filtrosG").addEventListener("change", e => { const k = e.target.dataset.g; if (!k) return; F[k] = k === "zona" ? e.target.value : +e.target.value; if (F.de > F.ate) [F.de, F.ate] = [F.ate, F.de]; redesenha(); });
  $("#filtrosG").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.v) { F.unid = b.dataset.v; b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); }
    if (b.dataset.per) { [F.de, F.ate] = b.dataset.per.split("-").map(Number); $("#filtrosG [data-g=de]").value = F.de; $("#filtrosG [data-g=ate]").value = F.ate; document.querySelectorAll("#filtrosG .chip").forEach(x => x.classList.toggle("on", x === b)); }
    redesenha();
  });

  const TEMAS = {
    uso: { nome: "Uso da terra", ic: "arvore", fn: grafUso, res: resUso, filtros: { vis: [["linhas", "Nativa × uso"], ["classes", "Todas as classes"], ["pizza", "Fatia do ano"]] } },
    fogo: { nome: "Fogo", ic: "fogo", fn: grafFogo, res: resFogo, filtros: { fonte: [["mb", "MapBiomas 30 m"], ["modis", "MODIS (NASA)"], ["inpe", "Focos INPE"]], comp: [["uma", "Só a área escolhida"], ["todas", "Comparar áreas"]] } },
    chuva: { nome: "Chuva e clima", ic: "chuva", fn: grafChuva, res: resChuva, filtros: { vis: [["estacao", "Estação × satélite"], ["anom", "Acima/abaixo da média"], ["mes", "Mês a mês"], ["temp", "Temperatura"]] } },
    terreno: { nome: "Terreno e lavoura", ic: "montanha", fn: grafRelevo, res: () => "Em 2025, 97,5% da lavoura do município estava no topo plano da chapada (era 85,2% em 1985).", filtros: { corte: [["posição", "Posição no relevo"], ["solo", "Tipo de solo"], ["declividade", "Inclinação"]], med: [["pct", "% da lavoura"], ["km2", "km² de lavoura"]] } },
    protecao: { nome: "Áreas protegidas", ic: "escudo", fn: grafProtecao, res: resProtecao, filtros: { ind: [["nat", "Vegetação nativa"], ["perda", "Nativa que virou uso"], ["fogo", "Fogo médio"]], per: [["1985-2004", "1985–2004"], ["2004-2025", "2004–2025"]] } },
  };
  const cards = {};
  const base = { textStyle: FONTE, grid: { left: 46, right: 12, top: 50, bottom: 30 }, animationDuration: 300 };
  const tit = (t, s) => ({ text: t, subtext: s, left: 0, textStyle: { fontSize: 12.5, fontWeight: 600 }, subtextStyle: { fontSize: 10.5 }, itemGap: 5 });
  const marca = () => ({ symbol: "none", label: { show: false }, lineStyle: { color: "#1f2a24", width: 1.5 }, data: [{ xAxis: String(ano) }] });
  const zNome = z => (ZONAS.find(x => x[0] === z) || [z, zn(z)])[1];
  function atualizaCards() {
    const on = []; C.forEach(c => { const k = GK[c.id]; if (k && ativa(c.id) && !on.includes(k)) on.push(k); });
    for (const k of Object.keys(cards)) if (!on.includes(k)) { cards[k].ch.dispose(); charts.splice(charts.indexOf(cards[k].ch), 1); cards[k].el.remove(); delete cards[k]; }
    const box = $("#cards");
    on.forEach(k => {
      if (!cards[k]) {
        const T0 = TEMAS[k], f = Object.fromEntries(Object.entries(T0.filtros).map(([n0, l]) => [n0, l[0][0]]));
        const el = document.createElement("div"); el.className = "card-g"; el.id = "card-" + k;
        el.innerHTML = `<div class="card-cab">${ic(T0.ic)}<b>${T0.nome}</b><small></small></div>
          <div class="card-f">${Object.entries(T0.filtros).map(([n0, l]) => `<div class="seg" data-f="${n0}">${l.map(([v, t], i) => `<button data-v="${v}"${i ? "" : ' class="on"'}>${t}</button>`).join("")}</div>`).join("")}</div>
          <div class="card-graf"></div><div class="card-res"></div>`;
        box.appendChild(el);
        const ch = echarts.init(el.querySelector(".card-graf")); charts.push(ch);
        ch.on("click", p => { const a = +p.name; if (a >= 1985 && a <= 2025) setAno(a); });
        cards[k] = { el, ch, modo: null, f, k };
        el.querySelector(".card-f").addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (!b) return; const g = b.parentNode; g.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); cards[k].f[g.dataset.f] = b.dataset.v; cards[k].modo = null; desenha(k); });
        desenha(k);
      }
      box.appendChild(cards[k].el);
      cards[k].el.querySelector("small").textContent = C.filter(c => GK[c.id] === k && ativa(c.id)).map(c => c.nome.replace(" (anual)", "")).join(" · ");
    });
    $("#semCards").hidden = on.length > 0; $("#filtrosG").hidden = !on.length;
    setTimeout(() => Object.values(cards).forEach(c => c.ch.resize()), 20);
  }
  function desenha(k) { const c = cards[k]; if (!c) return; TEMAS[k].fn(c); c.el.querySelector(".card-res").innerHTML = TEMAS[k].res(c) || ""; }
  const redesenha = () => Object.keys(cards).forEach(desenha);
  function anoCards() {
    for (const [k, c] of Object.entries(cards)) {
      if (c.modo === "celula") continue;
      if ((k === "fogo") || (k === "uso" && c.f.vis === "pizza") || (k === "protecao" && c.f.ind !== "nat")) desenha(k);
      else { const o = c.ch.getOption(); if (o?.series?.[0]?.markLine) c.ch.setOption({ series: [{ markLine: marca() }] }); c.el.querySelector(".card-res").innerHTML = TEMAS[k].res(c) || ""; }
    }
  }
  function foca(id) {
    const c = C.find(x => x.id === id); if (!c) return;
    $("#infoTxt").innerHTML = `<b>${c.nome}.</b> ${c.desc} <span class="fonte-cam">${ic("dados")} Fonte: ${c.fonte}</span>`;
    const k = GK[id]; if (k && cards[k]) { cards[k].el.classList.add("destaque"); cards[k].el.scrollIntoView({ behavior: "smooth", block: "nearest" }); setTimeout(() => cards[k] && cards[k].el.classList.remove("destaque"), 1200); }
  }
  const resumo = () => anoCards();
  const marcaAno = () => {};

  // ---------- dados por área
  function usoSerie(z) {
    if (z === "Município") { const U = D.uso_anual; return Object.fromEntries(CLASSES.map(([c]) => [c, Object.fromEntries(U.anos.map((a, i) => [a, U.classes[c === "Agricultura" ? "Agricultura (inclui soja)" : c][i]]))])); }
    const Z = D.uso_por_zona[z]; const o = {}; for (const [c, s] of Object.entries(Z)) o[norm(c)] = s; return o;
  }
  const totZ = (S, a) => Object.values(S).reduce((s, x) => s + (x[a] || 0), 0);
  const conv = (S, a, v) => F.unid === "pct" ? 100 * v / totZ(S, a) : v;
  const un = () => F.unid === "pct" ? "%" : "km²";
  const vf = v => F.unid === "pct" ? fmt(v, 1) + "%" : fmt(v) + " km²";

  function resUso() { const S = usoSerie(F.zona), nat = NATIVAS.reduce((s, c) => s + (S[c]?.[ano] || 0), 0), agr = AGRO.reduce((s, c) => s + (S[c]?.[ano] || 0), 0), tot = totZ(S, ano);
    return `<b>${ano} · ${zNome(F.zona)}</b>: ${ic("arvore")} ${fmt(nat)} km² nativa (${fmt(100 * nat / tot, 1)}%) · ${ic("broto")} ${fmt(agr)} km² lavoura e pasto (${fmt(100 * agr / tot, 1)}%)${F.zona === "Município" ? ` · ${ic("grao")} ${fmt(D.uso_anual.soja[D.uso_anual.anos.indexOf(ano)])} km² soja` : ""}`; }
  function grafUso(c) {
    const S = usoSerie(F.zona), A = anosF(), z = zNome(F.zona);
    if (c.f.vis === "pizza") return c.ch.setOption(Object.assign({}, base, { title: tit(`Cobertura em ${ano}`, z + " · passe o mouse nas fatias"), tooltip: { trigger: "item", formatter: p => `${p.name}<br><b>${fmt(p.value, 1)} km²</b> (${fmt(p.percent, 1)}%)` },
      series: [{ type: "pie", radius: ["35%", "66%"], center: ["50%", "58%"], itemStyle: { borderColor: "#fff", borderWidth: 2 }, label: { fontSize: 10, formatter: p => p.percent >= 4 ? `${p.name}\n${fmt(p.percent, 0)}%` : "" }, data: CLASSES.filter(([k]) => S[k]).map(([k, cor]) => ({ name: NOME[k], value: S[k][ano], itemStyle: { color: cor } })) }] }), true);
    if (c.f.vis === "classes") return c.ch.setOption(Object.assign({}, base, { title: tit("Área de cada cobertura", `${z} · ${un()} · clique na legenda para esconder`), tooltip: { trigger: "axis", valueFormatter: v => vf(v) }, legend: { bottom: 0, type: "scroll", textStyle: { fontSize: 10 }, itemWidth: 10 }, grid: { left: 46, right: 12, top: 50, bottom: 40 },
      xAxis: { type: "category", data: A.map(String), boundaryGap: false }, yAxis: { type: "value", max: F.unid === "pct" ? 100 : null, axisLabel: { formatter: v => fmt(v) } },
      series: CLASSES.filter(([k]) => S[k]).map(([k, cor], i) => ({ name: NOME[k], type: "line", stack: "t", areaStyle: { opacity: .9 }, symbol: "none", lineStyle: { width: 0 }, color: cor, data: A.map(a => conv(S, a, S[k][a] || 0)), markLine: i === 0 ? marca() : undefined })) }), true);
    const nat = A.map(a => conv(S, a, NATIVAS.reduce((s, k) => s + (S[k]?.[a] || 0), 0))), agr = A.map(a => conv(S, a, AGRO.reduce((s, k) => s + (S[k]?.[a] || 0), 0)));
    const ser = [{ name: "Vegetação nativa", type: "line", data: nat, color: "#1f8d49", symbol: "none", lineStyle: { width: 3 }, markLine: marca() }, { name: "Lavoura e pasto", type: "line", data: agr, color: "#d35400", symbol: "none", lineStyle: { width: 3 } }];
    if (F.zona === "Município") ser.push({ name: "Soja", type: "line", data: A.map(a => conv(S, a, D.uso_anual.soja[D.uso_anual.anos.indexOf(a)])), color: "#8e44ad", symbol: "none", lineStyle: { width: 2, type: "dashed" } });
    c.ch.setOption(Object.assign({}, base, { title: tit("Vegetação nativa × lavoura e pasto", `${z} · ${un()} · clique num ano`), tooltip: { trigger: "axis", valueFormatter: v => vf(v) }, legend: { bottom: 0, itemWidth: 12, textStyle: { fontSize: 10.5 } }, grid: { left: 46, right: 12, top: 50, bottom: 42 },
      xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value", axisLabel: { formatter: v => fmt(v) } }, series: ser }), true);
  }

  function fogoSerie(fonte, z) {
    if (fonte === "mb") { const Z = D.fogo_30m_por_zona[z] ? z : "Município"; return { z: Z, s: D.fogo_30m_por_zona[Z], u: "%" }; }
    if (fonte === "modis") { const col = z === "Município" ? "municipio_pct" : z === "PARNA Grande Sertão Veredas" ? "dentro_pct" : "municipio_pct"; return { z: col === "dentro_pct" ? z : "Município", s: Object.fromEntries(D.fogo_modis_anual.map(r => [+r.ano, n(r[col])])), u: "%" }; }
    const col = z === "PARNA Grande Sertão Veredas" ? "focos_dentro" : "focos_municipio"; return { z: col === "focos_dentro" ? z : "Município", s: Object.fromEntries(D.focos_inpe.map(r => [+r.ano, n(r[col])])), u: "focos" };
  }
  function grafFogo(c) {
    const A = anosF(), nomeF = { mb: "MapBiomas Fogo 30 m", modis: "MODIS (NASA)", inpe: "focos de calor INPE" }[c.f.fonte];
    const fmtU = u => v => v == null ? "sem dado" : u === "%" ? fmt(v, 1) + "%" : fmt(v) + " focos";
    if (c.f.comp === "todas") {
      const zs = c.f.fonte === "mb" ? ["Município", "Z1_PI", "Z2_US", "Z3_APP", "Z4_SP"] : null;
      const series = zs ? zs.map(z => ({ name: zNome(z), type: "line", symbol: "none", lineStyle: { width: z === "Município" ? 3 : 1.8 }, data: A.map(a => D.fogo_30m_por_zona[z][a]) }))
        : c.f.fonte === "modis" ? [["municipio_pct", "Município"], ["dentro_pct", "Dentro do parque"], ["fora_pct", "Fora do parque"]].map(([k, t]) => ({ name: t, type: "line", symbol: "none", data: A.map(a => n((D.fogo_modis_anual.find(r => +r.ano === a) || {})[k])) }))
        : [["focos_dentro", "Dentro do parque"], ["focos_fora", "Fora do parque"]].map(([k, t]) => ({ name: t, type: "bar", stack: "f", data: A.map(a => n((D.focos_inpe.find(r => +r.ano === a) || {})[k])) }));
      return c.ch.setOption(Object.assign({}, base, { color: ["#b5441b", "#0b7a75", "#c98a00", "#519799", "#7f0000"], title: tit("Fogo: comparação entre áreas", nomeF + " · clique na legenda"), tooltip: { trigger: "axis", valueFormatter: fmtU(c.f.fonte === "inpe" ? "f" : "%") }, legend: { bottom: 0, type: "scroll", textStyle: { fontSize: 10 }, itemWidth: 10 }, grid: { left: 40, right: 12, top: 50, bottom: 40 },
        xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value" }, series: series.map((s, i) => i === 0 ? Object.assign(s, { markLine: marca() }) : s) }), true);
    }
    const { z, s, u } = fogoSerie(c.f.fonte, F.zona);
    c.ch.setOption(Object.assign({}, base, { title: tit(u === "%" ? "Parte da área que queimou" : "Focos de calor por ano", `${zNome(z)} · ${nomeF}${z !== F.zona ? " (sem dado para a área escolhida)" : ""}`), tooltip: { trigger: "axis", valueFormatter: fmtU(u) },
      xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value", axisLabel: { formatter: v => u === "%" ? v + "%" : v } },
      series: [{ type: "bar", data: A.map(a => ({ value: s[a] ?? null, itemStyle: { color: a === ano ? "#7f0000" : "#f0a46b" } })) }] }), true);
  }
  function resFogo(c) { const { z, s, u } = fogoSerie(c.f.fonte, F.zona); const v = s[ano]; return `<b>${ano} · ${zNome(z)}</b>: ${v == null ? "sem dado neste ano" : u === "%" ? `queimou ${fmt(v, 1)}% da área` : `${fmt(v)} focos de calor`}.`; }

  function grafChuva(c) {
    const A = anosF(), CA = D.clima_anual;
    if (c.f.vis === "anom") return c.ch.setOption(Object.assign({}, base, { title: tit("Choveu mais ou menos que o normal?", "município · diferença da média 1991–2020"), tooltip: { trigger: "axis", valueFormatter: v => (v > 0 ? "+" : "") + fmt(v) + " mm" },
      xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value", name: "mm" }, series: [{ type: "bar", data: A.map(a => { const v = n((CA.find(r => +r.ano === a) || {}).anom_chuva_mm); return { value: v, itemStyle: { color: v >= 0 ? "#2166ac" : "#d35400" } }; }), markLine: marca() }] }), true);
    if (c.f.vis === "mes") { const M = D.clima_mensal, k = Object.keys(M[0]); return c.ch.setOption(Object.assign({}, base, { title: tit("O ano típico", "média 1991–2020 · município"), tooltip: { trigger: "axis" }, legend: { bottom: 0, textStyle: { fontSize: 10.5 }, itemWidth: 12 }, grid: { left: 40, right: 40, top: 50, bottom: 42 },
      xAxis: { type: "category", data: M.map(r => r.mes) }, yAxis: [{ type: "value", name: "mm" }, { type: "value", name: "°C", min: 18, max: 28 }],
      series: [{ name: "Chuva (mm)", type: "bar", color: "#2166ac", data: M.map(r => n(r[k[1]])) }, { name: "Temperatura (°C)", type: "line", yAxisIndex: 1, color: "#c0392b", data: M.map(r => n(r[k[2]])) }] }), true); }
    if (c.f.vis === "temp") { const tk = "temp_media_C (ERA5-Land)"; return c.ch.setOption(Object.assign({}, base, { title: tit("Temperatura média do ano", "município · ERA5-Land"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + " °C" },
      xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value", min: 22, name: "°C" }, series: [{ type: "line", color: "#c0392b", symbolSize: 4, data: A.map(a => n((CA.find(r => +r.ano === a) || {})[tk])), markLine: marca() }] }), true); }
    return grafEstacao(c);
  }
  async function grafEstacao(c) {
    c.modo = null; if (!est) est = await get("data/estacao.json");
    const A = anosF().filter(a => a >= est.inicio);
    c.ch.setOption(Object.assign({}, base, { title: tit(`Chuva por ano na estação ${est.nome}`, "pluviômetro (ANA) × satélite (CHIRPS)"), tooltip: { trigger: "axis", valueFormatter: v => v == null ? "sem ano completo" : fmt(v) + " mm" },
      legend: { bottom: 0, itemWidth: 12, textStyle: { fontSize: 10.5 } }, grid: { left: 46, right: 12, top: 50, bottom: 42 },
      xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value", name: "mm" },
      series: [{ name: "Medida na estação", type: "bar", color: "#2166ac", data: A.map(a => est.anual[a] ?? null), markLine: marca() }, { name: "Satélite no mesmo ponto", type: "line", color: "#e67e22", symbolSize: 4, data: A.map(a => est.chirps_no_ponto[a]) }] }), true);
    c.el.querySelector(".card-res").innerHTML = resChuva(c);
  }
  function resChuva(c) { if (c && c.modo === "celula") return `<button class="pill" data-volta>${ic("voltar")} Voltar ao gráfico anterior</button>`;
    if (chuvaMedia) return "Média de 1991 a 2020: cerca de 1.230 mm por ano no município.";
    const v = est?.anual[ano], m = D.clima_anual.find(r => +r.ano === ano);
    return `<b>${ano}</b> · estação Gaúchos: ${v != null ? "<b>" + fmt(v) + " mm</b>" : "sem ano completo"}${m ? ` · município: ${fmt(n(m["chuva_total_mm (CHIRPS)"]))} mm (${n(m.anom_chuva_pct) > 0 ? "+" : ""}${fmt(n(m.anom_chuva_pct))}% da média) · ${fmt(n(m["temp_media_C (ERA5-Land)"]), 1)} °C` : ""}`; }
  function grafCelula(p) {
    const c = cards.chuva; if (!c) return; c.modo = "celula"; const A = anosF();
    c.ch.setOption(Object.assign({}, base, { title: tit("Chuva por ano no quadrado clicado (~5 km)", `satélite CHIRPS · média 1991–2020: ${fmt(p.media)} mm`), tooltip: { trigger: "axis", valueFormatter: v => fmt(v) + " mm" },
      xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value", name: "mm" },
      series: [{ type: "bar", data: A.map(a => ({ value: p[a], itemStyle: { color: rampa(p[a]) } })), markLine: { symbol: "none", label: { formatter: "média" }, lineStyle: { color: "#1f2a24", type: "dashed" }, data: [{ yAxis: p.media }] } }] }), true);
    c.el.querySelector(".card-res").innerHTML = resChuva(c);
  }
  $("#cards").addEventListener("click", e => { if (e.target.closest("[data-volta]") && cards.chuva) { cards.chuva.modo = null; desenha("chuva"); } });

  function grafRelevo(c) {
    const R = D.lavoura_terreno.filter(r => r.corte === c.f.corte), anos = [...new Set(R.map(r => r.ano))], fx = [...new Set(R.map(r => r.faixa))], pct = c.f.med === "pct";
    const pal = ["#b08850", "#f2c14e", "#2b8a3e", "#2e86c1", "#c0392b", "#8e44ad"];
    c.ch.setOption(Object.assign({}, base, { title: tit("Onde fica a lavoura", pct ? "% de toda a lavoura do município" : "km² de lavoura em cada faixa"), tooltip: { trigger: "axis", valueFormatter: v => pct ? fmt(v, 1) + "%" : fmt(v, 1) + " km²" }, legend: { bottom: 0, type: "scroll", textStyle: { fontSize: 10 }, itemWidth: 10 }, grid: { left: 44, right: 10, top: 50, bottom: 44 },
      xAxis: { type: "category", data: anos }, yAxis: { type: "value", max: pct ? 100 : null, axisLabel: { formatter: v => pct ? v + "%" : fmt(v) } },
      series: fx.map((f, i) => ({ name: f.charAt(0) + f.slice(1).toLowerCase(), type: "bar", stack: "t", color: pal[i % pal.length], data: anos.map(a => n((R.find(r => r.ano === a && r.faixa === f) || {})[pct ? "pct_da_agricultura_municipal" : "agricultura_km2"])) })) }), true);
  }
  function grafProtecao(c) {
    const pal = { Z1_PI: "#0b7a75", Z2_US: "#c98a00", Z3_APP: "#519799", Z4_SP: "#7f0000" }, zs = Object.keys(pal);
    if (c.f.ind === "fogo") { const R = D.fogo_por_zona; return c.ch.setOption(Object.assign({}, base, { title: tit("Quanto queima por ano, em média", "% da área · MODIS 2001–2022"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 2) + "%" }, grid: { left: 150, right: 34, top: 50, bottom: 20 },
      xAxis: { type: "value", axisLabel: { formatter: v => v + "%" } }, yAxis: { type: "category", data: R.map(r => zNome(r.zona)), axisLabel: { fontSize: 10, width: 140, overflow: "truncate" } },
      series: [{ type: "bar", data: R.map(r => ({ value: n(r.media_anual_pct_2001_2022), itemStyle: { color: pal[r.zona] || (r.zona === F.zona ? "#1f2a24" : "#9aa59c") } })), label: { show: true, position: "right", fontSize: 10, formatter: p => fmt(p.value, 1) + "%" } }] }), true); }
    if (c.f.ind === "perda") { const per = c.f.per; const v = zs.map(z => D.transicoes.filter(r => r.zona === z && r.periodo === per && NATIVAS.includes(r.de) && AGRO.includes(norm(r.para))).reduce((s, r) => s + r.km2, 0));
      return c.ch.setOption(Object.assign({}, base, { title: tit("Vegetação nativa que virou lavoura ou pasto", `${per.replace("-", "–")} · km²`), tooltip: { trigger: "axis", valueFormatter: x => fmt(x, 1) + " km²" }, grid: { left: 150, right: 40, top: 50, bottom: 20 },
        xAxis: { type: "value" }, yAxis: { type: "category", data: zs.map(zNome), axisLabel: { fontSize: 10, width: 140, overflow: "truncate" } },
        series: [{ type: "bar", data: v.map((x, i) => ({ value: +x.toFixed(1), itemStyle: { color: pal[zs[i]] } })), label: { show: true, position: "right", fontSize: 10, formatter: p => fmt(p.value, 1) } }] }), true); }
    const A = anosF();
    c.ch.setOption(Object.assign({}, base, { title: tit("Vegetação nativa que sobrou", "% de cada área · clique num ano"), tooltip: { trigger: "axis", valueFormatter: v => fmt(v, 1) + "%" }, legend: { bottom: 0, type: "scroll", textStyle: { fontSize: 10 }, itemWidth: 10 }, grid: { left: 40, right: 10, top: 50, bottom: 40 },
      xAxis: { type: "category", data: A.map(String) }, yAxis: { type: "value", min: 50, max: 100, axisLabel: { formatter: v => v + "%" } },
      series: zs.map((z, k) => { const Sx = D.uso_por_zona[z]; return { name: zNome(z), type: "line", symbol: "none", lineStyle: { width: z === F.zona ? 4 : 2.2 }, color: pal[z], data: A.map(a => +(100 * NATIVAS.reduce((s, x) => s + (Sx[x]?.[a] || 0), 0) / totZ(Sx, a)).toFixed(1)), markLine: k === 0 ? marca() : undefined }; }) }), true);
  }
  function resProtecao() { const pct = (Z, a) => 100 * NATIVAS.reduce((s, c) => s + (Z[c]?.[a] || 0), 0) / totZ(Z, a);
    return `<b>${ano}</b>: vegetação nativa cobre ${fmt(pct(D.uso_por_zona.Z1_PI, ano), 1)}% dos parques e ${fmt(pct(D.uso_por_zona.Z4_SP, ano), 1)}% das terras sem proteção.`; }

  // ---------- painéis no celular
  const abre = id => { if (innerWidth <= 860) $("#" + id).classList.add("aberto"); };
  document.querySelectorAll("[data-abre]").forEach(b => b.addEventListener("click", () => $("#" + b.dataset.abre).classList.add("aberto")));
  document.querySelectorAll("[data-fecha]").forEach(b => b.addEventListener("click", () => $("#" + b.dataset.fecha).classList.remove("aberto")));

  const api = { setAno, camadas: async ids => { for (const c of C) { const quer = ids.includes(c.id) || ["mun", "ucs"].includes(c.id); if (quer !== ativa(c.id)) { $(`#cam-${c.id} input[type=checkbox]`).checked = quer; await liga(c, quer); } } } };
  if (typeof diagnostico === "function") diagnostico(D, api);
  // início
  (async () => { for (const c of C) if (c.on) await liga(c, true); setAno(2025); $("#infoTxt").innerHTML = `<b>${T.pergunta}</b> Cada camada ligada no catálogo ganha aqui o seu gráfico. Aperte o botão de animar para ver os anos passarem no mapa e nos gráficos ao mesmo tempo.`; })();
}
