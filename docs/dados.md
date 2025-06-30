# Dados e persistência

A base principal é `codigo/db/conteudo.json`. O JSON armazena coleções como arrays; identificadores devem ser tratados como strings na integração. Novos registros recebem UUID. Não há endpoint genérico para ler ou modificar usuários ou o arquivo de banco.

| Coleção | Conteúdo / acesso |
| --- | --- |
| ciclovias | Geometrias e informações de ciclovias |
| estacoesBikeBH | Estações de bicicleta |
| pontosInteresse | Pontos de interesse |
| quadrasBH | Quadras |
| pistasSkateBH | Pistas de skate |
| espacos | Espaços cadastrados, fotos, endereço, atributos e autoria |
| users | Conta, dados pessoais, hash de senha e versão do perfil; acesso restrito |
| avaliacoes | Local, autor, comentário e nota de 1 a 5 |
| favoritos | Vínculo privado entre conta e espaço |
| treinos | Registros privados de treino |

Os cinco datasets de mapa preservam seus formatos de origem, adaptados pela interface. Não padronize geometrias substituindo polilinhas por pontos. `/api/locais` fornece lista comum com identificador, coleção, nome e coordenadas quando conhecidas.

Esses datasets são locais, incluídos no repositório. Não há sincronização automática com a Prefeitura ou com operadores de estações. A cartografia do OpenStreetMap é uma camada externa independente desses registros. Não presuma atualização em tempo real ou procedência oficial de todos os registros apenas pelo nome da coleção.

## Contas e autoria

Campos cadastrais: `nome`, `login`, `email`, `telefone`, `dataNascimento`, `endereco`, `cep`, `hobby`, `esporte`, `fotoPerfil` e `receiveVideos`. `passwordHash` nunca deve ser retornado. `profileVersion` é exposto como `versao` no perfil para controle de concorrência.

As adaptações legadas reconhecem nomes antigos de login, telefone e esporte e convertem senhas em texto para hash. Os registros são preservados. Novos vínculos usam o ID da sessão. Quando um login muda, a edição de perfil atualiza referências legadas de autoria para não perder a permissão sobre espaços existentes.

Espaços podem ter coordenadas ausentes. Avaliações e favoritos usam ID e tipo do local conforme a API. Excluir um espaço remove avaliações e favoritos vinculados. A nota apresentada usa a média de avaliações comunitárias quando existem; sem elas, conserva a nota original do cadastro, quando disponível.

## Treinos gerais

Obrigatórios: `titulo`, `data_hora` em `AAAA-MM-DDTHH:mm`, `tipo_treino`, `duracao` e `intensidade`. A duração é texto na implementação atual, não um total numérico calculado. `modalidade` aceita texto livre até 100 caracteres e assume `geral` quando ausente.

Complementares: `exercicios`, `observacoes`, `frequencia`, `repeticoes`, `distancia`, `altimetria` e `series`. Distância, quando informada, é positiva; altimetria é não negativa; séries é inteiro positivo. Esses três campos aceitam ausência ou vazio, armazenados como `null`. Exercícios e observações aceitam até 3.000 caracteres. O autor é sempre atribuído pelo servidor.

## Conservação

Use backup antes de migrar. Não inclua contas reais, mensagens de recuperação ou conteúdo de `.local/` em exemplos públicos. Os testes criam arquivos temporários e não usam o banco principal como destino. O formato em arquivo não oferece transações distribuídas ou coordenação entre múltiplos processos.

## Remoção de avaliação pelo autor

O ID em `avaliacoes.usuarioId` define quem pode excluir o registro. A remoção individual não altera o espaço, favoritos, contas ou avaliações de outras pessoas. A média comunitária é calculada sobre os registros restantes. A unicidade por pessoa/local permite nova publicação após remover a anterior.

## Coordenadas dos espaços cadastrados no mapa

Os sete espaços iniciais do catálogo possuem coordenadas representativas do local em `espacos[].coordenadas`, no formato `[latitude, longitude]`. Esses valores permitem criar os marcadores da categoria de espaços cadastrados. Foram restauradas as posições previamente verificadas dos mesmos locais, preservando os demais campos. Não são coordenadas de uma entrada específica nem percursos de navegação.

Novos cadastros sem coordenadas continuam identificados na lista como posição não informada; o sistema não atribui uma localização fictícia. Informe as duas coordenadas no cadastro para exibir o marcador.
