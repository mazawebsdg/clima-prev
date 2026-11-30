/**
 * WEATHER STUDIO — Controlador Principal (SPA, Roteamento, Views e Estado)
 */
import {
  loadSettings,
  saveSettings,
  resetSettings,
  formatTemp,
  formatWind,
  formatRain
} from './settings.js';
import { fetchForecast } from './weather-api.js';
import { getBrowserLocation, initCitySearch } from './geolocation.js';
import {
  getWeatherDescription,
  getWeatherSvg,
  windDegreesToCardinal,
  formatDateBR,
  formatHourBR,
  escapeHtml
} from './weather-icons.js';
import { loadProperties, renderPropertiesView } from './properties.js';
import {
  calculateVPD,
  classifyVPD,
  evaluatePlantingConditions,
  computeWeatherAlerts,
  renderAgroCalendar
} from './agro-engine.js';
import { computeRainfallMetrics, renderRainfallView } from './rainfall.js';
import { renderSprayingView, getSprayingTimeline24h } from './spraying.js';
import { renderSoilView } from './soil.js';
import { renderEvapotranspirationView } from './evapotranspiration.js';
import { renderChart, exportChartPng } from './charts.js';
import { renderMapView } from './maps.js';
import { renderWidgetsView } from './widgets.js';
import { renderReportsView } from './reports.js';

const initialView = window.__WS_INITIAL_VIEW__ || null;

const state = {
  settings: loadSettings(),
  activeView: initialView || loadSettings().defaultModule || 'overview',
  activeEnvironment: initialView === 'agro' ? 'agro' : 'weather',
  activePropertyId: null,
  location: { ...loadSettings().defaultCity },
  weatherData: null,
  loading: false,
  error: null,
  refreshTimer: null
};

// Se houver propriedade favorita cadastrada, podemos mantê-la acessível, mas iniciamos com defaultCity ou favorita
const favProp = loadProperties().find((p) => p.favorite);
if (favProp && initialView === 'agro') {
  state.activePropertyId = favProp.id;
  state.location = {
    name: favProp.name,
    admin1: favProp.state,
    country: favProp.country,
    latitude: favProp.latitude,
    longitude: favProp.longitude,
    timezone: 'auto'
  };
}

function showToast(message) {
  const container = document.getElementById('ws-toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function applyThemeAndEnvironment() {
  document.body.classList.toggle('theme-light', state.settings.theme === 'light');
  document.body.classList.toggle('env-agro', state.activeEnvironment === 'agro');

  if (state.settings.customAccentColor) {
    document.documentElement.style.setProperty('--accent-primary', state.settings.customAccentColor);
  } else {
    document.documentElement.style.removeProperty('--accent-primary');
  }

  document.querySelectorAll('[data-env-switch]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.envSwitch === state.activeEnvironment);
  });

  const themeBtn = document.getElementById('btn-toggle-theme');
  if (themeBtn) {
    themeBtn.title = state.settings.theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro';
    themeBtn.innerHTML = state.settings.theme === 'dark' ? '☀️' : '🌙';
  }
}

function updateSidebarNavState() {
  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    const view = btn.dataset.view;
    btn.classList.toggle('active', view === state.activeView);

    const mod = state.settings.modules;
    const disabled =
      (view === 'weather' && !mod.weather) ||
      (view === 'agro' && !mod.agro) ||
      (view === 'widgets' && !mod.widgets) ||
      (view === 'maps' && !mod.maps) ||
      (view === 'reports' && !mod.reports);
    btn.classList.toggle('is-disabled', disabled);
  });
}

