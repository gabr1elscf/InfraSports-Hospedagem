const { test, expect } = require('@playwright/test');
const path = require('node:path');
const AxeBuilder = require('@axe-core/playwright').default;
async function menu(page) {
  const button = page.getByRole('button', { name: 'Abrir menu', exact: true });
  if (await button.isVisible()) await button.click();
}
async function navigate(page, name) {
  await menu(page);
  await page.locator('header').getByRole('link', { name, exact: true }).click();
}
const image = path.join(__dirname, '../../public/assets/images/parque-mangabeiras.jpg');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlS8AAAAASUVORK5CYII=',
  'base64',
);
const errors = new WeakMap();
function athlete(testInfo) {
  const key = `${testInfo.project.name}.${Date.now()}.${Math.floor(Math.random() * 100000)}`;
  return {
    nome: 'Atleta',
    sobrenome: 'Integração',
    login: key,
    senha: 'Senha com espaço 123',
    email: `${key}@example.test`,
    dataNascimento: '2000-05-20',
    endereco: 'Belo Horizonte',
    esporte: 'ciclismo',
  };
}
async function signIn(page, testInfo) {
  const user = athlete(testInfo);
  expect((await page.request.post('/api/users', { data: user })).status()).toBe(201);
  expect(
    (
      await page.request.post('/api/login', { data: { login: user.login, senha: user.senha } })
    ).status(),
  ).toBe(200);
  return user;
}
test.beforeEach(async ({ page }) => {
  const collected = [];
  errors.set(page, collected);
  page.on('pageerror', (error) => collected.push(error.message));
  page.on('response', (response) => {
    if (
      response.status() >= 400 &&
      /\/(assets|vendor)\//.test(response.url()) &&
      response.url().startsWith('http://127.0.0.1:4173')
    )
      collected.push(`Recurso indisponível: ${response.status()} ${response.url()}`);
  });
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: png }),
  );
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));

test('todas as páginas carregam com imagens, navegação e layout responsivo', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await signIn(page, info);
  const pages = [
    '/home-page.html',
    '/páginas/login.html',
    '/páginas/cadastro-atleta.html',
    '/páginas/perfil.html',
    '/páginas/esqueceu-senha.html',
    '/páginas/espaços.html',
    '/páginas/detalhes_espacos.html?id=1',
    '/páginas/cadastro-local.html',
    '/páginas/treinos.html',
    '/páginas/aval.html',
    '/páginas/mapa.html',
  ];
  for (const [index, url] of pages.entries()) {
    await page.goto(url);
    await menu(page);
    await expect(page.locator('.nav-right .sair')).toBeVisible();
    await expect(page.locator('header [data-account-link]')).toHaveAttribute(
      'href',
      /perfil\.html$/,
    );
    const closeMenu = page.getByRole('button', { name: 'Fechar menu', exact: true });
    if (await closeMenu.isVisible()) await closeMenu.click();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body > footer .rodape-container')).toBeVisible();
    // Imagens da listagem usam lazy loading; percorremos a página para validar todas.
    for (const image of await page.locator('img:visible').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty('complete', true);
      await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
    }
    expect(
      await page
        .locator('img:visible')
        .evaluateAll((images) =>
          images
            .filter((image) => !image.complete || image.naturalWidth === 0)
            .map((image) => image.src),
        ),
    ).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      url,
    ).toBe(true);
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(`pagina-${index}.png`), fullPage: true });
    if (info.project.name === 'chromium') {
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      expect(
        audit.violations
          .filter((item) => ['serious', 'critical'].includes(item.impact))
          .map((item) => ({ id: item.id, nodes: item.nodes.map((node) => node.target) })),
        url,
      ).toEqual([]);
    }
    const viewport = page.viewportSize();
    await page.setViewportSize({ width: 320, height: 760 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      `${url} a 320px`,
    ).toBe(true);
    await page.setViewportSize(viewport);
  }
});

