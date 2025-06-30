const { accountFields, accountChanges, accountDetails, validatePassword } = require('../account');
const { fail, normalized, matches, hashPassword, publicUser } = require('../validation');

module.exports = function registerProfile(app, context) {
  const { db, write, endpoint, auth, limit, sessions, resets } = context;
  app.get('/api/profile', auth, (req, res) => {
    res.set('Cache-Control', 'no-store').json(accountDetails(req.user));
  });
  app.patch(
    '/api/profile',
    auth,
    limit,
    endpoint(async (req, res) => {
      const allowed = new Set([...accountFields, 'versao', 'senhaAtual', 'novaSenha']);
      if (Object.keys(req.body).some((key) => !allowed.has(key)))
        throw fail(400, 'Há campos que não podem ser alterados pelo perfil.');
      const user = req.user;
      const version = user.profileVersion || 0;
      if (req.body.versao !== version)
        throw fail(
          409,
          'Seu perfil foi alterado em outra sessão. Recarregue os dados antes de salvar.',
        );
      const originalHash = user.passwordHash;
      const changes = accountChanges(req.body, { partial: true, existingLogin: user.login });
      const emailChanged = changes.email != null && changes.email !== user.email;
      const loginChanged = changes.login != null && changes.login !== user.login;
      const passwordChanged =
        typeof req.body.novaSenha === 'string' && req.body.novaSenha.length > 0;
      if (req.body.novaSenha != null && typeof req.body.novaSenha !== 'string')
        throw fail(400, 'Nova senha inválida.');
      if (emailChanged || loginChanged || passwordChanged) {
        if (
          typeof req.body.senhaAtual !== 'string' ||
          req.body.senhaAtual.length > 200 ||
          !(await matches(req.body.senhaAtual, originalHash))
        )
          throw fail(403, 'Confirme sua senha atual para alterar usuário, e-mail ou senha.');
      }
      if (passwordChanged) {
        validatePassword(req.body.novaSenha);
        changes.passwordHash = await hashPassword(req.body.novaSenha);
      }
      // A validação é repetida após operações assíncronas para evitar gravações concorrentes.
      if (
        (user.profileVersion || 0) !== version ||
        user.passwordHash !== originalHash ||
        !sessions.has(req.sessionToken)
      )
        throw fail(409, 'Sua conta foi atualizada durante esta edição. Recarregue os dados.');
      if (
        db
          .get('users')
          .some(
            (other) =>
              other.id !== user.id &&
              ((changes.email != null && normalized(other.email) === normalized(changes.email)) ||
                (changes.login != null && normalized(other.login) === normalized(changes.login))),
          )
          .value()
      )
        throw fail(409, 'Nome de usuário ou e-mail já cadastrado.');
      const oldLogin = user.login;
      Object.assign(user, changes, { profileVersion: version + 1 });
      if (loginChanged) {
        if (Object.hasOwn(user, 'username')) user.username = user.login;
        if (Object.hasOwn(user, 'usuario')) user.usuario = user.login;
        for (const space of db.get('espacos').value()) {
          if (space.usuarioId === user.id || (!space.usuarioId && space.criadoPor === oldLogin)) {
            space.usuarioId = user.id;
            space.criadoPor = user.login;
            if (Array.isArray(space.podeExcluir))
              space.podeExcluir = space.podeExcluir.map((login) =>
                login === oldLogin ? user.login : login,
              );
          }
        }
      }
      if (Object.hasOwn(user, 'favoriteSport') && changes.esporte != null)
        user.favoriteSport = changes.esporte;
      if (Object.hasOwn(user, 'phone') && changes.telefone != null) user.phone = changes.telefone;
      if (changes.nome != null || changes.sobrenome != null)
        for (const review of db.get('avaliacoes').filter({ usuarioId: user.id }).value())
          review.nome = [user.nome, user.sobrenome].filter(Boolean).join(' ');
      write();
      if (emailChanged || loginChanged || passwordChanged) {
        for (const [token, session] of sessions)
          if (session.userId === user.id && token !== req.sessionToken) sessions.delete(token);
        for (const [token, reset] of resets) if (reset.userId === user.id) resets.delete(token);
      }
      res
        .set('Cache-Control', 'no-store')
        .json({
          perfil: accountDetails(user),
          usuario: publicUser(user),
          mensagem: 'Seu perfil foi atualizado com sucesso!',
        });
    }),
  );
};
