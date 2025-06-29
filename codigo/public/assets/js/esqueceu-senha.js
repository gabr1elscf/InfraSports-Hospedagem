Infra.ready.then(() => {
  const form = document.getElementById('recuperarForm');
  const status = document.getElementById('mensagemSenha');
  const token = new URLSearchParams(location.search).get('token');
  const reset = Boolean(token);
  if (reset) {
    document.getElementById('titulo-senha').textContent = 'Defina uma nova senha';
    document.getElementById('orientacao-senha').textContent =
      'Use uma senha com pelo menos 8 caracteres.';
    document.getElementById('campo-email').hidden = true;
    document.getElementById('email').required = false;
    document.getElementById('campo-senha').hidden = false;
    document.getElementById('nova-senha').required = true;
    history.replaceState(null, '', location.pathname);
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const payload = reset
        ? { token, senha: document.getElementById('nova-senha').value }
        : { email: document.getElementById('email').value.trim() };
      const data = await Infra.api(`password/${reset ? 'reset' : 'request'}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      Infra.message(status, data.mensagem);
      form.reset();
      if (reset) form.hidden = true;
    } catch (error) {
      Infra.message(status, error.message, true);
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });
});
