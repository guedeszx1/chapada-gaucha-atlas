# Chapada Gaúcha (MG), 1985–2025: o que mudou no Cerrado

Site com mapa interativo e painéis sobre um diagnóstico ambiental do município de Chapada Gaúcha (MG): uso e cobertura da terra, mudanças entre classes, fogo, clima, terreno e áreas protegidas.

**Abrir o site:** https://guedeszx1.github.io/chapada-gaucha-atlas/

## O que tem
- Mapa do uso da terra ano a ano (1985–2025), com animação, frequência de fogo, solos, geologia, rios e áreas protegidas.
- Painéis interativos: uso da terra por área, diagramas de mudança (Sankey), fogo, clima, terreno e proteção.
- Todos os mapas, gráficos e planilhas da pesquisa para baixar, na pasta `downloads/`.

## Dados
MapBiomas (Coleção 11 e Fogo), IBGE, ICMBio, IEF-MG, INPE BDQueimadas, NASA MODIS MCD64A1, CHIRPS, ERA5-Land e Copernicus DEM. Todos os dados de origem são públicos. Os resultados são de uma pesquisa acadêmica e servem para estudo; não substituem documentos oficiais.

## Como funciona
Site estático (HTML, CSS e JavaScript), com Leaflet e Apache ECharts. `tools/build_data.py` junta as tabelas em `data/dados.json`, e `tools/rasters.py` gera as imagens do mapa.
