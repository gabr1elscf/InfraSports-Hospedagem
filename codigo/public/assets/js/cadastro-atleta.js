Infra.ready.then(() => {
  const form = document.getElementById('cadastroAtletaForm');
  const status = document.getElementById('mensagemCadastro');
  const preview = document.getElementById('preview');
  Infra.fillSports(form.elements.esporte);
  const today = new Date();
  form.elements.dataNascimento.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  Infra.preview(form.elements.fotoPerfil, preview, status);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    if (button.disabled || !form.reportValidity()) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    Infra.message(status, 'Salvando cadastro…');
    try {
      const atleta = Object.fromEntries(new FormData(form));
      atleta.fotoPerfil = await Infra.readImage(form.elements.fotoPerfil.files[0]);
      await Infra.api('users', { method: 'POST', body: JSON.stringify(atleta) });
      form.reset();
      preview.hidden = true;
      preview.style.display = 'none';
      preview.removeAttribute('src');
      Infra.message(status, 'Cadastro realizado! Agora você pode entrar na sua conta.');
      const link = Infra.element('a', 'Entrar no InfraSports', 'acao');
      link.href = Infra.url('páginas/login.html');
      status.append(document.createElement('br'), link);
    } catch (error) {
      Infra.message(status, error.message, true);
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });
});
