/**
 * WEATHER STUDIO — Módulo de Gráficos (Chart.js) e Exportação PNG
 */

const chartRegistry = new Map();

function getThemeColors() {
  const styles = getComputedStyle(document.body);
  return {
    grid: styles.getPropertyValue('--chart-grid').trim() || 'rgba(168, 181, 199, 0.12)',
    tick: styles.getPropertyValue('--chart-tick').trim() || '#A8B5C7',
    text: styles.getPropertyValue('--text-primary').trim() || '#FFFFFF'
  };
}

export function destroyChart(canvasId) {
  const existing = chartRegistry.get(canvasId);
  if (existing) {
    existing.destroy();
    chartRegistry.delete(canvasId);
  }
}

export function renderChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof window.Chart === 'undefined') return null;

  destroyChart(canvasId);
  const colors = getThemeColors();

  const mergedOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        labels: { color: colors.text, usePointStyle: true, boxWidth: 8 }
      },
      tooltip: {
        backgroundColor: 'rgba(7, 20, 38, 0.92)',
        titleColor: '#FFFFFF',
        bodyColor: '#E2E8F0',
        borderColor: 'rgba(89, 213, 242, 0.35)',
        borderWidth: 1,
        padding: 10
      },
      ...(config.options?.plugins || {})
    },
    scales: {
      x: {
        grid: { color: colors.grid },
        ticks: { color: colors.tick, maxRotation: 0, autoSkip: true }
      },
      y: {
        grid: { color: colors.grid },
        ticks: { color: colors.tick }
      },
      ...(config.options?.scales || {})
    }
  };

  const chart = new window.Chart(canvas.getContext('2d'), {
    ...config,
    options: {
      ...config.options,
      ...mergedOptions,
      plugins: mergedOptions.plugins,
      scales: config.options?.scales === false ? undefined : mergedOptions.scales
    }
  });

  chartRegistry.set(canvasId, chart);
  return chart;
}

export function exportChartPng(canvasId, filename = 'weather-studio-grafico.png') {
  const chart = chartRegistry.get(canvasId);
  if (!chart) return false;
  const link = document.createElement('a');
  link.download = filename;
  link.href = chart.toBase64Image('image/png', 1.0);
  link.click();
  return true;
}

export function getChartDataUrl(canvasId) {
  const chart = chartRegistry.get(canvasId);
  return chart ? chart.toBase64Image('image/png', 1.0) : null;
}