test('cadastro, login com retorno, local, avaliação, favoritos, treino e exclusão', async ({
  page,
}, info) => {
  const user = athlete(info);
  await page.goto('/páginas/cadastro-local.html');
  await expect(page).toHaveURL(/login\.html$/);
  await page.getByRole('link', { name: 'Cadastrar-se' }).click();
  for (const field of ['nome', 'sobrenome', 'dataNascimento', 'endereco', 'email', 'login', 'senha'])
    await page.locator(`#${field}`).fill(user[field]);
  await page.locator('#esporte').selectOption(user.esporte);
  await page.locator('#fotoPerfil').setInputFiles(image);
  await expect(page.locator('#preview')).toBeVisible();
  let registrations = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/users')) registrations++;
  });
  await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
  await expect(page.locator('#mensagemCadastro')).toContainText('Cadastro realizado!');
  expect(registrations).toBe(1);
  await page.getByRole('link', { name: 'Entrar no InfraSports' }).click();
  await page.locator('#login').fill(user.login);
  await page.locator('#senha').fill('senha incorreta');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.locator('#mensagemErro')).toContainText('Usuário ou senha inválidos.');
  await page.locator('#senha').fill(user.senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/cadastro-local\.html$/);
  const spaceName = `Quadra de teste ${info.project.name} ${Date.now()}`;
  await page.locator('#coordenadas-local summary').click();
  for (const [id, value] of Object.entries({
    nome: spaceName,
    endereco: 'Praça da Liberdade — BH',
    horario: '08:00 às 20:00',
    contato: user.email,
    descricao: 'Quadra para esportes. <b>Texto literal</b>',
    infraestrutura: 'Bebedouro\nBanheiros',
    acessibilidade: 'Rampa de acesso',
    cep: '30100-000',
    latitude: '-19.931',
    longitude: '-43.935',
  })) {
    await page.locator(`#${id}`).fill(value);
  }
  const customType = 'Espaço funcional personalizado';
  await page.locator('#tipo').selectOption('Outro');
  await expect(page.locator('#tipo-personalizado')).toBeVisible();
  await page.locator('#tipo-personalizado').fill('   ');
  expect(await page.locator('#form-local').evaluate((form) => form.checkValidity())).toBe(false);
  await page.locator('#tipo').selectOption('Quadra');
  await expect(page.locator('#tipo-personalizado')).toBeDisabled();
  await expect(page.locator('#campo-tipo-personalizado')).toBeHidden();
  await page.locator('#tipo').selectOption('Outro');
  await page.locator('#tipo-personalizado').fill(`  ${customType}  `);
  await page.locator('#imagem').setInputFiles(image);
  let creations = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/espacos')) creations++;
  });
  await page.getByRole('button', { name: 'Cadastrar Local', exact: true }).click();
  await expect(page.locator('#mensagem')).toContainText('Local cadastrado com sucesso!');
  expect(creations).toBe(1);
  await expect(page.locator('#campo-tipo-personalizado')).toBeHidden();
  await expect(page.locator('#tipo-personalizado')).toHaveValue('');
  const saved = await (await page.request.get('/api/espacos')).json();
  expect(saved.find((space) => space.nome === spaceName).tipo).toBe(customType);
  await page.getByRole('link', { name: 'Ver o local cadastrado' }).click();
  await expect(page.locator('#nome-espaco')).toHaveText(spaceName);
  await expect(page.locator('#tipo-espaco')).toHaveText(customType);
  await expect(page.locator('#descricao-espaco')).toContainText('<b>Texto literal</b>');
  await expect(page.locator('#infraestrutura-espaco li')).toHaveCount(2);
  const detailURL = page.url();
  await page.getByRole('link', { name: 'Ver no mapa' }).click();
  await expect(page.locator('.leaflet-popup-content')).toContainText(spaceName);
  await page.goto(detailURL);
  await page.getByRole('link', { name: 'Avaliar este espaço' }).click();
  await expect(page.locator('#local-avaliacao option:checked')).toHaveText(spaceName);
  await page.locator('#comentario').fill('<script>window.injetado=true</script> Local acessível!');
  await page.getByRole('radio', { name: '4 estrelas', exact: true }).click();
  await expect(page.getByRole('radio', { name: '4 estrelas', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('radio', { name: '4 estrelas', exact: true }).press('ArrowRight');
  await expect(page.getByRole('radio', { name: '5 estrelas', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.locator('#status-avaliacao')).toContainText('Avaliação publicada');
  expect(await page.evaluate(() => window.injetado)).toBeUndefined();
  await page.locator('#comentario').fill('Tentativa duplicada');
  await page.getByRole('radio', { name: '3 estrelas', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.locator('#status-avaliacao')).toContainText('Você já avaliou');
  await page.goto(detailURL);
  await expect(page.locator('#avaliacao-espaco')).toHaveText('5.0 / 5');
  await expect(page.locator('#avaliacoes-espaco .avaliacao')).toHaveCount(1);
  await page.getByRole('link', { name: 'Voltar aos espaços' }).click();
  await expect(page.locator('#espacos-container')).toHaveAttribute('aria-busy', 'false');
  await page.locator('#busca').fill(spaceName);
  await expect(page.locator('.espaco')).toHaveCount(1);
  await expect(page.locator('.espaco .category-badge')).toHaveText(customType);
  await page.locator('#tipo-filtro').selectOption(customType);
  await expect(page.locator('.espaco')).toHaveCount(1);
  await page.getByRole('button', { name: '☆ Favoritar', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '★ Remover dos favoritos', exact: true }),
  ).toBeVisible();
  await page.locator('#somente-favoritos').check();
  await page.reload();
  await page.locator('#somente-favoritos').check();
  await expect(page.locator('.espaco')).toHaveCount(1);
  await page.getByRole('button', { name: '★ Remover dos favoritos', exact: true }).click();
  await expect(page.locator('.espaco')).toHaveCount(0);
  await navigate(page, 'Treinos');
  await page.locator('#modalidade-treino').selectOption('ciclismo');
  for (const [name, value] of Object.entries({
    titulo: 'Treino integrado',
    data_hora: '2026-12-20T09:00',
    tipo_treino: 'Subida',
    distancia: '15.5',
    duracao: '60 minutos',
    altimetria: '120',
    intensidade: 'Moderada',
    observacoes: 'Testado pelo navegador',
  })) {
    await page.locator(`[name="${name}"]`).fill(value);
  }
  await page.getByRole('button', { name: 'Cadastrar Treino' }).click();
  await expect(page.locator('#msg-sucesso')).toContainText('Treino cadastrado');
  await page.reload();
  await expect(page.locator('#treinos-lista')).toContainText('Treino integrado');
  await page.goto(detailURL);
  await page.getByRole('button', { name: 'Excluir espaço', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Excluir espaço', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Excluir espaço', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Excluir espaço', exact: true })
    .click();
  await expect(page).toHaveURL(/espa%C3%A7os\.html$/);
  await page.locator('#busca').fill(spaceName);
  await expect(page.locator('.espaco')).toHaveCount(0);
  await expect(page.locator('header .sair')).toBeAttached();
  await menu(page);
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/home-page\.html$/);
  await expect(page.getByRole('button', { name: 'Sair', exact: true })).toHaveCount(0);
});

test('busca inicial e mapa aceitam acentos, filtro e trajetos de ciclovia', async ({ page }) => {
  await page.goto('/home-page.html');
  await page.locator('#busca-inicial').fill('praca');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Praça JK', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Praça da Liberdade', exact: true }),
  ).toBeVisible();
  await navigate(page, 'Mapa');
  await page.locator('#search-input').fill('antonio carlos');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.locator('.leaflet-popup-content')).toContainText('Ciclovia Av. Antônio Carlos');
  await page.locator('#search-input').fill('local inexistente 404');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.locator('#status-mapa')).toContainText('Local não encontrado');
});

