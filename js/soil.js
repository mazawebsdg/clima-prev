/**
 * WEATHER STUDIO — Monitoramento de Solo e Umidade
 * Diferencia estimativas de modelos meteorológicos de medições por sensores locais.
 */
import { formatTemp } from './settings.js';
import { formatHourBR } from './weather-icons.js';
import { renderChart, exportChartPng } from './charts.js';

export function renderSoilView(container, weatherData, settings) {
  const { hourly, nowHourlyIndex } = weatherData;
  const uTemp = settings.units.temperature;

  const tempDepths = [
    { label: 'Superfície (0 cm)', key: 'soil_temperature_0cm' },
    { label: 'Profundidade 6 cm', key: 'soil_temperature_6cm' },
    { label: 'Profundidade 18 cm', key: 'soil_temperature_18cm' },
    { label: 'Profundidade 54 cm', key: 'soil_temperature_54cm' }
  ];

  const moistDepths = [
    { label: 'Camada 0 – 1 cm', key: 'soil_moisture_0_to_1cm' },
    { label: 'Camada 1 – 3 cm', key: 'soil_moisture_1_to_3cm' },
    { label: 'Camada 3 – 9 cm', key: 'soil_moisture_3_to_9cm' },
    { label: 'Camada 9 – 27 cm', key: 'soil_moisture_9_to_27cm' }
  ];

  const endH = Math.min(nowHourlyIndex + 48, (hourly.time || []).length);
  const startH = Math.max(0, nowHourlyIndex - 24);
  const labels = (hourly.time || []).slice(startH, endH).map(formatHourBR);

  const m0 = (hourly.soil_moisture_0_to_1cm || []).slice(startH, endH).map((v) => (v !== null && v !== undefined ? Number((v * 100).toFixed(1)) : null));
  const m3 = (hourly.soil_moisture_3_to_9cm || []).slice(startH, endH).map((v) => (v !== null && v !== undefined ? Number((v * 100).toFixed(1)) : null));
  const m9 = (hourly.soil_moisture_9_to_27cm || []).slice(startH, endH).map((v) => (v !== null && v !== undefined ? Number((v * 100).toFixed(1)) : null));

  const t0 = (hourly.soil_temperature_0cm || []).slice(startH, endH);
  const t6 = (hourly.soil_temperature_6cm || []).slice(startH, endH);
  const t18 = (hourly.soil_temperature_18cm || []).slice(startH, endH);

  // Tendência simples de umidade (3-9cm) nas próximas 24h vs agora
  const curMoist = hourly.soil_moisture_3_to_9cm?.[nowHourlyIndex];
  const futMoist = hourly.soil_moisture_3_to_9cm?.[Math.min(nowHourlyIndex + 24, (hourly.time || []).length - 1)];
  let trendText = 'Dado indisponível';
  let trendBadge = 'ws-badge-neutral';
  if (curMoist !== null && curMoist !== undefined && futMoist !== null && futMoist !== undefined) {
    const diff = futMoist - curMoist;
    if (diff > 0.01) {
      trendText = 'Tendência de elevação (+umidade)';
      trendBadge = 'ws-badge-info';
    } else if (diff < -0.01) {
      trendText = 'Tendência de secagem (-umidade)';
      trendBadge = 'ws-badge-warning';
    } else {
      trendText = 'Tendência estável (24h)';
      trendBadge = 'ws-badge-success';
    }
  }

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Solo e Umidade</h2>
        <p>Monitoramento térmico e hídrico do perfil do solo por profundidade.</p>
      </div>
      <div class="flex gap-4 items-center">
        <span class="ws-badge ${trendBadge}">${trendText}</span>
        <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-exp-soil">Exportar Gráfico (PNG)</button>
      </div>
    </div>

    <div class="ws-info-banner mb-4">
      <span>🛰️</span>
      <div>
        <strong>Origem dos Dados:</strong> Valores obtidos via <strong>estimativa de modelo meteorológico (Open-Meteo Soil Model)</strong> em m³/m³ e °C. Estes dados <strong>não substituem</strong> medições diretas realizadas por sensores de umidade/temperatura instalados na propriedade.
      </div>
    </div>

    <div class="ws-card mb-4">
      <div class="ws-card-header">
        <div class="ws-card-title">Umidade Volumétrica do Solo (Agora)</div>
        <span class="ws-badge ws-badge-neutral">Estimativa de Modelo</span>
      </div>
      <div class="soil-depth-grid">
        ${moistDepths
          .map((d) => {
            const val = hourly[d.key]?.[nowHourlyIndex];
            const pct = val !== null && val !== undefined ? Math.min(100, Math.max(0, val * 100)) : null;
            return `
              <div class="soil-layer-card">
                <div class="kpi-label">${d.label}</div>
                <div class="kpi-value" style="font-size:1.35rem;">
                  ${val !== null && val !== undefined ? `${val.toFixed(3)} m³/m³` : 'Dado indisponível'}
                </div>
                <div class="soil-progress">
                  <div class="soil-progress-fill" style="width:${pct !== null ? pct.toFixed(0) : 0}%;"></div>
                </div>
                <div class="kpi-sub">${pct !== null ? `Equivalente volumétrico: ${pct.toFixed(1)}%` : 'Variável não fornecida pelo modelo'}</div>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>

    <div class="ws-card mb-4">
      <div class="ws-card-header">
        <div class="ws-card-title">Temperatura do Solo por Profundidade (Agora)</div>
      </div>
      <div class="soil-depth-grid">
        ${tempDepths
          .map((d) => {
            const val = hourly[d.key]?.[nowHourlyIndex];
            return `
              <div class="soil-layer-card">
                <div class="kpi-label">${d.label}</div>
                <div class="kpi-value" style="font-size:1.35rem;">${formatTemp(val, uTemp)}</div>
                <div class="kpi-sub">Estimativa de modelo</div>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>

    <div class="grid-2">
      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Evolução da Umidade do Solo (% Volumétrica)</div>
        </div>
        <div class="chart-container"><canvas id="chart-soil-moisture"></canvas></div>
      </div>
      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Evolução da Temperatura do Solo (°C)</div>
        </div>
        <div class="chart-container"><canvas id="chart-soil-temp"></canvas></div>
      </div>
    </div>
  `;

  renderChart('chart-soil-moisture', {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: '0–1 cm (%)', data: m0, borderColor: '#59D5F2', tension: 0.35 },
        { label: '3–9 cm (%)', data: m3, borderColor: '#36B66B', tension: 0.35 },
        { label: '9–27 cm (%)', data: m9, borderColor: '#3488FF', tension: 0.35 }
      ]
    }
  });

  renderChart('chart-soil-temp', {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: '0 cm (°C)', data: t0, borderColor: '#F59E0B', tension: 0.35 },
        { label: '6 cm (°C)', data: t6, borderColor: '#36B66B', tension: 0.35 },
        { label: '18 cm (°C)', data: t18, borderColor: '#3488FF', tension: 0.35 }
      ]
    }
  });

  container.querySelector('#btn-exp-soil').addEventListener('click', () => exportChartPng('chart-soil-moisture', 'umidade-solo.png'));
}
