/**
 * WEATHER STUDIO — Ícones Meteorológicos Animados, Códigos WMO e Utilitários
 */

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const WMO_DESCRIPTIONS = {
  0: 'Céu limpo',
  1: 'Predominantemente limpo',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Nevoeiro',
  48: 'Nevoeiro com geada',
  51: 'Garoa leve',
  53: 'Garoa moderada',
  55: 'Garoa intensa',
  56: 'Garoa congelante leve',
  57: 'Garoa congelante intensa',
  61: 'Chuva fraca',
  63: 'Chuva moderada',
  65: 'Chuva forte',
  66: 'Chuva congelante fraca',
  67: 'Chuva congelante forte',
  71: 'Neve fraca',
  73: 'Neve moderada',
  75: 'Neve forte',
  77: 'Grãos de neve',
  80: 'Pancadas de chuva fracas',
  81: 'Pancadas de chuva moderadas',
  82: 'Pancadas de chuva violentas',
  85: 'Pancadas de neve fracas',
  86: 'Pancadas de neve fortes',
  95: 'Tempestade',
  96: 'Tempestade com granizo leve',
  99: 'Tempestade com granizo forte'
};

export function getWeatherDescription(code) {
  if (code === null || code === undefined || Number.isNaN(Number(code))) {
    return 'Condição indisponível';
  }
  return WMO_DESCRIPTIONS[Number(code)] || 'Condição variável';
}

export function getWeatherSvg(code, size = 48, animated = true) {
  const c = Number(code);
  const animClass = animated ? 'anim-float' : '';

  // Tempestade (95-99)
  if (c >= 95) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="${animClass}" aria-hidden="true">
      <defs>
        <linearGradient id="wsCloudDark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <path d="M18 40h28a10 10 0 0 0 2-19.8A14 14 0 0 0 20.5 17 11 11 0 0 0 18 40z" fill="url(#wsCloudDark)"/>
      <polygon points="31,38 25,49 32,49 28,59 41,45 34,45" fill="#FBBF24"/>
    </svg>`;
  }

  // Chuva / Garoa / Pancadas (51-82)
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="${animClass}" aria-hidden="true">
      <defs>
        <linearGradient id="wsCloudRain" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#E2E8F0"/><stop offset="100%" stop-color="#64748B"/>
        </linearGradient>
      </defs>
      <path d="M18 38h28a10 10 0 0 0 2-19.8A14 14 0 0 0 20.5 15 11 11 0 0 0 18 38z" fill="url(#wsCloudRain)"/>
      <line x1="23" y1="43" x2="20" y2="53" stroke="#59D5F2" stroke-width="3" stroke-linecap="round"/>
      <line x1="33" y1="43" x2="30" y2="55" stroke="#3488FF" stroke-width="3" stroke-linecap="round"/>
      <line x1="43" y1="43" x2="40" y2="53" stroke="#59D5F2" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  // Nublado / Nevoeiro (3, 45, 48)
  if (c === 3 || c === 45 || c === 48) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="${animClass}" aria-hidden="true">
      <defs>
        <linearGradient id="wsCloudFull" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F1F5F9"/><stop offset="100%" stop-color="#94A3B8"/>
        </linearGradient>
      </defs>
      <path d="M18 42h29a10 10 0 0 0 2-19.8A14 14 0 0 0 21.5 19 11 11 0 0 0 18 42z" fill="url(#wsCloudFull)"/>
    </svg>`;
  }

  // Parcialmente nublado (1, 2)
  if (c === 1 || c === 2) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="${animClass}" aria-hidden="true">
      <defs>
        <linearGradient id="wsSunPart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FDE047"/><stop offset="100%" stop-color="#F59E0B"/>
        </linearGradient>
        <linearGradient id="wsCloudPart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#CBD5E1"/>
        </linearGradient>
      </defs>
      <circle cx="42" cy="22" r="11" fill="url(#wsSunPart)"/>
      <path d="M16 45h27a9 9 0 0 0 1.8-17.8A12.5 12.5 0 0 0 20 24.5 10 10 0 0 0 16 45z" fill="url(#wsCloudPart)"/>
    </svg>`;
  }

  // Céu limpo (0)
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" class="${animated ? 'anim-pulse' : ''}" aria-hidden="true">
    <defs>
      <linearGradient id="wsSunClear" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FEF08A"/><stop offset="100%" stop-color="#F59E0B"/>
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="14" fill="url(#wsSunClear)"/>
    <g stroke="#FBBF24" stroke-width="3" stroke-linecap="round">
      <line x1="32" y1="7" x2="32" y2="13"/><line x1="32" y1="51" x2="32" y2="57"/>
      <line x1="7" y1="32" x2="13" y2="32"/><line x1="51" y1="32" x2="57" y2="32"/>
      <line x1="14.3" y1="14.3" x2="18.6" y2="18.6"/><line x1="45.4" y1="45.4" x2="49.7" y2="49.7"/>
      <line x1="49.7" y1="14.3" x2="45.4" y2="18.6"/><line x1="18.6" y1="45.4" x2="14.3" y2="49.7"/>
    </g>
  </svg>`;
}

export function windDegreesToCardinal(deg) {
  if (deg === null || deg === undefined || Number.isNaN(Number(deg))) return 'Indisponível';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(((Number(deg) % 360) / 22.5)) % 16;
  return dirs[idx];
}

export function formatDateBR(isoDate) {
  if (!isoDate) return 'Indisponível';
  const d = new Date(isoDate.length === 10 ? `${isoDate}T12:00:00` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

export function formatHourBR(isoDateTime) {
  if (!isoDateTime) return '--:--';
  const part = isoDateTime.split('T')[1];
  return part ? part.slice(0, 5) : isoDateTime;
}
