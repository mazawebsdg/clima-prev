/**
 * WEATHER STUDIO — Chuva e Precipitação
 * Separação clara entre Histórico Estimado (Open-Meteo Reanálise/Past Days),
 * Previsão e Medições Observacionais (quando houver estação integrada).
 */
import { formatRain } from './settings.js';
import { formatDateBR, formatHourBR, escapeHtml } from './weather-icons.js';
import { renderChart, exportChartPng } from './charts.js';
import { fetchArchive } from './weather-api.js';

export function computeRainfallMetrics(weatherData) {
  const { hourly, daily, nowHourlyIndex, todayDailyIndex } = weatherData;
  const hPrecip = hourly.precipitation || [];
  const dPrecip = daily.precipitation_sum || [];

  const sumSlice = (arr, start, end) => {
    let total = 0;
    let valid = false;
    for (let i = Math.max(0, start); i < Math.min(arr.length, end); i++) {
      if (arr[i] !== null && arr[i] !== undefined) {
        total += Number(arr[i]);
        valid = true;
      }
    }
    return valid ? total : null;
  };

  // Histórico estimado (past_days)
  const past24h = sumSlice(hPrecip, nowHourlyIndex - 24, nowHourlyIndex);
  const past72h = sumSlice(hPrecip, nowHourlyIndex - 72, nowHourlyIndex);
  const past7d = sumSlice(dPrecip, todayDailyIndex - 7, todayDailyIndex);

  // Previsão
  const next24h = sumSlice(hPrecip, nowHourlyIndex, nowHourlyIndex + 24);
  const next7d = sumSlice(dPrecip, todayDailyIndex, todayDailyIndex + 7);

  // Dia com maior volume previsto nos próximos 7 dias
  let peakDay = null;
  let peakVal = -1;
  for (let i = todayDailyIndex; i < Math.min(todayDailyIndex + 7, dPrecip.length); i++) {
    const v = dPrecip[i] ?? 0;
    if (v > peakVal) {
      peakVal = v;
      peakDay = daily.time?.[i] || null;
    }
  }

  return { past24h, past72h, past7d, next24h, next7d, peakDay, peakVal };
}

export function classifyRainIntensity(mmPerHour) {
  if (mmPerHour === null || mmPerHour === undefined) return 'Indisponível';
  const v = Number(mmPerHour);
  if (v <= 0.1) return 'Sem chuva';
  if (v < 2.5) return 'Fraca';
  if (v < 10) return 'Moderada';
  if (v < 50) return 'Forte';
  return 'Muito forte / Torrencial';
}

