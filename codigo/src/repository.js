const jsonServer = require('json-server');
const path = require('node:path');
const crypto = require('node:crypto');
const { collections } = require('./validation');

function createRepository(options = {}) {
  const dbFile = options.dbFile || path.join(__dirname, '../db/conteudo.json');
  const db = jsonServer.router(dbFile).db;
  // Compatibilidade com os três formatos de usuário presentes no banco original.
  const state = db.getState();
  for (const key of [...collections, 'users', 'avaliacoes', 'treinos', 'favoritos'])
    state[key] ||= [];
  for (const user of state.users) {
    if (!Object.hasOwn(user, 'sobrenome')) {
      const [name = '', ...surname] = (user.nome || '').trim().split(/\s+/);
      user.nome = name;
      user.sobrenome = surname.join(' ');
    }
    user.login ||= user.usuario || user.username;
    const password = user.senha || user.password;
    if (password && !user.passwordHash) {
      const salt = crypto.randomBytes(16).toString('hex');
      user.passwordHash = `scrypt:${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
    }
    delete user.senha;
    delete user.password;
  }
  for (const space of state.espacos) {
    space.localizacao ||= space.endereco || '';
    space.horario_funcionamento ||= space.horario || '';
    space.infraestrutura ||= [];
    space.acessibilidade ||= [];
    if (space.imagem?.startsWith('assets/img/'))
      space.imagem = space.imagem.replace('assets/img/', '/assets/images/');
  }
  db.write();
  const write = () => db.write();
  const find = (collection, id) =>
    db
      .get(collection)
      .find((item) => String(item.id) === String(id))
      .value();
  const owns = (user, space) =>
    user &&
    (user.role === 'admin' ||
      String(space.usuarioId) === String(user.id) ||
      (!space.usuarioId && space.criadoPor === user.login));
  const spaceWithRating = (space) => {
    const reviews = db
      .get('avaliacoes')
      .filter({ localTipo: 'espacos', localId: String(space.id) })
      .value();
    return {
      ...space,
      avaliacao: reviews.length
        ? reviews.reduce((sum, r) => sum + r.estrelas, 0) / reviews.length
        : (space.avaliacao ?? null),
      totalAvaliacoes: reviews.length,
    };
  };
  const localExists = (type, id) => collections.includes(type) && find(type, id);

  return { db, find, write, owns, spaceWithRating, localExists };
}
module.exports = { createRepository };
