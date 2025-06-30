/* Serviços e sessão compartilhados por todas as páginas. */
window.Infra = (() => {
  const base = new URL('../../', document.currentScript.src);
  const url = (file) => new URL(file, base).href;
  const sports = [
    { value: 'corrida', label: 'Corrida', icon: 'person-running' },
    { value: 'ciclismo', label: 'Ciclismo', icon: 'bicycle' },
    { value: 'skateboarding', label: 'Skate', icon: 'person-skating' },
    { value: 'calistenia', label: 'Calistenia', icon: 'person' },
    { value: 'musculacao', label: 'Musculação', icon: 'dumbbell' },
    { value: 'caminhada', label: 'Caminhada', icon: 'person-walking' },
    { value: 'futebol', label: 'Futebol', icon: 'futbol' },
    { value: 'natação', label: 'Natação', icon: 'person-swimming' },
    { value: 'outros', label: 'Outra modalidade', icon: 'shapes' },
  ];
  function fillSports(select) {
    for (const sport of sports) {
      if ([...select.options].some((option) => option.value === sport.value)) continue;
      const option = element('option', sport.label);
      option.value = sport.value;
      select.append(option);
    }
  }
  let usuario = null;
  // Os formulários com ID são controlados por JavaScript. Uma conexão lenta não
  // deve permitir que o navegador envie dados sensíveis pela URL antes da inicialização.
  document.addEventListener(
    'submit',
    (event) => {
      if (event.target.matches('form[id]')) event.preventDefault();
    },
    true,
  );
  async function api(resource, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url(`api/${resource}`), {
        ...options,
        signal: controller.signal,
        headers: {
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...options.headers,
        },
      });
      if (response.status === 204) return null;
      const data = await response.json();
      if (!response.ok) {
        const error = new Error(data.erro || 'Não foi possível concluir a solicitação.');
        error.status = response.status;
        throw error;
      }
      return data;
    } catch (error) {
      if (error.name === 'AbortError' || error instanceof TypeError)
        throw new Error('Não foi possível conectar ao servidor. Tente novamente.');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
  function message(element, text, error = false) {
    element.textContent = text;
    element.classList.add('status');
    element.classList.toggle('mensagem-erro', error);
    element.dataset.state = error
      ? 'error'
      : /Carregando|Salvando|Entrando|…$/.test(text)
        ? 'loading'
        : /sucesso|publicada|atualizada|realizado/i.test(text)
          ? 'success'
          : 'info';
    element.hidden = !text;
    element.style.removeProperty('color');
    element.style.removeProperty('display');
    element.setAttribute('role', error ? 'alert' : 'status');
  }
  function toast(text, error = false) {
    let region = document.getElementById('toast-region');
    if (!region) {
      region = element('div', null, 'toast');
      region.id = 'toast-region';
      document.body.append(region);
    }
    message(region, text, error);
    clearTimeout(region.dismissTimer);
    region.dismissTimer = setTimeout(() => {
      region.hidden = true;
    }, 6000);
  }
  function confirmAction({
    title,
    description,
    confirmLabel = 'Confirmar',
    returnFocus = document.activeElement,
  }) {
    return new Promise((resolve) => {
      const previous = returnFocus;
      const dialog = element('dialog', null, 'confirm-dialog');
      dialog.setAttribute('aria-labelledby', 'confirm-title');
      dialog.setAttribute('aria-describedby', 'confirm-description');
      const symbol = element('span', '!', 'dialog-symbol');
      symbol.setAttribute('aria-hidden', 'true');
      const heading = element('h2', title);
      heading.id = 'confirm-title';
      const text = element('p', description);
      text.id = 'confirm-description';
      const actions = element('div', null, 'dialog-actions');
      const cancel = element('button', 'Cancelar', 'button button-secondary');
      cancel.type = 'button';
      cancel.autofocus = true;
      const accept = element('button', confirmLabel, 'button button-danger');
      accept.type = 'button';
      let result = false;
      cancel.addEventListener('click', () => dialog.close());
      accept.addEventListener('click', () => {
        result = true;
        dialog.close();
      });
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) {
          const rect = dialog.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            dialog.close();
        }
      });
      dialog.addEventListener(
        'close',
        () => {
          dialog.remove();
          previous?.focus();
          resolve(result);
        },
        { once: true },
      );
      actions.append(cancel, accept);
      dialog.append(symbol, heading, text, actions);
      document.body.append(dialog);
      dialog.showModal();
    });
  }
  function requireLogin() {
    if (usuario) return true;
    sessionStorage.setItem('returnURL', location.pathname + location.search);
    location.assign(url('páginas/login.html'));
    return false;
  }
  function destination() {
    const stored = sessionStorage.getItem('returnURL');
    sessionStorage.removeItem('returnURL');
    if (stored) {
      const target = new URL(stored, base);
      if (
        target.origin === base.origin &&
        target.pathname.startsWith(base.pathname) &&
        !/\/(login|cadastro-atleta|esqueceu-senha)\.html$/.test(target.pathname)
      )
        return target.href;
    }
    return url('home-page.html');
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function imagePath(value) {
    if (/^data:image\/(png|jpeg|webp|gif);base64,/.test(value || '')) return value;
    if (value) {
      const candidate = new URL(value.replace(/^\/?assets\/img\//, 'assets/images/'), base);
      if (
        candidate.origin === base.origin &&
        candidate.pathname.startsWith(new URL('assets/images/', base).pathname)
      )
        return candidate.href;
    }
    return url('assets/images/Logo_InfraSports-sem fundo.png');
  }
  async function readImage(file) {
    if (!file) return '';
    if (
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      throw new Error('Use uma imagem PNG, JPEG, WebP ou GIF de até 2 MB.');
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
      reader.readAsDataURL(file);
    });
  }
  function preview(input, img, status) {
    let version = 0;
    input.addEventListener('change', async () => {
      const current = ++version;
      try {
        const result = await readImage(input.files[0]);
        if (current !== version) return;
        if (result) img.src = result;
        else img.removeAttribute('src');
        img.hidden = !result;
        img.style.display = result ? 'block' : 'none';
        message(status, '');
      } catch (error) {
        input.value = '';
        img.removeAttribute('src');
        img.hidden = true;
        img.style.display = 'none';
        message(status, error.message, true);
      }
    });
  }
  function updateAccountLink() {
    const account = document.querySelector('[data-account-link]');
    if (!account) return;
    const displayName = usuario
      ? (usuario.nome || '').trim().split(/\s+/)[0] || usuario.login
      : 'Conta';
    const icon = element('i', null, 'fa-solid fa-user');
    icon.setAttribute('aria-hidden', 'true');
    account.replaceChildren(
      icon,
      element('span', displayName),
    );
    account.href = url(usuario ? 'páginas/perfil.html' : 'páginas/login.html');
    account.title = usuario ? 'Visualizar e editar meu perfil' : 'Entrar na sua conta';
    if (usuario) {
      account.setAttribute('aria-label', `Meu perfil — ${[usuario.nome, usuario.sobrenome].filter(Boolean).join(' ') || usuario.login}`);
      if (usuario.fotoPerfil) {
        const avatar = element('img', null, 'avatar');
        avatar.src = imagePath(usuario.fotoPerfil);
        avatar.alt = '';
        avatar.width = 26;
        avatar.height = 26;
        icon.replaceWith(avatar);
      }
    } else account.removeAttribute('aria-label');
    account.toggleAttribute('data-authenticated', Boolean(usuario));
  }
  function syncUser(user) {
    usuario = user;
    if (user) sessionStorage.setItem('usuarioCorrente', JSON.stringify(user));
    else sessionStorage.removeItem('usuarioCorrente');
    updateAccountLink();
  }
  const domReady = (
    document.readyState === 'loading'
      ? new Promise((resolve) =>
          document.addEventListener('DOMContentLoaded', resolve, { once: true }),
        )
      : Promise.resolve()
  ).then(() => InfraLayout.mount(url));
  const ready = Promise.all([
    domReady,
    api('session')
      .then((data) => syncUser(data.usuario))
      .catch(() => syncUser(null)),
  ]).then(() => {
    updateAccountLink();
    document.querySelectorAll('.nav-right a').forEach((link) => {
      if (decodeURI(new URL(link.href).pathname) === decodeURI(location.pathname))
        link.setAttribute('aria-current', 'page');
    });
    if (usuario) {
      updateAccountLink();
      const list = document.querySelector('.nav-right');
      if (list) {
        const item = element('li');
        const logout = element('button', 'Sair', 'sair');
        logout.type = 'button';
        logout.addEventListener('click', async () => {
          logout.disabled = true;
          try {
            await api('logout', { method: 'POST', body: '{}' });
            syncUser(null);
            location.assign(url('home-page.html'));
          } catch (error) {
            toast(error.message, true);
            logout.disabled = false;
          }
        });
        item.append(logout);
        list.append(item);
      }
    }
  });
  return {
    api,
    sports,
    fillSports,
    url,
    ready,
    domReady,
    message,
    toast,
    confirm: confirmAction,
    element,
    requireLogin,
    destination,
    imagePath,
    readImage,
    preview,
    syncUser,
    normalize: (value) =>
      String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase(),
    get usuario() {
      return usuario;
    },
  };
})();
