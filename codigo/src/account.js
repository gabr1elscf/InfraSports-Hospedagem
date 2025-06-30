const { clean, normalized, fail, validDate, image } = require('./validation');

const accountFields = [
  'nome',
  'sobrenome',
  'email',
  'telefone',
  'login',
  'dataNascimento',
  'endereco',
  'cep',
  'hobby',
  'esporte',
  'fotoPerfil',
  'receiveVideos',
];
const required = ['nome', 'email', 'login', 'dataNascimento', 'endereco', 'esporte'];

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 200) {
    throw fail(400, 'A senha deve conter de 8 a 200 caracteres.');
  }
}

function accountChanges(body, { partial = false, existingLogin = '' } = {}) {
  const result = {};
  for (const key of accountFields) {
    if (partial && !Object.hasOwn(body, key)) continue;
    if (key === 'fotoPerfil') result[key] = image(body[key]);
    else if (key === 'receiveVideos') {
      if (body[key] != null && typeof body[key] !== 'boolean')
        throw fail(400, 'Preferência de vídeos inválida.');
      result[key] = body[key] ?? false;
    } else result[key] = clean(body[key]);
  }
  if (required.some((key) => Object.hasOwn(result, key) && !result[key]))
    throw fail(400, 'Preencha nome, e-mail, usuário, data de nascimento, endereço e esporte.');
  if (Object.hasOwn(result, 'email')) {
    result.email = result.email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email))
      throw fail(400, 'Informe um e-mail válido.');
  }
  if (
    Object.hasOwn(result, 'login') &&
    (!/^[\p{L}\p{N}_.-]{3,40}$/u.test(result.login) ||
      (normalized(result.login) === 'admin' && normalized(existingLogin) !== 'admin'))
  ) {
    throw fail(
      400,
      'Use um nome de usuário de 3 a 40 caracteres: letras, números, ponto, hífen ou sublinhado.',
    );
  }
  if (
    Object.hasOwn(result, 'dataNascimento') &&
    (!validDate(result.dataNascimento) ||
      result.dataNascimento > new Date().toISOString().slice(0, 10))
  )
    throw fail(400, 'Informe uma data de nascimento válida, que não esteja no futuro.');
  if (result.cep && !/^\d{5}-?\d{3}$/.test(result.cep)) throw fail(400, 'Informe um CEP válido.');
  if (
    result.telefone &&
    (!/^[+\d() .-]+$/.test(result.telefone) ||
      !/^\d{10,15}$/.test(result.telefone.replace(/\D/g, '')))
  ) {
    throw fail(400, 'Informe um telefone com 10 a 15 dígitos, incluindo o DDD.');
  }
  return result;
}

function accountDetails(user) {
  const result = Object.fromEntries(
    accountFields.map((key) => [
      key,
      key === 'receiveVideos' ? Boolean(user[key]) : user[key] || '',
    ]),
  );
  result.esporte ||= user.favoriteSport || '';
  result.telefone ||= user.phone || '';
  return { ...result, id: user.id, versao: user.profileVersion || 0 };
}

module.exports = { accountFields, accountChanges, accountDetails, validatePassword };
