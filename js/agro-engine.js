/**
 * WEATHER STUDIO — Motor Agro Intelligence
 * VPD (Déficit de Pressão de Vapor), Condições de Plantio, Alertas Calculados e Calendário
 */
import { formatTemp, formatRain, formatWind } from './settings.js';
import { getWeatherDescription, formatDateBR, escapeHtml } from './weather-icons.js';
import { evaluateSprayingHour } from './spraying.js';

/**
 * Calcula Déficit de Pressão de Vapor (VPD) em kPa via equação de Tetens.
 */
export function calculateVPD(tempC, rhPct) {
  if (
    tempC === null ||
    tempC === undefined ||
    rhPct === null ||
    rhPct === undefined ||
    Number.isNaN(Number(tempC)) ||
    Number.isNaN(Number(rhPct))
  ) {
    return null;
  }
  const t = Number(tempC);
  const rh = Math.max(0, Math.min(100, Number(rhPct)));
  const es = 0.6108 * Math.exp((17.27 * t) / (t + 237.3));
  const ea = es * (rh / 100);
  return Math.max(0, es - ea);
}

export function classifyVPD(vpd) {
  if (vpd === null) return { label: 'Dado indisponível', badge: 'ws-badge-neutral' };
  if (vpd < 0.4) return { label: 'Baixo (alta umidade)', badge: 'ws-badge-info' };
  if (vpd <= 1.6) return { label: 'Faixa moderada (0.4–1.6 kPa)', badge: 'ws-badge-success' };
  return { label: 'Elevado (demanda atmosférica alta)', badge: 'ws-badge-warning' };
}

/**
 * Avalia tendência das condições para plantio com base em critérios configuráveis.
 */
export function evaluatePlantingConditions(weatherData, criteria) {
  const { hourly, daily, nowHourlyIndex, todayDailyIndex } = weatherData;
  const soilMoist = hourly.soil_moisture_3_to_9cm?.[nowHourlyIndex] ?? hourly.soil_moisture_1_to_3cm?.[nowHourlyIndex] ?? null;
  const soilTemp = hourly.soil_temperature_6cm?.[nowHourlyIndex] ?? hourly.soil_temperature_0cm?.[nowHourlyIndex] ?? null;
  const airTemp = weatherData.current?.temperature_2m ?? null;

  let rainNext7d = 0;
  let et0Next7d = 0;
  let validDays = 0;
  for (let i = todayDailyIndex; i < Math.min(todayDailyIndex + 7, (daily.time || []).length); i++) {
    const r = daily.precipitation_sum?.[i];
    const e = daily.et0_fao_evapotranspiration?.[i];
    if (r !== null && r !== undefined) rainNext7d += Number(r);
    if (e !== null && e !== undefined) et0Next7d += Number(e);
    validDays++;
  }

  const reasons = [];
  let score = 0;
  let checks = 0;

  if (soilMoist !== null) {
    checks++;
    if (soilMoist >= criteria.soilMoistureMin && soilMoist <= criteria.soilMoistureMax) {
      score += 2;
      reasons.push(`Umidade do solo estimada (${(soilMoist * 100).toFixed(1)}%) dentro da faixa configurada.`);
    } else {
      reasons.push(`Umidade do solo estimada (${(soilMoist * 100).toFixed(1)}%) fora da faixa (${(criteria.soilMoistureMin * 100).toFixed(0)}%–${(criteria.soilMoistureMax * 100).toFixed(0)}%).`);
    }
  }

  if (soilTemp !== null) {
    checks++;
    if (soilTemp >= criteria.soilTempMinC && soilTemp <= criteria.soilTempMaxC) {
      score += 2;
      reasons.push(`Temperatura do solo (${soilTemp.toFixed(1)}°C) compatível com o critério.`);
    } else {
      reasons.push(`Temperatura do solo (${soilTemp.toFixed(1)}°C) fora da faixa ideal configurada.`);
    }
  }

  if (airTemp !== null) {
    checks++;
    if (airTemp >= criteria.airTempMinC && airTemp <= criteria.airTempMaxC) {
      score += 1;
    } else {
      reasons.push(`Temperatura do ar (${airTemp.toFixed(1)}°C) em atenção para o critério.`);
    }
  }

  if (validDays > 0) {
    checks++;
    if (rainNext7d >= criteria.rain7dMinMm && rainNext7d <= criteria.rain7dMaxMm) {
      score += 2;
      reasons.push(`Previsão de chuva em 7 dias (${rainNext7d.toFixed(1)} mm) dentro do intervalo.`);
    } else if (rainNext7d < criteria.rain7dMinMm) {
      reasons.push(`Baixa precipitação prevista para 7 dias (${rainNext7d.toFixed(1)} mm).`);
    } else {
      reasons.push(`Volume elevado de chuva previsto para 7 dias (${rainNext7d.toFixed(1)} mm).`);
    }
  }

  let status = 'Atenção às condições';
  let badge = 'ws-badge-warning';
  if (checks > 0 && score >= checks * 1.5) {
    status = 'Condições aparentemente favoráveis';
    badge = 'ws-badge-success';
  } else if (checks > 0 && score <= checks * 0.6) {
    status = 'Condições desfavoráveis';
    badge = 'ws-badge-danger';
  }

  return {
    status,
    badge,
    soilMoist,
    soilTemp,
    airTemp,
    rainNext7d,
    et0Next7d,
    reasons
  };
}

