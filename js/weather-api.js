/**
 * WEATHER STUDIO — Integração Open-Meteo (Forecast, Geocoding, Archive)
 * Cache inteligente com TTL, tratamento de indisponibilidade e atribuição de fonte.
 */

const FORECAST_BASE = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_BASE = 'https://geocoding-api.open-meteo.com/v1/search';
const ARCHIVE_BASE = 'https://archive-api.open-meteo.com/v1/archive';

const memoryCache = new Map();

function getCacheKey(prefix, params) {
  return `${prefix}:${JSON.stringify(params)}`;
}

function readCache(key, ttlMs) {
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.ts < ttlMs) {
    return { ...mem.data, fromCache: true };
  }
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts < ttlMs) {
        memoryCache.set(key, parsed);
        return { ...parsed.data, fromCache: true };
      }
    }
  } catch {
    // Ignore storage quota errors
  }
  return null;
}

function writeCache(key, data) {
  const entry = { ts: Date.now(), data };
  memoryCache.set(key, entry);
  try {
    sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export async function searchCities(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const url = `${GEOCODING_BASE}?name=${encodeURIComponent(q)}&count=8&language=pt&format=json`;
  const cacheKey = getCacheKey('geo', q.toLowerCase());
  const cached = readCache(cacheKey, 60 * 60 * 1000);
  if (cached) return cached.results || [];

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Erro na busca de cidades (${res.status})`);
  const json = await res.json();
  const results = (json.results || []).map((r) => ({
    id: r.id,
    name: r.name,
    admin1: r.admin1 || '',
    country: r.country || '',
    countryCode: r.country_code || '',
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    timezone: r.timezone || 'auto'
  }));
  writeCache(cacheKey, { results });
  return results;
}

export async function fetchForecast(lat, lon, options = {}) {
  const {
    forecastDays = 14,
    pastDays = 7,
    ttlMinutes = 15,
    force = false
  } = options;

  const latNum = Number(lat);
  const lonNum = Number(lon);
  if (Number.isNaN(latNum) || Number.isNaN(lonNum)) {
    throw new Error('Coordenadas geográficas inválidas.');
  }

  const cacheKey = getCacheKey('forecast', {
    lat: latNum.toFixed(3),
    lon: lonNum.toFixed(3),
    forecastDays,
    pastDays
  });

  if (!force) {
    const cached = readCache(cacheKey, ttlMinutes * 60 * 1000);
    if (cached) return cached;
  }

  const currentVars = [
    'temperature_2m',
    'relative_humidity_2m',
    'apparent_temperature',
    'precipitation',
    'rain',
    'showers',
    'weather_code',
    'surface_pressure',
    'wind_speed_10m',
    'wind_direction_10m',
    'wind_gusts_10m'
  ].join(',');

  const hourlyVars = [
    'temperature_2m',
    'relative_humidity_2m',
    'dew_point_2m',
    'apparent_temperature',
    'precipitation_probability',
    'precipitation',
    'rain',
    'showers',
    'weather_code',
    'surface_pressure',
    'visibility',
    'evapotranspiration',
    'et0_fao_evapotranspiration',
    'wind_speed_10m',
    'wind_direction_10m',
    'wind_gusts_10m',
    'uv_index',
    'shortwave_radiation',
    'soil_temperature_0cm',
    'soil_temperature_6cm',
    'soil_temperature_18cm',
    'soil_temperature_54cm',
    'soil_moisture_0_to_1cm',
    'soil_moisture_1_to_3cm',
    'soil_moisture_3_to_9cm',
    'soil_moisture_9_to_27cm'
  ].join(',');

  const dailyVars = [
    'weather_code',
    'temperature_2m_max',
    'temperature_2m_min',
    'apparent_temperature_max',
    'apparent_temperature_min',
    'sunrise',
    'sunset',
    'uv_index_max',
    'precipitation_sum',
    'rain_sum',
    'showers_sum',
    'precipitation_probability_max',
    'wind_speed_10m_max',
    'wind_gusts_10m_max',
    'wind_direction_10m_dominant',
    'et0_fao_evapotranspiration'
  ].join(',');

  const params = new URLSearchParams({
    latitude: latNum.toFixed(4),
    longitude: lonNum.toFixed(4),
    current: currentVars,
    hourly: hourlyVars,
    daily: dailyVars,
    timezone: 'auto',
    past_days: String(pastDays),
    forecast_days: String(forecastDays)
  });

  const res = await fetch(`${FORECAST_BASE}?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Falha ao consultar Open-Meteo (${res.status})`);
  }

  const raw = await res.json();
  if (raw.error) {
    throw new Error(raw.reason || 'Erro retornado pela API Open-Meteo');
  }

  const normalized = normalizeForecast(raw);
  writeCache(cacheKey, normalized);
  return normalized;
}

function normalizeForecast(raw) {
  const hourly = raw.hourly || {};
  const daily = raw.daily || {};
  const times = hourly.time || [];
  const currentTime = raw.current?.time || '';

  // Encontra o índice horário mais próximo da hora atual local
  let nowIdx = times.findIndex((t) => t.slice(0, 13) === currentTime.slice(0, 13));
  if (nowIdx === -1) {
    const todayStr = currentTime.slice(0, 10) || new Date().toISOString().slice(0, 10);
    nowIdx = times.findIndex((t) => t.startsWith(todayStr));
    if (nowIdx === -1) nowIdx = 0;
  }

  const dailyTimes = daily.time || [];
  const todayDateStr = currentTime.slice(0, 10) || (dailyTimes[0] || '');
  let todayDailyIdx = dailyTimes.findIndex((d) => d === todayDateStr);
  if (todayDailyIdx === -1) todayDailyIdx = 0;

  return {
    latitude: raw.latitude,
    longitude: raw.longitude,
    elevation: raw.elevation ?? null,
    timezone: raw.timezone || 'UTC',
    timezoneAbbreviation: raw.timezone_abbreviation || '',
    utcOffsetSeconds: raw.utc_offset_seconds || 0,
    fetchedAt: new Date().toISOString(),
    source: 'Open-Meteo Forecast & Soil Models',
    fromCache: false,
    nowHourlyIndex: nowIdx,
    todayDailyIndex: todayDailyIdx,
    current: raw.current || {},
    hourly,
    daily
  };
}

export async function fetchArchive(lat, lon, startDate, endDate) {
  const latNum = Number(lat);
  const lonNum = Number(lon);
  const cacheKey = getCacheKey('archive', {
    lat: latNum.toFixed(3),
    lon: lonNum.toFixed(3),
    startDate,
    endDate
  });

  const cached = readCache(cacheKey, 60 * 60 * 1000);
  if (cached) return cached;

  const params = new URLSearchParams({
    latitude: latNum.toFixed(4),
    longitude: lonNum.toFixed(4),
    start_date: startDate,
    end_date: endDate,
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,rain_sum,et0_fao_evapotranspiration,wind_speed_10m_max',
    timezone: 'auto'
  });

  const res = await fetch(`${ARCHIVE_BASE}?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Erro ao consultar histórico Open-Meteo (${res.status})`);
  }
  const raw = await res.json();
  if (raw.error) throw new Error(raw.reason || 'Erro na API Archive');

  const result = {
    ...raw,
    source: 'Open-Meteo Historical Archive (Reanálise ERA5)',
    fetchedAt: new Date().toISOString(),
    fromCache: false
  };
  writeCache(cacheKey, result);
  return result;
}
