const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createApp } = require('../src/app');
let directory, dbFile, server, base, owner, other, cookie, secondCookie, otherCookie;
const account = {
  nome: 'Conta de teste',
  email: 'perfil@example.test',
  login: 'perfil.teste',
  senha: 'Senha original 123',
  dataNascimento: '2000-01-31',
  endereco: 'Rua do Esporte',
  esporte: 'corrida',
};
async function request(route, method = 'GET', body, session = cookie) {
  const response = await fetch(base + route, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(session ? { cookie: session } : {}),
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
  };
}
beforeEach(async () => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'infrasports-profile-'));
  dbFile = path.join(directory, 'db.json');
  fs.copyFileSync(path.join(__dirname, '../db/conteudo.json'), dbFile);
  server = createApp({ dbFile, rateLimit: false, mailDir: path.join(directory, 'mail') }).listen(
    0,
    '127.0.0.1',
  );
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  cookie = null;
  owner = (await request('/api/users', 'POST', account)).body;
  other = (
    await request('/api/users', 'POST', {
      ...account,
      nome: 'Outra pessoa',
      email: 'outra@example.test',
      login: 'outra.conta',
    })
  ).body;
  cookie = (
    await request('/api/login', 'POST', { login: account.login, senha: account.senha }, null)
  ).cookie;
  secondCookie = (
    await request('/api/login', 'POST', { login: account.login, senha: account.senha }, null)
  ).cookie;
  otherCookie = (
    await request('/api/login', 'POST', { login: 'outra.conta', senha: account.senha }, null)
  ).cookie;
});
afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(directory, { recursive: true, force: true });
});

test('perfil exige sessão e nunca usa IDs enviados pelo cliente para ler outra conta', async () => {
  assert.equal((await request('/api/profile', 'GET', undefined, null)).status, 401);
  assert.equal(
    (await request('/api/profile', 'PATCH', { versao: 0, nome: 'Ataque' }, null)).status,
    401,
  );
  const mine = await request(`/api/profile?id=${other.id}&usuarioId=${other.id}`);
  assert.equal(mine.body.id, owner.id);
  assert.equal(mine.body.email, account.email);
  for (const key of ['passwordHash', 'senha', 'password', 'role', 'senhaAtual', 'novaSenha'])
    assert.equal(mine.body[key], undefined);
  for (const field of ['id', 'usuarioId', 'role', 'passwordHash'])
    assert.equal(
      (await request('/api/profile', 'PATCH', { versao: 0, nome: 'Ataque', [field]: other.id }))
        .status,
      400,
    );
  assert.equal((await request(`/api/profile/${other.id}`)).status, 404);
  assert.equal((await request(`/api/users/${other.id}`, 'PATCH', { nome: 'Ataque' })).status, 404);
  assert.equal(
    (await request('/api/profile', 'GET', undefined, otherCookie)).body.nome,
    'Outra pessoa',
  );
});

test('perfil salva todos os dados cadastrais e preserva a outra conta', async () => {
  const before = JSON.parse(fs.readFileSync(dbFile)).users.find((user) => user.id === other.id);
  const payload = {
    versao: 0,
    nome: 'Nome atualizado',
    sobrenome: 'Sobrenome de teste',
    email: 'novo@example.test',
    login: 'novo.perfil',
    telefone: '(31) 99999-1234',
    cep: '30100-000',
    endereco: 'Novo endereço',
    dataNascimento: '2001-12-15',
    hobby: 'Skate',
    esporte: 'calistenia',
    receiveVideos: true,
    senhaAtual: account.senha,
    fotoPerfil: 'data:image/png;base64,iVBORw0KGgo=',
  };
  const updated = await request('/api/profile', 'PATCH', payload);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.perfil.versao, 1);
  assert.equal(updated.body.perfil.telefone, payload.telefone);
  assert.equal(updated.body.usuario.nome, payload.nome);
  assert.equal(updated.body.usuario.sobrenome, payload.sobrenome);
  assert.equal(updated.body.perfil.sobrenome, payload.sobrenome);
  assert.equal(updated.body.perfil.passwordHash, undefined);
  const stored = JSON.parse(fs.readFileSync(dbFile));
  const own = stored.users.find((user) => user.id === owner.id);
  for (const key of [
    'nome',
    'sobrenome',
    'email',
    'login',
    'telefone',
    'cep',
    'endereco',
    'dataNascimento',
    'hobby',
    'esporte',
    'receiveVideos',
    'fotoPerfil',
  ])
    assert.equal(own[key], payload[key]);
  assert.deepEqual(
    stored.users.find((user) => user.id === other.id),
    before,
  );
  assert.equal((await request('/api/session', 'GET', undefined, secondCookie)).body.usuario, null);
  assert.equal((await request('/api/profile')).body.nome, payload.nome);
});

