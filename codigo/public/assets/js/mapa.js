Infra.domReady.then(async () => {
  const status = document.getElementById('status-mapa');
  const retry = document.getElementById('recarregar-mapa');
  const loading = document.getElementById('carregando-mapa');
  const canvas = document.getElementById('map');
  if (!window.L || typeof L.MarkerClusterGroup !== 'function' || !window.InfraMapConfig) {
    loading.hidden = true;
    Infra.message(status, 'Não foi possível carregar o mapa. Recarregue a página.', true);
    retry.hidden = false;
    retry.addEventListener('click', () => location.reload());
    return;
  }
  const { tileUrl, tileOptions, categories } = InfraMapConfig;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(canvas, {
    zoomControl: false,
    fadeAnimation: !reducedMotion,
    zoomAnimation: !reducedMotion,
  }).setView([-19.9167, -43.9345], 12);
  L.control
    .zoom({ position: 'bottomright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' })
    .addTo(map);
  L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
  const tiles = L.tileLayer(tileUrl, tileOptions).addTo(map);
  const groups = Object.fromEntries(
    Object.keys(categories).map((type) => [type, L.layerGroup().addTo(map)]),
  );
  const active = new Set(Object.keys(categories));
  const cluster = new L.MarkerClusterGroup({
    maxClusterRadius: 42,
    disableClusteringAtZoom: 17,
    showCoverageOnHover: false,
    animate: !reducedMotion,
    spiderfyOnMaxZoom: true,
    iconCreateFunction: (group) =>
      L.divIcon({
        className: 'sport-cluster',
        html: `<span>${group.getChildCount()}</span>`,
        iconSize: [44, 44],
      }),
  }).addTo(map);
  const markers = new Map();
  function updateMarkers() {
    cluster.clearLayers();
    cluster.addLayers(
      [...markers]
        .filter(([key]) => active.has(key.split(':')[0]))
        .map(([, entry]) => entry.marker),
    );
  }
  const bounds = L.latLngBounds([]);
  let locals = [],
    reviews = [],
    dataFailed = false,
    tileFailed = false,
    tileLoaded = 0;
  const input = document.getElementById('search-input');
  const list = document.getElementById('locais-mapa');
  const categoryInputs = new Map();
  const layout = new ResizeObserver(() =>
    requestAnimationFrame(() => map.invalidateSize({ pan: true, debounceMoveend: true })),
  );
  layout.observe(canvas);
  document.fonts.ready.then(() => map.invalidateSize({ pan: true, debounceMoveend: true }));
  window.addEventListener('pageshow', () =>
    map.invalidateSize({ pan: true, debounceMoveend: true }),
  );
  window.addEventListener('pagehide', () => layout.disconnect(), { once: true });
  const slow = setTimeout(() => {
    if (!tileLoaded) {
      loading.hidden = true;
      retry.hidden = false;
      Infra.message(
        status,
        'O mapa está demorando a carregar. Verifique sua conexão ou tente novamente.',
        true,
      );
    }
  }, 10000);
  tiles.on('tileload', () => {
    tileLoaded++;
    loading.hidden = true;
    clearTimeout(slow);
  });
  tiles.on('tileerror', () => {
    tileFailed = true;
    loading.hidden = true;
    retry.hidden = false;
    Infra.message(
      status,
      'Não foi possível carregar o mapa de fundo. Confira sua conexão e tente novamente. Os locais continuam disponíveis na lista.',
      true,
    );
  });
  tiles.on('load', () => {
    if (tileLoaded && !tileFailed) {
      loading.hidden = true;
      retry.hidden = !dataFailed;
      if (status.dataset.state === 'loading') Infra.message(status, '');
    }
  });
  retry.addEventListener('click', () => {
    if (dataFailed) {
      location.reload();
      return;
    }
    tileFailed = false;
    tileLoaded = 0;
    retry.hidden = true;
    loading.hidden = false;
    Infra.message(status, 'Carregando mapa…');
    tiles.redraw();
  });
  function fitOverview() {
    const visible = L.latLngBounds([]);
    for (const [key, entry] of markers) {
      if (!active.has(key.split(':')[0])) continue;
      if (entry.line) visible.extend(entry.line.getBounds());
      else visible.extend(entry.marker.getLatLng());
    }
    if (visible.isValid())
      map.fitBounds(visible, { padding: [36, 36], maxZoom: 14, animate: !reducedMotion });
    else if (bounds.isValid())
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: !reducedMotion });
  }
  document.getElementById('centralizar-mapa').addEventListener('click', fitOverview);
  function popup(local) {
    const content = Infra.element('div', null, 'map-popup');
    content.append(
      Infra.element('span', categories[local.tipo].name, 'eyebrow'),
      Infra.element('h3', local.nome),
    );
    const ratings = reviews.filter((r) => r.localTipo === local.tipo && r.localId === local.id);
    const average = ratings.length
      ? ratings.reduce((sum, r) => sum + r.estrelas, 0) / ratings.length
      : null;
    content.append(
      Infra.element(
        'p',
        average == null
          ? 'Ainda sem avaliações da comunidade.'
          : `★ ${average.toFixed(1)} / 5 · ${ratings.length} avaliação(ões)`,
      ),
    );
    const link = Infra.element('a', 'Avaliar este local', 'acao');
    link.href = Infra.url(
      `páginas/aval.html?localTipo=${local.tipo}&localId=${encodeURIComponent(local.id)}`,
    );
    content.append(link);
    if (local.tipo === 'espacos') {
      const details = Infra.element('a', 'Ver detalhes', 'acao');
      details.href = Infra.url(`páginas/detalhes_espacos.html?id=${encodeURIComponent(local.id)}`);
      content.append(details);
    }
    return content;
  }
  let selection = 0;
  function show(local) {
    if (!local) {
      Infra.message(status, 'Local não encontrado. Tente outro nome.', true);
      return;
    }
    const entry = markers.get(`${local.tipo}:${local.id}`);
    if (!entry) {
      Infra.message(status, `${local.nome}: coordenadas ainda não informadas.`);
      if (local.tipo === 'espacos') {
        const link = Infra.element('a', 'Ver detalhes', 'acao');
        link.href = Infra.url(`páginas/detalhes_espacos.html?id=${encodeURIComponent(local.id)}`);
        status.append(document.createTextNode(' '), link);
      }
      return;
    }
    const request = ++selection;
    map.stop();
    map.closePopup();
    const wasActive = active.has(local.tipo);
    active.add(local.tipo);
    groups[local.tipo].addTo(map);
    if (!wasActive) updateMarkers();
    categoryInputs.get(local.tipo).checked = true;
    map.invalidateSize({ pan: true, debounceMoveend: true });
    if (entry.line)
      map.fitBounds(entry.line.getBounds(), {
        padding: [40, 40],
        maxZoom: 16,
        animate: !reducedMotion,
      });
    else map.setView(entry.marker.getLatLng(), 16, { animate: false });
    cluster.zoomToShowLayer(entry.marker, () => {
      if (request === selection && active.has(local.tipo)) entry.marker.openPopup();
    });
    document
      .querySelectorAll('.map-result')
      .forEach((button) =>
        button.setAttribute(
          'aria-pressed',
          String(button.dataset.key === `${local.tipo}:${local.id}`),
        ),
      );
    Infra.message(status, local.nome);
    if (matchMedia('(max-width: 800px)').matches)
      canvas.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'instant' : 'smooth' });
  }
  function renderList() {
    const query = Infra.normalize(input.value.trim());
    const filtered = locals.filter(
      (local) => active.has(local.tipo) && Infra.normalize(local.nome).includes(query),
    );
    list.replaceChildren();
    document.getElementById('quantidade-mapa').textContent = filtered.length;
    if (!filtered.length) {
      list.append(
        Infra.element(
          'p',
          'Nenhum local encontrado. Ajuste a busca ou os filtros.',
          'empty-inline',
        ),
      );
      return;
    }
    for (const local of filtered) {
      const button = Infra.element('button', null, 'map-result');
      button.type = 'button';
      button.dataset.key = `${local.tipo}:${local.id}`;
      button.setAttribute('aria-pressed', 'false');
      const symbol = Infra.element('span', null, 'map-result-icon');
      symbol.style.setProperty('--category-color', categories[local.tipo].color);
      const glyph = Infra.element('i', null, `fa-solid fa-${categories[local.tipo].icon}`);
      glyph.setAttribute('aria-hidden', 'true');
      symbol.append(glyph);
      const text = Infra.element('span');
      text.append(
        Infra.element('strong', local.nome),
        Infra.element(
          'small',
          local.coordenadas ? categories[local.tipo].name : 'Posição ainda não informada',
        ),
      );
      button.append(symbol, text);
      button.addEventListener('click', () => show(local));
      list.append(button);
    }
  }
  input.addEventListener('input', renderList);
  let resolveData;
  const dataReady = new Promise((resolve) => {
    resolveData = resolve;
  });
  document.getElementById('busca-mapa').addEventListener('submit', async (event) => {
    event.preventDefault();
    await dataReady;
    const query = Infra.normalize(input.value.trim());
    if (!query) {
      Infra.message(status, 'Digite o nome de um local.');
      return;
    }
    show(locals.find((local) => active.has(local.tipo) && Infra.normalize(local.nome).includes(query)));
  });
  try {
    // A falha no carregamento de avaliações não impede a exibição dos locais.
    [locals, reviews] = await Promise.all([
      Infra.api('locais'),
      Infra.api('avaliacoes').catch(() => []),
    ]);
    for (const [type, category] of Object.entries(categories)) {
      const label = Infra.element('label', null, 'map-category');
      label.style.setProperty('--category-color', category.color);
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      checkbox.value = type;
      const count = locals.filter((local) => local.tipo === type).length;
      label.append(
        checkbox,
        Infra.element('span', category.name),
        Infra.element('small', String(count)),
      );
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          active.add(type);
          groups[type].addTo(map);
        } else {
          active.delete(type);
          map.removeLayer(groups[type]);
        }
        updateMarkers();
        renderList();
      });
      categoryInputs.set(type, checkbox);
      document.getElementById('filtros-mapa').append(label);
    }
    for (const local of locals) {
      const coords = local.coordenadas;
      if (!coords || !categories[local.tipo]) continue;
      const isLine = Array.isArray(coords[0]);
      const points = isLine ? coords : [coords];
      if (
        !points.length ||
        points.some(
          (point) =>
            !Array.isArray(point) ||
            point.length !== 2 ||
            !point.every(Number.isFinite) ||
            Math.abs(point[0]) > 90 ||
            Math.abs(point[1]) > 180,
        )
      )
        continue;
      const category = categories[local.tipo];
      const marker = L.marker(points[0], {
        title: local.nome,
        keyboard: true,
        icon: L.divIcon({
          className: 'sport-marker',
          html: `<span style="--category-color:${category.color}"><i class="fa-solid fa-${category.icon}" aria-hidden="true"></i></span>`,
          iconSize: [34, 40],
          iconAnchor: [17, 36],
          popupAnchor: [0, -32],
        }),
      }).bindPopup(popup(local));
      marker.on('add', () => marker.getElement()?.setAttribute('aria-label', local.nome));
      const line = isLine
        ? L.polyline(points, { color: category.color, weight: 5, opacity: 0.85 })
            .bindPopup(popup(local))
            .addTo(groups[local.tipo])
        : null;
      if (isLine)
        L.circleMarker(points.at(-1), { radius: 5, color: category.color, fillOpacity: 1 })
          .bindPopup(popup(local))
          .addTo(groups[local.tipo]);
      points.forEach((point) => bounds.extend(point));
      markers.set(`${local.tipo}:${local.id}`, { marker, line });
    }
    const params = new URLSearchParams(location.search);
    const category = params.get('categoria');
    if (categories[category]) {
      for (const [type, checkbox] of categoryInputs) {
        checkbox.checked = type === category;
        if (type !== category) {
          active.delete(type);
          map.removeLayer(groups[type]);
        }
      }
    }
    updateMarkers();
    renderList();
    await document.fonts.ready;
    map.invalidateSize({ pan: true });
    fitOverview();
    resolveData();
    if (params.get('localId'))
      show(
        locals.find(
          (local) => local.id === params.get('localId') && local.tipo === params.get('localTipo'),
        ),
      );
    const results = document.querySelector('.map-results');
    const mobileLayout = matchMedia('(max-width: 800px)');
    results.open = !mobileLayout.matches;
    mobileLayout.addEventListener('change', (event) => {
      results.open = !event.matches;
    });
  } catch (error) {
    dataFailed = true;
    resolveData();
    loading.hidden = true;
    retry.hidden = false;
    list.replaceChildren(
      Infra.element('p', 'Não foi possível carregar os locais. Tente novamente.', 'empty-inline'),
    );
    Infra.message(status, error.message, true);
  }
});
