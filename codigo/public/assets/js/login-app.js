Infra.ready.then(() => {
  const form = document.getElementById('loginForm');
  const status = document.getElementById('mensagemErro');
  if (Infra.usuario)
    Infra.message(
      status,
      `Você está conectado como ${Infra.usuario.nome || Infra.usuario.login}. Use Sair para trocar de conta.`,
    );
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    Infra.message(status, 'Entrando…');
    try {
      const data = await Infra.api('login', {
        method: 'POST',
        body: JSON.stringify({
          login: form.elements.login.value.trim(),
          senha: form.elements.senha.value,
        }),
      });
      Infra.syncUser(data.usuario);
      location.assign(Infra.destination());
    } catch (error) {
      Infra.message(status, error.message, true);
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });
});