/**
 * Motor de Alertas Calculados pelo Aplicativo (diferenciados de alertas oficiais).
 */
export function computeWeatherAlerts(weatherData, settings) {
  const alerts = [];
  const { hourly, nowHourlyIndex, current } = weatherData;
  const limits = settings.alertLimits;

  const next24Start = nowHourlyIndex;
  const next24End = Math.min(nowHourlyIndex + 24, (hourly.time || []).length);

  let maxRainH = 0;
  let maxGust = 0;
  let maxTemp = -Infinity;
  let minRh = Infinity;

  for (let i = next24Start; i < next24End; i++) {
    const p = hourly.precipitation?.[i] ?? 0;
    const g = hourly.wind_gusts_10m?.[i] ?? 0;
    const t = hourly.temperature_2m?.[i];
    const rh = hourly.relative_humidity_2m?.[i];
    if (p > maxRainH) maxRainH = p;
    if (g > maxGust) maxGust = g;
    if (t !== null && t !== undefined && t > maxTemp) maxTemp = t;
    if (rh !== null && rh !== undefined && rh < minRh) minRh = rh;
  }

  if (maxRainH >= limits.heavyRainMmH) {
    alerts.push({
      severity: 'warning',
      title: 'Previsão de chuva intensa',
      detail: `Pico horário previsto de ${formatRain(maxRainH, settings.units.rain)}/h nas próximas 24h (limite: ${limits.heavyRainMmH} mm/h).`
    });
  }
  if (maxGust >= limits.highWindKmh) {
    alerts.push({
      severity: 'danger',
      title: 'Rajadas de vento fortes',
      detail: `Rajadas previstas de até ${formatWind(maxGust, settings.units.wind)} nas próximas 24h (limite: ${limits.highWindKmh} km/h).`
    });
  }
  if (maxTemp !== -Infinity && maxTemp >= limits.highTempC) {
    alerts.push({
      severity: 'warning',
      title: 'Temperaturas elevadas',
      detail: `Máxima horária prevista de ${formatTemp(maxTemp, settings.units.temperature)} nas próximas 24h.`
    });
  }
  if (minRh !== Infinity && minRh <= limits.lowHumidityPct) {
    alerts.push({
      severity: 'warning',
      title: 'Umidade relativa baixa',
      detail: `Mínima prevista de ${minRh.toFixed(0)}% nas próximas 24h (atenção à deriva/evaporação).`
    });
  }

  // Condição atual de pulverização
  const sprayNow = evaluateSprayingHour(
    {
      time: current.time,
      temp: current.temperature_2m,
      rh: current.relative_humidity_2m,
      wind: current.wind_speed_10m,
      gust: current.wind_gusts_10m,
      rainProb: hourly.precipitation_probability?.[nowHourlyIndex] ?? 0,
      rainMm: current.precipitation ?? 0
    },
    settings.sprayingLimits
  );

  if (sprayNow.level === 'unfavorable') {
    alerts.push({
      severity: 'danger',
      title: 'Condições desfavoráveis para pulverização agora',
      detail: sprayNow.reasons.join(' • ')
    });
  }

  return alerts;
}

/**
 * Renderiza o Calendário Climático Agrícola (visão semanal/14 dias + aviso de tendência mensal)
 */
