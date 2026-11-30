/**
 * WEATHER STUDIO — Geolocalização e Busca de Cidades (Autocomplete)
 */
import { searchCities } from './weather-api.js';
import { escapeHtml } from './weather-icons.js';

export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocalização não suportada neste navegador.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          name: 'Minha Localização Atual',
          admin1: '',
          country: '',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
          timezone: 'auto'
        });
      },
      (err) => {
        const msg =
          err.code === 1
            ? 'Permissão de localização negada pelo usuário.'
            : 'Não foi possível obter sua localização atual.';
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}

export function initCitySearch(inputEl, dropdownEl, onSelectCity) {
  let debounceTimer = null;

  const closeDropdown = () => {
    dropdownEl.classList.remove('open');
  };

  inputEl.addEventListener('input', () => {
    const q = inputEl.value.trim();
    clearTimeout(debounceTimer);
    if (q.length < 2) {
      closeDropdown();
      dropdownEl.innerHTML = '';
      return;
    }

    debounceTimer = setTimeout(async () => {
      try {
        dropdownEl.innerHTML = `<div class="search-result-item" style="color:var(--text-secondary)">Buscando cidades...</div>`;
        dropdownEl.classList.add('open');
        const results = await searchCities(q);
        if (!results.length) {
          dropdownEl.innerHTML = `<div class="search-result-item" style="color:var(--text-muted)">Nenhuma cidade encontrada para "${escapeHtml(q)}".</div>`;
          return;
        }
        dropdownEl.innerHTML = results
          .map(
            (city, idx) => `
            <button type="button" class="search-result-item" data-idx="${idx}">
              <div>
                <strong>${escapeHtml(city.name)}</strong>
                <div style="font-size:0.75rem;color:var(--text-secondary);">
                  ${escapeHtml([city.admin1, city.country].filter(Boolean).join(', '))}
                </div>
              </div>
              <span style="font-size:0.72rem;color:var(--text-muted);">${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}</span>
            </button>
          `
          )
          .join('');

        dropdownEl.querySelectorAll('button[data-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const selected = results[Number(btn.dataset.idx)];
            if (selected) {
              inputEl.value = selected.name;
              closeDropdown();
              onSelectCity(selected);
            }
          });
        });
      } catch (err) {
        dropdownEl.innerHTML = `<div class="search-result-item" style="color:var(--ws-danger)">${escapeHtml(err.message)}</div>`;
      }
    }, 320);
  });

  document.addEventListener('click', (e) => {
    if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
      closeDropdown();
    }
  });
}
