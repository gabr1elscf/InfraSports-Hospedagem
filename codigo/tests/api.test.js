const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
let directory, dbFile, server, base, ownerCookie, otherCookie, spaceId;
const athlete = {
  nome: 'Atleta de teste',
  login: 'atleta.teste',
  senha: 'Senha 12345',
  email: 'atleta@example.test',
  endereco: 'Rua dos Esportes',
  esporte: 'ciclismo',
  dataNascimento: '2000-01-31',
  hobby: 'Corrida',
};
async function request(route, method = 'GET', body, cookie) {
  const response = await fetch(base + route, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    body:
      response.status === 204
        ? null
        : response.headers.get('content-type')?.includes('application/json')
          ? await response.json()
          : await response.text(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
    headers: response.headers,
  };
}
before(async () => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'infrasports-api-'));
  dbFile = path.join(directory, 'db.json');
  const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '../db/conteudo.json')));
  fixture.users.push({ id: 'legacy-test', username: 'usuario1', password: 'senha123', nome: 'Nome Sobrenome Legado' });
  fs.writeFileSync(dbFile, JSON.stringify(fixture));
  server = createApp({
    dbFile,
    mailDir: path.join(directory, 'outbox'),
    rateLimit: false,
    weather: async () => ({ temperatura: 24.5, condicao: 'Céu limpo', fonte: 'Open-Meteo' }),
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(directory, { recursive: true, force: true });
});
test('migração preserva dados e permite login nos formatos legados sem expor senhas', async () => {
  const original = JSON.parse(fs.readFileSync(path.join(__dirname, '../db/conteudo.json')));
  const migrated = JSON.parse(fs.readFileSync(dbFile));
  assert.equal(migrated.users.length, original.users.length + 1);
  assert.equal(migrated.treinos.length, original.treinos.length);
  assert.equal(migrated.espacos.length, original.espacos.length);
  for (const user of migrated.users) {
    assert.ok(user.passwordHash.startsWith('scrypt:'));
    assert.equal(user.password, undefined);
    assert.equal(user.senha, undefined);
  }
  const oldLogin = await request('/api/login', 'POST', { login: 'usuario1', senha: 'senha123' });
  assert.equal(oldLogin.status, 200);
  assert.equal(oldLogin.body.usuario.login, 'usuario1');
  assert.equal(oldLogin.body.usuario.nome, 'Nome');
  assert.equal(oldLogin.body.usuario.sobrenome, 'Sobrenome Legado');
  assert.equal((await request('/api/users')).status, 404);
  assert.equal((await request('/db/conteudo.json')).status, 404); // HTML 404 is tested separately below.
});
test('cadastro valida campos, senha e data, previne duplicidade inclusive concorrente', async () => {
  for (const body of [
    { ...athlete, senha: '123' },
    { ...athlete, dataNascimento: '2000-02-31' },
    { ...athlete, dataNascimento: '2999-01-01' },
    { ...athlete, login: 'admin' },
    { ...athlete, fotoPerfil: 'data:image/svg+xml;base64,AAAA' },
  ]) {
    assert.equal((await request('/api/users', 'POST', body)).status, 400);
  }
  const responses = await Promise.all([
    request('/api/users', 'POST', athlete),
    request('/api/users', 'POST', athlete),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  assert.equal(responses.find((r) => r.status === 201).body.passwordHash, undefined);
  assert.equal(
    (await request('/api/users', 'POST', { ...athlete, login: athlete.login.toUpperCase() }))
      .status,
    409,
  );
});
test('login, sessão e logout usam autenticação no servidor', async () => {
  assert.equal(
    (await request('/api/login', 'POST', { login: athlete.login, senha: 'incorreta' })).status,
    401,
  );
  const login = await request('/api/login', 'POST', { login: athlete.login, senha: athlete.senha });
  assert.equal(login.status, 200);
  assert.match(login.headers.get('set-cookie'), /HttpOnly/);
  ownerCookie = login.cookie;
  assert.equal(
    (await request('/api/session', 'GET', undefined, ownerCookie)).body.usuario.login,
    athlete.login,
  );
  assert.equal(
    (await request('/api/session', 'GET', undefined, 'infra_session=falso')).body.usuario,
    null,
  );
  await request('/api/users', 'POST', {
    ...athlete,
    login: 'outro.atleta',
    email: 'outro@example.test',
  });
  otherCookie = (
    await request('/api/login', 'POST', { login: 'outro.atleta', senha: athlete.senha })
  ).cookie;
});
test('cadastro de espaço aparece na listagem e detalhes, com imagem e campos completos', async () => {
  const body = {
    nome: '<b>Quadra teste</b>',
    tipo: 'Quadra',
    localizacao: 'Belo Horizonte',
    horario_funcionamento: '08h às 20h',
    contato: 'teste@example.test',
    descricao: 'Espaço de integração',
    infraestrutura: ['Banheiro'],
    acessibilidade: ['Rampa'],
    coordenadas: [-19.9, -43.9],
    cep: '30100-000',
    imagem: 'data:image/png;base64,iVBORw0KGgo=',
    usuarioId: '1',
    criadoPor: 'admin',
  };
  assert.equal((await request('/api/espacos', 'POST', body)).status, 401);
  assert.equal(
    (await request('/api/espacos', 'POST', { ...body, coordenadas: [91, 0] }, ownerCookie)).status,
    400,
  );
  const created = await request('/api/espacos', 'POST', body, ownerCookie);
  assert.equal(created.status, 201);
  spaceId = created.body.id;
  assert.equal(created.body.criadoPor, athlete.login);
  const list = await request('/api/espacos');
  assert.ok(list.body.some((space) => space.id === spaceId));
  const detail = await request(`/api/espacos/${spaceId}`, 'GET', undefined, ownerCookie);
  assert.equal(detail.body.localizacao, body.localizacao);
  assert.deepEqual(detail.body.acessibilidade, ['Rampa']);
  assert.equal(detail.body.podeExcluirAtual, true);
  assert.equal(
    (await request(`/api/espacos/${spaceId}`, 'GET', undefined, otherCookie)).body.podeExcluirAtual,
    false,
  );
  assert.equal((await request('/api/espacos/inexistente')).status, 404);
});
test('avaliações vinculadas ao local, média correta e controle por usuário', async () => {
  const body = {
    localTipo: 'espacos',
    localId: spaceId,
    estrelas: 4,
    comentario: '<img src=x onerror=alert(1)>',
  };
  assert.equal((await request('/api/avaliacoes', 'POST', body)).status, 401);
  assert.equal(
    (await request('/api/avaliacoes', 'POST', { ...body, estrelas: 6 }, ownerCookie)).status,
    400,
  );
  assert.equal(
    (await request('/api/avaliacoes', 'POST', { ...body, localId: '404' }, ownerCookie)).status,
    400,
  );
  assert.equal((await request('/api/avaliacoes', 'POST', body, ownerCookie)).status, 201);
  assert.equal((await request('/api/avaliacoes', 'POST', body, ownerCookie)).status, 409);
  assert.equal(
    (await request('/api/avaliacoes', 'POST', { ...body, estrelas: 2 }, otherCookie)).status,
    201,
  );
  const detail = (await request(`/api/espacos/${spaceId}`)).body;
  assert.equal(detail.avaliacao, 3);
  assert.equal(detail.totalAvaliacoes, 2);
  assert.equal(
    (await request(`/api/avaliacoes?localTipo=espacos&localId=${spaceId}`)).body.length,
    2,
  );
  assert.ok(
    (await request('/api/locais')).body.some((local) => local.id === spaceId && local.coordenadas),
  );
  assert.equal((await request('/api/quadrasBH')).body.length, 0);
  assert.equal((await request('/api/pistasSkateBH')).body.length, 0);
});
test('favoritos são idempotentes, particulares e persistentes', async () => {
  for (let i = 0; i < 2; i++)
    assert.equal((await request(`/api/favoritos/${spaceId}`, 'POST', {}, ownerCookie)).status, 200);
  assert.equal((await request('/api/favoritos', 'GET', undefined, ownerCookie)).body.length, 1);
  assert.equal((await request('/api/favoritos', 'GET', undefined, otherCookie)).body.length, 0);
  assert.equal(
    (await request(`/api/favoritos/${spaceId}`, 'DELETE', undefined, ownerCookie)).status,
    204,
  );
  assert.equal((await request('/api/favoritos', 'GET', undefined, ownerCookie)).body.length, 0);
  await request(`/api/favoritos/${spaceId}`, 'POST', {}, ownerCookie);
});
test('treinos validam valores e são acessíveis somente ao criador', async () => {
  const body = {
    titulo: 'Treino teste',
    tipo_treino: 'Subida',
    data_hora: '2026-12-20T09:30',
    distancia: '20.5',
    duracao: '60 minutos',
    altimetria: '0',
    intensidade: 'Moderada',
  };
  assert.equal((await request('/api/treinos', 'POST', body)).status, 401);
  for (const invalid of [
    { ...body, distancia: -1 },
    { ...body, altimetria: -1 },
    { ...body, data_hora: '2026-02-31T09:30' },
  ]) {
    assert.equal((await request('/api/treinos', 'POST', invalid, ownerCookie)).status, 400);
  }
  assert.equal((await request('/api/treinos', 'POST', body, ownerCookie)).status, 201);
  assert.equal((await request('/api/treinos', 'GET', undefined, ownerCookie)).body.length, 1);
  assert.equal((await request('/api/treinos', 'GET', undefined, otherCookie)).body.length, 0);
});
test('exclusão exige autoria e remove avaliações e favoritos associados', async () => {
  assert.equal((await request(`/api/espacos/${spaceId}`, 'DELETE', {}, otherCookie)).status, 403);
  assert.equal((await request(`/api/espacos/${spaceId}`, 'DELETE', {}, ownerCookie)).status, 204);
  assert.equal((await request(`/api/espacos/${spaceId}`)).status, 404);
  assert.equal((await request('/api/favoritos', 'GET', undefined, ownerCookie)).body.length, 0);
  assert.equal(
    (await request(`/api/avaliacoes?localTipo=espacos&localId=${spaceId}`)).body.length,
    0,
  );
});
test('recuperação produz instruções locais, token de uso único e invalida sessões', async () => {
  const missing = await request('/api/password/request', 'POST', {
    email: 'nao-existe@example.test',
  });
  const found = await request('/api/password/request', 'POST', { email: athlete.email });
  assert.deepEqual(found.body, missing.body);
  const outbox = path.join(directory, 'outbox');
  const mail = JSON.parse(fs.readFileSync(path.join(outbox, fs.readdirSync(outbox)[0])));
  assert.equal(mail.to, athlete.email);
  const token = new URL(mail.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
  assert.equal(
    (await request('/api/password/reset', 'POST', { token: 'falso', senha: 'OutraSenha 123' }))
      .status,
    400,
  );
  assert.equal(
    (await request('/api/password/reset', 'POST', { token, senha: 'OutraSenha 123' })).status,
    200,
  );
  assert.equal(
    (await request('/api/password/reset', 'POST', { token, senha: 'OutraSenha 123' })).status,
    400,
  );
  assert.equal((await request('/api/session', 'GET', undefined, ownerCookie)).body.usuario, null);
  assert.equal(
    (await request('/api/login', 'POST', { login: athlete.login, senha: athlete.senha })).status,
    401,
  );
  assert.equal(
    (await request('/api/login', 'POST', { login: athlete.login, senha: 'OutraSenha 123' })).status,
    200,
  );
});
test('JSON inválido, origem externa e logout são tratados corretamente', async () => {
  const response = await fetch(base + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(response.status, 400);
  const external = await fetch(base + '/api/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://outro.example' },
    body: '{}',
  });
  assert.equal(external.status, 403);
  assert.equal((await request('/api/clima')).body.temperatura, 24.5);
  assert.equal(
    (await request('/api/session')).headers.get('referrer-policy'),
    'strict-origin-when-cross-origin',
  );
  assert.equal((await request('/api/logout', 'POST', {}, otherCookie)).status, 200);
  assert.equal((await request('/api/session', 'GET', undefined, otherCookie)).body.usuario, null);
});
