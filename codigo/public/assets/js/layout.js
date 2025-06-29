/* Identidade, navegação e rodapé compartilhados por todas as páginas. */
window.InfraLayout = {
  mount(url) {
    const mark = `<svg class="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="10" stroke="currentColor" stroke-width="2.5"/><path d="M4 20h32M15 4v7h10V4M15 36v-7h10v7" stroke="currentColor" stroke-width="2.5"/><circle cx="20" cy="20" r="5" stroke="currentColor" stroke-width="2.5"/></svg>`;
    const brand = `<a class="nav-left" href="${url('home-page.html')}" aria-label="InfraSports — Início">${mark}<span class="brand-word">Infra<span>Sports</span></span></a>`;
    const header = document.querySelector('body > header');
    if (header) {
      const entries = [
        ['mapa.html', 'map', 'Mapa'],
        ['espaços.html', 'tree', 'Espaços'],
        ['cadastro-local.html', 'circle-plus', 'Cadastrar'],
        ['treinos.html', 'stopwatch', 'Treinos'],
        ['aval.html', 'star', 'Avaliar'],
        ['login.html', 'user', 'Conta'],
      ];
      header.innerHTML = `<a class="skip-link" href="#conteudo">Pular para o conteúdo</a><nav class="navbar" aria-label="Navegação principal">${brand}<button class="menu-toggle icon-button" type="button" aria-label="Abrir menu" aria-expanded="false" aria-controls="menu-principal"><i class="fa-solid fa-bars" aria-hidden="true"></i></button><ul class="nav-right" id="menu-principal">${entries.map(([file, icon, label]) => `<li><a ${file === 'login.html' ? 'data-account-link' : ''} href="${url(`páginas/${file}`)}"><i class="fa-solid fa-${icon}" aria-hidden="true"></i><span>${label}</span></a></li>`).join('')}</ul></nav>`;
      const toggle = header.querySelector('.menu-toggle');
      const setOpen = (open) => {
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
        toggle.querySelector('i').className = `fa-solid fa-${open ? 'xmark' : 'bars'}`;
        header.classList.toggle('menu-open', open);
      };
      toggle.addEventListener('click', () =>
        setOpen(toggle.getAttribute('aria-expanded') !== 'true'),
      );
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
          setOpen(false);
          toggle.focus();
        }
      });
      document.addEventListener('click', (event) => {
        if (!header.contains(event.target)) setOpen(false);
      });
      matchMedia('(min-width: 901px)').addEventListener('change', () => setOpen(false));
    }
    const footer = document.querySelector('body > footer');
    if (footer) {
      footer.className = 'rodape';
      const shareURL = encodeURIComponent(location.origin + location.pathname);
      footer.innerHTML = `<div class="footer-top"><div>${brand}<p>O esporte conecta.<br>A cidade transforma.</p></div><div class="footer-links"><span class="eyebrow">CONTINUE EXPLORANDO</span><a href="${url('páginas/mapa.html')}">Mapa interativo</a><a href="${url('páginas/espaços.html')}">Espaços ao ar livre</a><a href="${url('páginas/cadastro-local.html')}">Compartilhar um local</a></div><div class="footer-social"><span class="eyebrow">ESPALHE ESSE MOVIMENTO</span><div class="redes-sociais"><a href="https://www.facebook.com/sharer/sharer.php?u=${shareURL}" target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no Facebook"><i class="fab fa-facebook-f" aria-hidden="true"></i></a><a href="https://twitter.com/intent/tweet?url=${shareURL}" target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no X"><i class="fab fa-x-twitter" aria-hidden="true"></i></a><a href="${url('home-page.html')}" aria-label="Início"><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></a></div><span class="footer-location"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> Feito para viver Belo Horizonte.</span></div></div><div class="rodape-container"><p>© 2025 InfraSports</p><p>Prefeitura de Belo Horizonte · Secretaria de Mobilidade Urbana</p><span>Mais cidade. Mais movimento.</span></div>`;
    }
    document.querySelectorAll('[data-toggle-password]').forEach((button) => {
      const input = document.getElementById(button.dataset.togglePassword);
      button.addEventListener('click', () => {
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        button.setAttribute('aria-pressed', String(visible));
        button.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
        button.querySelector('i').className = `fa-solid fa-eye${visible ? '-slash' : ''}`;
      });
    });
    document.querySelectorAll('input, select, textarea').forEach((input) => {
      input.addEventListener('invalid', () => {
        input.setAttribute('aria-invalid', 'true');
        const section = input.closest('details');
        if (section) section.open = true;
      });
      input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
    });
  },
};
