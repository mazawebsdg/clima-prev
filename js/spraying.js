/**
 * WEATHER STUDIO — Janela de Pulverização
 * Análise horária configurável com aviso obrigatório de apoio à decisão.
 */
import { formatTemp, formatWind, formatRain, saveSettings } from './settings.js';
import { formatHourBR } from './weather-icons.js';

export function evaluateSprayingHour(slot, limits) {
  const reasons = [];
  let level = 'favorable'; // favorable | attention | unfavorable

  const wind = slot.wind !== null && slot.wind !== undefined ? Number(slot.wind) : null;
  const gust = slot.gust !== null && slot.gust !== undefined ? Number(slot.gust) : null;
  const rh = slot.rh !== null && slot.rh !== undefined ? Number(slot.rh) : null;
  const temp = slot.temp !== null && slot.temp !== undefined ? Number(slot.temp) : null;
  const rainProb = slot.rainProb !== null && slot.rainProb !== undefined ? Number(slot.rainProb) : 0;
  const rainMm = slot.rainMm !== null && slot.rainMm !== undefined ? Number(slot.rainMm) : 0;

  if (rainMm > 0.2 || rainProb > limits.rainProbMax * 1.5) {
    level = 'unfavorable';
    reasons.push(`Chuva prevista (${rainMm.toFixed(1)} mm / ${rainProb}%)`);
  } else if (rainProb > limits.rainProbMax) {
    if (level !== 'unfavorable') level = 'attention';
    reasons.push(`Probabilidade de chuva (${rainProb}%)`);
  }

  if (wind !== null) {
    if (wind > limits.windCautionKmh) {
      level = 'unfavorable';
      reasons.push(`Vento acima do limite (${wind.toFixed(1)} km/h)`);
    } else if (wind > limits.windMaxKmh) {
      if (level !== 'unfavorable') level = 'attention';
      reasons.push(`Vento em atenção (${wind.toFixed(1)} km/h)`);
    }
  }

  if (gust !== null && gust > limits.gustMaxKmh) {
    level = 'unfavorable';
    reasons.push(`Rajadas elevadas (${gust.toFixed(1)} km/h)`);
  }

  if (rh !== null) {
    if (rh < limits.humidityMin) {
      level = 'unfavorable';
      reasons.push(`Umidade muito baixa (${rh.toFixed(0)}%)`);
    } else if (rh > limits.humidityMax) {
      if (level !== 'unfavorable') level = 'attention';
      reasons.push(`Umidade muito alta (${rh.toFixed(0)}%)`);
    }
  }

  if (temp !== null && temp > limits.tempMaxC) {
    if (level !== 'unfavorable') level = 'attention';
    reasons.push(`Temperatura elevada (${temp.toFixed(1)}°C)`);
  }

  if (reasons.length === 0) {
    reasons.push('Parâmetros dentro dos limites configurados');
  }

  const labelMap = {
    favorable: 'Favorável',
    attention: 'Atenção',
    unfavorable: 'Desfavorável'
  };

  const badgeMap = {
    favorable: 'ws-badge-success',
    attention: 'ws-badge-warning',
    unfavorable: 'ws-badge-danger'
  };

  return {
    ...slot,
    level,
    label: labelMap[level],
    badge: badgeMap[level],
    reasons
  };
}

export function getSprayingTimeline24h(weatherData, limits) {
  const { hourly, nowHourlyIndex } = weatherData;
  const slots = [];
  const end = Math.min(nowHourlyIndex + 24, (hourly.time || []).length);

  for (let i = nowHourlyIndex; i < end; i++) {
    slots.push(
      evaluateSprayingHour(
        {
          time: hourly.time[i],
          temp: hourly.temperature_2m?.[i],
          rh: hourly.relative_humidity_2m?.[i],
          wind: hourly.wind_speed_10m?.[i],
          gust: hourly.wind_gusts_10m?.[i],
          rainProb: hourly.precipitation_probability?.[i] ?? 0,
          rainMm: hourly.precipitation?.[i] ?? 0
        },
        limits
      )
    );
  }
  return slots;
}

