# Documentação do InfraSports

Esta documentação descreve a implementação atual. Os artefatos acadêmicos anteriores estão identificados em [histórico](historico/README.md); não são instruções de instalação nem evidência de testes da versão atual.

## Propósito e público

O InfraSports ajuda moradores e visitantes a descobrir infraestrutura para esporte e lazer em Belo Horizonte, compartilhar espaços e organizar a própria prática. Atende pessoas que pedalam, correm, andam de skate, praticam calistenia, esportes coletivos ou outras atividades. O sistema oferece descoberta e colaboração; não executa serviços de construção ou reforma de instalações.

## Funcionalidades e requisitos implementados

| Identificador | Comportamento |
| --- | --- |
| RF01 | Consultar início, clima de Belo Horizonte e navegação |
| RF02 | Explorar mapa interativo com seis categorias, busca, filtros, agrupamentos e detalhes |
| RF03 | Consultar catálogo e filtrar por nome, tipo e favoritos |
| RF04 | Criar conta e iniciar ou encerrar sessão |
| RF05 | Recuperar senha por link temporário de uso único |
| RF06 | Cadastrar espaço com informações, foto e coordenadas opcionais |
| RF07 | Consultar detalhes e excluir espaço com autorização de proprietário ou administrador |
| RF08 | Publicar uma avaliação por pessoa e local, com nota de 1 a 5 e comentário; excluir a própria avaliação com confirmação |
| RF09 | Adicionar e remover favoritos da própria conta |
| RF10 | Registrar e consultar treinos pessoais de qualquer modalidade, com filtro por modalidade |
| RF11 | Acessar e editar o próprio perfil por qualquer página, com confirmação e validação |

## Qualidade e regras transversais

- Navegação responsiva com menu móvel e linguagem visual compartilhada.
- Formulários com rótulos, validação, carregamento e confirmação de operações destrutivas.
- Senhas armazenadas como hash scrypt; cookie HttpOnly e autorização no servidor.
- Perfil sem identificador de outra pessoa; treinos e favoritos filtrados pela sessão.
- Alteração de usuário, e-mail ou senha exige senha atual; edição concorrente retorna conflito.
- Conteúdo da comunidade inserido como texto; imagens raster com limite na interface.
- Erros de rede e serviços externos geram mensagens e nova tentativa quando aplicável.

## Páginas atuais

| Página | Caminho público |
| --- | --- |
| Início | `/home-page.html` |
| Mapa | `/páginas/mapa.html` |
| Espaços | `/páginas/espaços.html` |
| Detalhes | `/páginas/detalhes_espacos.html?id=...` |
| Cadastrar local | `/páginas/cadastro-local.html` |
| Treinos | `/páginas/treinos.html` |
| Avaliações | `/páginas/aval.html` |
| Entrar | `/páginas/login.html` |
| Criar conta | `/páginas/cadastro-atleta.html` |
| Recuperar senha | `/páginas/esqueceu-senha.html` |
| Meu perfil | `/páginas/perfil.html` |

## Referências de manutenção

[Instalação](../codigo/README.md) · [Arquitetura](arquitetura.md) · [API](api.md) · [Dados](dados.md) · [Guia de uso](guia-de-uso.md) · [Identidade visual](identidade-visual.md) · [Testes](testes.md) · [Gerar PDF](../codigo/README.md#gerar-a-documentação-em-pdf).

## Limites atuais

A base JSON e as sessões em memória não implementam operação distribuída. O clima é específico de Belo Horizonte. Locais sem coordenadas continuam acessíveis no catálogo e na lista do mapa, sem marcador geográfico inventado. Não existem edição ou exclusão de treinos, exclusão de conta ou moderação de avaliações na interface atual; esses recursos não devem ser apresentados como disponíveis.