function updateTopbarMeta() {
  const locEl = document.getElementById('topbar-location-text');
  if (locEl) {
    locEl.textContent = state.location.admin1
      ? `${state.location.name}, ${state.location.admin1}`
      : state.location.name;
  }

  const timeEl = document.getElementById('topbar-datetime');
  if (timeEl) {
    timeEl.textContent = new Date().toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  const updEl = document.getElementById('topbar-last-update');
  if (updEl && state.weatherData?.fetchedAt) {
    const dt = new Date(state.weatherData.fetchedAt);
    updEl.textContent = `Atualizado: ${dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  }

  const alertDot = document.getElementById('topbar-alert-dot');
  if (alertDot && state.weatherData) {
    const alerts = computeWeatherAlerts(state.weatherData, state.settings);
    alertDot.style.display = alerts.length > 0 ? 'block' : 'none';
  }
}

function navigateTo(view) {
  state.activeView = view;
  const agroViews = ['agro', 'rainfall', 'wind', 'soil', 'evapotranspiration', 'spraying', 'properties'];
  if (agroViews.includes(view)) {
    state.activeEnvironment = 'agro';
  } else if (['weather', 'hourly', 'daily'].includes(view)) {
    state.activeEnvironment = 'weather';
  }
  applyThemeAndEnvironment();
  updateSidebarNavState();
  closeMobileSidebar();
  renderCurrentView();
}

function closeMobileSidebar() {
  document.getElementById('ws-sidebar')?.classList.remove('open');
  document.getElementById('ws-sidebar-overlay')?.classList.remove('open');
}

async function loadWeatherForLocation(force = false) {
  state.loading = true;
  state.error = null;
  renderCurrentView();

  try {
    const data = await fetchForecast(state.location.latitude, state.location.longitude, {
      forecastDays: 14,
      pastDays: 7,
      ttlMinutes: state.settings.refreshMinutes,
      force
    });
    state.weatherData = data;
    state.loading = false;
    updateTopbarMeta();
    renderCurrentView();
  } catch (err) {
    state.loading = false;
    state.error = err.message || 'Falha ao carregar dados meteorológicos.';
    renderCurrentView();
  }
}

function scheduleAutoRefresh() {
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  const mins = Math.max(5, Number(state.settings.refreshMinutes) || 15);
  state.refreshTimer = setInterval(() => loadWeatherForLocation(true), mins * 60 * 1000);
}

/* ==========================================================================
   RENDERIZADORES DE VIEWS
   ========================================================================== */

function renderCurrentView() {
  const container = document.getElementById('ws-content');
  if (!container) return;

  if (state.loading && !state.weatherData) {
    container.innerHTML = `
      <div class="ws-card" style="padding:40px;text-align:center;">
        <div class="ws-card-title" style="justify-content:center;">Carregando inteligência meteorológica...</div>
        <div class="ws-card-subtitle mt-4">Consultando modelos Open-Meteo para ${escapeHtml(state.location.name)}</div>
      </div>
    `;
    return;
  }

  if (state.error && !state.weatherData) {
    container.innerHTML = `
      <div class="ws-card" style="padding:32px;">
        <div class="ws-badge ws-badge-danger mb-4">Erro de Conexão</div>
        <h3>Não foi possível obter os dados meteorológicos</h3>
        <p class="ws-card-subtitle mt-4">${escapeHtml(state.error)}</p>
        <button type="button" class="ws-btn ws-btn-primary mt-4" id="btn-retry-fetch">Tentar novamente</button>
      </div>
    `;
    container.querySelector('#btn-retry-fetch')?.addEventListener('click', () => loadWeatherForLocation(true));
    return;
  }

  const wd = state.weatherData;
  const s = state.settings;

  switch (state.activeView) {
    case 'overview':
      renderOverviewView(container, wd, s);
      break;
    case 'weather':
      renderWeatherModuleView(container, wd, s);
      break;
    case 'agro':
      renderAgroModuleView(container, wd, s);
      break;
    case 'hourly':
      renderHourlyView(container, wd, s);
      break;
    case 'daily':
      renderDailyView(container, wd, s);
      break;
    case 'rainfall':
      renderRainfallView(container, wd, s, state);
      break;
    case 'wind':
      renderWindView(container, wd, s);
      break;
    case 'soil':
      renderSoilView(container, wd, s);
      break;
    case 'evapotranspiration':
      renderEvapotranspirationView(container, wd);
      break;
    case 'spraying':
      renderSprayingView(container, wd, s, (updated) => {
        state.settings = updated;
        showToast('Limites da janela de pulverização atualizados!');
        renderCurrentView();
      });
      break;
    case 'properties':
      renderPropertiesView(container, state, {
        onToast: showToast,
        onSelectProperty: (prop) => {
          state.activePropertyId = prop.id;
          state.location = {
            name: prop.name,
            admin1: prop.state,
            country: prop.country,
            latitude: prop.latitude,
            longitude: prop.longitude,
            timezone: 'auto'
          };
          showToast(`Monitorando propriedade: ${prop.name}`);
          loadWeatherForLocation(true);
          navigateTo('agro');
        }
      });
      break;
    case 'maps':
      renderMapView(container, state, {
        onSelectProperty: (prop) => {
          state.activePropertyId = prop.id;
          state.location = {
            name: prop.name,
            admin1: prop.state,
            country: prop.country,
            latitude: prop.latitude,
            longitude: prop.longitude,
            timezone: 'auto'
          };
          showToast(`Propriedade selecionada no mapa: ${prop.name}`);
          loadWeatherForLocation(true);
        },
        onSelectCoordinates: (lat, lon) => {
          state.activePropertyId = null;
          state.location = {
            name: `Ponto (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
            admin1: '',
            country: '',
            latitude: lat,
            longitude: lon,
            timezone: 'auto'
          };
          showToast(`Consultando coordenada ${lat}, ${lon}`);
          loadWeatherForLocation(true);
        }
      });
      break;
    case 'reports':
      renderReportsView(container, wd, state, s, showToast);
      break;
    case 'widgets':
      renderWidgetsView(container, state, { onToast: showToast });
      break;
    case 'settings':
      renderSettingsView(container);
      break;
    default:
      renderOverviewView(container, wd, s);
  }
}

