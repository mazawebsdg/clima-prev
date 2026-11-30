/**
 * WEATHER STUDIO — Construtor de Widgets e Código de Incorporação Real
 */
import { loadProperties } from './properties.js';
import { escapeHtml } from './weather-icons.js';

function getHostedWidgetBaseUrl() {
  const path = window.location.pathname;
  const dir = path.endsWith('/') ? path : path.slice(0, path.lastIndexOf('/') + 1);
  return `${window.location.origin}${dir}widget.html`;
}

export function renderWidgetsView(container, state, callbacks) {
  const props = loadProperties();
  const baseUrl = getHostedWidgetBaseUrl();

  const cmsGuides = {
    wordpress: `1. No painel do WordPress, edite a página ou post desejada.\n2. Adicione um bloco "HTML Personalizado" (Custom HTML).\n3. Cole o código <iframe> gerado acima e clique em Atualizar/Publicar.`,
    elementor: `1. Abra a página no Elementor.\n2. Arraste o widget "HTML" (código) para a seção desejada.\n3. Cole o código <iframe> gerado e ajuste o alinhamento se necessário.\n4. Salve e visualize a página.`,
    shopify: `1. No painel Shopify, acesse Loja Virtual > Temas > Personalizar (ou Páginas).\n2. Adicione uma seção "Liquid personalizado" (Custom Liquid) ou edite o HTML da página.\n3. Cole o código <iframe> gerado e salve.`,
    html: `1. Abra o arquivo .html do seu site.\n2. Cole o código <iframe> exatamente onde deseja exibir o painel.\n3. O widget possui CSS e JavaScript isolados e não interfere no estilo do seu site.`
  };

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Construtor & Instalação de Widgets</h2>
        <p>Personalize e incorpore widgets independentes do Weather Studio em qualquer site ou CMS.</p>
      </div>
      <span class="ws-badge ws-badge-info">URL Real: ${escapeHtml(baseUrl)}</span>
    </div>

    <div class="widget-builder-grid">
      <div class="ws-card">
        <div class="ws-card-header">
          <div class="ws-card-title">Configuração do Widget</div>
        </div>
        <form id="ws-widget-form" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="ws-label">Modelo do Widget</label>
            <select class="ws-select" id="w-model">
              <option value="weather-compact">Widget 1 — Clima Compacto</option>
              <option value="weather-full">Widget 2 — Clima Completo</option>
              <option value="agro-compact">Widget 3 — Agro Compacto</option>
              <option value="agro-full">Widget 4 — Agro Completo</option>
            </select>
          </div>
          <div>
            <label class="ws-label">Localização (Cidade ativa ou Propriedade)</label>
            <select class="ws-select" id="w-location">
              <option value="current">Localização Atual (${escapeHtml(state.location.name)})</option>
              ${props
                .map(
                  (p) =>
                    `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.city)}/${escapeHtml(p.state)})</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="ws-label">Largura (px ou %)</label>
              <input class="ws-input" id="w-width" value="100%" />
            </div>
            <div>
              <label class="ws-label">Altura (px)</label>
              <input class="ws-input" id="w-height" type="number" min="150" max="900" value="320" />
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="ws-label">Tema</label>
              <select class="ws-select" id="w-theme">
                <option value="dark">Escuro (Premium)</option>
                <option value="light">Claro</option>
              </select>
            </div>
            <div>
              <label class="ws-label">Cor de Destaque</label>
              <input class="ws-input" id="w-accent" type="color" value="#3488FF" style="height:40px;padding:4px;" />
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="ws-label">Tipografia</label>
              <select class="ws-select" id="w-font">
                <option value="Inter">Inter</option>
                <option value="Manrope">Manrope</option>
                <option value="system-ui">Sistema</option>
              </select>
            </div>
            <div>
              <label class="ws-label">Raio dos cantos (px)</label>
              <input class="ws-input" id="w-radius" type="number" min="0" max="36" value="18" />
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="ws-label">Unidade Temp.</label>
              <select class="ws-select" id="w-unit">
                <option value="C">°C (Celsius)</option>
                <option value="F">°F (Fahrenheit)</option>
              </select>
            </div>
            <div>
              <label class="ws-label">Idioma</label>
              <select class="ws-select" id="w-lang">
                <option value="pt-BR">Português (BR)</option>
              </select>
            </div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;cursor:pointer;">
            <input type="checkbox" id="w-border" checked /> Exibir borda externa
          </label>
          <button type="button" class="ws-btn ws-btn-primary" id="btn-generate-widget">GERAR CÓDIGO</button>
        </form>
      </div>

      <div style="display:flex;flex-direction:column;gap:20px;">
        <div class="ws-card">
          <div class="ws-card-header">
            <div class="ws-card-title">Visualização ao Vivo</div>
            <span class="ws-badge ws-badge-success">Isolamento CSS/JS ativo</span>
          </div>
          <div class="widget-preview-stage" id="ws-widget-stage"></div>
        </div>

        <div class="ws-card">
          <div class="ws-card-header">
            <div class="ws-card-title">Código de Incorporação (iframe)</div>
            <button type="button" class="ws-btn ws-btn-secondary ws-btn-sm" id="btn-copy-widget">COPIAR CÓDIGO</button>
          </div>
          <pre class="code-output-box" id="ws-widget-code"></pre>
        </div>

        <div class="ws-card">
          <div class="ws-card-header">
            <div class="ws-card-title">Manual de Instalação em Plataformas</div>
          </div>
          <div class="cms-tabs">
            <button type="button" class="cms-tab-btn active" data-cms="wordpress">WordPress</button>
            <button type="button" class="cms-tab-btn" data-cms="elementor">Elementor</button>
            <button type="button" class="cms-tab-btn" data-cms="shopify">Shopify</button>
            <button type="button" class="cms-tab-btn" data-cms="html">Sites HTML</button>
          </div>
          <pre id="ws-cms-guide" style="white-space:pre-wrap;font-size:0.84rem;color:var(--text-secondary);line-height:1.6;">${escapeHtml(cmsGuides.wordpress)}</pre>
        </div>
      </div>
    </div>
  `;

  const buildWidgetUrlAndCode = () => {
    const model = container.querySelector('#w-model').value;
    const locChoice = container.querySelector('#w-location').value;
    let target = {
      name: state.location.name,
      lat: state.location.latitude,
      lon: state.location.longitude
    };
    if (locChoice !== 'current') {
      const p = props.find((item) => item.id === locChoice);
      if (p) {
        target = { name: p.name, lat: p.latitude, lon: p.longitude };
      }
    }

    const width = container.querySelector('#w-width').value.trim() || '100%';
    const height = container.querySelector('#w-height').value.trim() || '320';
    const theme = container.querySelector('#w-theme').value;
    const accent = container.querySelector('#w-accent').value;
    const font = container.querySelector('#w-font').value;
    const radius = container.querySelector('#w-radius').value || '18';
    const unit = container.querySelector('#w-unit').value;
    const lang = container.querySelector('#w-lang').value;
    const border = container.querySelector('#w-border').checked ? '1' : '0';

    const params = new URLSearchParams({
      model,
      name: target.name,
      lat: target.lat.toFixed(4),
      lon: target.lon.toFixed(4),
      theme,
      accent,
      font,
      radius,
      unit,
      lang,
      border
    });

    const fullUrl = `${baseUrl}?${params.toString()}`;
    const iframeCode = `<iframe src="${fullUrl}" width="${escapeHtml(width)}" height="${escapeHtml(height)}" style="border:none;border-radius:${escapeHtml(radius)}px;overflow:hidden;" loading="lazy" title="Weather Studio Widget"></iframe>`;

    const stage = container.querySelector('#ws-widget-stage');
    stage.innerHTML = `<iframe class="widget-preview-frame" src="${fullUrl}" style="width:${escapeHtml(width)};max-width:100%;height:${escapeHtml(height)}px;border-radius:${escapeHtml(radius)}px;" title="Prévia do Widget"></iframe>`;

    container.querySelector('#ws-widget-code').textContent = iframeCode;
  };

  buildWidgetUrlAndCode();

  container.querySelector('#btn-generate-widget').addEventListener('click', () => {
    buildWidgetUrlAndCode();
    callbacks.onToast('Código do widget gerado com a URL real da instalação!');
  });

  container.querySelectorAll('#ws-widget-form input, #ws-widget-form select').forEach((el) => {
    el.addEventListener('change', buildWidgetUrlAndCode);
  });

  container.querySelector('#btn-copy-widget').addEventListener('click', async () => {
    const code = container.querySelector('#ws-widget-code').textContent;
    try {
      await navigator.clipboard.writeText(code);
      callbacks.onToast('Código iframe copiado para a área de transferência!');
    } catch {
      callbacks.onToast('Selecione e copie o código manualmente.');
    }
  });

  container.querySelectorAll('.cms-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.cms-tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      container.querySelector('#ws-cms-guide').textContent = cmsGuides[btn.dataset.cms];
    });
  });
}
