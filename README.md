# WEATHER STUDIO — Weather & Agro Intelligence

Plataforma SaaS profissional de previsão meteorológica convencional e inteligência climática aplicada ao agronegócio, construída em JavaScript modular (ES Modules), HTML5, CSS3, Chart.js, Leaflet (OpenStreetMap), jsPDF e integrada à API **Open-Meteo**.

---

## Manual do Usuário e Guia de Instalação

### 1. Como executar
Por utilizar módulos ES (`type="module"`), execute o projeto através de um servidor HTTP local (não abra `index.html` diretamente via `file://`):

```bash
cd weather-studio
python3 -m http.server 8080
```
Acesse no navegador: `http://localhost:8080/index.html` (ou `http://localhost:8080/agro.html` para abrir diretamente no módulo Agro Intelligence).

### 2. Como configurar as APIs
O sistema utiliza prioritariamente a API gratuita **Open-Meteo** (Geocoding, Forecast e Archive), sem necessidade de chave de API para uso não comercial:
- **Forecast**: `https://api.open-meteo.com/v1/forecast`
- **Geocoding**: `https://geocoding-api.open-meteo.com/v1/search`
- **Archive**: `https://archive-api.open-meteo.com/v1/archive`

> **Uso comercial**: Consulte os termos de licenciamento da Open-Meteo e configure sua chave/endpoint dedicado em `js/weather-api.js` caso utilize plano comercial.

### 3. Como adicionar propriedades
1. No menu lateral, clique em **Propriedades rurais**.
2. Preencha o formulário **Cadastrar Nova Propriedade** (nome, município, estado, latitude, longitude, área em hectares e descrição).
3. Clique em **Salvar Propriedade**.
4. Clique em **Monitorar** para atualizar todos os gráficos, mapas e indicadores com as coordenadas exatas da fazenda.

### 4. Como configurar cidades
- Use a **barra de pesquisa no topo** para buscar qualquer município (autocomplete via Open-Meteo Geocoding).
- Clique no ícone de **alvo (⌖)** ao lado da busca para usar a geolocalização do seu navegador.
- Você também pode clicar em qualquer ponto do **Mapa** para consultar a coordenada desejada.

### 5. Como personalizar o sistema
1. Acesse **Configurações** no menu lateral.
2. Escolha entre **Tema Escuro** ou **Tema Claro**.
3. Alterne entre os ambientes visuais **Weather** (azul/ciano) e **Agro** (verde/azul profundo) pelos botões no topo.
4. Defina unidades padrão (°C/°F, km/h ou m/s, mm/in), módulos ativos e intervalo de atualização automática.

### 6. Como configurar os parâmetros agrícolas
- **Janela de Pulverização**: acesse **Janela de pulverização**, ajuste vento máximo, rajadas, umidade mínima/máxima, temperatura máxima e probabilidade de chuva e clique em **Aplicar Limites**.
- **Condições para Plantio**: acesse **Agro Intelligence**, selecione a cultura de referência (Soja, Milho, Algodão, Café, Trigo ou Personalizado) e ajuste os critérios de solo e chuva.
- **Alertas Calculados**: ajuste os limites de chuva intensa, rajadas, temperatura elevada e baixa umidade em **Configurações**.

### 7. Como gerar widgets
1. No menu lateral, clique em **Instalação de widgets**.
2. Selecione um dos 4 modelos:
   - *Widget 1 — Clima Compacto*
   - *Widget 2 — Clima Completo*
   - *Widget 3 — Agro Compacto*
   - *Widget 4 — Agro Completo*
3. Escolha a cidade ou propriedade, dimensões, tema, cor de destaque, tipografia, bordas e unidades.
4. Veja a prévia ao vivo e clique em **GERAR CÓDIGO** e depois em **COPIAR CÓDIGO**.
5. O código gerado usa automaticamente a URL real onde o `widget.html` está hospedado.

### 8. Como incorporar no Elementor
1. Edite sua página com o Elementor.
2. Arraste o elemento **HTML** para a coluna desejada.
3. Cole o código `<iframe>` copiado do construtor de widgets e salve.

### 9. Como incorporar no WordPress
1. No editor de blocos (Gutenberg), adicione um bloco **HTML Personalizado**.
2. Cole o código `<iframe>` gerado pelo Weather Studio.
3. Publique ou atualize a página.

### 10. Como incorporar no Shopify
1. Acesse **Loja Virtual > Temas > Personalizar** (ou edite uma Página).
2. Adicione uma seção **Liquid personalizado** (Custom Liquid).
3. Cole o código `<iframe>` gerado e salve.

### 11. Como hospedar em domínio próprio
1. Envie toda a pasta `/weather-studio` para seu servidor web (Nginx, Apache, Vercel, Netlify, Cloudflare Pages ou hospedagem cPanel).
2. Certifique-se de que o site esteja servido via **HTTPS** (necessário para geolocalização do navegador e incorporação em sites HTTPS).
3. Ao acessar o construtor de widgets pelo seu domínio próprio, o sistema gerará códigos `<iframe>` apontando automaticamente para `https://seudominio.com/.../widget.html`.

### 12. Como gerar relatórios
1. Acesse **Relatórios** no menu lateral.
2. Clique em **Baixar Relatório PDF** para gerar um documento A4 com condições atuais, tabela de 7 dias e gráfico incorporado.
3. Clique em **Exportar Dados CSV** para baixar a planilha separando claramente histórico estimado e previsão numérica.

### 13. Como atualizar os dados
- Clique no ícone **↻ (Atualizar)** na barra superior para forçar uma nova consulta imediata na API.
- O cache inteligente respeita o intervalo configurado em **Configurações** (padrão: 15 minutos).

---

## Limitações e Arquitetura para Integrações Futuras
- **Sensores locais e Estações Meteorológicas**: os dados de solo e histórico recente são estimativas de modelo/reanálise Open-Meteo e não substituem pluviômetros ou sensores instalados na fazenda.
- **Alertas Oficiais (INMET / Defesa Civil)** e **Notificações E-mail / WhatsApp**: a interface diferencia alertas calculados localmente de alertas oficiais e possui estrutura preparada para integração futura via backend.
- **Autenticação e Banco de Dados**: configurações e propriedades ficam salvas localmente no navegador (sem dados sensíveis). Controle de acesso multiusuário requer backend com autenticação apropriada.
