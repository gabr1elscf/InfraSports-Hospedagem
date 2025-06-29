const express = require('express');
const path = require('node:path');
const { fail } = require('./validation');
const { createRepository } = require('./repository');
const registerAuth = require('./routes/auth');
const registerPlaces = require('./routes/places');
const registerCommunity = require('./routes/community');
const registerProfile = require('./routes/profile');
const weatherService = require('./weather');

function createApp(options = {}) {
  const app = express();
  const repository = createRepository(options);
  const { find } = repository;
  const sessions = new Map();
  const resets = new Map();
  const attempts = new Map();
  const now = () => Date.now();
  const endpoint = (handler) => (req, res, next) =>
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  const auth = (req, res, next) =>
    req.user ? next() : next(fail(401, 'Entre na sua conta para continuar.'));
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    // OSM exige Referer nas imagens do mapa; envia apenas a origem entre sites.
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('X-Frame-Options', 'DENY');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (
        (['POST', 'PUT', 'PATCH'].includes(req.method) || Number(req.get('content-length')) > 0) &&
        !req.is('application/json')
      ) {
        return next(fail(415, 'Envie os dados no formato JSON.'));
      }
      if (req.get('origin') && req.get('origin') !== `${req.protocol}://${req.get('host')}`) {
        return next(fail(403, 'Origem da solicitação não permitida.'));
      }
    }
    next();
  });
  app.use(express.json({ limit: '3mb' }));
  app.use((req, res, next) => {
    const token = /(?:^|;\s*)infra_session=([a-f0-9]+)/.exec(req.get('cookie') || '')?.[1];
    const session = token && sessions.get(token);
    if (session?.expires > now()) {
      req.user = find('users', session.userId);
      req.sessionToken = token;
    } else if (token) sessions.delete(token);
    next();
  });
  function limit(req, res, next) {
    if (options.rateLimit === false) return next();
    const key = `${req.ip}:${req.path}`;
    const time = now();
    for (const [key, value] of attempts) if (value.expires < time) attempts.delete(key);
    const entry = attempts.get(key) || { count: 0, expires: time + 15 * 60000 };
    attempts.set(key, entry);
    if (++entry.count > 30)
      return next(fail(429, 'Muitas tentativas. Tente novamente em 15 minutos.'));
    next();
  }
  const context = { ...repository, options, sessions, resets, now, endpoint, auth, limit };
  registerAuth(app, context);
  registerProfile(app, context);
  registerPlaces(app, context);
  registerCommunity(app, context);
  const weather = options.weather || weatherService();
  app.get(
    '/api/clima',
    endpoint(async (req, res) => {
      try {
        res.json(await weather());
      } catch {
        throw fail(503, 'Clima temporariamente indisponível.');
      }
    }),
  );

  // Bibliotecas locais evitam falhas do mapa e dos ícones quando um CDN está indisponível.
  app.use('/vendor/leaflet', express.static(path.join(__dirname, '../node_modules/leaflet/dist')));
  app.use(
    '/vendor/leaflet-markercluster',
    express.static(path.join(__dirname, '../node_modules/leaflet.markercluster/dist')),
  );
  for (const font of ['manrope', 'space-grotesk']) {
    app.use(
      `/vendor/fonts/${font}`,
      express.static(path.join(__dirname, `../node_modules/@fontsource-variable/${font}/files`)),
    );
  }
  app.use(
    '/vendor/fontawesome',
    express.static(path.join(__dirname, '../node_modules/@fortawesome/fontawesome-free')),
  );
  app.get(['/', '/index.html'], (req, res) => res.redirect('/home-page.html'));
  app.get('/trabalho/:page', (req, res, next) => {
    if (!['login.html', 'cadastro-atleta.html', 'esqueceu-senha.html'].includes(req.params.page))
      return next();
    res.redirect(`/p%C3%A1ginas/${req.params.page}`);
  });
  // Endereços antigos continuam válidos sem manter cópias das páginas.
  const redirectPage = (target) => (req, res) => {
    const query = req.originalUrl.includes('?')
      ? req.originalUrl.slice(req.originalUrl.indexOf('?'))
      : '';
    res.redirect(308, `/p%C3%A1ginas/${target}${query}`);
  };
  app.get(/^\/(?:p%C3%A1ginas|páginas)\/Cadas\.html$/i, redirectPage('treinos.html'));
  app.get(/^\/(?:p%C3%A1ginas|páginas)\/Cadas_Local\.html$/i, redirectPage('cadastro-local.html'));
  app.use(express.static(path.join(__dirname, '../public')));
  app.use((req, res) => {
    if (req.path.startsWith('/api/'))
      return res.status(404).json({ erro: 'Recurso não encontrado.' });
    res
      .status(404)
      .type('html')
      .send(
        '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Página não encontrada</title><h1>Página não encontrada</h1><a href="/home-page.html">Voltar ao InfraSports</a></html>',
      );
  });
  app.use((error, req, res, next) => {
    const status = error.type === 'entity.too.large' ? 413 : error.status || 500;
    if (status >= 500) console.error(error.message);
    res.status(status).json({
      erro:
        status === 413
          ? 'Arquivo muito grande. Use uma imagem de até 2 MB.'
          : status >= 500 && status !== 503
            ? 'Erro interno. Tente novamente.'
            : error.message,
    });
  });
  return app;
}

module.exports = { createApp };
