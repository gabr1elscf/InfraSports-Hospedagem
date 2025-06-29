const crypto = require('node:crypto');
const { collections, clean, image, fail } = require('../validation');

module.exports = function registerPlaces(app, context) {
  const { db, find, write, endpoint, auth, owns, spaceWithRating } = context;
  app.get('/api/locais', (req, res) =>
    res.json(
      collections.flatMap((type) =>
        db
          .get(type)
          .value()
          .map((item) => ({
            id: String(item.id),
            tipo: type,
            nome: item.nome,
            coordenadas: item.coordenadas || null,
          })),
      ),
    ),
  );
  for (const collection of collections.filter((c) => c !== 'espacos')) {
    app.get(`/api/${collection}`, (req, res) => res.json(db.get(collection).value()));
  }
  app.get('/api/espacos', (req, res) => res.json(db.get('espacos').value().map(spaceWithRating)));
  app.get('/api/espacos/:id', (req, res, next) => {
    const space = find('espacos', req.params.id);
    if (!space) return next(fail(404, 'Espaço não encontrado.'));
    res.json({ ...spaceWithRating(space), podeExcluirAtual: Boolean(owns(req.user, space)) });
  });
  app.post(
    '/api/espacos',
    auth,
    endpoint((req, res) => {
      const space = Object.fromEntries(
        ['nome', 'tipo', 'localizacao', 'horario_funcionamento', 'contato', 'cep'].map((key) => [
          key,
          clean(req.body[key]),
        ]),
      );
      space.descricao = clean(req.body.descricao, 5000);
      if (
        ['nome', 'tipo', 'localizacao', 'horario_funcionamento', 'contato'].some(
          (key) => !space[key],
        ) ||
        (space.cep && !/^\d{5}-?\d{3}$/.test(space.cep))
      )
        throw fail(400, 'Preencha os campos obrigatórios e confira o CEP.');
      space.imagem = image(req.body.imagem);
      for (const key of ['infraestrutura', 'acessibilidade']) {
        space[key] = Array.isArray(req.body[key])
          ? req.body[key]
              .slice(0, 30)
              .map((v) => clean(v))
              .filter(Boolean)
          : [];
      }
      if (req.body.coordenadas != null) {
        const coords = req.body.coordenadas;
        if (
          !Array.isArray(coords) ||
          coords.length !== 2 ||
          !coords.every(Number.isFinite) ||
          Math.abs(coords[0]) > 90 ||
          Math.abs(coords[1]) > 180
        )
          throw fail(400, 'Coordenadas inválidas.');
        space.coordenadas = coords;
      }
      Object.assign(space, {
        id: crypto.randomUUID(),
        usuarioId: req.user.id,
        criadoPor: req.user.login,
        podeExcluir: [req.user.login, 'admin'],
      });
      db.get('espacos').push(space).write();
      res.status(201).json(spaceWithRating(space));
    }),
  );
  app.delete('/api/espacos/:id', auth, (req, res, next) => {
    const space = find('espacos', req.params.id);
    if (!space) return next(fail(404, 'Espaço não encontrado.'));
    if (!owns(req.user, space))
      return next(fail(403, 'Somente o criador ou administrador pode excluir este espaço.'));
    db.get('espacos').remove({ id: space.id }).value();
    db.get('favoritos')
      .remove({ espacoId: String(space.id) })
      .value();
    db.get('avaliacoes')
      .remove({ localTipo: 'espacos', localId: String(space.id) })
      .value();
    write();
    res.status(204).end();
  });
};
