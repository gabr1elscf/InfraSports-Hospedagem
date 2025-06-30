Infra.ready.then(() => {
  if (!Infra.requireLogin()) return;
  const form = document.getElementById('form-local');
  const status = document.getElementById('mensagem');
  const input = document.getElementById('imagem');
  const preview = document.getElementById('preview');
  const type = document.getElementById('tipo');
  const customType = document.getElementById('tipo-personalizado');
  const customField = document.getElementById('campo-tipo-personalizado');
  function syncType() {
    const custom = type.value === 'Outro';
    customField.hidden = !custom;
    customType.disabled = !custom;
    customType.required = custom;
    customType.setCustomValidity(
      custom && !customType.value.trim() ? 'Informe o tipo de espaço.' : '',
    );
  }
  type.addEventListener('change', syncType);
  customType.addEventListener('input', syncType);
  syncType();
  Infra.preview(input, preview, status);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    syncType();
    if (button.disabled || !form.reportValidity()) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    Infra.message(status, 'Salvando local…');
    try {
      const value = (id) => document.getElementById(id).value.trim();
      const local = {
        nome: value('nome'),
        localizacao: value('endereco'),
        tipo: type.value === 'Outro' ? customType.value.trim() : type.value,
        descricao: value('descricao'),
        horario_funcionamento: value('horario'),
        contato: value('contato'),
        cep: value('cep'),
        infraestrutura: value('infraestrutura').split('\n').filter(Boolean),
        acessibilidade: value('acessibilidade').split('\n').filter(Boolean),
        imagem: await Infra.readImage(input.files[0]),
      };
      const lat = value('latitude'),
        lng = value('longitude');
      if (lat || lng) {
        if (!lat || !lng)
          throw new Error('Informe latitude e longitude para exibir o local no mapa.');
        local.coordenadas = [Number(lat), Number(lng)];
      }
      const result = await Infra.api('espacos', { method: 'POST', body: JSON.stringify(local) });
      form.reset();
      syncType();
      preview.style.display = 'none';
      preview.removeAttribute('src');
      Infra.message(status, 'Local cadastrado com sucesso!');
      const link = Infra.element('a', 'Ver o local cadastrado', 'acao');
      link.href = Infra.url(`páginas/detalhes_espacos.html?id=${encodeURIComponent(result.id)}`);
      status.append(document.createElement('br'), link);
    } catch (error) {
      Infra.message(status, error.message, true);
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });
});
