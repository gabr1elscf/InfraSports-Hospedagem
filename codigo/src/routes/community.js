const crypto = require('node:crypto');
const { clean, fail, validDate } = require('../validation');

module.exports = function registerCommunity(app, context) {
  const { db, find, auth, localExists } = context;
  app.get('/api/avaliacoes', (req, res) => {
    let reviews = db.get('avaliacoes').value();
    if (req.query.localTipo) reviews = reviews.filter((r) => r.localTipo === req.query.localTipo);
    if (req.query.localId) reviews = reviews.filter((r) => r.localId === req.query.localId);
    res.json(reviews);
  });
  app.post('/api/avaliacoes', auth, (req, res, next) => {
    const body = req.body;
    if (
      !localExists(body.localTipo, body.localId) ||
      !Number.isInteger(body.estrelas) ||
      body.estrelas < 1 ||
      body.estrelas > 5 ||
      !clean(body.comentario, 3000)
    ) {
      return next(fail(400, 'Selecione um local, uma nota de 1 a 5 e escreva um comentário.'));
    }
    const review = {
      usuarioId: req.user.id,
      localTipo: body.localTipo,
      localId: String(body.localId),
    };
    if (db.get('avaliacoes').find(review).value())
      return next(fail(409, 'Você já avaliou este local.'));
    Object.assign(review, {
      id: crypto.randomUUID(),
      nome: [req.user.nome, req.user.sobrenome].filter(Boolean).join(' ') || req.user.login,
      comentario: clean(body.comentario, 3000),
      estrelas: body.estrelas,
    });
    db.get('avaliacoes').push(review).write();
    res.status(201).json(review);
  });
  app.delete('/api/avaliacoes/:id', auth, (req, res, next) => {
    const review = find('avaliacoes', req.params.id);
    if (!review) return next(fail(404, 'Avaliação não encontrada.'));
    if (String(review.usuarioId) !== String(req.user.id))
      return next(fail(403, 'Você só pode excluir suas próprias avaliações.'));
    db.get('avaliacoes').remove({ id: review.id }).write();
    res.status(204).end();
  });
  app.get('/api/favoritos', auth, (req, res) =>
    res.json(db.get('favoritos').filter({ usuarioId: req.user.id }).value()),
  );
  app.post('/api/favoritos/:id', auth, (req, res, next) => {
    if (!find('espacos', req.params.id)) return next(fail(404, 'Espaço não encontrado.'));
    const favorite = { usuarioId: req.user.id, espacoId: req.params.id };
    if (!db.get('favoritos').find(favorite).value())
      db.get('favoritos')
        .push({ id: crypto.randomUUID(), ...favorite })
        .write();
    res.json({ ok: true });
  });
  app.delete('/api/favoritos/:id', auth, (req, res) => {
    db.get('favoritos').remove({ usuarioId: req.user.id, espacoId: req.params.id }).write();
    res.status(204).end();
  });
  app.get('/api/treinos', auth, (req, res) =>
    res.json(db.get('treinos').filter({ usuarioId: req.user.id }).value()),
  );
  app.post('/api/treinos', auth, (req, res, next) => {
    try {
      const workout = Object.fromEntries(
        [
          'titulo',
          'data_hora',
          'tipo_treino',
          'duracao',
          'frequencia',
          'intensidade',
          'repeticoes',
          'observacoes',
          'exercicios',
        ].map((key) => [
          key,
          clean(req.body[key], ['observacoes', 'exercicios'].includes(key) ? 3000 : 200),
        ]),
      );
      workout.modalidade = clean(req.body.modalidade, 100) || 'geral';
      function optionalNumber(key, minimum, integer = false) {
        const value = req.body[key];
        if (value == null || (typeof value === 'string' && !value.trim())) return null;
        if (!['string', 'number'].includes(typeof value))
          throw fail(400, 'Confira os valores numéricos do treino.');
        const number = Number(value);
        if (
          !Number.isFinite(number) ||
          number < minimum ||
          (integer && !Number.isSafeInteger(number))
        )
          throw fail(400, 'Confira distância, altimetria e quantidade de séries.');
        return number;
      }
      workout.distancia = optionalNumber('distancia', Number.MIN_VALUE);
      workout.altimetria = optionalNumber('altimetria', 0);
      workout.series = optionalNumber('series', 1, true);
      if (
        ['titulo', 'data_hora', 'tipo_treino', 'duracao', 'intensidade'].some(
          (key) => !workout[key],
        ) ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(workout.data_hora) ||
        !Number.isFinite(Date.parse(workout.data_hora)) ||
        !validDate(workout.data_hora.slice(0, 10))
      ) {
        throw fail(400, 'Preencha título, data, tipo, duração e intensidade com valores válidos.');
      }
      Object.assign(workout, { id: crypto.randomUUID(), usuarioId: req.user.id });
      db.get('treinos').push(workout).write();
      res.status(201).json(workout);
    } catch (error) {
      next(error);
    }
  });
};