test('recuperação de senha pelo formulário e instruções locais', async ({ page }, info) => {
  const user = athlete(info);
  expect((await page.request.post('/api/users', { data: user })).status()).toBe(201);
  await page.goto('/páginas/esqueceu-senha.html');
  await page.locator('#email').fill(user.email);
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.locator('#mensagemSenha')).toContainText('instruções');
  const mails = await (await page.request.get('/__test__/mail')).json();
  const mail = mails.find((mail) => mail.to === user.email);
  expect(mail).toBeTruthy();
  const target = new URL(mail.text.match(/https?:\/\/\S+/)[0]);
  await page.goto(target.pathname + target.search);
  await expect(page.locator('#nova-senha')).toBeVisible();
  await page.locator('#nova-senha').fill('NovaSenha de teste 123');
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.locator('#mensagemSenha')).toContainText('Senha atualizada');
  await page.getByRole('link', { name: 'Voltar ao login' }).click();
  await page.locator('#login').fill(user.login);
  await page.locator('#senha').fill('NovaSenha de teste 123');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/home-page\.html$/);
});

test('falhas de rede, detalhes inexistentes e links antigos têm respostas utilizáveis', async ({
  page,
}) => {
  await page.route('**/api/espacos', (route) => route.abort());
  await page.goto('/páginas/espaços.html');
  await expect(page.locator('#status-espacos')).toContainText('Não foi possível conectar');
  await page.unroute('**/api/espacos');
  await page.goto('/páginas/detalhes_espacos.html?id=inexistente');
  await expect(page.locator('#status-detalhes')).toContainText('Espaço não encontrado');
  await expect(page.getByRole('link', { name: 'Voltar aos espaços' })).toBeVisible();
  await page.goto('/trabalho/login.html');
  await expect(page).toHaveURL(/p%C3%A1ginas\/login\.html$/);
});

