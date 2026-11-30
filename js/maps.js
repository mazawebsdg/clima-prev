/**
 * WEATHER STUDIO — Mapa Meteorológico e Agrícola (Leaflet + OpenStreetMap)
 */
import { loadProperties } from './properties.js';
import { escapeHtml } from './weather-icons.js';

let mapInstance = null;

export function renderMapView(container, state, callbacks) {
  const props = loadProperties();
  const loc = state.location;

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Mapa Meteorológico e Agrícola</h2>
        <p>Visualização espacial das propriedades cadastradas e coordenadas monitoradas via OpenStreetMap.</p>
      </div>
      <div class="flex gap-4 items-center flex-wrap">
        <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-toggle-radar">
          Carregar Radar Real (RainViewer)
        </button>
      </div>
    </div>

    <div class="ws-card mb-4">
      <div id="ws-leaflet-map" class="ws-map-box"></div>
      <div id="ws-map-layer-info" class="ws-card-subtitle mt-4">
        Camada base: <strong>OpenStreetMap</strong> • Localização ativa: <strong>${escapeHtml(loc.name)}</strong> (${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}). Clique em qualquer ponto do mapa para consultar o clima da coordenada.
      </div>
    </div>

    <div class="ws-card">
      <div class="ws-card-header">
        <div class="ws-card-title">Camadas Meteorológicas & Integrações Futuras</div>
      </div>
      <div class="grid-3">
        <div class="soil-layer-card">
          <strong>Radar Meteorológico (RainViewer)</strong>
          <div class="ws-card-subtitle">Fonte externa pública quando disponível. Clique no botão acima para consultar o frame mais recente.</div>
        </div>
        <div class="soil-layer-card">
          <strong>Imagens de Satélite / Precipitação</strong>
          <div class="ws-card-subtitle">Arquitetura pronta para provedores WMS/Tile (ex: GOES-16 / INPE / OpenWeather Tiles com chave).</div>
        </div>
        <div class="soil-layer-card">
          <strong>Camadas de Temperatura & Solo</strong>
          <div class="ws-card-subtitle">Não simulamos mapas térmicos artificiais; camadas serão exibidas somente com fonte geoespacial compatível.</div>
        </div>
      </div>
    </div>
  `;

  if (typeof window.L === 'undefined') {
    container.querySelector('#ws-leaflet-map').innerHTML =
      '<div style="padding:24px;">Biblioteca Leaflet indisponível no momento.</div>';
    return;
  }

  if (mapInstance) {
    mapInstance.remove();
    mapInstance = null;
  }

  mapInstance = window.L.map('ws-leaflet-map').setView([loc.latitude, loc.longitude], 9);

  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(mapInstance);

  // Marcador da localização ativa
  window.L.circleMarker([loc.latitude, loc.longitude], {
    radius: 10,
    color: '#59D5F2',
    fillColor: '#3488FF',
    fillOpacity: 0.75,
    weight: 2
  })
    .addTo(mapInstance)
    .bindPopup(`<strong>${escapeHtml(loc.name)}</strong><br/>Lat: ${loc.latitude.toFixed(4)}, Lon: ${loc.longitude.toFixed(4)}`)
    .openPopup();

  // Marcadores das propriedades
  props.forEach((p) => {
    const marker = window.L.marker([p.latitude, p.longitude]).addTo(mapInstance);
    marker.bindPopup(`
      <strong>${escapeHtml(p.name)}</strong><br/>
      ${escapeHtml(p.city)} - ${escapeHtml(p.state)}<br/>
      <small>${p.latitude.toFixed(4)}, ${p.longitude.toFixed(4)}</small><br/>
      <button type="button" onclick="window.__wsSelectMapProp('${escapeHtml(p.id)}')" style="margin-top:6px;padding:4px 8px;background:#36B66B;color:#fff;border:none;border-radius:6px;cursor:pointer;">
        Monitorar Propriedade
      </button>
    `);
  });

  window.__wsSelectMapProp = (propId) => {
    const found = loadProperties().find((p) => p.id === propId);
    if (found) callbacks.onSelectProperty(found);
  };

  mapInstance.on('click', (e) => {
    const lat = Number(e.latlng.lat.toFixed(4));
    const lon = Number(e.latlng.lng.toFixed(4));
    callbacks.onSelectCoordinates(lat, lon);
  });

  let radarLayer = null;
  const radarBtn = container.querySelector('#btn-toggle-radar');
  radarBtn.addEventListener('click', async () => {
    const infoEl = container.querySelector('#ws-map-layer-info');
    if (radarLayer) {
      mapInstance.removeLayer(radarLayer);
      radarLayer = null;
      radarBtn.textContent = 'Carregar Radar Real (RainViewer)';
      infoEl.innerHTML = 'Camada base: <strong>OpenStreetMap</strong>.';
      return;
    }

    radarBtn.textContent = 'Consultando RainViewer...';
    try {
      const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
      if (!res.ok) throw new Error('Serviço RainViewer indisponível');
      const data = await res.json();
      const past = data.radar?.past || [];
      const latest = past[past.length - 1];
      if (!latest) throw new Error('Nenhum frame de radar disponível');

      radarLayer = window.L.tileLayer(`${data.host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`, {
        opacity: 0.55,
        attribution: 'Radar: RainViewer'
      }).addTo(mapInstance);

      const dt = new Date(latest.time * 1000).toLocaleString('pt-BR');
      radarBtn.textContent = 'Remover Camada Radar';
      infoEl.innerHTML = `Camada ativa: <strong>Radar RainViewer</strong> • Atualizado em: <strong>${escapeHtml(dt)}</strong> • Base: OpenStreetMap.`;
    } catch (err) {
      radarBtn.textContent = 'Carregar Radar Real (RainViewer)';
      infoEl.innerHTML = `<span style="color:var(--ws-warning);">Não foi possível carregar camada de radar externo (${escapeHtml(err.message)}).</span>`;
    }
  });
}
