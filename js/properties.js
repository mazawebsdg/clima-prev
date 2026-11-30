/**
 * WEATHER STUDIO — Gestão de Propriedades Rurais (Minhas Propriedades)
 * Arquitetura preparada para sincronização futura com backend/banco de dados.
 */
import { escapeHtml } from './weather-icons.js';

const PROPERTIES_KEY = 'ws_properties_v1';

const DEFAULT_PROPERTIES = [
  {
    id: 'prop-ribeirao',
    name: 'Fazenda Santa Clara',
    farmUnit: 'Unidade Cana & Grãos',
    city: 'Ribeirão Preto',
    state: 'São Paulo',
    country: 'Brasil',
    latitude: -21.1775,
    longitude: -47.8103,
    areaHa: 640,
    description: 'Talhões de soja, milho safrinha e cana-de-açúcar.',
    favorite: true
  },
  {
    id: 'prop-sorriso',
    name: 'Estância Boa Vista',
    farmUnit: 'Sede Norte',
    city: 'Sorriso',
    state: 'Mato Grosso',
    country: 'Brasil',
    latitude: -12.5425,
    longitude: -55.7211,
    areaHa: 1450,
    description: 'Produção extensiva de soja e algodão.',
    favorite: false
  },
  {
    id: 'prop-londrina',
    name: 'Sítio Horizonte Verde',
    farmUnit: 'Gleba Sul',
    city: 'Londrina',
    state: 'Paraná',
    country: 'Brasil',
    latitude: -23.3045,
    longitude: -51.1696,
    areaHa: 210,
    description: 'Rotação soja, trigo e café.',
    favorite: false
  }
];

export function loadProperties() {
  try {
    const raw = localStorage.getItem(PROPERTIES_KEY);
    if (!raw) {
      saveProperties(DEFAULT_PROPERTIES);
      return structuredClone(DEFAULT_PROPERTIES);
    }
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : structuredClone(DEFAULT_PROPERTIES);
  } catch {
    return structuredClone(DEFAULT_PROPERTIES);
  }
}

