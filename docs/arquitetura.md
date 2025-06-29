# Arquitetura

## Organização e responsabilidades

A aplicação mantém páginas HTML com JavaScript e CSS compartilhado, apoiadas por uma API Express. Não há framework de componentes nem etapa de build de produção. O banco é um arquivo JSON acessado por um repositório; JSON Server é usado como biblioteca de persistência, sem expor seu roteador genérico.

```text
codigo/
  index.js
  src/
    app.js
    repository.js
    validation.js
    account.js
    weather.js
    routes/
      auth.js
      profile.js
      places.js
      community.js
  public/
    home-page.html
    páginas/
    assets/
      css/
      js/
      images/
  db/conteudo.json
  tests/
    api.test.js
    profile.test.js
    e2e/
  scripts/
```

`index.js` só inicia a aplicação. `src/app.js` monta middleware, contexto por instância, rotas, arquivos estáticos e tratamento de erros. `repository.js` centraliza acesso, adaptações legadas e identificação dos locais. `validation.js` concentra normalização, datas, imagens e hashes. `account.js` compartilha validação cadastral entre criação e edição de conta. `weather.js` isola o serviço externo e seu cache.

As rotas separam autenticação e recuperação (`auth`), conta pessoal (`profile`), espaços e datasets (`places`) e avaliações, favoritos e treinos (`community`). Autorização e identidade vêm da sessão, sem confiar em IDs de usuário enviados pelo cliente.

## Interface compartilhada

`layout.js` monta cabeçalho, navegação e rodapé. `app.js` disponibiliza o objeto global `Infra`, com comunicação HTTP, sessão, mensagens, confirmação, imagens e modalidades. `common.css` define tokens e componentes comuns; estilos de páginas definem suas composições específicas. Scripts usam a API por caminhos relativos.

O cabeçalho monta sem aguardar a consulta de sessão. O mapa também inicia independentemente dessa consulta. `map-config.js` centraliza folhas, cores e categorias; `mapa.js` cuida da instância Leaflet, dados, busca, agrupamentos, lista e redimensionamento. `reviews.js` compartilha a apresentação de avaliações.

## Fluxos de segurança

O cookie `infra_session` é HttpOnly, SameSite=Lax, com duração de 24 horas e atributo Secure quando a requisição é HTTPS. Senhas usam scrypt com salt. Tokens de recuperação são temporários, armazenados como hash e consumidos uma única vez. Mudanças sensíveis de perfil invalidam outras sessões; redefinir senha invalida todas.

A API exige JSON nas mutações com conteúdo e rejeita Origin diferente da origem da aplicação. Autenticação e atualização de perfil possuem limite de tentativas. Respostas não retornam hashes ou tokens de sessão. O perfil aceita uma lista explícita de campos e exige `versao` para impedir sobrescrita concorrente.

## Mapa e serviços externos

Leaflet 1.9.4 e MarkerCluster são dependências locais. As folhas utilizam `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, com atribuição visível e política de referência `strict-origin-when-cross-origin`. A política anterior omitia o Referer entre origens e contribuía para o bloqueio 403 mostrado pelo provedor. Não há proxy nem substituição por imagem estática. O contêiner possui dimensões explícitas e invalidação de tamanho ao redimensionar.

A [política de uso do OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) deve ser respeitada: manter atribuição, identificação por referência no navegador e comportamento normal de cache. Para uso que exceda o serviço público, planejar provedor apropriado.

O clima usa Open-Meteo com timeout de seis segundos, cache de dez minutos e compartilhamento de requisições em andamento. Uma falha externa não impede navegar nas outras áreas.

## Compatibilidade e evolução

A validação automatizada cobre Chromium, Firefox, WebKit e um perfil móvel em Chromium. Navegadores atuais precisam de JavaScript, cookies e suporte a `dialog`, `fetch` e ResizeObserver. WebKit automatizado não equivale a teste físico em todos os dispositivos Safari. O uso offline integral não é implementado.

Antes de escalar para múltiplos processos, substituir persistência em arquivo e mapas de sessão por serviços compartilhados, mantendo a fronteira do repositório e as verificações nas rotas.
