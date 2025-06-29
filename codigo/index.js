const path = require('node:path');
const { createApp } = require('./src/app');

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const app = createApp({ dbFile: process.env.DB_FILE && path.resolve(process.env.DB_FILE) });
const server = app.listen(port, host, () => {
  console.log(`InfraSports disponível em http://${host}:${port}`);
  if (!process.env.SMTP_HOST)
    console.log('Recuperação de senha local: consulte codigo/.local/outbox.');
});
server.on('error', (error) => {
  console.error(`Não foi possível iniciar o InfraSports: ${error.message}`);
  process.exitCode = 1;
});
