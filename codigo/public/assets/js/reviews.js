/* Componente usado na página de avaliações e nos detalhes de cada espaço. */
window.InfraReviews = {
  render(container, reviews, locals = []) {
    container.classList.add('reviews-list');
    container.replaceChildren();
    if (!reviews.length) {
      const empty = Infra.element('div', null, 'empty-state');
      const icon = Infra.element('i', null, 'fa-regular fa-comments');
      icon.setAttribute('aria-hidden', 'true');
      empty.append(
        icon,
        Infra.element('h3', 'Uma experiência pode inspirar muitas outras.'),
        Infra.element(
          'p',
          'Nenhuma avaliação publicada. Seja a primeira pessoa a contar como foi.',
        ),
      );
      container.append(empty);
    }
    for (const review of reviews) {
      const card = Infra.element('article', null, 'avaliacao');
      const local = locals.find(
        (item) => item.tipo === review.localTipo && item.id === review.localId,
      );
      if (local) card.append(Infra.element('h3', local.nome));
      const author = Infra.element('div', null, 'review-author');
      const initials = String(review.nome || 'Atleta')
        .trim()
        .split(/\s+/)
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      const avatar = Infra.element('span', initials, 'review-avatar');
      avatar.setAttribute('aria-hidden', 'true');
      author.append(avatar, Infra.element('strong', review.nome));
      card.append(author);
      const stars = Infra.element(
        'p',
        '★'.repeat(review.estrelas) + '☆'.repeat(5 - review.estrelas),
        'nota',
      );
      stars.setAttribute('aria-label', `${review.estrelas} de 5 estrelas`);
      card.append(stars, Infra.element('p', review.comentario));
      container.append(card);
    }
  },
};
