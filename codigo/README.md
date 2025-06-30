# Executar e manter o InfraSports

## Ambiente e instalação

Node.js >= 22.9 e npm. Execute os comandos nesta pasta:

```sh
npm ci
npm start
```

Acesse http://localhost:3000. `index.js` inicia o servidor definido em `src/app.js`. O Express serve `public/`, `/vendor/` e `/api/` na mesma origem. Não é necessário instalar JSON Server globalmente nem iniciar um segundo servidor.

## Configuração

O arquivo `.env` é opcional; copie `.env.example` para começar. Não versione credenciais.

| Variável | Padrão / finalidade |
| --- | --- |
| HOST | `127.0.0.1`; interface de escuta |
| PORT | `3000` |
| APP_URL | Origem pública dos links de recuperação; no desenvolvimento, `http://localhost:3000` |
| DB_FILE | Caminho do JSON; padrão `db/conteudo.json` relativo à aplicação |
| NODE_ENV | Defina `production` na publicação |
| SMTP_HOST | Servidor de e-mail; opcional localmente |
| SMTP_PORT | `587` se não informado |
| SMTP_SECURE | `true` para TLS direto; padrão `false` |
| SMTP_USER / SMTP_PASS | Credenciais SMTP quando exigidas |
| SMTP_FROM | Remetente autorizado no provedor |

Sem SMTP, em desenvolvimento, a recuperação grava mensagens em `.local/outbox/`, incluindo o link de redefinição. Essa pasta contém dados sensíveis e não é pública. Em produção, a recuperação exige SMTP e APP_URL configurados; caso contrário retorna indisponibilidade. Use HTTPS no ambiente publicado e verifique a configuração do proxy antes de disponibilizar o serviço.

## Alterações no servidor durante o desenvolvimento

Depois de alterar arquivos em `src/` ou `index.js`, encerre o processo com **Ctrl + C** e execute `npm start` novamente. O comando atual não recarrega o backend automaticamente. Um processo antigo pode retornar 404 para rotas recém-adicionadas, como a exclusão de avaliações. O reinício encerra as sessões em memória; entre novamente na conta.

## Persistência e operação

`db/conteudo.json` contém dados e contas reais da instalação. Faça uma cópia antes de atualizar. Para um backup consistente, pare o processo, copie o JSON e reinicie. Não substitua esse arquivo por fixtures de testes. `DB_FILE` permite executar outra base isolada.

O repositório adapta campos legados e converte senhas antigas para scrypt na inicialização; a migração pode gravar no JSON. Sessões, limites de tentativa e tokens de recuperação ficam em memória. Reiniciar encerra sessões e invalida links ainda não usados. A implementação atual destina-se a uma instância; múltiplas réplicas exigem persistência e sessões compartilhadas antes da implantação.

Folhas do mapa vêm de OpenStreetMap; clima vem de Open-Meteo. Os dois serviços precisam de rede. Fontes, ícones e bibliotecas JavaScript são servidos localmente a partir de `node_modules`.

## Verificação

```sh
npm run check
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run docs:check
```

Os testes usam bases temporárias. Veja [escopo e limitações](../docs/testes.md).

## Gerar a documentação em PDF

Python 3 com ReportLab é necessário apenas para gerar o PDF, não para executar o sistema:

```sh
python -m pip install -r scripts/requirements-docs.txt
npm run docs:pdf
```

A saída é `output/pdf/infrasports-documentacao.pdf` (arquivo gerado localmente). O gerador utiliza os Markdown atuais como fonte, evitando uma segunda descrição independente.

## Estrutura

- `index.js`: inicialização e porta.
- `src/`: aplicação, persistência, validações e rotas por responsabilidade.
- `public/`: 11 páginas, estilos, scripts e imagens.
- `db/conteudo.json`: persistência local.
- `tests/`: integração de API e fluxos Playwright.
- `scripts/`: verificação de referências e geração da documentação.
- `.local/`, `test-results/` e `playwright-report/`: saídas locais ignoradas pelo Git.

Os arquivos `Cadas` e `Cadas_Local` foram renomeados para `treinos` e `cadastro-local` nos HTML, CSS e JavaScript. Os endereços HTML antigos continuam redirecionando, inclusive com parâmetros de consulta. As páginas antigas de autenticação em `/trabalho/` também redirecionam sem manter cópias dos componentes.
