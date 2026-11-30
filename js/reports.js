/**
 * WEATHER STUDIO — Módulo de Relatórios (PDF e CSV)
 * Separa dados previstos de históricos estimados e observados.
 */
import { formatTemp, formatRain, formatWind } from './settings.js';
import { formatDateBR, getWeatherDescription, escapeHtml } from './weather-icons.js';
import { renderChart, getChartDataUrl } from './charts.js';

export function exportCsvReport(weatherData, state) {
  const { daily, todayDailyIndex } = weatherData;
  const times = daily.time || [];
  const rows = [
    [
      'Data',
      'Classificacao_Dado',
      'Condicao',
      'Temp_Max_C',
      'Temp_Min_C',
      'Chuva_mm',
      'Prob_Chuva_pct',
      'Vento_Max_kmh',
      'Rajada_Max_kmh',
      'ET0_mm'
    ]
  ];

  times.forEach((d, i) => {
    const tipo = i < todayDailyIndex ? 'Historico_Estimado_Modelo' : 'Previsao_Numerica';
    rows.push([
      d,
      tipo,
      getWeatherDescription(daily.weather_code?.[i]),
      daily.temperature_2m_max?.[i] ?? '',
      daily.temperature_2m_min?.[i] ?? '',
      daily.precipitation_sum?.[i] ?? '',
      daily.precipitation_probability_max?.[i] ?? '',
      daily.wind_speed_10m_max?.[i] ?? '',
      daily.wind_gusts_10m_max?.[i] ?? '',
      daily.et0_fao_evapotranspiration?.[i] ?? ''
    ]);
  });

  const csvContent =
    '\uFEFF' +
    rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `weather-studio-${state.location.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPdfReport(weatherData, state, settings) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    return false;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const loc = state.location;
  const cur = weatherData.current || {};
  const { daily, todayDailyIndex } = weatherData;

  doc.setFillColor(7, 20, 38);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('WEATHER STUDIO — Relatório Meteorológico & Agro', 14, 14);
  doc.setFontSize(10);
  doc.text(
    `Local/Propriedade: ${loc.name} (${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)})`,
    14,
    22
  );
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')} | Fonte: ${weatherData.source}`, 14, 28);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text('Condições Atuais', 14, 42);
  doc.setFontSize(10);
  doc.text(
    `Temperatura: ${formatTemp(cur.temperature_2m, settings.units.temperature)} | Sensação: ${formatTemp(cur.apparent_temperature, settings.units.temperature)} | Umidade: ${cur.relative_humidity_2m ?? '--'}%`,
    14,
    49
  );
  doc.text(
    `Vento: ${formatWind(cur.wind_speed_10m, settings.units.wind)} | Rajadas: ${formatWind(cur.wind_gusts_10m, settings.units.wind)} | Pressão: ${cur.surface_pressure ?? '--'} hPa`,
    14,
    55
  );

  // Tabela Previsão 7 dias
  doc.setFontSize(12);
  doc.text('Previsão de 7 Dias (Dados Previstos — Modelo Open-Meteo)', 14, 66);

  let y = 73;
  doc.setFontSize(9);
  doc.setFont(undefined, 'bold');
  doc.text('Data', 14, y);
  doc.text('Condição', 44, y);
  doc.text('Mín / Máx', 95, y);
  doc.text('Chuva', 130, y);
  doc.text('Vento Máx', 155, y);
  doc.text('ET0', 182, y);
  doc.setFont(undefined, 'normal');

  for (let i = todayDailyIndex; i < Math.min(todayDailyIndex + 7, (daily.time || []).length); i++) {
    y += 7;
    doc.text(formatDateBR(daily.time[i]), 14, y);
    doc.text(getWeatherDescription(daily.weather_code?.[i]).slice(0, 26), 44, y);
    doc.text(
      `${formatTemp(daily.temperature_2m_min?.[i], settings.units.temperature)} / ${formatTemp(daily.temperature_2m_max?.[i], settings.units.temperature)}`,
      95,
      y
    );
    doc.text(formatRain(daily.precipitation_sum?.[i], settings.units.rain), 130, y);
    doc.text(formatWind(daily.wind_speed_10m_max?.[i], settings.units.wind), 155, y);
    const et0 = daily.et0_fao_evapotranspiration?.[i];
    doc.text(et0 !== null && et0 !== undefined ? `${et0.toFixed(1)} mm` : '--', 182, y);
  }

  // Gráfico embutido se existir
  const chartUrl = getChartDataUrl('chart-report-preview');
  if (chartUrl) {
    y += 14;
    doc.setFontSize(12);
    doc.text('Gráfico de Temperatura e Precipitação (7 dias)', 14, y);
    doc.addImage(chartUrl, 'PNG', 14, y + 4, 182, 70);
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Nota: Previsões numéricas e estimativas históricas Open-Meteo. Não substituem medições de estações locais ou orientação agronômica.',
    14,
    286
  );

  doc.save(`relatorio-weather-studio-${loc.name.toLowerCase().replace(/\s+/g, '-')}.pdf`);
  return true;
}

