const { accountChanges, validatePassword } = require('../account');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const nodemailer = require('nodemailer');
const {
  clean,
  normalized,
  fail,
  publicUser,
  hashPassword,
  matches,
  hashToken,
} = require('../validation');

module.exports = function registerAuth(app, context) {
  const { db, find, write, endpoint, options, sessions, resets, now, limit } = context;
  app.get('/api/session', (req, res) => {
    res.set('Cache-Control', 'no-store').json({ usuario: req.user ? publicUser(req.user) : null });
  });
  app.post(
    '/api/login',
    limit,
    endpoint(async (req, res) => {
      const user = db
        .get('users')
        .find((u) => normalized(u.login) === normalized(req.body.login))
        .value();
      if (
        !user ||
        typeof req.body.senha !== 'string' ||
        req.body.senha.length > 200 ||
        !(await matches(req.body.senha, user.passwordHash))
      )
        throw fail(401, 'Usuário ou senha inválidos.');
      if (req.sessionToken) sessions.delete(req.sessionToken);
      for (const [key, value] of sessions) if (value.expires < now()) sessions.delete(key);
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, { userId: user.id, expires: now() + 24 * 3600000 });
      res.cookie('infra_session', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: req.secure,
        maxAge: 24 * 3600000,
      });
      res.set('Cache-Control', 'no-store').json({ usuario: publicUser(user) });
    }),
  );
  app.post('/api/logout', (req, res) => {
    sessions.delete(req.sessionToken);
    res.clearCookie('infra_session').json({ ok: true });
  });
  app.post(
    '/api/users',
    limit,
    endpoint(async (req, res) => {
      const body = req.body;
      const user = accountChanges(body);
      validatePassword(body.senha);
      user.passwordHash = await hashPassword(body.senha);
      if (
        db
          .get('users')
          .some(
            (u) =>
              normalized(u.login) === normalized(user.login) ||
              normalized(u.email) === normalized(user.email),
          )
          .value()
      ) {
        throw fail(409, 'Nome de usuário ou e-mail já cadastrado.');
      }
      user.id = crypto.randomUUID();
      db.get('users').push(user).write();
      res.status(201).json(publicUser(user));
    }),
  );
  app.post(
    '/api/password/request',
    limit,
    endpoint(async (req, res) => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(req.body.email)))
        throw fail(400, 'Informe um e-mail válido.');
      if (
        process.env.NODE_ENV === 'production' &&
        (!process.env.APP_URL || (!process.env.SMTP_HOST && !options.transport))
      ) {
        throw fail(503, 'Recuperação por e-mail indisponível. Contate a administração.');
      }
      const user = db
        .get('users')
        .find((u) => normalized(u.email) === normalized(req.body.email))
        .value();
      if (user) {
        for (const [key, value] of resets) if (value.expires < now()) resets.delete(key);
        const token = crypto.randomBytes(32).toString('hex');
        const digest = hashToken(token);
        const url = new URL(
          '/páginas/esqueceu-senha.html',
          process.env.APP_URL || 'http://localhost:3000',
        );
        url.searchParams.set('token', token);
        resets.set(digest, { userId: user.id, expires: now() + 30 * 60000 });
        const mail = {
          from: process.env.SMTP_FROM || 'InfraSports <no-reply@infrasports.local>',
          to: user.email,
          subject: 'Redefinir senha — InfraSports',
          text: `Para redefinir sua senha, acesse ${url.href}\nO link expira em 30 minutos. Se não solicitou a alteração, ignore esta mensagem.`,
        };
        try {
          if (options.transport || process.env.SMTP_HOST) {
            const transport =
              options.transport ||
              nodemailer.createTransport({
                host: process.env.SMTP_HOST,
                port: Number(process.env.SMTP_PORT || 587),
                secure: process.env.SMTP_SECURE === 'true',
                auth: process.env.SMTP_USER
                  ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
                  : undefined,
              });
            await transport.sendMail(mail);
          } else {
            const directory = options.mailDir || path.join(__dirname, '../../.local/outbox');
            fs.mkdirSync(directory, { recursive: true });
            fs.writeFileSync(
              path.join(directory, `${Date.now()}-${crypto.randomUUID()}.json`),
              JSON.stringify(mail, null, 2),
              { mode: 0o600 },
            );
          }
        } catch (error) {
          resets.delete(digest);
          throw fail(503, 'Não foi possível enviar as instruções. Tente novamente mais tarde.');
        }
      }
      res.json({
        mensagem:
          'Se o e-mail estiver cadastrado, as instruções foram encaminhadas.' +
          (!process.env.SMTP_HOST && !options.transport
            ? ' No ambiente local, consulte a caixa de saída em codigo/.local/outbox.'
            : ''),
      });
    }),
  );
  app.post(
    '/api/password/reset',
    limit,
    endpoint(async (req, res) => {
      const digest = hashToken(clean(req.body.token, 100));
      const reset = resets.get(digest);
      if (!reset || reset.expires < now())
        throw fail(400, 'Link inválido ou expirado. Solicite outro link.');
      if (
        typeof req.body.senha !== 'string' ||
        req.body.senha.length < 8 ||
        req.body.senha.length > 200
      ) {
        throw fail(400, 'A senha deve conter de 8 a 200 caracteres.');
      }
      const passwordHash = await hashPassword(req.body.senha);
      // Verificar novamente depois da operação assíncrona impede reutilização concorrente.
      if (!resets.has(digest) || reset.expires < now())
        throw fail(400, 'Link inválido ou expirado.');
      const user = find('users', reset.userId);
      user.passwordHash = passwordHash;
      write();
      for (const [key, value] of resets) if (value.userId === user.id) resets.delete(key);
      for (const [key, value] of sessions) if (value.userId === user.id) sessions.delete(key);
      res.json({ mensagem: 'Senha atualizada. Entre com a nova senha.' });
    }),
  );
};