export function renderAgroCalendar(container, weatherData, settings) {
  const { daily, todayDailyIndex } = weatherData;
  const times = daily.time || [];
  const forecastDays = times.slice(todayDailyIndex, todayDailyIndex + 14);

  let selectedIdx = 0;

  const renderDetail = (idx) => {
    const absIdx = todayDailyIndex + idx;
    const dateStr = times[absIdx];
    const tMax = daily.temperature_2m_max?.[absIdx];
    const tMin = daily.temperature_2m_min?.[absIdx];
    const rain = daily.precipitation_sum?.[absIdx];
    const rainProb = daily.precipitation_probability_max?.[absIdx];
    const windMax = daily.wind_speed_10m_max?.[absIdx];
    const et0 = daily.et0_fao_evapotranspiration?.[absIdx];
    const code = daily.weather_code?.[absIdx];

    const detailBox = container.querySelector('#ws-cal-detail');
    if (!detailBox) return;

    detailBox.innerHTML = `
      <div class="ws-card-header">
        <div>
          <div class="ws-card-title">Detalhes para ${escapeHtml(formatDateBR(dateStr))}</div>
          <div class="ws-card-subtitle">${escapeHtml(getWeatherDescription(code))}</div>
        </div>
        <span class="ws-badge ${idx < 7 ? 'ws-badge-success' : 'ws-badge-info'}">
          ${idx < 7 ? 'Previsão 7 dias' : 'Tendência estendida (8–14 dias)'}
        </span>
      </div>
      <div class="grid-kpi">
        <div class="ws-card kpi-card"><div class="kpi-label">Máx / Mín</div><div class="kpi-value" style="font-size:1.2rem;">${formatTemp(tMax, settings.units.temperature)} / ${formatTemp(tMin, settings.units.temperature)}</div></div>
        <div class="ws-card kpi-card"><div class="kpi-label">Chuva Prevista</div><div class="kpi-value" style="font-size:1.2rem;">${formatRain(rain, settings.units.rain)}</div><div class="kpi-sub">Prob.: ${rainProb ?? '--'}%</div></div>
        <div class="ws-card kpi-card"><div class="kpi-label">Vento Máximo</div><div class="kpi-value" style="font-size:1.2rem;">${formatWind(windMax, settings.units.wind)}</div></div>
        <div class="ws-card kpi-card"><div class="kpi-label">ET0 Referência</div><div class="kpi-value" style="font-size:1.2rem;">${et0 !== null && et0 !== undefined ? `${et0.toFixed(2)} mm` : 'Dado indisponível'}</div></div>
      </div>
    `;
  };

  container.innerHTML = `
    <div class="ws-card mt-6">
      <div class="ws-card-header">
        <div>
          <div class="ws-card-title">Calendário de Planejamento Climático Agrícola</div>
          <div class="ws-card-subtitle">Selecione um dia para consultar chuva, temperatura, vento e ET0 previstos.</div>
        </div>
        <span class="ws-badge ws-badge-neutral">Janela de 14 dias Open-Meteo</span>
      </div>
      <div class="calendar-grid">
        ${forecastDays
          .map((d, idx) => {
            const absIdx = todayDailyIndex + idx;
            const rain = daily.precipitation_sum?.[absIdx] ?? 0;
            const tMax = daily.temperature_2m_max?.[absIdx];
            const isTrend = idx >= 7;
            return `
              <button type="button" class="calendar-day ${idx === 0 ? 'selected' : ''} ${isTrend ? 'is-trend' : ''}" data-cal-idx="${idx}">
                <div style="font-size:0.74rem;font-weight:700;">${escapeHtml(formatDateBR(d))}</div>
                <div style="font-size:0.86rem;font-weight:700;color:var(--accent-secondary);">${formatTemp(tMax, settings.units.temperature)}</div>
                <div style="font-size:0.72rem;color:var(--text-secondary);">🌧 ${formatRain(rain, settings.units.rain)}</div>
              </button>
            `;
          })
          .join('')}
      </div>
      <div id="ws-cal-detail" class="mt-4"></div>
      <div class="ws-info-banner mt-4">
        <span>ℹ️</span>
        <div>
          <strong>Nota sobre horizonte mensal:</strong> Previsões meteorológicas numéricas possuem maior precisão nos primeiros 7 dias. Dias 8 a 14 representam tendências estendidas do modelo, e horizontes mensais completos dependem de climatologia sazonal (não exibidos como previsão diária exata).
        </div>
      </div>
    </div>
  `;

  renderDetail(selectedIdx);

  container.querySelectorAll('[data-cal-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('[data-cal-idx]').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedIdx = Number(btn.dataset.calIdx);
      renderDetail(selectedIdx);
    });
  });
}