export function renderReportsView(container, weatherData, state, settings, onToast) {
  const { daily, todayDailyIndex } = weatherData;
  const times = (daily.time || []).slice(todayDailyIndex, todayDailyIndex + 7);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Relatórios & Exportação de Dados</h2>
        <p>Gere relatórios meteorológicos em PDF com gráficos ou exporte planilhas CSV.</p>
      </div>
      <div class="flex gap-4 flex-wrap">
        <button type="button" class="ws-btn ws-btn-primary" id="btn-dl-pdf">Baixar Relatório PDF</button>
        <button type="button" class="ws-btn ws-btn-secondary" id="btn-dl-csv">Exportar Dados CSV</button>
      </div>
    </div>

    <div class="ws-info-banner mb-4">
      <span>📄</span>
      <div>
        <strong>Rastreabilidade:</strong> Os arquivos exportados identificam separadamente <strong>Histórico Estimado (Modelo)</strong> e <strong>Previsão Numérica</strong>, além da coordenada exata e data da consulta.
      </div>
    </div>

    <div class="ws-card mb-4">
      <div class="ws-card-header">
        <div class="ws-card-title">Prévia do Gráfico do Relatório — ${escapeHtml(state.location.name)}</div>
      </div>
      <div class="chart-container"><canvas id="chart-report-preview"></canvas></div>
    </div>

    <div class="ws-card">
      <div class="ws-card-header">
        <div class="ws-card-title">Resumo Tabular (Previsão 7 Dias)</div>
      </div>
      <div class="ws-table-wrap">
        <table class="ws-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Tipo de Dado</th>
              <th>Condição</th>
              <th>Mín / Máx</th>
              <th>Chuva</th>
              <th>Vento Máx</th>
              <th>ET0</th>
            </tr>
          </thead>
          <tbody>
            ${times
              .map((d, idx) => {
                const i = todayDailyIndex + idx;
                return `
                  <tr>
                    <td><strong>${escapeHtml(formatDateBR(d))}</strong></td>
                    <td><span class="ws-badge ws-badge-info">Previsão</span></td>
                    <td>${escapeHtml(getWeatherDescription(daily.weather_code?.[i]))}</td>
                    <td>${formatTemp(daily.temperature_2m_min?.[i], settings.units.temperature)} / ${formatTemp(daily.temperature_2m_max?.[i], settings.units.temperature)}</td>
                    <td>${formatRain(daily.precipitation_sum?.[i], settings.units.rain)}</td>
                    <td>${formatWind(daily.wind_speed_10m_max?.[i], settings.units.wind)}</td>
                    <td>${daily.et0_fao_evapotranspiration?.[i] !== undefined ? `${daily.et0_fao_evapotranspiration[i].toFixed(2)} mm` : 'Dado indisponível'}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  renderChart('chart-report-preview', {
    type: 'bar',
    data: {
      labels: times.map(formatDateBR),
      datasets: [
        {
          label: 'Chuva Prevista (mm)',
          data: times.map((_, idx) => daily.precipitation_sum?.[todayDailyIndex + idx] ?? 0),
          backgroundColor: 'rgba(89, 213, 242, 0.72)',
          yAxisID: 'y1'
        },
        {
          label: 'Temp. Máxima (°C)',
          data: times.map((_, idx) => daily.temperature_2m_max?.[todayDailyIndex + idx] ?? null),
          type: 'line',
          borderColor: '#3488FF',
          tension: 0.35,
          yAxisID: 'y'
        }
      ]
    },
    options: {
      scales: {
        y: { position: 'left', title: { display: true, text: '°C', color: '#A8B5C7' } },
        y1: { position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, title: { display: true, text: 'mm', color: '#A8B5C7' } }
      }
    }
  });

  container.querySelector('#btn-dl-pdf').addEventListener('click', () => {
    const ok = exportPdfReport(weatherData, state, settings);
    onToast(ok ? 'Relatório PDF gerado com sucesso!' : 'Biblioteca jsPDF indisponível.');
  });

  container.querySelector('#btn-dl-csv').addEventListener('click', () => {
    exportCsvReport(weatherData, state);
    onToast('Arquivo CSV exportado com sucesso!');
  });
}
