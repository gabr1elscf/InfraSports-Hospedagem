const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);

const collections = [
  'ciclovias',
  'estacoesBikeBH',
  'pontosInteresse',
  'quadrasBH',
  'pistasSkateBH',
  'espacos',
];
const clean = (value, max = 200) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const normalized = (value) =>
  clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const fail = (status, message) => Object.assign(new Error(message), { status });
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt:${salt}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}
async function matches(password, stored) {
  if (typeof stored !== 'string' || !stored.startsWith('scrypt:')) return false;
  const [, salt, hex] = stored.split(':');
  const key = await scrypt(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}
function publicUser(user) {
  return Object.fromEntries(
    ['id', 'login', 'nome', 'sobrenome', 'email', 'fotoPerfil'].map((key) => [key, user[key] || '']),
  );
}
function validDate(value) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function image(value) {
  if (!value) return '';
  if (
    typeof value !== 'string' ||
    value.length > 2800000 ||
    !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value)
  ) {
    throw fail(400, 'Selecione uma imagem PNG, JPEG, WebP ou GIF de até 2 MB.');
  }
  return value;
}

module.exports = {
  collections,
  clean,
  normalized,
  fail,
  hashToken,
  hashPassword,
  matches,
  publicUser,
  validDate,
  image,
};