export function saveProperties(list) {
  try {
    localStorage.setItem(PROPERTIES_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function addProperty(propData) {
  const list = loadProperties();
  const newProp = {
    id: `prop-${Date.now()}`,
    name: String(propData.name || '').trim(),
    farmUnit: String(propData.farmUnit || '').trim(),
    city: String(propData.city || '').trim(),
    state: String(propData.state || '').trim(),
    country: String(propData.country || 'Brasil').trim(),
    latitude: Number(propData.latitude),
    longitude: Number(propData.longitude),
    areaHa: propData.areaHa ? Number(propData.areaHa) : null,
    description: String(propData.description || '').trim(),
    favorite: Boolean(propData.favorite)
  };
  list.unshift(newProp);
  saveProperties(list);
  return { list, added: newProp };
}

export function deleteProperty(id) {
  const list = loadProperties().filter((p) => p.id !== id);
  saveProperties(list);
  return list;
}

export function toggleFavoriteProperty(id) {
  const list = loadProperties().map((p) =>
    p.id === id ? { ...p, favorite: !p.favorite } : p
  );
  saveProperties(list);
  return list;
}

export function renderPropertiesView(container, state, callbacks) {
  const props = loadProperties();
  const activeId = state.activePropertyId;

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Minhas Propriedades Rurais</h2>
        <p>Cadastre fazendas e talhões para monitoramento meteorológico por coordenadas exatas.</p>
      </div>
      <div class="ws-badge ws-badge-info">Armazenamento local (pronto para sync em nuvem)</div>
    </div>

    <div class="grid-main-side">
      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Propriedades Cadastradas (${props.length})</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${props.length === 0 ? '<p class="ws-card-subtitle">Nenhuma propriedade cadastrada.</p>' : ''}
          ${props
            .map((p) => {
              const isSelected = activeId === p.id;
              return `
                <div class="ws-card" style="padding:16px;border-color:${isSelected ? 'var(--accent-primary)' : 'var(--border-glass)'};background:${isSelected ? 'var(--bg-card-elevated)' : 'var(--bg-card)'};">
                  <div class="flex justify-between items-center flex-wrap gap-4">
                    <div>
                      <div style="display:flex;align-items:center;gap:8px;">
                        <strong>${escapeHtml(p.name)}</strong>
                        ${p.favorite ? '<span class="ws-badge ws-badge-warning">★ Favorita</span>' : ''}
                        ${isSelected ? '<span class="ws-badge ws-badge-success">Ativa</span>' : ''}
                      </div>
                      <div class="ws-card-subtitle" style="margin-top:4px;">
                        ${escapeHtml([p.farmUnit, p.city, p.state, p.country].filter(Boolean).join(' • '))}
                      </div>
                      <div style="font-size:0.76rem;color:var(--text-muted);margin-top:4px;">
                        Lat: ${p.latitude.toFixed(4)} | Lon: ${p.longitude.toFixed(4)}
                        ${p.areaHa ? ` • Área: ${p.areaHa} ha` : ''}
                      </div>
                      ${p.description ? `<div style="font-size:0.8rem;color:var(--text-secondary);margin-top:6px;">${escapeHtml(p.description)}</div>` : ''}
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      <button type="button" class="ws-btn ws-btn-primary ws-btn-sm" data-select-prop="${escapeHtml(p.id)}">
                        ${isSelected ? 'Monitorando' : 'Monitorar'}
                      </button>
                      <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" data-fav-prop="${escapeHtml(p.id)}" title="Favoritar">
                        ${p.favorite ? '★' : '☆'}
                      </button>
                      <button type="button" class="ws-btn ws-btn-danger ws-btn-sm" data-del-prop="${escapeHtml(p.id)}">
                        Excluir
                      </button>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Cadastrar Nova Propriedade</div>
        </div>
        <form id="ws-prop-form" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="ws-label" for="prop-name">Nome da propriedade *</label>
            <input class="ws-input" id="prop-name" required placeholder="Ex: Fazenda Esperança" />
          </div>
          <div>
            <label class="ws-label" for="prop-unit">Fazenda / Unidade / Talhão</label>
            <input class="ws-input" id="prop-unit" placeholder="Ex: Talhão 04 - Pivô Central" />
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="ws-label" for="prop-city">Município *</label>
              <input class="ws-input" id="prop-city" required placeholder="Ex: Rio Verde" />
            </div>
            <div>
              <label class="ws-label" for="prop-state">Estado *</label>
              <input class="ws-input" id="prop-state" required placeholder="Ex: Goiás" />
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="ws-label" for="prop-country">País</label>
              <input class="ws-input" id="prop-country" value="Brasil" />
            </div>
            <div>
              <label class="ws-label" for="prop-area">Área (hectares, opcional)</label>
              <input class="ws-input" id="prop-area" type="number" min="0" step="0.1" placeholder="Ex: 350" />
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="ws-label" for="prop-lat">Latitude *</label>
              <input class="ws-input" id="prop-lat" type="number" step="0.0001" required placeholder="-17.7925" value="${state.location.latitude.toFixed(4)}" />
            </div>
            <div>
              <label class="ws-label" for="prop-lon">Longitude *</label>
              <input class="ws-input" id="prop-lon" type="number" step="0.0001" required placeholder="-50.9192" value="${state.location.longitude.toFixed(4)}" />
            </div>
          </div>
          <div>
            <label class="ws-label" for="prop-desc">Descrição / Culturas</label>
            <textarea class="ws-textarea" id="prop-desc" rows="2" placeholder="Observações agronômicas da área..."></textarea>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;cursor:pointer;">
            <input type="checkbox" id="prop-fav" /> Marcar como favorita
          </label>
          <button type="submit" class="ws-btn ws-btn-primary">Salvar Propriedade</button>
        </form>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-select-prop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prop = loadProperties().find((p) => p.id === btn.dataset.selectProp);
      if (prop) callbacks.onSelectProperty(prop);
    });
  });

  container.querySelectorAll('[data-fav-prop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleFavoriteProperty(btn.dataset.favProp);
      renderPropertiesView(container, state, callbacks);
    });
  });

  container.querySelectorAll('[data-del-prop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deleteProperty(btn.dataset.delProp);
      callbacks.onToast('Propriedade removida.');
      renderPropertiesView(container, state, callbacks);
    });
  });

  const form = container.querySelector('#ws-prop-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const lat = Number(container.querySelector('#prop-lat').value);
    const lon = Number(container.querySelector('#prop-lon').value);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      callbacks.onToast('Coordenadas inválidas. Latitude [-90, 90], Longitude [-180, 180].');
      return;
    }
    const { added } = addProperty({
      name: container.querySelector('#prop-name').value,
      farmUnit: container.querySelector('#prop-unit').value,
      city: container.querySelector('#prop-city').value,
      state: container.querySelector('#prop-state').value,
      country: container.querySelector('#prop-country').value,
      areaHa: container.querySelector('#prop-area').value,
      latitude: lat,
      longitude: lon,
      description: container.querySelector('#prop-desc').value,
      favorite: container.querySelector('#prop-fav').checked
    });
    callbacks.onToast(`Propriedade "${added.name}" cadastrada com sucesso!`);
    callbacks.onSelectProperty(added);
  });
}