test('validações de perfil bloqueiam telefone, data, e-mail e duplicidade inválidos', async () => {
  const invalid = [
    { telefone: '123' },
    { telefone: 'telefone31abc99999999' },
    { dataNascimento: '2000-02-31' },
    { dataNascimento: '2999-01-01' },
    { email: 'invalido' },
    { login: 'a' },
    { nome: '' },
    { cep: '123' },
  ];
  for (const value of invalid)
    assert.equal(
      (await request('/api/profile', 'PATCH', { versao: 0, ...value })).status,
      400,
      JSON.stringify(value),
    );
  assert.equal(
    (
      await request('/api/profile', 'PATCH', {
        versao: 0,
        email: 'novo@example.test',
        senhaAtual: 'errada',
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/api/profile', 'PATCH', {
        versao: 0,
        email: 'outra@example.test',
        senhaAtual: account.senha,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request('/api/profile', 'PATCH', {
        versao: 0,
        login: 'outra.conta',
        senhaAtual: account.senha,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request('/api/profile', 'PATCH', {
        versao: 0,
        novaSenha: '123',
        senhaAtual: account.senha,
      })
    ).status,
    400,
  );
  assert.equal((await request('/api/profile')).body.nome, account.nome);
});

test('troca de senha exige a atual, preserva a sessão corrente e invalida outras sessões', async () => {
  assert.equal(
    (await request('/api/profile', 'PATCH', { versao: 0, novaSenha: 'Senha nova 456' })).status,
    403,
  );
  const changed = await request('/api/profile', 'PATCH', {
    versao: 0,
    novaSenha: 'Senha nova 456',
    senhaAtual: account.senha,
  });
  assert.equal(changed.status, 200);
  assert.equal((await request('/api/profile')).status, 200);
  assert.equal((await request('/api/profile', 'GET', undefined, secondCookie)).status, 401);
  assert.equal(
    (await request('/api/login', 'POST', { login: account.login, senha: account.senha }, null))
      .status,
    401,
  );
  assert.equal(
    (await request('/api/login', 'POST', { login: account.login, senha: 'Senha nova 456' }, null))
      .status,
    200,
  );
  const stored = JSON.parse(fs.readFileSync(dbFile)).users.find((user) => user.id === owner.id);
  assert.ok(stored.passwordHash.startsWith('scrypt:'));
  assert.notEqual(stored.passwordHash, 'Senha nova 456');
  assert.equal(stored.senha, undefined);
});

test('alterar o usuário mantém autoria de locais, favoritos, treinos e avaliações', async () => {
  const space = (
    await request('/api/espacos', 'POST', {
      nome: 'Minha quadra',
      tipo: 'Quadra',
      localizacao: 'BH',
      horario_funcionamento: '24h',
      contato: 'teste@example.test',
    })
  ).body;
  await request(`/api/favoritos/${space.id}`, 'POST', {});
  await request('/api/avaliacoes', 'POST', {
    localTipo: 'espacos',
    localId: space.id,
    comentario: 'Meu lugar',
    estrelas: 5,
  });
  await request('/api/treinos', 'POST', {
    titulo: 'Calistenia',
    data_hora: '2026-12-20T09:00',
    tipo_treino: 'Força',
    duracao: '40 minutos',
    intensidade: 'Moderada',
    modalidade: 'calistenia',
    series: '3',
    repeticoes: '12',
    exercicios: 'Flexões',
  });
  assert.equal(
    (
      await request('/api/profile', 'PATCH', {
        versao: 0,
        nome: 'Novo nome',
        login: 'novo.usuario',
        senhaAtual: account.senha,
      })
    ).status,
    200,
  );
  const ownSpace = (await request(`/api/espacos/${space.id}`)).body;
  assert.equal(ownSpace.podeExcluirAtual, true);
  assert.equal(ownSpace.criadoPor, 'novo.usuario');
  assert.equal((await request('/api/favoritos')).body.length, 1);
  assert.equal((await request('/api/treinos')).body[0].modalidade, 'calistenia');
  assert.equal(
    (await request(`/api/avaliacoes?localTipo=espacos&localId=${space.id}`)).body[0].nome,
    'Novo nome',
  );
  assert.equal(
    (await request(`/api/espacos/${space.id}`, 'DELETE', undefined, otherCookie)).status,
    403,
  );
  assert.equal((await request(`/api/espacos/${space.id}`, 'DELETE')).status, 204);
});

test('versão de perfil evita perda de alterações em edições concorrentes', async () => {
  const responses = await Promise.all([
    request('/api/profile', 'PATCH', { versao: 0, nome: 'Primeira aba' }),
    request('/api/profile', 'PATCH', { versao: 0, nome: 'Segunda aba' }),
  ]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
  assert.equal((await request('/api/profile')).body.versao, 1);
  assert.equal(
    (await request('/api/profile', 'PATCH', { versao: 0, nome: 'Sobrescrita' })).status,
    409,
  );
});


test('exclusão de avaliação exige autoria, persiste e permite avaliar novamente', async () => {
  const space = (await request('/api/espacos', 'POST', {
    nome: 'Local para avaliar', tipo: 'Praça', localizacao: 'Belo Horizonte',
    horario_funcionamento: '24 horas', contato: 'teste@example.test',
  })).body;
  const payload = { localTipo: 'espacos', localId: space.id, estrelas: 5, comentario: 'Minha avaliação' };
  const mine = (await request('/api/avaliacoes', 'POST', payload)).body;
  const theirs = (await request('/api/avaliacoes', 'POST', { ...payload, estrelas: 1 }, otherCookie)).body;
  const endpoint = `/api/avaliacoes/${mine.id}`;
  assert.equal((await request(endpoint, 'DELETE', undefined, null)).status, 401);
  assert.equal((await request(endpoint, 'DELETE', { usuarioId: owner.id }, otherCookie)).status, 403);
  assert.equal((await request('/api/avaliacoes/inexistente', 'DELETE')).status, 404);
  assert.equal((await request(`/api/espacos/${space.id}`)).body.avaliacao, 3);
  assert.equal((await request(endpoint, 'DELETE')).status, 204);
  const persisted = JSON.parse(fs.readFileSync(dbFile));
  assert.equal(persisted.avaliacoes.some((review) => review.id === mine.id), false);
  assert.equal(persisted.avaliacoes.some((review) => review.id === theirs.id), true);
  const remaining = (await request(`/api/espacos/${space.id}`)).body;
  assert.equal(remaining.avaliacao, 1);
  assert.equal(remaining.totalAvaliacoes, 1);
  assert.equal((await request(endpoint, 'DELETE')).status, 404);
  const replacement = await request('/api/avaliacoes', 'POST', payload);
  assert.equal(replacement.status, 201);
  assert.equal((await request(`/api/avaliacoes/${replacement.body.id}`, 'DELETE')).status, 204);
  assert.equal((await request(`/api/avaliacoes/${theirs.id}`, 'DELETE', undefined, otherCookie)).status, 204);
  const empty = (await request(`/api/espacos/${space.id}`)).body;
  assert.equal(empty.totalAvaliacoes, 0);
  assert.equal(empty.avaliacao, null);
});