test('menu móvel, foco e exibição de senha funcionam por teclado', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/páginas/login.html');
  const toggle = page.locator('.menu-toggle');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  await page.locator('#senha').fill('Minha senha 123');
  await page.getByRole('button', { name: 'Mostrar senha', exact: true }).click();
  await expect(page.locator('#senha')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ocultar senha', exact: true }).click();
  await expect(page.locator('#senha')).toHaveValue('Minha senha 123');
  await expect(page.locator('#senha')).toHaveAttribute('type', 'password');
});

test('mapa envia Referer, responde a filtros e se recupera de 403', async ({ page }) => {
  const response = await page.request.get('/páginas/mapa.html');
  expect(response.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  await page.unroute('https://tile.openstreetmap.org/**');
  let blocked = true;
  const references = [];
  await page.route('https://tile.openstreetmap.org/**', (route) => {
    references.push(route.request().headers().referer);
    return route.fulfill(
      blocked ? { status: 403, body: 'Access blocked' } : { contentType: 'image/png', body: png },
    );
  });
  await page.goto('/páginas/mapa.html');
  await expect(page.locator('#status-mapa')).toContainText(
    'Não foi possível carregar o mapa de fundo',
  );
  expect(references.length).toBeGreaterThan(0);
  expect(references.every((value) => value === 'http://127.0.0.1:4173/')).toBe(true);
  blocked = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await expect(page.locator('#carregando-mapa')).toBeHidden();
  const categories = page.locator('#filtros-mapa input');
  await expect(categories).toHaveCount(6);
  const before = Number(await page.locator('#quantidade-mapa').textContent());
  await categories.first().uncheck();
  await expect
    .poll(async () => Number(await page.locator('#quantidade-mapa').textContent()))
    .toBeLessThan(before);
  await categories.first().check();
  await page.locator('#search-input').fill('antonio carlos');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.locator('.leaflet-popup-content')).toContainText('Ciclovia Av. Antônio Carlos');
  await page.setViewportSize({ width: 320, height: 760 });
  expect(await page.locator('#map').evaluate((el) => el.clientWidth)).toBeGreaterThan(240);
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
  expect(await page.locator('#map').evaluate((el) => el.clientHeight)).toBeGreaterThan(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

test('mapa renderiza sem esperar a sessão e galeria mantém controles', async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/session', async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('/páginas/mapa.html');
  await expect(page.locator('#map.leaflet-container')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible({ timeout: 5000 });
  release();
  await page.unroute('**/api/session');
  await page.goto('/páginas/detalhes_espacos.html?id=1');
  await expect(page.locator('#galeria-espaco')).toBeVisible();
  const first = await page.locator('#imagem-slide').getAttribute('src');
  await page.getByRole('button', { name: 'Próxima imagem' }).click();
  await expect(page.locator('#contador-slide')).toHaveText('2 / 4');
  await page.getByRole('button', { name: 'Imagem anterior' }).click();
  await expect(page.locator('#imagem-slide')).toHaveAttribute('src', first);
});

test('perfil abre pelo menu em qualquer página, preenche dados e salva alterações com segurança', async ({
  page,
}, info) => {
  const user = await signIn(page, info);
  await page.goto('/páginas/espaços.html');
  await menu(page);
  await page.locator('header [data-account-link]').click();
  await expect(page).toHaveURL(/perfil\.html$/);
  await expect(page.locator('#nome')).toHaveValue(user.nome);
  await expect(page.locator('#sobrenome')).toHaveValue(user.sobrenome);
  await expect(page.locator('#email')).toHaveValue(user.email);
  await expect(page.locator('#endereco')).toHaveValue(user.endereco);
  await expect(page.locator('#dataNascimento')).toHaveValue(user.dataNascimento);
  await expect(page.locator('#esporte')).toHaveValue(user.esporte);
  await expect(page.locator('#novaSenha')).toHaveValue('');
  const securityBox = await page.locator('#seguranca-perfil').boundingBox();
  const saveBox = await page.locator('.profile-savebar').boundingBox();
  expect(saveBox.y).toBeGreaterThanOrEqual(securityBox.y + securityBox.height);
  await page.locator('#nome').fill('Meu nome atualizado');
  await page.locator('#sobrenome').fill('Sobrenome atualizado');
  await page.locator('#telefone').fill('(31) 99999-1234');
  await page.locator('#cep').fill('30100-000');
  await page.locator('#hobby').fill('Esportes ao ar livre');
  await page.locator('#esporte').selectOption('calistenia');
  await page.locator('#fotoPerfil').setInputFiles(image);
  await page.locator('#receiveVideos').check();
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.locator('#mensagemPerfil')).toContainText('atualizado com sucesso');
  await expect(page.locator('#nome-resumo')).toHaveText('Meu nome atualizado Sobrenome atualizado');
  await expect(page.locator('header [data-account-link] span')).toHaveText('Meu');
  await page.reload();
  await expect(page.locator('#telefone')).toHaveValue('(31) 99999-1234');
  await expect(page.locator('#sobrenome')).toHaveValue('Sobrenome atualizado');
  await expect(page.locator('#esporte')).toHaveValue('calistenia');
  await expect(page.locator('#receiveVideos')).toBeChecked();
  await page.locator('#nome').fill('Alteração descartada');
  await page.getByRole('button', { name: 'Descartar alterações', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Descartar alterações', exact: true })
    .click();
  await expect(page.locator('#nome')).toHaveValue('Meu nome atualizado');
  const newLogin = `novo.${info.project.name}.${Date.now()}`;
  await page.locator('#login').fill(newLogin);
  await page.locator('#email').fill(`${newLogin}@example.test`);
  await page.locator('#novaSenha').fill('Nova senha do perfil 123');
  await page.locator('#confirmarSenha').fill('Senha diferente 123');
  await page.locator('#senhaAtual').fill(user.senha);
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.locator('#mensagemPerfil')).toContainText('confirmação deve ser igual');
  await page.locator('#confirmarSenha').fill('Nova senha do perfil 123');
  await page.locator('#senhaAtual').fill('incorreta');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.locator('#mensagemPerfil')).toContainText('Confirme sua senha atual');
  await page.locator('#senhaAtual').fill(user.senha);
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  await expect(page.locator('#mensagemPerfil')).toContainText('atualizado com sucesso');
  await expect(page.locator('#novaSenha')).toHaveValue('');
  await page.screenshot({ path: info.outputPath('perfil-atualizado.png'), fullPage: true });
  await menu(page);
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/home-page\.html$/);
  await page.goto('/páginas/login.html');
  await page.locator('#login').fill(newLogin);
  await page.locator('#senha').fill('Nova senha do perfil 123');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/home-page\.html$/);
  await menu(page);
  await page.locator('header [data-account-link]').click();
  await expect(page).toHaveURL(/perfil\.html$/);
  await expect(page.locator('#login')).toHaveValue(newLogin);
  await page.context().clearCookies();
  await page.goto('/páginas/perfil.html');
  await expect(page).toHaveURL(/login\.html$/);
});

