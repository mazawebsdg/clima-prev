/**
 * WEATHER STUDIO — Configurações Locais, Unidades e Critérios Configuráveis
 * Nota: Armazena apenas preferências não sensíveis no navegador (localStorage).
 */

const SETTINGS_KEY = 'ws_settings_v1';

export const DEFAULT_SETTINGS = {
  theme: 'dark', // 'dark' | 'light'
  defaultModule: 'overview',
  defaultCity: {
    name: 'Ribeirão Preto',
    admin1: 'São Paulo',
    country: 'Brasil',
    latitude: -21.1775,
    longitude: -47.8103,
    timezone: 'America/Sao_Paulo'
  },
  units: {
    temperature: 'C', // 'C' | 'F'
    wind: 'kmh',      // 'kmh' | 'ms'
    rain: 'mm'        // 'mm' | 'in'
  },
  refreshMinutes: 15,
  modules: {
    weather: true,
    agro: true,
    widgets: true,
    maps: true,
    reports: true
  },
  sprayingLimits: {
    windMaxKmh: 10,
    windCautionKmh: 15,
    gustMaxKmh: 20,
    humidityMin: 50,
    humidityMax: 90,
    tempMaxC: 30,
    rainProbMax: 25
  },
  plantingCriteria: {
    crop: 'Soja',
    soilMoistureMin: 0.18, // m³/m³
    soilMoistureMax: 0.42,
    soilTempMinC: 18,
    soilTempMaxC: 32,
    airTempMinC: 16,
    airTempMaxC: 34,
    rain7dMinMm: 10,
    rain7dMaxMm: 120
  },
  alertLimits: {
    heavyRainMmH: 15,
    highWindKmh: 45,
    highTempC: 35,
    lowHumidityPct: 30
  },
  customAccentColor: ''
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      units: { ...DEFAULT_SETTINGS.units, ...(parsed.units || {}) },
      modules: { ...DEFAULT_SETTINGS.modules, ...(parsed.modules || {}) },
      sprayingLimits: { ...DEFAULT_SETTINGS.sprayingLimits, ...(parsed.sprayingLimits || {}) },
      plantingCriteria: { ...DEFAULT_SETTINGS.plantingCriteria, ...(parsed.plantingCriteria || {}) },
      alertLimits: { ...DEFAULT_SETTINGS.alertLimits, ...(parsed.alertLimits || {}) }
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function resetSettings() {
  const fresh = structuredClone(DEFAULT_SETTINGS);
  saveSettings(fresh);
  return fresh;
}

export function formatTemp(valC, unit = 'C', withUnit = true) {
  if (valC === null || valC === undefined || Number.isNaN(Number(valC))) return 'Dado indisponível';
  const n = Number(valC);
  const converted = unit === 'F' ? (n * 9) / 5 + 32 : n;
  return withUnit ? `${converted.toFixed(1)}°${unit}` : `${converted.toFixed(1)}`;
}

export function formatWind(valKmh, unit = 'kmh') {
  if (valKmh === null || valKmh === undefined || Number.isNaN(Number(valKmh))) return 'Dado indisponível';
  const n = Number(valKmh);
  if (unit === 'ms') {
    return `${(n / 3.6).toFixed(1)} m/s`;
  }
  return `${n.toFixed(1)} km/h`;
}

export function formatRain(valMm, unit = 'mm') {
  if (valMm === null || valMm === undefined || Number.isNaN(Number(valMm))) return 'Dado indisponível';
  const n = Number(valMm);
  if (unit === 'in') {
    return `${(n / 25.4).toFixed(2)} in`;
  }
  return `${n.toFixed(1)} mm`;
}

export function formatVal(val, suffix = '', decimals = 1) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'Dado indisponível';
  return `${Number(val).toFixed(decimals)}${suffix}`;
}
