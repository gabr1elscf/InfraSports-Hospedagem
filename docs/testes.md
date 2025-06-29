# Testes e validação

Execute na pasta `codigo`:

```sh
npm run check
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run docs:check
```

## Cobertura

A suíte atual contém 16 testes de API e 11 cenários de interface executados em quatro configurações de navegador, totalizando 44 execuções de interface. Na revisão de 15/12/2026, os 60 testes passaram. A conferência adicional do mapa real registrou 23 folhas com resposta HTTP 200; isso registra aquela execução, sem garantir disponibilidade futura do serviço externo.

`npm run check` verifica sintaxe JavaScript, JSON, referências locais HTML/CSS, IDs e scripts duplicados. `npm test` executa 16 testes de integração em `api.test.js` e `profile.test.js`: autenticação, validações, autorização, persistência, relações, recuperação, privacidade, senha atual e concorrência do perfil.

O Playwright executa os fluxos em Chromium, Firefox, WebKit e emulação móvel iPhone 13 com Chromium. Os cenários incluem as 11 páginas e imagens, navegação, formulários, cadastro e exclusão de espaços, avaliações, favoritos, treinos gerais, recuperação, perfil completo e erros, menu móvel, diálogo com teclado, endereços antigos e cronômetro no menu.

O mapa possui testes de carregamento independente da sessão, filtros, busca, redimensionamento e recuperação após falha 403. Folhas são simuladas para evitar tráfego repetitivo no serviço público. Essa simulação verifica o comportamento da aplicação, não a disponibilidade externa do OpenStreetMap. A política de Referer é verificada no fluxo automatizado.

Layout é verificado inclusive em 320 px, sem rolagem horizontal. O cenário de todas as páginas tem timeout de 120 segundos por percorrer 11 telas; isso não altera os timeouts de rede da aplicação. A auditoria Axe no Chromium verifica violações graves/críticas nas regras selecionadas WCAG 2 A/AA e 2.1 AA.

## Isolamento e saídas

`tests/e2e/server.js` cria base temporária e sobe a aplicação em `127.0.0.1:4173`. Clima e correio são controlados nesse ambiente. O endpoint auxiliar de mensagens existe apenas nesse servidor de teste. O banco real, as contas e espaços do usuário não são alterados.

Relatórios e capturas ficam em `test-results/` e `playwright-report/`, ignorados pelo Git. Execute novamente após mudanças de rotas, componentes ou contratos. `npm run docs:check` valida caminhos Markdown locais; não consulta links externos.

## Limites da evidência

Testes automatizados não garantem ausência de todos os erros, disponibilidade de serviços externos ou compatibilidade com cada aparelho físico. A auditoria de acessibilidade não substitui teste manual com leitor de tela. O PDF documenta o comportamento implementado; o resultado de uma execução específica deve ser consultado no terminal ou relatório correspondente.