test('treinos permitem skate, calistenia, corrida e modalidade personalizada sem distância ou altimetria', async ({
  page,
}, info) => {
  await signIn(page, info);
  await page.goto('/páginas/treinos.html');
  const cases = [
    ['skateboarding', 'Técnica no skate'],
    ['calistenia', 'Força na calistenia'],
    ['corrida', 'Corrida leve'],
    ['outros', 'Yoga e mobilidade'],
  ];
  for (const [modality, title] of cases) {
    await page.locator('#modalidade-treino').selectOption(modality);
    if (modality === 'outros') await page.locator('#outra-modalidade').fill('Yoga');
    await page.locator('[name=titulo]').fill(title);
    await page.locator('[name=data_hora]').fill('2026-12-20T09:00');
    await page.locator('[name=tipo_treino]').fill('Técnica');
    await page.locator('[name=duracao]').fill('45 minutos');
    await page.locator('[name=intensidade]').fill('Moderada');
    if (modality === 'calistenia') {
      await page.locator('[name=series]').fill('3');
      await page.locator('[name=repeticoes]').fill('12 por série');
      await page.locator('[name=exercicios]').fill('Flexões, barras e agachamentos');
    }
    const posted = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/treinos') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Cadastrar Treino', exact: true }).click();
    expect((await posted).status()).toBe(201);
    await expect(page.locator('#msg-sucesso')).toContainText('cadastrado com sucesso');
    await expect(page.locator('#treinos-lista')).toContainText(title);
  }
  await page.reload();
  await expect(page.locator('#treinos-lista .treino')).toHaveCount(4);
  await page.locator('#filtro-modalidade-treinos').selectOption('calistenia');
  await expect(page.locator('.treino')).toHaveCount(1);
  await expect(page.locator('.treino')).toContainText('3 série(s)');
  await expect(page.locator('.treino')).toContainText('12 por série');
  await expect(page.locator('.treino')).not.toContainText('km');
  await page.locator('#filtro-modalidade-treinos').selectOption('Yoga');
  await expect(page.locator('.treino')).toContainText('Yoga e mobilidade');
  const stored = await (await page.request.get('/api/treinos')).json();
  expect(stored).toHaveLength(4);
  expect(stored.every((workout) => workout.distancia === null && workout.altimetria === null)).toBe(
    true,
  );
});
test('endereços antigos redirecionam e Treinos usa um ícone de sessão geral', async ({ page }, info) => {
  await signIn(page, info);
  await page.goto('/páginas/Cadas.html?origem=legado');
  await expect(page).toHaveURL(/treinos\.html\?origem=legado$/);
  await expect(page.locator('header a[href$="treinos.html"] i')).toHaveClass(/fa-stopwatch/);
  await page.goto('/páginas/Cadas_Local.html');
  await expect(page).toHaveURL(/cadastro-local\.html$/);
});


