Infra.ready.then(async () => {
  const form = document.getElementById('avaliacaoForm');
  const stars = [...document.querySelectorAll('.estrela')];
  const name = document.getElementById('usuario');
  const comment = document.getElementById('comentario');
  const select = document.getElementById('local-avaliacao');
  const container = document.querySelector('.avaliacoes');
  const status = document.getElementById('status-avaliacao');
  const button = document.getElementById('confirmar');
  let rating = 0,
    sending = false,
    reviews = [],
    locals = [];
  if (Infra.usuario) name.value = Infra.usuario.nome || Infra.usuario.login;
  else {
    const link = Infra.element('a', 'Entre na sua conta para avaliar.', 'acao');
    link.href = Infra.url('páginas/login.html');
    link.addEventListener('click', (event) => {
      event.preventDefault();
      Infra.requireLogin();
    });
    status.append(link);
  }
  function update() {
    document.getElementById('nota-descricao').textContent = [
      'Selecione de 1 a 5 estrelas.',
      '1 estrela · Precisa melhorar',
      '2 estrelas · Abaixo do esperado',
      '3 estrelas · Uma boa opção',
      '4 estrelas · Muito bom',
      '5 estrelas · Excelente',
    ][rating];
    button.setAttribute('aria-busy', String(sending));
    stars.forEach((star, index) => {
      star.classList.toggle('selecionada', index < rating);
      star.setAttribute('aria-checked', String(index + 1 === rating));
      star.tabIndex = index === (rating ? rating - 1 : 0) ? 0 : -1;
    });
    button.disabled = sending || !select.value || !comment.value.trim() || !rating;
  }
  stars.forEach((star, index) => {
    star.addEventListener('click', () => {
      rating = index + 1;
      update();
    });
    star.addEventListener('keydown', (event) => {
      let next = index;
      if (['ArrowRight', 'ArrowDown'].includes(event.key)) next = (index + 1) % 5;
      else if (['ArrowLeft', 'ArrowUp'].includes(event.key)) next = (index + 4) % 5;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = 4;
      else return;
      event.preventDefault();
      rating = next + 1;
      update();
      stars[next].focus();
    });
  });
  const selectedLocal = () => locals.find((item) => `${item.tipo}:${item.id}` === select.value);
  function render() {
    const local = selectedLocal();
    InfraReviews.render(
      container,
      local ? reviews.filter((r) => r.localTipo === local.tipo && r.localId === local.id) : reviews,
      locals,
      {
        onDelete: (review) => {
          reviews = reviews.filter((item) => String(item.id) !== String(review.id));
          render();
          Infra.message(status, 'Avaliação excluída com sucesso!');
        },
      },
    );
  }
  select.addEventListener('change', () => {
    update();
    render();
  });
  comment.addEventListener('input', update);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!Infra.requireLogin() || sending || button.disabled) return;
    const local = selectedLocal();
    if (!local) return;
    sending = true;
    update();
    try {
      const result = await Infra.api('avaliacoes', {
        method: 'POST',
        body: JSON.stringify({
          localTipo: local.tipo,
          localId: local.id,
          estrelas: rating,
          comentario: comment.value.trim(),
        }),
      });
      reviews.push(result);
      comment.value = '';
      rating = 0;
      render();
      Infra.message(status, 'Avaliação publicada com sucesso!');
    } catch (error) {
      Infra.message(status, error.message, true);
    } finally {
      sending = false;
      update();
    }
  });
  update();
  try {
    [locals, reviews] = await Promise.all([Infra.api('locais'), Infra.api('avaliacoes')]);
    for (const local of locals) {
      const option = Infra.element('option', local.nome);
      option.value = `${local.tipo}:${local.id}`;
      select.append(option);
    }
    const params = new URLSearchParams(location.search);
    const initial = `${params.get('localTipo') || 'espacos'}:${params.get('localId') || params.get('id') || ''}`;
    if (locals.some((local) => `${local.tipo}:${local.id}` === initial)) select.value = initial;
    update();
    render();
  } catch (error) {
    container.replaceChildren(
      Infra.element(
        'p',
        'Não foi possível carregar as avaliações. Recarregue a página para tentar novamente.',
        'empty-state',
      ),
    );
    Infra.message(status, error.message, true);
  }
});