/* 1. VISÃO GERAL */
function renderOverviewView(container, wd, s) {
  const cur = wd.current || {};
  const { hourly, daily, nowHourlyIndex, todayDailyIndex } = wd;
  const rainM = computeRainfallMetrics(wd);
  const vpd = calculateVPD(cur.temperature_2m, cur.relative_humidity_2m);
  const spray24 = getSprayingTimeline24h(wd, s.sprayingLimits);
  const favHours = spray24.filter((x) => x.level === 'favorable').length;
  const alerts = computeWeatherAlerts(wd, s);

  const soilTemp = hourly.soil_temperature_6cm?.[nowHourlyIndex] ?? hourly.soil_temperature_0cm?.[nowHourlyIndex];
  const soilMoist = hourly.soil_moisture_3_to_9cm?.[nowHourlyIndex];
  const et0Today = daily.et0_fao_evapotranspiration?.[todayDailyIndex];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Visão Geral — ${escapeHtml(state.location.name)}</h2>
        <p>Síntese integrada de previsão meteorológica convencional e inteligência agroclimática.</p>
      </div>
      <div class="flex gap-4">
        <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" data-go="weather">Abrir Weather</button>
        <button type="button" class="ws-btn ws-btn-primary ws-btn-sm" data-go="agro">Abrir Agro Intelligence</button>
      </div>
    </div>

    <div class="grid-main-side mb-4">
      <div class="weather-hero">
        <div class="hero-left">
          <div class="hero-location">📍 ${escapeHtml(state.location.name)}</div>
          <div class="hero-meta">
            ${escapeHtml([state.location.admin1, state.location.country].filter(Boolean).join(', '))} • Lat ${wd.latitude.toFixed(3)}, Lon ${wd.longitude.toFixed(3)}
          </div>
          <div class="hero-temp-row">
            <div class="hero-temp">${formatTemp(cur.temperature_2m, s.units.temperature)}</div>
            <div>
              <div class="hero-condition">${escapeHtml(getWeatherDescription(cur.weather_code))}</div>
              <div class="hero-meta">Sensação: ${formatTemp(cur.apparent_temperature, s.units.temperature)}</div>
            </div>
          </div>
          <div class="hero-sub">
            <span>Máx: ${formatTemp(daily.temperature_2m_max?.[todayDailyIndex], s.units.temperature)}</span>
            <span>Mín: ${formatTemp(daily.temperature_2m_min?.[todayDailyIndex], s.units.temperature)}</span>
            <span>Umidade: ${cur.relative_humidity_2m ?? '--'}%</span>
            <span>Vento: ${formatWind(cur.wind_speed_10m, s.units.wind)}</span>
          </div>
        </div>
        <div class="hero-icon-wrap">
          ${getWeatherSvg(cur.weather_code, 108, true)}
        </div>
      </div>

      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Central de Alertas Calculados</div>
          <span class="ws-badge ${alerts.length ? 'ws-badge-warning' : 'ws-badge-success'}">${alerts.length} ativo(s)</span>
        </div>
        ${
          alerts.length === 0
            ? '<p class="ws-card-subtitle">Nenhum alerta meteorológico calculado excede os limites configurados para as próximas 24h.</p>'
            : alerts
                .map(
                  (a) => `
                <div class="ws-disclaimer mb-4" style="padding:10px 12px;">
                  <span>${a.severity === 'danger' ? '🔴' : '🟡'}</span>
                  <div><strong>${escapeHtml(a.title)}</strong><br/>${escapeHtml(a.detail)}</div>
                </div>
              `
                )
                .join('')
        }
        <div style="font-size:0.74rem;color:var(--text-muted);margin-top:8px;">
          * Alertas calculados pelo Weather Studio com base nos limites locais; não substituem alertas oficiais (INMET / Defesa Civil).
        </div>
      </div>
    </div>

    <div class="grid-kpi mb-4">
      <div class="ws-card kpi-card">
        <div class="kpi-label">Chuva Prevista (24h)</div>
        <div class="kpi-value">${formatRain(rainM.next24h, s.units.rain)}</div>
        <div class="kpi-sub">Próx. 7 dias: ${formatRain(rainM.next7d, s.units.rain)}</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">Janela de Pulverização</div>
        <div class="kpi-value" style="color:var(--ws-agro-green);">${favHours}h / 24h</div>
        <div class="kpi-sub">Horas favoráveis estimadas</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">Solo (6 cm / 3–9 cm)</div>
        <div class="kpi-value">${formatTemp(soilTemp, s.units.temperature)}</div>
        <div class="kpi-sub">Umidade: ${soilMoist !== null && soilMoist !== undefined ? `${(soilMoist * 100).toFixed(1)}%` : 'Dado indisponível'}</div>
      </div>
      <div class="ws-card kpi-card">
        <div class="kpi-label">ET0 Hoje / VPD</div>
        <div class="kpi-value">${et0Today !== undefined && et0Today !== null ? `${et0Today.toFixed(1)} mm` : 'Indisp.'}</div>
        <div class="kpi-sub">VPD: ${vpd !== null ? `${vpd.toFixed(2)} kPa` : 'Indisp.'}</div>
      </div>
    </div>

    <div class="ws-card">
      <div class="ws-card-header">
        <div class="ws-card-title">Temperatura e Chuva — Próximas 24 Horas</div>
        <span class="ws-card-subtitle">Fonte: ${escapeHtml(wd.source)}</span>
      </div>
      <div class="chart-container"><canvas id="chart-overview-24h"></canvas></div>
    </div>
  `;

  container.querySelectorAll('[data-go]').forEach((b) => {
    b.addEventListener('click', () => navigateTo(b.dataset.go));
  });

  const endH = Math.min(nowHourlyIndex + 24, (hourly.time || []).length);
  renderChart('chart-overview-24h', {
    type: 'bar',
    data: {
      labels: (hourly.time || []).slice(nowHourlyIndex, endH).map(formatHourBR),
      datasets: [
        {
          label: 'Chuva (mm)',
          data: (hourly.precipitation || []).slice(nowHourlyIndex, endH),
          backgroundColor: 'rgba(89, 213, 242, 0.7)',
          yAxisID: 'y1'
        },
        {
          label: 'Temperatura (°C)',
          data: (hourly.temperature_2m || []).slice(nowHourlyIndex, endH),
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
}

/* 2. MÓDULO WEATHER */
function renderWeatherModuleView(container, wd, s) {
  const cur = wd.current || {};
  const { hourly, daily, nowHourlyIndex, todayDailyIndex } = wd;
  const vis = hourly.visibility?.[nowHourlyIndex];
  const uv = hourly.uv_index?.[nowHourlyIndex] ?? daily.uv_index_max?.[todayDailyIndex];
  const rainProb = hourly.precipitation_probability?.[nowHourlyIndex];

  const endH = Math.min(nowHourlyIndex + 24, (hourly.time || []).length);
  const next24Times = (hourly.time || []).slice(nowHourlyIndex, endH);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Módulo Weather — Previsão Meteorológica</h2>
        <p>Condições atuais, variáveis atmosféricas completas e previsão horária e de 7 dias.</p>
      </div>
      <span class="ws-badge ws-badge-info">Fonte: Open-Meteo Forecast</span>
    </div>

    <div class="weather-hero mb-4">
      <div class="hero-left">
        <div class="hero-location">📍 ${escapeHtml(state.location.name)}</div>
        <div class="hero-meta">
          ${escapeHtml([state.location.admin1, state.location.country].filter(Boolean).join(' • '))} • Fuso: ${escapeHtml(wd.timezone)}
        </div>
        <div class="hero-temp-row">
          <div class="hero-temp">${formatTemp(cur.temperature_2m, s.units.temperature)}</div>
          <div>
            <div class="hero-condition">${escapeHtml(getWeatherDescription(cur.weather_code))}</div>
            <div class="hero-meta">Sensação térmica: ${formatTemp(cur.apparent_temperature, s.units.temperature)}</div>
          </div>
        </div>
        <div class="hero-sub">
          <span>Mínima: ${formatTemp(daily.temperature_2m_min?.[todayDailyIndex], s.units.temperature)}</span>
          <span>Máxima: ${formatTemp(daily.temperature_2m_max?.[todayDailyIndex], s.units.temperature)}</span>
          <span>Horário local: ${formatHourBR(cur.time)}</span>
        </div>
      </div>
      <div class="hero-icon-wrap">
        ${getWeatherSvg(cur.weather_code, 116, true)}
      </div>
    </div>

    <div class="grid-kpi mb-4">
      <div class="ws-card kpi-card"><div class="kpi-label">Umidade Relativa</div><div class="kpi-value">${cur.relative_humidity_2m ?? 'Dado indisponível'}%</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Pressão Atmosférica</div><div class="kpi-value">${cur.surface_pressure !== undefined ? `${cur.surface_pressure.toFixed(0)} hPa` : 'Dado indisponível'}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Vento</div><div class="kpi-value">${formatWind(cur.wind_speed_10m, s.units.wind)}</div><div class="kpi-sub">Direção: ${windDegreesToCardinal(cur.wind_direction_10m)} (${cur.wind_direction_10m ?? '--'}°)</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Rajadas</div><div class="kpi-value">${formatWind(cur.wind_gusts_10m, s.units.wind)}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Índice UV</div><div class="kpi-value">${uv !== null && uv !== undefined ? uv.toFixed(1) : 'Dado indisponível'}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Prob. de Chuva</div><div class="kpi-value">${rainProb !== null && rainProb !== undefined ? `${rainProb}%` : 'Dado indisponível'}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Precipitação Atual</div><div class="kpi-value">${formatRain(cur.precipitation, s.units.rain)}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Visibilidade</div><div class="kpi-value">${vis !== null && vis !== undefined ? `${(vis / 1000).toFixed(1)} km` : 'Dado indisponível'}</div></div>
    </div>

    <div class="ws-card mb-4">
      <div class="ws-card-header">
        <div class="ws-card-title">Próximas 24 Horas</div>
      </div>
      <div class="hourly-strip">
        ${next24Times
          .map((t, idx) => {
            const i = nowHourlyIndex + idx;
            return `
              <div class="hour-pill ${idx === 0 ? 'now' : ''}">
                <div class="hour-time">${idx === 0 ? 'Agora' : formatHourBR(t)}</div>
                ${getWeatherSvg(hourly.weather_code?.[i], 36, false)}
                <div class="hour-temp">${formatTemp(hourly.temperature_2m?.[i], s.units.temperature)}</div>
                <div class="hour-rain">💧 ${hourly.precipitation_probability?.[i] ?? 0}%</div>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>

    <div class="grid-2">
      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Previsão de 7 Dias</div>
        </div>
        <div class="daily-list">
          ${Array.from({ length: 7 })
            .map((_, idx) => {
              const i = todayDailyIndex + idx;
              if (!daily.time?.[i]) return '';
              return `
                <div class="daily-row">
                  <strong>${idx === 0 ? 'Hoje' : escapeHtml(formatDateBR(daily.time[i]))}</strong>
                  ${getWeatherSvg(daily.weather_code?.[i], 32, false)}
                  <span style="font-size:0.82rem;color:var(--text-secondary);">${escapeHtml(getWeatherDescription(daily.weather_code?.[i]))}</span>
                  <span class="daily-rain-col" style="font-size:0.8rem;color:var(--accent-secondary);">🌧 ${daily.precipitation_probability_max?.[i] ?? 0}%</span>
                  <span style="text-align:right;font-weight:700;">${formatTemp(daily.temperature_2m_min?.[i], s.units.temperature)} / ${formatTemp(daily.temperature_2m_max?.[i], s.units.temperature)}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Gráfico de Temperatura e Chuva (7 Dias)</div>
          <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-exp-w7">PNG</button>
        </div>
        <div class="chart-container"><canvas id="chart-weather-7d"></canvas></div>
      </div>
    </div>
  `;

  const dLabels = (daily.time || []).slice(todayDailyIndex, todayDailyIndex + 7).map(formatDateBR);
  renderChart('chart-weather-7d', {
    type: 'bar',
    data: {
      labels: dLabels,
      datasets: [
        {
          label: 'Precipitação (mm)',
          data: (daily.precipitation_sum || []).slice(todayDailyIndex, todayDailyIndex + 7),
          backgroundColor: 'rgba(89, 213, 242, 0.72)',
          yAxisID: 'y1'
        },
        {
          label: 'Máxima (°C)',
          data: (daily.temperature_2m_max || []).slice(todayDailyIndex, todayDailyIndex + 7),
          type: 'line',
          borderColor: '#F59E0B',
          tension: 0.35,
          yAxisID: 'y'
        },
        {
          label: 'Mínima (°C)',
          data: (daily.temperature_2m_min || []).slice(todayDailyIndex, todayDailyIndex + 7),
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

  container.querySelector('#btn-exp-w7')?.addEventListener('click', () => exportChartPng('chart-weather-7d', 'previsao-7-dias.png'));
}

/* 3. MÓDULO AGRO INTELLIGENCE */
function renderAgroModuleView(container, wd, s) {
  const cur = wd.current || {};
  const { hourly, daily, nowHourlyIndex, todayDailyIndex } = wd;
  const rainM = computeRainfallMetrics(wd);
  const vpd = calculateVPD(cur.temperature_2m, cur.relative_humidity_2m);
  const vpdInfo = classifyVPD(vpd);
  const planting = evaluatePlantingConditions(wd, s.plantingCriteria);

  const soilTemp = hourly.soil_temperature_6cm?.[nowHourlyIndex] ?? hourly.soil_temperature_0cm?.[nowHourlyIndex];
  const soilMoist = hourly.soil_moisture_3_to_9cm?.[nowHourlyIndex];
  const et0Today = daily.et0_fao_evapotranspiration?.[todayDailyIndex];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Agro Intelligence — Painel Agrícola</h2>
        <p>Monitoramento agrometeorológico, condições de plantio, VPD, solo e planejamento climático.</p>
      </div>
      <div class="flex gap-4">
        <button type="button" class="ws-btn ws-btn-primary ws-btn-sm" id="btn-go-spray">Janela de Pulverização</button>
        <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-go-props">Minhas Propriedades</button>
      </div>
    </div>

    <div class="agro-hero mb-4">
      <div>
        <div class="ws-badge ws-badge-success mb-4">Ambiente Agro Ativo</div>
        <h3 style="font-size:1.35rem;">${escapeHtml(state.location.name)}</h3>
        <div class="ws-card-subtitle">
          Lat ${wd.latitude.toFixed(4)} • Lon ${wd.longitude.toFixed(4)} • Elevação: ${wd.elevation ?? '--'} m
        </div>
      </div>
      <div class="flex gap-4 flex-wrap">
        <div>
          <div style="font-size:0.74rem;opacity:0.8;">Temperatura / Sensação</div>
          <div style="font-size:1.6rem;font-weight:800;">${formatTemp(cur.temperature_2m, s.units.temperature)} <span style="font-size:0.9rem;font-weight:500;">(${formatTemp(cur.apparent_temperature, s.units.temperature)})</span></div>
        </div>
        <div>
          <div style="font-size:0.74rem;opacity:0.8;">VPD Calculado</div>
          <div style="font-size:1.6rem;font-weight:800;">${vpd !== null ? `${vpd.toFixed(2)} kPa` : 'Indisp.'}</div>
        </div>
      </div>
    </div>

    <div class="grid-kpi mb-4">
      <div class="ws-card kpi-card"><div class="kpi-label">Umidade do Ar</div><div class="kpi-value">${cur.relative_humidity_2m ?? '--'}%</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Vento & Rajadas</div><div class="kpi-value">${formatWind(cur.wind_speed_10m, s.units.wind)}</div><div class="kpi-sub">Raj.: ${formatWind(cur.wind_gusts_10m, s.units.wind)} • ${windDegreesToCardinal(cur.wind_direction_10m)}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Chuva Acumulada (-7d Est.)</div><div class="kpi-value">${formatRain(rainM.past7d, s.units.rain)}</div><div class="kpi-sub">Próx. 7d: ${formatRain(rainM.next7d, s.units.rain)}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Temp. Solo (6 cm)</div><div class="kpi-value">${formatTemp(soilTemp, s.units.temperature)}</div><div class="kpi-sub">Estimativa de modelo</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">Umidade Solo (3–9 cm)</div><div class="kpi-value">${soilMoist !== null && soilMoist !== undefined ? `${(soilMoist * 100).toFixed(1)}%` : 'Dado indisponível'}</div><div class="kpi-sub">${soilMoist !== null && soilMoist !== undefined ? `${soilMoist.toFixed(3)} m³/m³` : ''}</div></div>
      <div class="ws-card kpi-card"><div class="kpi-label">ET0 Hoje</div><div class="kpi-value">${et0Today !== undefined && et0Today !== null ? `${et0Today.toFixed(2)} mm` : 'Dado indisponível'}</div><div class="kpi-sub"><span class="ws-badge ${vpdInfo.badge}" style="padding:2px 6px;">${vpdInfo.label}</span></div></div>
    </div>

    <!-- Condições para Plantio -->
    <div class="ws-card mb-4">
      <div class="ws-card-header">
        <div>
          <div class="ws-card-title">Condições para Plantio (${escapeHtml(s.plantingCriteria.crop)})</div>
          <div class="ws-card-subtitle">Painel de apoio baseado em umidade/temperatura do solo, temperatura do ar, chuva prevista e ET0.</div>
        </div>
        <span class="ws-badge ${planting.badge}">${escapeHtml(planting.status)}</span>
      </div>
      <div class="grid-2">
        <div>
          <ul style="padding-left:18px;font-size:0.86rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:6px;">
            ${planting.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
          </ul>
          <div class="ws-disclaimer mt-4">
            <span>⚠️</span>
            <div>Este indicador não constitui recomendação agronômica definitiva. Avalie tipo de solo, palhada, umidade real no sulco e orientação técnica.</div>
          </div>
        </div>
        <form id="ws-planting-form" class="grid-2" style="gap:10px;">
          <div>
            <label class="ws-label">Cultura de referência</label>
            <select class="ws-select" id="pl-crop">
              ${['Soja', 'Milho', 'Algodão', 'Café', 'Trigo', 'Personalizado']
                .map((c) => `<option value="${c}" ${s.plantingCriteria.crop === c ? 'selected' : ''}>${c}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label class="ws-label">Temp. Solo Mín (°C)</label>
            <input class="ws-input" type="number" id="pl-stmin" value="${s.plantingCriteria.soilTempMinC}" />
          </div>
          <div>
            <label class="ws-label">Umidade Solo Mín (m³/m³)</label>
            <input class="ws-input" type="number" step="0.01" id="pl-smmin" value="${s.plantingCriteria.soilMoistureMin}" />
          </div>
          <div>
            <label class="ws-label">Chuva 7d Mín (mm)</label>
            <input class="ws-input" type="number" id="pl-rmin" value="${s.plantingCriteria.rain7dMinMm}" />
          </div>
          <div style="grid-column:1 / -1;">
            <button type="submit" class="ws-btn ws-btn-primary ws-btn-sm">Atualizar Critérios de Plantio</button>
          </div>
        </form>
      </div>
    </div>

    <div id="ws-agro-calendar-mount"></div>
  `;

  container.querySelector('#btn-go-spray').addEventListener('click', () => navigateTo('spraying'));
  container.querySelector('#btn-go-props').addEventListener('click', () => navigateTo('properties'));

  container.querySelector('#ws-planting-form').addEventListener('submit', (e) => {
    e.preventDefault();
    s.plantingCriteria.crop = container.querySelector('#pl-crop').value;
    s.plantingCriteria.soilTempMinC = Number(container.querySelector('#pl-stmin').value);
    s.plantingCriteria.soilMoistureMin = Number(container.querySelector('#pl-smmin').value);
    s.plantingCriteria.rain7dMinMm = Number(container.querySelector('#pl-rmin').value);
    saveSettings(s);
    showToast('Critérios de plantio atualizados!');
    renderCurrentView();
  });

  renderAgroCalendar(container.querySelector('#ws-agro-calendar-mount'), wd, s);
}

/* 4. PREVISÃO POR HORA */
function renderHourlyView(container, wd, s) {
  const { hourly, nowHourlyIndex } = wd;
  const endH = Math.min(nowHourlyIndex + 48, (hourly.time || []).length);
  const times = (hourly.time || []).slice(nowHourlyIndex, endH);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Previsão por Hora (48h)</h2>
        <p>Detalhamento horário de temperatura, umidade, ponto de orvalho, vento e precipitação.</p>
      </div>
      <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-exp-hourly">Exportar Gráfico (PNG)</button>
    </div>

    <div class="ws-card mb-4">
      <div class="chart-container chart-container-lg"><canvas id="chart-hourly-full"></canvas></div>
    </div>

    <div class="ws-card">
      <div class="ws-table-wrap">
        <table class="ws-table">
          <thead>
            <tr>
              <th>Hora</th>
              <th>Condição</th>
              <th>Temp.</th>
              <th>Umidade</th>
              <th>Chuva (Prob.)</th>
              <th>Vento / Rajada</th>
            </tr>
          </thead>
          <tbody>
            ${times
              .slice(0, 24)
              .map((t, idx) => {
                const i = nowHourlyIndex + idx;
                return `
                  <tr>
                    <td><strong>${formatHourBR(t)}</strong> <span style="color:var(--text-muted);font-size:0.74rem;">(${t.slice(8, 10)}/${t.slice(5, 7)})</span></td>
                    <td>${escapeHtml(getWeatherDescription(hourly.weather_code?.[i]))}</td>
                    <td>${formatTemp(hourly.temperature_2m?.[i], s.units.temperature)}</td>
                    <td>${hourly.relative_humidity_2m?.[i] ?? '--'}%</td>
                    <td>${formatRain(hourly.precipitation?.[i], s.units.rain)} (${hourly.precipitation_probability?.[i] ?? 0}%)</td>
                    <td>${formatWind(hourly.wind_speed_10m?.[i], s.units.wind)} / ${formatWind(hourly.wind_gusts_10m?.[i], s.units.wind)}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  renderChart('chart-hourly-full', {
    type: 'line',
    data: {
      labels: times.map(formatHourBR),
      datasets: [
        { label: 'Temperatura (°C)', data: (hourly.temperature_2m || []).slice(nowHourlyIndex, endH), borderColor: '#F59E0B', tension: 0.35, yAxisID: 'y' },
        { label: 'Umidade (%)', data: (hourly.relative_humidity_2m || []).slice(nowHourlyIndex, endH), borderColor: '#59D5F2', tension: 0.35, yAxisID: 'y1' }
      ]
    },
    options: {
      scales: {
        y: { position: 'left', title: { display: true, text: '°C', color: '#A8B5C7' } },
        y1: { position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: '%', color: '#A8B5C7' } }
      }
    }
  });

  container.querySelector('#btn-exp-hourly')?.addEventListener('click', () => exportChartPng('chart-hourly-full', 'previsao-horaria.png'));
}

/* 5. PREVISÃO 7 DIAS */
function renderDailyView(container, wd, s) {
  const { daily, todayDailyIndex } = wd;
  const times = (daily.time || []).slice(todayDailyIndex, todayDailyIndex + 7);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Previsão de 7 Dias</h2>
        <p>Visão semanal completa de temperaturas extremas, chuva, vento máximo e radiação/ET0.</p>
      </div>
    </div>

    <div class="ws-card mb-4">
      <div class="ws-table-wrap">
        <table class="ws-table">
          <thead>
            <tr>
              <th>Dia</th>
              <th>Condição</th>
              <th>Mínima</th>
              <th>Máxima</th>
              <th>Chuva (Prob.)</th>
              <th>Vento Máx</th>
              <th>UV Máx</th>
              <th>ET0</th>
            </tr>
          </thead>
          <tbody>
            ${times
              .map((d, idx) => {
                const i = todayDailyIndex + idx;
                return `
                  <tr>
                    <td><strong>${idx === 0 ? 'Hoje' : escapeHtml(formatDateBR(d))}</strong></td>
                    <td>${escapeHtml(getWeatherDescription(daily.weather_code?.[i]))}</td>
                    <td>${formatTemp(daily.temperature_2m_min?.[i], s.units.temperature)}</td>
                    <td>${formatTemp(daily.temperature_2m_max?.[i], s.units.temperature)}</td>
                    <td>${formatRain(daily.precipitation_sum?.[i], s.units.rain)} (${daily.precipitation_probability_max?.[i] ?? 0}%)</td>
                    <td>${formatWind(daily.wind_speed_10m_max?.[i], s.units.wind)}</td>
                    <td>${daily.uv_index_max?.[i] !== undefined ? daily.uv_index_max[i].toFixed(1) : '--'}</td>
                    <td>${daily.et0_fao_evapotranspiration?.[i] !== undefined ? `${daily.et0_fao_evapotranspiration[i].toFixed(2)} mm` : '--'}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* 6. MONITORAMENTO DE VENTO */
function renderWindView(container, wd, s) {
  const cur = wd.current || {};
  const { hourly, daily, nowHourlyIndex, todayDailyIndex } = wd;
  const deg = cur.wind_direction_10m ?? 0;
  const spdKmh = cur.wind_speed_10m;
  const gstKmh = cur.wind_gusts_10m;
  const spdMs = spdKmh !== null && spdKmh !== undefined ? (spdKmh / 3.6).toFixed(1) : '--';
  const gstMs = gstKmh !== null && gstKmh !== undefined ? (gstKmh / 3.6).toFixed(1) : '--';

  const startH = Math.max(0, nowHourlyIndex - 12);
  const endH = Math.min(nowHourlyIndex + 24, (hourly.time || []).length);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Monitoramento de Vento Agrícola</h2>
        <p>Velocidade, rajadas e direção em km/h e m/s para segurança operacional no campo.</p>
      </div>
      <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-exp-wind">Exportar Gráfico (PNG)</button>
    </div>

    <div class="grid-main-side mb-4">
      <div class="grid-kpi">
        <div class="ws-card kpi-card">
          <div class="kpi-label">Velocidade Atual</div>
          <div class="kpi-value">${spdKmh !== undefined ? `${spdKmh.toFixed(1)} km/h` : 'Dado indisponível'}</div>
          <div class="kpi-sub">Equivalente: ${spdMs} m/s</div>
        </div>
        <div class="ws-card kpi-card">
          <div class="kpi-label">Rajadas Atuais</div>
          <div class="kpi-value">${gstKmh !== undefined ? `${gstKmh.toFixed(1)} km/h` : 'Dado indisponível'}</div>
          <div class="kpi-sub">Equivalente: ${gstMs} m/s</div>
        </div>
        <div class="ws-card kpi-card">
          <div class="kpi-label">Direção Predominante</div>
          <div class="kpi-value">${windDegreesToCardinal(deg)}</div>
          <div class="kpi-sub">Azimute: ${deg}°</div>
        </div>
        <div class="ws-card kpi-card">
          <div class="kpi-label">Máxima Hoje (Previsão)</div>
          <div class="kpi-value">${formatWind(daily.wind_speed_10m_max?.[todayDailyIndex], s.units.wind)}</div>
          <div class="kpi-sub">Raj. máx: ${formatWind(daily.wind_gusts_10m_max?.[todayDailyIndex], s.units.wind)}</div>
        </div>
      </div>

      <div class="ws-card compass-wrap">
        <div class="ws-card-title">Bússola de Direção do Vento</div>
        <svg class="compass-svg" viewBox="0 0 150 150" aria-label="Bússola de vento">
          <circle cx="75" cy="75" r="64" fill="none" stroke="rgba(168,181,199,0.28)" stroke-width="2" />
          <circle cx="75" cy="75" r="46" fill="none" stroke="rgba(168,181,199,0.12)" stroke-dasharray="4 4" />
          <text x="75" y="22" text-anchor="middle" fill="#59D5F2" font-size="12" font-weight="700">N</text>
          <text x="132" y="79" text-anchor="middle" fill="#A8B5C7" font-size="11" font-weight="600">L</text>
          <text x="75" y="138" text-anchor="middle" fill="#A8B5C7" font-size="11" font-weight="600">S</text>
          <text x="18" y="79" text-anchor="middle" fill="#A8B5C7" font-size="11" font-weight="600">O</text>
          <g class="compass-needle" style="transform:rotate(${deg}deg);">
            <polygon points="75,26 82,75 75,68 68,75" fill="#36B66B" />
            <polygon points="75,124 81,75 75,82 69,75" fill="#64748B" />
            <circle cx="75" cy="75" r="5" fill="#FFFFFF" />
          </g>
        </svg>
        <div class="ws-card-subtitle">Vento soprando de <strong>${windDegreesToCardinal(deg)} (${deg}°)</strong></div>
      </div>
    </div>

    <div class="ws-card">
      <div class="ws-card-header">
        <div class="ws-card-title">Histórico Recente (-12h) & Previsão Horária (+24h)</div>
      </div>
      <div class="chart-container chart-container-lg"><canvas id="chart-wind-timeline"></canvas></div>
    </div>
  `;

  renderChart('chart-wind-timeline', {
    type: 'line',
    data: {
      labels: (hourly.time || []).slice(startH, endH).map(formatHourBR),
      datasets: [
        { label: 'Velocidade (km/h)', data: (hourly.wind_speed_10m || []).slice(startH, endH), borderColor: '#36B66B', tension: 0.35 },
        { label: 'Rajadas (km/h)', data: (hourly.wind_gusts_10m || []).slice(startH, endH), borderColor: '#F59E0B', borderDash: [5, 4], tension: 0.35 }
      ]
    }
  });

  container.querySelector('#btn-exp-wind')?.addEventListener('click', () => exportChartPng('chart-wind-timeline', 'monitoramento-vento.png'));
}

/* 7. CONFIGURAÇÕES & PAINEL ADMINISTRATIVO */
function renderSettingsView(container) {
  const s = state.settings;
  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Configurações & Painel Administrativo</h2>
        <p>Personalize unidades, limites de alertas, módulos ativos e parâmetros locais.</p>
      </div>
      <button type="button" class="ws-btn ws-btn-danger ws-btn-sm" id="btn-reset-settings">Restaurar Padrões</button>
    </div>

    <div class="ws-info-banner mb-4">
      <span>🔐</span>
      <div>
        <strong>Separação Local vs. Backend:</strong> Preferências de interface, unidades e limites locais são salvos no navegador (<code>localStorage</code>) sem dados sensíveis. Recursos multiusuário, controle de permissões (RBAC) e notificações automáticas por WhatsApp/E-mail requerem backend dedicado com autenticação apropriada.
      </div>
    </div>

    <form id="ws-settings-form" class="grid-2">
      <div class="ws-card" style="display:flex;flex-direction:column;gap:12px;">
        <div class="ws-card-title">Preferências Gerais & Unidades</div>
        <div>
          <label class="ws-label">Tema Visual</label>
          <select class="ws-select" id="cfg-theme">
            <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Escuro (Dark SaaS)</option>
            <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Claro (Light SaaS)</option>
          </select>
        </div>
        <div class="grid-3" style="gap:10px;">
          <div>
            <label class="ws-label">Temperatura</label>
            <select class="ws-select" id="cfg-u-temp">
              <option value="C" ${s.units.temperature === 'C' ? 'selected' : ''}>°C</option>
              <option value="F" ${s.units.temperature === 'F' ? 'selected' : ''}>°F</option>
            </select>
          </div>
          <div>
            <label class="ws-label">Vento</label>
            <select class="ws-select" id="cfg-u-wind">
              <option value="kmh" ${s.units.wind === 'kmh' ? 'selected' : ''}>km/h</option>
              <option value="ms" ${s.units.wind === 'ms' ? 'selected' : ''}>m/s</option>
            </select>
          </div>
          <div>
            <label class="ws-label">Chuva</label>
            <select class="ws-select" id="cfg-u-rain">
              <option value="mm" ${s.units.rain === 'mm' ? 'selected' : ''}>mm</option>
              <option value="in" ${s.units.rain === 'in' ? 'selected' : ''}>in</option>
            </select>
          </div>
        </div>
        <div>
          <label class="ws-label">Intervalo de Atualização (minutos)</label>
          <input class="ws-input" type="number" min="5" max="120" id="cfg-refresh" value="${s.refreshMinutes}" />
        </div>
        <div>
          <label class="ws-label">Módulos Ativos</label>
          <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:0.84rem;">
            <label><input type="checkbox" id="mod-weather" ${s.modules.weather ? 'checked' : ''} /> Weather</label>
            <label><input type="checkbox" id="mod-agro" ${s.modules.agro ? 'checked' : ''} /> Agro</label>
            <label><input type="checkbox" id="mod-maps" ${s.modules.maps ? 'checked' : ''} /> Mapas</label>
            <label><input type="checkbox" id="mod-reports" ${s.modules.reports ? 'checked' : ''} /> Relatórios</label>
            <label><input type="checkbox" id="mod-widgets" ${s.modules.widgets ? 'checked' : ''} /> Widgets</label>
          </div>
        </div>
      </div>

      <div class="ws-card" style="display:flex;flex-direction:column;gap:12px;">
        <div class="ws-card-title">Limites de Alertas Calculados</div>
        <div class="grid-2" style="gap:10px;">
          <div>
            <label class="ws-label">Chuva intensa (mm/h)</label>
            <input class="ws-input" type="number" id="cfg-al-rain" value="${s.alertLimits.heavyRainMmH}" />
          </div>
          <div>
            <label class="ws-label">Rajada forte (km/h)</label>
            <input class="ws-input" type="number" id="cfg-al-wind" value="${s.alertLimits.highWindKmh}" />
          </div>
          <div>
            <label class="ws-label">Temperatura elevada (°C)</label>
            <input class="ws-input" type="number" id="cfg-al-temp" value="${s.alertLimits.highTempC}" />
          </div>
          <div>
            <label class="ws-label">Umidade baixa (%)</label>
            <input class="ws-input" type="number" id="cfg-al-rh" value="${s.alertLimits.lowHumidityPct}" />
          </div>
        </div>
        <button type="submit" class="ws-btn ws-btn-primary mt-4">Salvar Configurações</button>
      </div>
    </form>
  `;

  container.querySelector('#ws-settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    s.theme = container.querySelector('#cfg-theme').value;
    s.units.temperature = container.querySelector('#cfg-u-temp').value;
    s.units.wind = container.querySelector('#cfg-u-wind').value;
    s.units.rain = container.querySelector('#cfg-u-rain').value;
    s.refreshMinutes = Number(container.querySelector('#cfg-refresh').value) || 15;
    s.modules = {
      weather: container.querySelector('#mod-weather').checked,
      agro: container.querySelector('#mod-agro').checked,
      maps: container.querySelector('#mod-maps').checked,
      reports: container.querySelector('#mod-reports').checked,
      widgets: container.querySelector('#mod-widgets').checked
    };
    s.alertLimits = {
      heavyRainMmH: Number(container.querySelector('#cfg-al-rain').value),
      highWindKmh: Number(container.querySelector('#cfg-al-wind').value),
      highTempC: Number(container.querySelector('#cfg-al-temp').value),
      lowHumidityPct: Number(container.querySelector('#cfg-al-rh').value)
    };
    saveSettings(s);
    applyThemeAndEnvironment();
    updateSidebarNavState();
    scheduleAutoRefresh();
    showToast('Configurações salvas!');
    renderCurrentView();
  });

  container.querySelector('#btn-reset-settings').addEventListener('click', () => {
    state.settings = resetSettings();
    applyThemeAndEnvironment();
    updateSidebarNavState();
    showToast('Configurações restauradas para o padrão.');
    renderCurrentView();
  });
}

/* ==========================================================================
   MODAL DE ALERTAS
   ========================================================================== */
function openAlertsModal() {
  const modal = document.getElementById('ws-alerts-modal');
  const body = document.getElementById('ws-alerts-modal-body');
  if (!modal || !body || !state.weatherData) return;

  const alerts = computeWeatherAlerts(state.weatherData, state.settings);
  body.innerHTML = `
    <div class="ws-info-banner mb-4">
      <span>ℹ️</span>
      <div>
        <strong>Alertas Calculados vs. Oficiais:</strong> Os avisos abaixo são calculados pelo Weather Studio a partir dos dados Open-Meteo. Alertas oficiais de órgãos meteorológicos (INMET / Defesa Civil) dependem de integração institucional externa.
      </div>
    </div>
    ${
      alerts.length === 0
        ? '<p class="ws-card-subtitle">Nenhum alerta calculado ativo para as próximas 24h.</p>'
        : alerts
            .map(
              (a) => `
          <div class="ws-disclaimer mb-4">
            <span>${a.severity === 'danger' ? '🔴' : '🟡'}</span>
            <div><strong>${escapeHtml(a.title)}</strong><br/>${escapeHtml(a.detail)}</div>
          </div>
        `
            )
            .join('')
    }
    <div class="ws-card mt-4" style="padding:14px;">
      <div class="ws-card-title" style="font-size:0.86rem;">Notificações E-mail / WhatsApp (Integração Futura)</div>
      <div class="ws-card-subtitle mt-4">Estrutura preparada para disparo via webhook/backend quando conectado a um provedor SMTP ou WhatsApp Business API.</div>
    </div>
  `;
  modal.classList.add('open');
}

/* ==========================================================================
   INICIALIZAÇÃO
   ========================================================================== */
function bootstrap() {
  applyThemeAndEnvironment();
  updateSidebarNavState();

  // Navegação Sidebar
  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.view));
  });

  // Alternância de módulo no Topbar
  document.querySelectorAll('[data-env-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.envSwitch;
      navigateTo(target === 'agro' ? 'agro' : 'weather');
    });
  });

  // Tema claro/escuro
  document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveSettings(state.settings);
    applyThemeAndEnvironment();
    renderCurrentView();
  });

  // Atualizar agora
  document.getElementById('btn-refresh-now')?.addEventListener('click', () => {
    showToast('Atualizando dados meteorológicos...');
    loadWeatherForLocation(true);
  });

  // Busca de cidade
  const searchInput = document.getElementById('ws-city-search');
  const searchDropdown = document.getElementById('ws-search-dropdown');
  if (searchInput && searchDropdown) {
    initCitySearch(searchInput, searchDropdown, (city) => {
      state.activePropertyId = null;
      state.location = city;
      showToast(`Localização alterada para ${city.name}`);
      loadWeatherForLocation(true);
    });
  }

  // Geolocalização
  document.getElementById('btn-geolocate')?.addEventListener('click', async () => {
    try {
      showToast('Obtendo localização do dispositivo...');
      const loc = await getBrowserLocation();
      state.activePropertyId = null;
      state.location = loc;
      loadWeatherForLocation(true);
    } catch (err) {
      showToast(err.message);
    }
  });

  // Mobile sidebar
  document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
    document.getElementById('ws-sidebar')?.classList.add('open');
    document.getElementById('ws-sidebar-overlay')?.classList.add('open');
  });
  document.getElementById('ws-sidebar-overlay')?.addEventListener('click', closeMobileSidebar);

  // Modal de Alertas
  document.getElementById('btn-open-alerts')?.addEventListener('click', openAlertsModal);
  document.getElementById('btn-close-alerts')?.addEventListener('click', () => {
    document.getElementById('ws-alerts-modal')?.classList.remove('open');
  });

  setInterval(updateTopbarMeta, 30000);
  scheduleAutoRefresh();
  loadWeatherForLocation(false);
}

document.addEventListener('DOMContentLoaded', bootstrap);