export function renderSprayingView(container, weatherData, settings, onUpdateSettings) {
  const limits = settings.sprayingLimits;
  const slots = getSprayingTimeline24h(weatherData, limits);

  const favCount = slots.filter((s) => s.level === 'favorable').length;
  const attCount = slots.filter((s) => s.level === 'attention').length;
  const unfavCount = slots.filter((s) => s.level === 'unfavorable').length;

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Janela de Pulverização — Próximas 24h</h2>
        <p>Indicador meteorológico configurável baseado em vento, rajadas, umidade, temperatura e chuva.</p>
      </div>
      <div class="flex gap-4 items-center">
        <span class="ws-badge ws-badge-success">${favCount}h Favoráveis</span>
        <span class="ws-badge ws-badge-warning">${attCount}h Atenção</span>
        <span class="ws-badge ws-badge-danger">${unfavCount}h Desfavoráveis</span>
      </div>
    </div>

    <div class="ws-disclaimer mb-4">
      <span>⚠️</span>
      <div>
        <strong>Aviso Importante de Apoio à Decisão:</strong> Este indicador representa apenas um apoio meteorológico baseado nos limites configurados pelo usuário. Condições classificadas como "Favorável" <strong>não garantem segurança ou eficácia da aplicação</strong>. A pulverização deve sempre respeitar a bula do produto, as normas aplicáveis, as condições locais do talhão (incluindo inversão térmica) e a orientação de profissional habilitado. Não recomendamos produtos químicos, dosagens ou misturas.
      </div>
    </div>

    <div class="ws-card mb-4">
      <div class="ws-card-header">
        <div class="ws-card-title">Linha do Tempo (Próximas 24 Horas)</div>
      </div>
      <div class="spray-timeline">
        ${slots
          .map(
            (s) => `
          <div class="spray-slot status-${s.level}">
            <div class="flex justify-between items-center">
              <strong>${formatHourBR(s.time)}</strong>
              <span class="ws-badge ${s.badge}" style="padding:2px 7px;font-size:0.68rem;">${s.label}</span>
            </div>
            <div>🌡 ${formatTemp(s.temp, settings.units.temperature)} • 💧 ${s.rh ?? '--'}%</div>
            <div>💨 ${formatWind(s.wind, settings.units.wind)} (Raj. ${formatWind(s.gust, settings.units.wind)})</div>
            <div>🌧 ${s.rainProb}% (${formatRain(s.rainMm, settings.units.rain)})</div>
            <div style="color:var(--text-secondary);font-size:0.7rem;line-height:1.3;">${s.reasons.join(' • ')}</div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>

    <div class="ws-card">
      <div class="ws-card-header">
        <div>
          <div class="ws-card-title">Limites Configuráveis da Janela de Pulverização</div>
          <div class="ws-card-subtitle">Ajuste conforme cultura, ponta de pulverização, equipamento e orientação agronômica.</div>
        </div>
      </div>
      <form id="ws-spray-limits-form" class="grid-3">
        <div>
          <label class="ws-label">Vento máx. favorável (km/h)</label>
          <input class="ws-input" type="number" step="0.5" id="lim-wind-max" value="${limits.windMaxKmh}" />
        </div>
        <div>
          <label class="ws-label">Vento máx. atenção (km/h)</label>
          <input class="ws-input" type="number" step="0.5" id="lim-wind-caution" value="${limits.windCautionKmh}" />
        </div>
        <div>
          <label class="ws-label">Rajada máxima (km/h)</label>
          <input class="ws-input" type="number" step="0.5" id="lim-gust-max" value="${limits.gustMaxKmh}" />
        </div>
        <div>
          <label class="ws-label">Umidade mínima (%)</label>
          <input class="ws-input" type="number" step="1" id="lim-rh-min" value="${limits.humidityMin}" />
        </div>
        <div>
          <label class="ws-label">Umidade máxima (%)</label>
          <input class="ws-input" type="number" step="1" id="lim-rh-max" value="${limits.humidityMax}" />
        </div>
        <div>
          <label class="ws-label">Temperatura máxima (°C)</label>
          <input class="ws-input" type="number" step="0.5" id="lim-temp-max" value="${limits.tempMaxC}" />
        </div>
        <div>
          <label class="ws-label">Prob. chuva máx. (%)</label>
          <input class="ws-input" type="number" step="1" id="lim-rain-prob" value="${limits.rainProbMax}" />
        </div>
        <div style="display:flex;align-items:flex-end;">
          <button type="submit" class="ws-btn ws-btn-primary" style="width:100%;">Aplicar Limites</button>
        </div>
      </form>
    </div>
  `;

  container.querySelector('#ws-spray-limits-form').addEventListener('submit', (e) => {
    e.preventDefault();
    settings.sprayingLimits = {
      windMaxKmh: Number(container.querySelector('#lim-wind-max').value),
      windCautionKmh: Number(container.querySelector('#lim-wind-caution').value),
      gustMaxKmh: Number(container.querySelector('#lim-gust-max').value),
      humidityMin: Number(container.querySelector('#lim-rh-min').value),
      humidityMax: Number(container.querySelector('#lim-rh-max').value),
      tempMaxC: Number(container.querySelector('#lim-temp-max').value),
      rainProbMax: Number(container.querySelector('#lim-rain-prob').value)
    };
    saveSettings(settings);
    onUpdateSettings(settings);
  });
}
