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

A suíte atual contém 17 testes de API e 13 cenários de interface executados em quatro configurações de navegador, totalizando 52 execuções de interface. Como registro histórico, na revisão de 15/12/2026 passaram os 60 testes existentes naquela data. A conferência adicional do mapa real registrou 23 folhas com resposta HTTP 200; isso registra aquela execução, sem garantir disponibilidade futura do serviço externo.

`npm run check` verifica sintaxe JavaScript, JSON, referências locais HTML/CSS, IDs e scripts duplicados. `npm test` executa 17 testes de integração em `api.test.js` e `profile.test.js`: autenticação, validações, autorização, persistência, relações, recuperação, privacidade, senha atual e concorrência do perfil.

O Playwright executa os fluxos em Chromium, Firefox, WebKit e emulação móvel iPhone 13 com Chromium. Os cenários incluem as 11 páginas e imagens, navegação, formulários, cadastro e exclusão de espaços, avaliações, favoritos, treinos gerais, recuperação, perfil completo e erros, menu móvel, diálogo com teclado, endereços antigos e cronômetro no menu.

O mapa possui testes de carregamento independente da sessão, filtros, busca, redimensionamento e recuperação após falha 403. Folhas são simuladas para evitar tráfego repetitivo no serviço público. Essa simulação verifica o comportamento da aplicação, não a disponibilidade externa do OpenStreetMap. A política de Referer é verificada no fluxo automatizado.

Layout é verificado inclusive em 320 px, sem rolagem horizontal. O cenário de todas as páginas tem timeout de 120 segundos por percorrer 11 telas; isso não altera os timeouts de rede da aplicação. A auditoria Axe no Chromium verifica violações graves/críticas nas regras selecionadas WCAG 2 A/AA e 2.1 AA.

## Isolamento e saídas

`tests/e2e/server.js` cria base temporária e sobe a aplicação em `127.0.0.1:4173`. Clima e correio são controlados nesse ambiente. O endpoint auxiliar de mensagens existe apenas nesse servidor de teste. O banco real, as contas e espaços do usuário não são alterados.

Relatórios e capturas ficam em `test-results/` e `playwright-report/`, ignorados pelo Git. Execute novamente após mudanças de rotas, componentes ou contratos. `npm run docs:check` valida caminhos Markdown locais; não consulta links externos.

## Limites da evidência

Testes automatizados não garantem ausência de todos os erros, disponibilidade de serviços externos ou compatibilidade com cada aparelho físico. A auditoria de acessibilidade não substitui teste manual com leitor de tela. O PDF documenta o comportamento implementado; o resultado de uma execução específica deve ser consultado no terminal ou relatório correspondente.

## Cobertura da exclusão de avaliações

A integração verifica sessão obrigatória, proibição de excluir avaliação alheia mesmo enviando ID de outro usuário no corpo, persistência, ID inexistente, exclusão repetida, recálculo de média, preservação de outras avaliações e nova publicação após excluir. O cenário de interface cobre detalhes e página Avaliar, cancelamento, falha de rede com nova tentativa, ocultação para visitantes e outras contas, confirmação e persistência após recarregar. Todos usam bases temporárias.

## Marcadores dos locais cadastrados

O cenário de regressão verifica coordenadas válidas dos espaços do catálogo, contagem dos marcadores e agrupamentos, ocultação e reexibição ao alternar a categoria e abertura dos detalhes de cada local. Buscar um local de uma categoria desmarcada não reativa o filtro automaticamente. As folhas do mapa são simuladas para testar esses comportamentos sem requisições repetitivas ao provedor.
