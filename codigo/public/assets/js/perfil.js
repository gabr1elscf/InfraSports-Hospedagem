Infra.ready.then(async () => {
  if (!Infra.requireLogin()) return;
  const form = document.getElementById('perfilForm');
  const status = document.getElementById('mensagemPerfil');
  const loading = document.getElementById('status-perfil');
  const content = document.getElementById('conteudo-perfil');
  const save = document.getElementById('salvar-perfil');
  const discard = document.getElementById('descartar-perfil');
  const photoInput = document.getElementById('fotoPerfil');
  const preview = document.getElementById('preview');
  const fields = [
    'nome',
    'sobrenome',
    'dataNascimento',
    'email',
    'telefone',
    'endereco',
    'cep',
    'hobby',
    'esporte',
    'login',
  ];
  let baseline,
    removePhoto = false,
    sending = false;
  Infra.fillSports(form.elements.esporte);
  Infra.preview(photoInput, preview, status);
  const today = new Date();
  form.elements.dataNascimento.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  function summary(profile) {
    const fullName = [profile.nome, profile.sobrenome].filter(Boolean).join(' ');
    document.getElementById('nome-resumo').textContent = fullName || profile.login;
    document.getElementById('login-resumo').textContent = `@${profile.login}`;
    document.getElementById('iniciais-perfil').textContent = (fullName || profile.login)
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
    const avatar = document.getElementById('avatar-perfil');
    avatar.hidden = !profile.fotoPerfil;
    document.getElementById('iniciais-perfil').hidden = Boolean(profile.fotoPerfil);
    if (profile.fotoPerfil) avatar.src = Infra.imagePath(profile.fotoPerfil);
    else avatar.removeAttribute('src');
  }
  function changed() {
    return (
      baseline &&
      (fields.some((key) => form.elements[key].value.trim() !== String(baseline[key] || '')) ||
        form.elements.receiveVideos.checked !== baseline.receiveVideos ||
        photoInput.files.length > 0 ||
        (removePhoto && baseline.fotoPerfil) ||
        Boolean(form.elements.novaSenha.value))
    );
  }
  function updateState() {
    if (!baseline) return;
    const sensitive =
      form.elements.email.value.trim().toLowerCase() !== baseline.email ||
      form.elements.login.value.trim() !== baseline.login ||
      Boolean(form.elements.novaSenha.value);
    form.elements.senhaAtual.required = sensitive;
    form.elements.confirmarSenha.required = Boolean(form.elements.novaSenha.value);
    document.getElementById('estado-perfil').textContent = changed()
      ? 'Você tem alterações não salvas.'
      : 'Seus dados estão atualizados.';
    discard.disabled = sending || !changed();
  }
  function populate(profile) {
    baseline = profile;
    removePhoto = false;
    form.reset();
    if (
      profile.esporte &&
      ![...form.elements.esporte.options].some((option) => option.value === profile.esporte)
    ) {
      const option = Infra.element('option', profile.esporte);
      option.value = profile.esporte;
      form.elements.esporte.append(option);
    }
    for (const key of fields) form.elements[key].value = profile[key] || '';
    form.elements.receiveVideos.checked = profile.receiveVideos;
    preview.hidden = !profile.fotoPerfil;
    preview.style.display = profile.fotoPerfil ? 'block' : 'none';
    if (profile.fotoPerfil) preview.src = Infra.imagePath(profile.fotoPerfil);
    else preview.removeAttribute('src');
    document.getElementById('remover-foto').hidden = !profile.fotoPerfil;
    summary(profile);
    updateState();
  }
  async function load() {
    try {
      const profile = await Infra.api('profile');
      populate(profile);
      content.hidden = false;
      Infra.message(loading, '');
    } catch (error) {
      if (error.status === 401) {
        Infra.syncUser(null);
        Infra.requireLogin();
        return;
      }
      Infra.message(loading, error.message, true);
      const retry = Infra.element(
        'button',
        'Tentar novamente',
        'button button-small button-secondary',
      );
      retry.type = 'button';
      retry.addEventListener('click', load);
      loading.append(retry);
    }
  }
  form.addEventListener('input', updateState);
  photoInput.addEventListener('change', () => {
    removePhoto = false;
    document.getElementById('remover-foto').hidden =
      !photoInput.files.length && !baseline?.fotoPerfil;
    updateState();
  });
  document.getElementById('remover-foto').addEventListener('click', () => {
    photoInput.value = '';
    removePhoto = true;
    preview.hidden = true;
    preview.removeAttribute('src');
    preview.style.display = 'none';
    document.getElementById('remover-foto').hidden = true;
    updateState();
  });
  discard.addEventListener('click', async () => {
    if (!changed() || sending) return;
    if (
      !(await Infra.confirm({
        title: 'Descartar suas alterações?',
        description:
          'Os dados ainda não salvos serão substituídos pelas informações atuais da sua conta.',
        confirmLabel: 'Descartar alterações',
        returnFocus: discard,
      }))
    )
      return;
    populate(baseline);
    Infra.message(status, 'Alterações descartadas. Seus dados salvos foram mantidos.');
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending || !baseline) return;
    updateState();
    if (!form.reportValidity()) return;
    if (form.elements.novaSenha.value !== form.elements.confirmarSenha.value) {
      form.elements.confirmarSenha.setAttribute('aria-invalid', 'true');
      Infra.message(status, 'A confirmação deve ser igual à nova senha.', true);
      form.elements.confirmarSenha.focus();
      return;
    }
    if (!changed()) {
      Infra.message(status, 'Nenhuma alteração para salvar. Seus dados estão atualizados.');
      return;
    }
    sending = true;
    save.disabled = true;
    save.setAttribute('aria-busy', 'true');
    updateState();
    try {
      const payload = Object.fromEntries(
        fields.map((key) => [key, form.elements[key].value.trim()]),
      );
      payload.receiveVideos = form.elements.receiveVideos.checked;
      payload.versao = baseline.versao;
      payload.senhaAtual = form.elements.senhaAtual.value;
      payload.novaSenha = form.elements.novaSenha.value;
      if (photoInput.files[0]) payload.fotoPerfil = await Infra.readImage(photoInput.files[0]);
      else if (removePhoto) payload.fotoPerfil = '';
      const result = await Infra.api('profile', { method: 'PATCH', body: JSON.stringify(payload) });
      populate(result.perfil);
      Infra.syncUser(result.usuario);
      Infra.message(status, result.mensagem);
      Infra.toast('Perfil atualizado com sucesso!');
    } catch (error) {
      Infra.message(status, error.message, true);
      if (error.status === 401) {
        Infra.syncUser(null);
        Infra.requireLogin();
      }
      if (error.status === 409 && /Recarregue/i.test(error.message)) {
        const reload = Infra.element(
          'button',
          'Recarregar meus dados',
          'button button-small button-secondary',
        );
        reload.type = 'button';
        reload.addEventListener('click', async () => {
          if (
            await Infra.confirm({
              title: 'Recarregar seus dados?',
              description: 'As alterações ainda não salvas serão descartadas.',
              confirmLabel: 'Recarregar',
              returnFocus: reload,
            })
          ) {
            await load();
            Infra.message(status, 'Dados recarregados. Você pode editar novamente.');
          }
        });
        status.append(document.createElement('br'), reload);
      }
    } finally {
      sending = false;
      save.disabled = false;
      save.removeAttribute('aria-busy');
      updateState();
    }
  });
  await load();
});
