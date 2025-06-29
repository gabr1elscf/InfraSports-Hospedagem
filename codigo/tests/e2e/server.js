const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createApp } = require('../../src/app');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'infrasports-e2e-'));
const dbFile = path.join(directory, 'db.json');
fs.copyFileSync(path.join(__dirname, '../../db/conteudo.json'), dbFile);
const app = createApp({
  dbFile,
  mailDir: path.join(directory, 'outbox'),
  rateLimit: false,
  weather: async () => ({ temperatura: 25.5, condicao: 'Céu limpo', fonte: 'Open-Meteo' }),
});
// Caixa de saída acessível apenas no servidor de teste, antes do 404 do aplicativo.
const express = require('express');
const host = express();
host.get('/__test__/mail', (req, res) => {
  const outbox = path.join(directory, 'outbox');
  res.json(
    fs.existsSync(outbox)
      ? fs.readdirSync(outbox).map((file) => JSON.parse(fs.readFileSync(path.join(outbox, file))))
      : [],
  );
});
host.use(app);
const server = host.listen(4173, '127.0.0.1');
function close() {
  server.close(() => {
    fs.rmSync(directory, { recursive: true, force: true });
    process.exit(0);
  });
}
process.on('SIGTERM', close);
process.on('SIGINT', close);
