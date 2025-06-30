Infra.ready.then(async () => {
  const id = new URLSearchParams(location.search).get('id');
  const status = document.getElementById('status-detalhes');
  const content = document.getElementById('conteudo-espaco');
  if (!id) {
    Infra.message(status, 'Selecione um espaço na listagem para ver os detalhes.', true);
    return;
  }
  try {
    const space = await Infra.api(`espacos/${encodeURIComponent(id)}`);
    Infra.message(status, '');
    content.hidden = false;
    document.title = `${space.nome} — InfraSports`;
    const fields = {
      'nome-espaco': space.nome,
      'descricao-espaco': space.descricao || 'Descrição não informada.',
      'tipo-espaco': space.tipo,
      'localizacao-espaco': space.localizacao,
      'horario-espaco': space.horario_funcionamento,
      'avaliacao-espaco':
        space.avaliacao == null ? 'Sem avaliações' : `${Number(space.avaliacao).toFixed(1)} / 5`,
      'contato-espaco': space.contato || 'Não informado',
      'cep-espaco': space.cep || 'Não informado',
    };
    for (const [key, value] of Object.entries(fields))
      document.getElementById(key).textContent = value;
    const image = document.getElementById('imagem-espaco');
    image.src = Infra.imagePath(space.imagem);
    image.alt = `Imagem de ${space.nome}`;
    for (const key of ['infraestrutura', 'acessibilidade']) {
      const list = document.getElementById(`${key}-espaco`);
      (space[key].length ? space[key] : ['Não informado']).forEach((item) =>
        list.append(Infra.element('li', item)),
      );
    }
    const reviewLink = document.getElementById('avaliar-espaco');
    reviewLink.href = Infra.url(
      `páginas/aval.html?localTipo=espacos&localId=${encodeURIComponent(id)}`,
    );
    if (space.coordenadas) {
      const mapLink = document.getElementById('ver-no-mapa');
      mapLink.hidden = false;
      mapLink.href = Infra.url(
        `páginas/mapa.html?localTipo=espacos&localId=${encodeURIComponent(id)}`,
      );
    }
    if (String(id) === '1') {
      const images = [1, 2, 3, 4].map((n) =>
        Infra.url(`assets/images/prq das mangabeiras ft${n}.jpg`),
      );
      let index = 0;
      const slide = document.getElementById('imagem-slide');
      document.getElementById('galeria-espaco').hidden = false;
      slide.src = images[index];
      document.querySelectorAll('[data-slide]').forEach((button) =>
        button.addEventListener('click', () => {
          index = (index + Number(button.dataset.slide) + images.length) % images.length;
          slide.src = images[index];
          slide.alt = `Parque das Mangabeiras — foto ${index + 1} de ${images.length}`;
          document.getElementById('contador-slide').textContent = `${index + 1} / ${images.length}`;
        }),
      );
    }
    const remove = document.getElementById('excluir-espaco');
    remove.hidden = !space.podeExcluirAtual;
    remove.addEventListener('click', async () => {
      const accepted = await Infra.confirm({
        title: 'Excluir este espaço?',
        description: `O espaço "${space.nome}", suas avaliações e seus favoritos serão removidos. Esta ação não pode ser desfeita.`,
        confirmLabel: 'Excluir espaço',
        returnFocus: remove,
      });
      if (!accepted) return;
      remove.disabled = true;
      remove.setAttribute('aria-busy', 'true');
      try {
        await Infra.api(`espacos/${encodeURIComponent(id)}`, { method: 'DELETE' });
        location.assign(Infra.url('páginas/espaços.html'));
      } catch (error) {
        Infra.message(status, error.message, true);
        remove.disabled = false;
        remove.removeAttribute('aria-busy');
      }
    });
    Infra.api(`avaliacoes?localTipo=espacos&localId=${encodeURIComponent(id)}`)
      .then((reviews) => {
        const container = document.getElementById('avaliacoes-espaco');
        const render = () => InfraReviews.render(container, reviews, [], {
          onDelete: (review) => {
            reviews = reviews.filter((item) => String(item.id) !== String(review.id));
            render();
            Infra.api(`espacos/${encodeURIComponent(id)}`)
              .then((updated) => {
                document.getElementById('avaliacao-espaco').textContent = updated.avaliacao == null
                  ? 'Sem avaliações' : `${Number(updated.avaliacao).toFixed(1)} / 5`;
              })
              .catch(() => Infra.message(status,
                'Avaliação excluída. Recarregue a página para atualizar a nota do local.', true));
          },
        });
        render();
      })
      .catch((error) =>
        Infra.message(document.getElementById('avaliacoes-espaco'), error.message, true),
      );
    Infra.api('clima')
      .then((weather) => {
        document.getElementById('temperatura').textContent = Number(weather.temperatura).toFixed(1);
        document.getElementById('condicao').textContent = weather.condicao;
      })
      .catch(() => {
        document.getElementById('temperatura').textContent = '—';
        document.getElementById('condicao').textContent = 'Clima temporariamente indisponível.';
      });
  } catch (error) {
    Infra.message(status, error.message, true);
  }
});