export function renderRainfallView(container, weatherData, settings, state) {
  const m = computeRainfallMetrics(weatherData);
  const { hourly, daily, nowHourlyIndex, todayDailyIndex } = weatherData;
  const u = settings.units.rain;

  const endH = Math.min(nowHourlyIndex + 24, (hourly.time || []).length);
  const hLabels = (hourly.time || []).slice(nowHourlyIndex, endH).map(formatHourBR);
  const hRain = (hourly.precipitation || []).slice(nowHourlyIndex, endH).map((v) => v ?? 0);
  const hProb = (hourly.precipitation_probability || []).slice(nowHourlyIndex, endH).map((v) => v ?? 0);

  const pastStartD = Math.max(0, todayDailyIndex - 7);
  const futureEndD = Math.min((daily.time || []).length, todayDailyIndex + 7);
  const dLabels = (daily.time || []).slice(pastStartD, futureEndD).map(formatDateBR);
  const dPast = [];
  const dForecast = [];
  for (let i = pastStartD; i < futureEndD; i++) {
    const val = daily.precipitation_sum?.[i] ?? 0;
    if (i < todayDailyIndex) {
      dPast.push(val);
      dForecast.push(null);
    } else {
      dPast.push(null);
      dForecast.push(val);
    }
  }

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Chuva e Precipitação</h2>
        <p>Separação transparente entre histórico estimado (modelo) e previsão meteorológica.</p>
      </div>
      <div class="flex gap-4">
        <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-exp-rain-h">Exportar Gráfico 24h (PNG)</button>
        <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-exp-rain-d">Exportar Gráfico 14d (PNG)</button>
      </div>
    </div>

    <div class="ws-info-banner mb-4">
      <span>🔎</span>
      <div>
        <strong>Transparência de Dados:</strong> Os acumulados passados exibidos abaixo são <strong>estimativas históricas de modelo/reanálise (Open-Meteo)</strong> e não substituem medições reais de pluviômetro local. Previsões futuras são projeções numéricas.
      </div>
    </div>

    <div class="grid-kpi mb-4">
      <div class="ws-card kpi-card">
        <div class="kpi-label">Histórico Estimado 24h <span class="ws-badge ws-badge-neutral">Modelo</span></div>
        <div class="kpi-value">${formatRain(m.past24h, u)}</div>
        <div class="kpi-sub">Últimas 24 horas</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">Histórico Estimado 72h <span class="ws-badge ws-badge-neutral">Modelo</span></div>
        <div class="kpi-value">${formatRain(m.past72h, u)}</div>
        <div class="kpi-sub">Últimas 72 horas</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">Histórico Estimado 7d <span class="ws-badge ws-badge-neutral">Modelo</span></div>
        <div class="kpi-value">${formatRain(m.past7d, u)}</div>
        <div class="kpi-sub">Últimos 7 dias</div>
      </div>
      <div class="ws-card kpi-card" style="border-color:rgba(89,213,242,0.4);">
        <div class="kpi-label">Previsão Próx. 24h <span class="ws-badge ws-badge-info">Previsão</span></div>
        <div class="kpi-value" style="color:var(--accent-secondary);">${formatRain(m.next24h, u)}</div>
        <div class="kpi-sub">Intensidade atual: ${classifyRainIntensity(weatherData.current?.precipitation)}</div>
      </div>
      <div class="ws-card kpi-card" style="border-color:rgba(52,136,255,0.4);">
        <div class="kpi-label">Previsão Próx. 7 dias <span class="ws-badge ws-badge-info">Previsão</span></div>
        <div class="kpi-value" style="color:var(--accent-primary);">${formatRain(m.next7d, u)}</div>
        <div class="kpi-sub">Pico: ${m.peakDay ? `${escapeHtml(formatDateBR(m.peakDay))} (${formatRain(m.peakVal, u)})` : 'Sem pico'}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Distribuição Horária & Probabilidade (24h)</div>
        </div>
        <div class="chart-container"><canvas id="chart-rain-hourly"></canvas></div>
      </div>

      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Histórico Estimado vs. Previsão (14 dias)</div>
        </div>
        <div class="chart-container"><canvas id="chart-rain-daily"></canvas></div>
      </div>
    </div>

    <div class="ws-card mt-6">
      <div class="ws-card-header">
        <div>
          <div class="ws-card-title">Consulta ao Arquivo Histórico (Open-Meteo Archive ERA5)</div>
          <div class="ws-card-subtitle">Consulte chuva histórica estimada/reanalisada para períodos específicos.</div>
        </div>
      </div>
      <form id="ws-archive-form" class="flex flex-wrap gap-4 items-center">
        <div>
          <label class="ws-label">Data inicial</label>
          <input class="ws-input" type="date" id="arch-start" required />
        </div>
        <div>
          <label class="ws-label">Data final</label>
          <input class="ws-input" type="date" id="arch-end" required />
        </div>
        <div style="align-self:flex-end;">
          <button type="submit" class="ws-btn ws-btn-primary">Consultar Histórico</button>
        </div>
      </form>
      <div id="ws-archive-result" class="mt-4"></div>
    </div>
  `;

  renderChart('chart-rain-hourly', {
    type: 'bar',
    data: {
      labels: hLabels,
      datasets: [
        {
          label: 'Precipitação prevista (mm)',
          data: hRain,
          backgroundColor: 'rgba(89, 213, 242, 0.72)',
          borderColor: '#59D5F2',
          borderWidth: 1,
          yAxisID: 'y'
        },
        {
          label: 'Probabilidade (%)',
          data: hProb,
          type: 'line',
          borderColor: '#3488FF',
          backgroundColor: 'rgba(52, 136, 255, 0.15)',
          tension: 0.35,
          yAxisID: 'y1'
        }
      ]
    },
    options: {
      scales: {
        y: { beginAtZero: true, title: { display: true, text: 'mm', color: '#A8B5C7' } },
        y1: { position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: '%', color: '#A8B5C7' } }
      }
    }
  });

  renderChart('chart-rain-daily', {
    type: 'bar',
    data: {
      labels: dLabels,
      datasets: [
        {
          label: 'Histórico estimado (mm)',
          data: dPast,
          backgroundColor: 'rgba(168, 181, 199, 0.55)'
        },
        {
          label: 'Previsão diária (mm)',
          data: dForecast,
          backgroundColor: 'rgba(52, 136, 255, 0.8)'
        }
      ]
    }
  });

  container.querySelector('#btn-exp-rain-h').addEventListener('click', () => exportChartPng('chart-rain-hourly', 'chuva-24h.png'));
  container.querySelector('#btn-exp-rain-d').addEventListener('click', () => exportChartPng('chart-rain-daily', 'chuva-historico-vs-previsao.png'));

  // Default archive dates: 30 days ago to 5 days ago
  const today = new Date();
  const endD = new Date(today);
  endD.setDate(today.getDate() - 5);
  const startD = new Date(today);
  startD.setDate(today.getDate() - 20);
  container.querySelector('#arch-start').value = startD.toISOString().slice(0, 10);
  container.querySelector('#arch-end').value = endD.toISOString().slice(0, 10);

  container.querySelector('#ws-archive-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const s = container.querySelector('#arch-start').value;
    const en = container.querySelector('#arch-end').value;
    const out = container.querySelector('#ws-archive-result');
    out.innerHTML = '<div class="ws-card-subtitle">Consultando arquivo histórico Open-Meteo...</div>';
    try {
      const arch = await fetchArchive(state.location.latitude, state.location.longitude, s, en);
      const total = (arch.daily?.precipitation_sum || []).reduce((acc, v) => acc + (v || 0), 0);
      out.innerHTML = `
        <div class="ws-badge ws-badge-neutral mb-4">${escapeHtml(arch.source)}</div>
        <div style="font-size:0.95rem;margin-bottom:8px;">
          Acumulado histórico estimado no período (${escapeHtml(s)} a ${escapeHtml(en)}): <strong>${formatRain(total, u)}</strong>
        </div>
      `;
    } catch (err) {
      out.innerHTML = `<div class="ws-badge ws-badge-danger">${escapeHtml(err.message)}</div>`;
    }
  });
}
