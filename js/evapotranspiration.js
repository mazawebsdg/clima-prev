/**
 * WEATHER STUDIO — Evapotranspiração de Referência (ET0 FAO-56)
 */
import { formatDateBR } from './weather-icons.js';
import { renderChart, exportChartPng } from './charts.js';

export function renderEvapotranspirationView(container, weatherData) {
  const { daily, todayDailyIndex } = weatherData;
  const times = daily.time || [];
  const et0Arr = daily.et0_fao_evapotranspiration || [];

  const et0Today = et0Arr[todayDailyIndex];
  const sumPeriod = (start, end) => {
    let s = 0;
    let valid = false;
    for (let i = Math.max(0, start); i < Math.min(et0Arr.length, end); i++) {
      if (et0Arr[i] !== null && et0Arr[i] !== undefined) {
        s += Number(et0Arr[i]);
        valid = true;
      }
    }
    return valid ? s : null;
  };

  const past7d = sumPeriod(todayDailyIndex - 7, todayDailyIndex);
  const next7d = sumPeriod(todayDailyIndex, todayDailyIndex + 7);
  const next14d = sumPeriod(todayDailyIndex, todayDailyIndex + 14);

  const avgNext7 = next7d !== null ? next7d / 7 : null;
  let trendLabel = 'Dado indisponível';
  let trendBadge = 'ws-badge-neutral';
  if (et0Today !== null && et0Today !== undefined && avgNext7 !== null) {
    if (avgNext7 > et0Today + 0.5) {
      trendLabel = 'Demanda atmosférica em alta';
      trendBadge = 'ws-badge-warning';
    } else if (avgNext7 < et0Today - 0.5) {
      trendLabel = 'Demanda atmosférica em queda';
      trendBadge = 'ws-badge-info';
    } else {
      trendLabel = 'Demanda atmosférica estável';
      trendBadge = 'ws-badge-success';
    }
  }

  const startD = Math.max(0, todayDailyIndex - 7);
  const endD = Math.min(times.length, todayDailyIndex + 7);
  const labels = times.slice(startD, endD).map(formatDateBR);
  const values = et0Arr.slice(startD, endD);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Evapotranspiração de Referência (ET0)</h2>
        <p>Referência meteorológica FAO-56 Penman-Monteith para análise de demanda atmosférica.</p>
      </div>
      <div class="flex gap-4 items-center">
        <span class="ws-badge ${trendBadge}">${trendLabel}</span>
        <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-exp-et0">Exportar Gráfico (PNG)</button>
      </div>
    </div>

    <div class="ws-disclaimer mb-4">
      <span>ℹ️</span>
      <div>
        <strong>Nota Técnica Agronômica:</strong> A <strong>ET0</strong> é uma referência meteorológica padronizada (grama hipotética) e <strong>não equivale automaticamente à necessidade hídrica específica de cada cultura</strong>. O cálculo de lâmina de irrigação exige coeficiente de cultura (Kc), estádio fenológico, eficiência do sistema e balanço hídrico do solo.
      </div>
    </div>

    <div class="grid-kpi mb-4">
      <div class="ws-card kpi-card">
        <div class="kpi-label">ET0 Hoje</div>
        <div class="kpi-value">${et0Today !== null && et0Today !== undefined ? `${et0Today.toFixed(2)} mm` : 'Dado indisponível'}</div>
        <div class="kpi-sub">Taxa diária prevista</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">ET0 Acumulada (-7d)</div>
        <div class="kpi-value">${past7d !== null ? `${past7d.toFixed(1)} mm` : 'Dado indisponível'}</div>
        <div class="kpi-sub">Histórico estimado</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">ET0 Acumulada (+7d)</div>
        <div class="kpi-value" style="color:var(--accent-primary);">${next7d !== null ? `${next7d.toFixed(1)} mm` : 'Dado indisponível'}</div>
        <div class="kpi-sub">Média: ${avgNext7 !== null ? `${avgNext7.toFixed(2)} mm/dia` : '--'}</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">ET0 Acumulada (+14d)</div>
        <div class="kpi-value">${next14d !== null ? `${next14d.toFixed(1)} mm` : 'Dado indisponível'}</div>
        <div class="kpi-sub">Horizonte estendido</div>
      </div>
    </div>

    <div class="ws-card">
      <div class="ws-card-header">
        <div class="ws-card-title">Evolução e Comparação Diária de ET0 (mm/dia)</div>
      </div>
      <div class="chart-container chart-container-lg"><canvas id="chart-et0"></canvas></div>
    </div>
  `;

  renderChart('chart-et0', {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'ET0 FAO-56 (mm/dia)',
          data: values,
          backgroundColor: values.map((_, i) => (startD + i < todayDailyIndex ? 'rgba(168,181,199,0.55)' : 'rgba(54, 182, 107, 0.78)')),
          borderRadius: 6
        }
      ]
    }
  });

  container.querySelector('#btn-exp-et0').addEventListener('click', () => exportChartPng('chart-et0', 'evapotranspiracao-et0.png'));
}
