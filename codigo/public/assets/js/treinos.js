Infra.ready.then(async () => {
  if (!Infra.requireLogin()) return;
  const form = document.getElementById('form-treino');
  const status = document.getElementById('msg-sucesso');
  const list = document.getElementById('treinos-lista');
  const filter = document.getElementById('filtro-modalidade-treinos');
  const modality = form.elements.modalidade;
  const custom = document.getElementById('outra-modalidade');
  let workouts = [];
  Infra.fillSports(modality);
  function sport(value) {
    return (
      Infra.sports.find((item) => item.value === value) || {
        label: value === 'geral' || !value ? 'Treino livre' : value,
        icon: 'bolt',
      }
    );
  }
  function updateModality() {
    document.getElementById('campo-outra-modalidade').hidden = modality.value !== 'outros';
    custom.required = modality.value === 'outros';
    document.getElementById('metricas-adicionais').open = [
      'ciclismo',
      'corrida',
      'caminhada',
    ].includes(modality.value);
  }
  modality.addEventListener('change', updateModality);
  function render() {
    list.replaceChildren();
    const selected = filter.value;
    const visible = workouts.filter(
      (workout) => !selected || (workout.modalidade || 'geral') === selected,
    );
    document.getElementById('treinos-count').textContent = String(visible.length);
    if (!visible.length) {
      const empty = Infra.element('div', null, 'empty-state vazio');
      const icon = Infra.element('i', null, 'fa-solid fa-bullseye');
      icon.setAttribute('aria-hidden', 'true');
      empty.append(
        icon,
        Infra.element(
          'h3',
          selected ? 'Nenhum treino desta modalidade.' : 'Seu próximo desafio começa aqui.',
        ),
        Infra.element(
          'p',
          selected
            ? 'Escolha outra modalidade para ver os seus treinos.'
            : 'Você ainda não cadastrou treinos. Skate, corrida, calistenia, ciclismo ou qualquer outra atividade: o primeiro passo é seu.',
        ),
      );
      list.append(empty);
      return;
    }
    for (const workout of [...visible].reverse()) {
      const item = Infra.element('article', null, 'treino');
      const activity = sport(workout.modalidade);
      const badge = Infra.element('span', null, 'workout-modality');
      const icon = Infra.element('i', null, `fa-solid fa-${activity.icon}`);
      icon.setAttribute('aria-hidden', 'true');
      badge.append(icon, document.createTextNode(activity.label));
      item.append(
        badge,
        Infra.element('h3', workout.titulo),
        Infra.element(
          'p',
          `${new Date(workout.data_hora).toLocaleString('pt-BR')} · ${workout.tipo_treino}`,
        ),
      );
      const metrics = Infra.element('div', null, 'workout-metrics');
      const values = [
        workout.duracao,
        workout.distancia != null && workout.distancia !== '' ? `${workout.distancia} km` : null,
        workout.altimetria != null && workout.altimetria !== ''
          ? `${workout.altimetria} m de altimetria`
          : null,
        workout.series ? `${workout.series} série(s)` : null,
        workout.repeticoes,
      ];
      values.filter(Boolean).forEach((value) => metrics.append(Infra.element('span', value)));
      item.append(metrics);
      if (workout.exercicios) item.append(Infra.element('p', workout.exercicios));
      item.append(
        Infra.element(
          'p',
          `Intensidade: ${workout.intensidade}${workout.frequencia ? ` · Frequência: ${workout.frequencia}` : ''}`,
        ),
      );
      if (workout.observacoes) item.append(Infra.element('p', workout.observacoes));
      list.append(item);
    }
  }
  function refreshFilters() {
    const value = filter.value;
    filter.replaceChildren(Infra.element('option', 'Todas as modalidades'));
    filter.options[0].value = '';
    [...new Set(workouts.map((workout) => workout.modalidade || 'geral'))]
      .sort((a, b) => sport(a).label.localeCompare(sport(b).label, 'pt-BR'))
      .forEach((value) => {
        const option = Infra.element('option', sport(value).label);
        option.value = value;
        filter.append(option);
      });
    filter.value = value;
  }
  filter.addEventListener('change', render);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    if (button.disabled || !form.reportValidity()) return;
    if (modality.value === 'outros' && !custom.value.trim()) {
      Infra.message(status, 'Informe a modalidade do seu treino.', true);
      custom.focus();
      return;
    }
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const body = Object.fromEntries(new FormData(form));
      body.modalidade = modality.value === 'outros' ? custom.value.trim() : modality.value;
      delete body['outra-modalidade'];
      const workout = await Infra.api('treinos', { method: 'POST', body: JSON.stringify(body) });
      workouts.push(workout);
      filter.value = '';
      refreshFilters();
      filter.value = '';
      render();
      form.reset();
      updateModality();
      Infra.message(status, 'Treino cadastrado com sucesso!');
    } catch (error) {
      Infra.message(status, error.message, true);
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });
  try {
    workouts = await Infra.api('treinos');
    refreshFilters();
    render();
  } catch (error) {
    list.replaceChildren();
    Infra.message(status, error.message, true);
    const retry = Infra.element('button', 'Tentar novamente', 'button button-secondary');
    retry.type = 'button';
    retry.addEventListener('click', () => location.reload());
    list.append(retry);
  }
});
