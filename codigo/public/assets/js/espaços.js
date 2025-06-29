Infra.ready.then(async () => {
  const container = document.getElementById('espacos-container');
  const search = document.getElementById('busca');
  const type = document.getElementById('tipo-filtro');
  const onlyFavorites = document.getElementById('somente-favoritos');
  const clear = document.getElementById('limpar-filtros');
  const status = document.getElementById('status-espacos');
  let spaces = [],
    favorites = new Set();
  const glyph = (name) => {
    const i = Infra.element('i', null, `fa-solid fa-${name}`);
    i.setAttribute('aria-hidden', 'true');
    return i;
  };
  function render() {
    const query = Infra.normalize(search.value.trim());
    const filtered = spaces.filter(
      (space) =>
        (!onlyFavorites.checked || favorites.has(String(space.id))) &&
        (!type.value || space.tipo === type.value) &&
        Infra.normalize(`${space.nome} ${space.tipo} ${space.localizacao}`).includes(query),
    );
    container.replaceChildren();
    container.setAttribute('aria-busy', 'false');
    Infra.message(
      status,
      filtered.length
        ? `${filtered.length} ${filtered.length === 1 ? 'espaço encontrado' : 'espaços encontrados'}`
        : 'Nenhum espaço encontrado.',
    );
    if (!filtered.length) {
      const empty = Infra.element('div', null, 'empty-state');
      empty.append(
        glyph(onlyFavorites.checked ? 'heart' : 'magnifying-glass'),
        Infra.element(
          'h3',
          onlyFavorites.checked ? 'Seus favoritos vão morar aqui.' : 'Vamos tentar outro caminho?',
        ),
        Infra.element(
          'p',
          onlyFavorites.checked
            ? 'Toque no coração de um espaço para encontrá-lo com facilidade depois.'
            : 'Não encontramos espaços com esses filtros. Experimente outro nome, tipo ou localização.',
        ),
      );
      const reset = Infra.element('button', 'Ver todos os espaços', 'button button-secondary');
      reset.type = 'button';
      reset.addEventListener('click', resetFilters);
      empty.append(reset);
      container.append(empty);
      return;
    }
    for (const space of filtered) {
      const card = Infra.element('article', null, 'espaco');
      const media = Infra.element('div', null, 'space-image');
      const img = Infra.element('img', null, 'imagem-espaco');
      img.src = Infra.imagePath(space.imagem);
      img.alt = `Imagem de ${space.nome}`;
      img.loading = 'lazy';
      img.width = 600;
      img.height = 390;
      const favorite = Infra.element('button', null, 'favoritar');
      favorite.type = 'button';
      favorite.dataset.favoriteId = space.id;
      const saved = favorites.has(String(space.id));
      favorite.setAttribute('aria-label', saved ? '★ Remover dos favoritos' : '☆ Favoritar');
      favorite.title = saved ? 'Remover dos favoritos' : 'Salvar nos favoritos';
      favorite.setAttribute('aria-pressed', String(saved));
      const heart = Infra.element('i', null, `fa-${saved ? 'solid' : 'regular'} fa-heart`);
      heart.setAttribute('aria-hidden', 'true');
      favorite.append(heart);
      favorite.addEventListener('click', async () => {
        if (!Infra.requireLogin()) return;
        favorite.disabled = true;
        favorite.setAttribute('aria-busy', 'true');
        try {
          await Infra.api(`favoritos/${encodeURIComponent(space.id)}`, {
            method: saved ? 'DELETE' : 'POST',
            ...(saved ? {} : { body: '{}' }),
          });
          if (saved) favorites.delete(String(space.id));
          else favorites.add(String(space.id));
          render();
          const next = container.querySelector(
            `[data-favorite-id="${CSS.escape(String(space.id))}"]`,
          );
          (next || onlyFavorites).focus({ preventScroll: true });
          Infra.toast(saved ? 'Espaço removido dos favoritos.' : 'Espaço salvo nos favoritos!');
        } catch (error) {
          Infra.message(status, error.message, true);
          favorite.disabled = false;
          favorite.removeAttribute('aria-busy');
        }
      });
      media.append(img, Infra.element('span', space.tipo, 'category-badge'), favorite);
      const body = Infra.element('div', null, 'space-body');
      const location = Infra.element('p', null, 'space-location');
      location.append(
        glyph('location-dot'),
        document.createTextNode(space.localizacao || 'Localização não informada'),
      );
      const bottom = Infra.element('div', null, 'space-bottom');
      const rating =
        space.avaliacao == null ? 'Sem avaliações' : `★ ${Number(space.avaliacao).toFixed(1)} / 5`;
      const link = Infra.element('a', 'Ver espaço');
      link.setAttribute('aria-label', `Ver detalhes de ${space.nome}`);
      link.href = Infra.url(`páginas/detalhes_espacos.html?id=${encodeURIComponent(space.id)}`);
      link.append(glyph('arrow-up-right-from-square'));
      bottom.append(Infra.element('span', rating, 'space-rating'), link);
      body.append(
        Infra.element('h2', space.nome),
        location,
        Infra.element(
          'p',
          space.descricao ||
            'Conheça esse espaço e descubra uma nova possibilidade de se movimentar.',
          'space-description',
        ),
        bottom,
      );
      card.append(media, body);
      container.append(card);
    }
  }
  function resetFilters() {
    search.value = '';
    type.value = '';
    onlyFavorites.checked = false;
    render();
    search.focus({ preventScroll: true });
  }
  search.addEventListener('input', render);
  type.addEventListener('change', render);
  clear.addEventListener('click', resetFilters);
  onlyFavorites.addEventListener('change', () => {
    if (onlyFavorites.checked && !Infra.requireLogin()) return;
    render();
  });
  search.value = new URLSearchParams(location.search).get('busca') || '';
  for (let n = 0; n < 6; n++) {
    const skeleton = Infra.element('div', null, 'space-skeleton');
    skeleton.setAttribute('aria-hidden', 'true');
    container.append(skeleton);
  }
  try {
    spaces = await Infra.api('espacos');
    if (Infra.usuario) {
      try {
        favorites = new Set((await Infra.api('favoritos')).map((f) => String(f.espacoId)));
      } catch {
        Infra.toast(
          'Não foi possível carregar seus favoritos. Os espaços continuam disponíveis.',
          true,
        );
      }
    }
    [...new Set(spaces.map((space) => space.tipo).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .forEach((value) => {
        const option = Infra.element('option', value);
        option.value = value;
        type.append(option);
      });
    render();
  } catch (error) {
    container.replaceChildren();
    container.setAttribute('aria-busy', 'false');
    Infra.message(status, error.message, true);
    const retry = Infra.element('button', 'Tentar novamente', 'button button-secondary');
    retry.type = 'button';
    retry.addEventListener('click', () => location.reload());
    container.append(retry);
  }
});