test('excluir a própria avaliação nos detalhes e na página de avaliações', async ({ page }, info) => {
  test.setTimeout(90000);
  const user = await signIn(page, info);
  const spaceResponse = await page.request.post('/api/espacos', { data: {
    nome: `Local de avaliações ${info.project.name}`, tipo: 'Praça', localizacao: 'Belo Horizonte',
    horario_funcionamento: '24 horas', contato: user.email,
  } });
  expect(spaceResponse.status()).toBe(201);
  const space = await spaceResponse.json();
  const payload = { localTipo: 'espacos', localId: space.id, estrelas: 5, comentario: 'Comentário da minha conta' };
  const mine = await (await page.request.post('/api/avaliacoes', { data: payload })).json();
  await page.request.post('/api/logout', { data: {} });
  await signIn(page, info);
  const theirs = await (await page.request.post('/api/avaliacoes', { data: {
    ...payload, estrelas: 1, comentario: 'Comentário de outra conta',
  } })).json();
  const details = `/páginas/detalhes_espacos.html?id=${space.id}`;
  await page.goto(details);
  await expect(page.locator('#avaliacoes-espaco .avaliacao')).toHaveCount(2);
  await expect(page.locator('.avaliacao').filter({ hasText: payload.comentario }).getByRole('button')).toHaveCount(0);
  await page.request.post('/api/logout', { data: {} });
  await page.reload();
  await expect(page.locator('#avaliacoes-espaco .avaliacao')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Excluir minha avaliação', exact: true })).toHaveCount(0);
  await page.request.post('/api/login', { data: { login: user.login, senha: user.senha } });
  await page.reload();
  const remove = page.getByRole('button', { name: 'Excluir minha avaliação', exact: true });
  await expect(remove).toHaveCount(1);
  await remove.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('#avaliacoes-espaco .avaliacao')).toHaveCount(2);
  await expect(remove).toBeEnabled();
  await page.route(`**/api/avaliacoes/${mine.id}`, route => route.fulfill({
    status: 503, contentType: 'application/json', body: JSON.stringify({ erro: 'Falha temporária de teste' }),
  }));
  await remove.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir avaliação', exact: true }).click();
  await expect(page.locator('#avaliacoes-espaco [role=alert]')).toContainText('Falha temporária');
  await expect(page.locator('#avaliacoes-espaco .avaliacao')).toHaveCount(2);
  await page.unroute(`**/api/avaliacoes/${mine.id}`);
  await remove.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir avaliação', exact: true }).click();
  await expect(page.locator('#avaliacoes-espaco .avaliacao')).toHaveCount(1);
  await expect(page.locator('#avaliacao-espaco')).toHaveText('1.0 / 5');
  await page.reload();
  await expect(page.locator('#avaliacoes-espaco .avaliacao')).toHaveCount(1);
  await page.goto(`/páginas/aval.html?localTipo=espacos&localId=${space.id}`);
  await expect(page.locator('#local-avaliacao option:checked')).toHaveText(space.nome);
  await page.locator('#comentario').fill('Nova avaliação após excluir');
  await page.getByRole('radio', { name: '4 estrelas', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.locator('#status-avaliacao')).toContainText('publicada com sucesso');
  await expect(page.locator('.avaliacoes .avaliacao')).toHaveCount(2);
  await remove.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir avaliação', exact: true }).click();
  await expect(page.locator('#status-avaliacao')).toContainText('excluída com sucesso');
  await expect(page.locator('.avaliacoes .avaliacao')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.avaliacoes .avaliacao')).toHaveCount(1);
  const stored = await (await page.request.get(`/api/avaliacoes?localTipo=espacos&localId=${space.id}`)).json();
  expect(stored.map(review => review.id)).toEqual([theirs.id]);
});


test('locais cadastrados aparecem como marcadores e respeitam os filtros do mapa', async ({ page }) => {
  const spaces = await (await page.request.get('/api/espacos')).json();
  expect(spaces.length).toBeGreaterThan(0);
  for (const space of spaces) {
    expect(space.coordenadas).toHaveLength(2);
    expect(space.coordenadas.every(Number.isFinite)).toBe(true);
  }
  await page.goto('/páginas/mapa.html?categoria=espacos');
  const category = page.locator('#filtros-mapa input[value=espacos]');
  await expect(category).toBeChecked();
  await expect(page.locator('#quantidade-mapa')).toHaveText(String(spaces.length));
  await expect(page.locator('#locais-mapa')).not.toContainText('Posição ainda não informada');
  const markerCount = () => page.locator('.leaflet-marker-icon').evaluateAll(icons =>
    icons.reduce((sum, icon) => sum + (icon.classList.contains('sport-cluster')
      ? Number(icon.textContent) : icon.classList.contains('sport-marker') ? 1 : 0), 0));
  await expect.poll(markerCount).toBe(spaces.length);
  await category.uncheck();
  await expect(page.locator('#quantidade-mapa')).toHaveText('0');
  await expect.poll(markerCount).toBe(0);
  await page.locator('#search-input').fill(spaces[0].nome);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(category).not.toBeChecked();
  await expect.poll(markerCount).toBe(0);
  await page.locator('#search-input').fill('');
  await category.check();
  await page.getByRole('button', { name: 'Visão geral', exact: true }).click();
  await expect.poll(markerCount).toBe(spaces.length);
  for (const space of spaces) {
    await page.locator('#search-input').fill(space.nome);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    const popup = page.locator('.leaflet-popup-content').filter({ hasText: space.nome });
    await expect(popup).toBeVisible();
    await expect(popup.getByRole('link', { name: 'Ver detalhes', exact: true }))
      .toHaveAttribute('href', new RegExp(`id=${space.id}$`));
  }
  await category.uncheck();
  await expect.poll(markerCount).toBe(0);
});
