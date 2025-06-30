# API HTTP

Base relativa `/api`, na mesma origem das páginas. Requisições com corpo usam `Content-Type: application/json`. A sessão é um cookie HttpOnly; no navegador use credenciais de mesma origem. Erros seguem `{"erro":"Mensagem"}`.

## Rotas

| Método | Caminho | Sessão | Finalidade |
| --- | --- | --- | --- |
| POST | `/users` | Não | Criar conta |
| POST | `/login` | Não | Autenticar |
| GET | `/session` | Não | Estado público da sessão |
| POST | `/logout` | Não | Encerrar sessão |
| POST | `/password/request` | Não | Solicitar recuperação |
| POST | `/password/reset` | Não | Redefinir senha pelo token |
| GET | `/profile` | Sim | Ler o próprio perfil |
| PATCH | `/profile` | Sim | Alterar o próprio perfil |
| GET | `/locais` | Não | Lista normalizada de locais |
| GET | `/ciclovias` | Não | Ciclovias |
| GET | `/estacoesBikeBH` | Não | Estações |
| GET | `/pontosInteresse` | Não | Pontos de interesse |
| GET | `/quadrasBH` | Não | Quadras |
| GET | `/pistasSkateBH` | Não | Pistas |
| GET | `/espacos` | Não | Espaços e notas |
| GET | `/espacos/:id` | Não | Detalhes e permissão atual de exclusão |
| POST | `/espacos` | Sim | Cadastrar espaço |
| DELETE | `/espacos/:id` | Sim | Excluir se proprietário ou administrador |
| GET | `/avaliacoes` | Não | Avaliações; filtros `localTipo` e `localId` |
| POST | `/avaliacoes` | Sim | Avaliação única por pessoa/local |
| DELETE | `/avaliacoes/:id` | Sim | Excluir somente a própria avaliação |
| GET | `/favoritos` | Sim | Favoritos da sessão |
| POST | `/favoritos/:id` | Sim | Favoritar espaço, idempotente |
| DELETE | `/favoritos/:id` | Sim | Remover favorito próprio |
| GET | `/treinos` | Sim | Treinos próprios |
| POST | `/treinos` | Sim | Criar treino próprio |
| GET | `/clima` | Não | Clima de Belo Horizonte |

## Cadastro, acesso e recuperação

`POST /users` recebe `nome`, `login`, `email`, `senha`, `dataNascimento`, `endereco` e `esporte`, além dos campos complementares de conta. Retorna 201. Login tem 3 a 40 caracteres, com letras, números, ponto, hífen e sublinhado; `admin` é reservado para novo cadastro. E-mail e usuário são únicos. Senha: 8 a 200 caracteres. Nascimento não pode estar no futuro.

`POST /login` recebe `login` e `senha`, retorna `{usuario}` e define o cookie. `GET /session` retorna `{usuario}` público ou `{usuario:null}`; não substitui `GET /profile` para preencher o cadastro.

`POST /password/request` recebe `email` e responde genericamente para evitar enumerar contas. O token não é devolvido na API. `POST /password/reset` recebe `token` e `senha`. Tokens expiram em 30 minutos e só podem ser usados uma vez.

## Perfil e concorrência

`GET /profile` retorna campos cadastrais permitidos, `id` e `versao`, com `Cache-Control: no-store`. Não existe `/profile/:id`. Reenvie a versão como número no PATCH:

```json
{
  "versao": 0,
  "nome": "Pessoa de demonstração",
  "telefone": "(31) 99999-0000"
}
```

Para mudar login, e-mail ou senha, inclua `senhaAtual`; para senha nova, `novaSenha`. Campos `id`, `role` e `passwordHash` são rejeitados. A resposta inclui `perfil`, `usuario` público e `mensagem`. Versão desatualizada ou duplicidade retorna 409. Senha atual incorreta retorna 403. A versão da resposta substitui a anterior no cliente.

## Espaços e comunidade

Cadastro de espaço exige `nome`, `tipo`, `localizacao`, `horario_funcionamento` e `contato`. Opcionais: `descricao`, `cep`, `infraestrutura` e `acessibilidade` (arrays de textos), `imagem` (data URL raster) e `coordenadas` (array numérico `[latitude, longitude]`). O proprietário vem da sessão. Não envie nomes de campos da apresentação como substitutos desses campos da API.

Avaliação recebe `localTipo` (nome da coleção), `localId`, `estrelas` inteiro de 1 a 5 e `comentario` até 3.000 caracteres. Retorna 201; repetir conta/local retorna 409. Favoritos e treinos retornam somente dados da conta conectada. Remoções bem-sucedidas retornam 204.

## Treino de qualquer modalidade

```json
{
  "titulo": "Técnica e equilíbrio",
  "data_hora": "2026-12-20T09:00",
  "modalidade": "skate",
  "tipo_treino": "Prática de manobras",
  "duracao": "45 minutos",
  "intensidade": "Moderada",
  "exercicios": "Equilíbrio e repetição de movimentos",
  "series": 3,
  "repeticoes": "10 por movimento",
  "distancia": null,
  "altimetria": null
}
```

Retorna 201 com ID e autor definidos pelo servidor. Distância, altimetria e frequência não são obrigatórias. Não existem rotas de atualização ou exclusão de treino na versão atual.

## Erros e limites

400 validação; 401 sessão necessária ou login incorreto; 403 permissão ou senha atual insuficientes; 404 recurso ausente; 409 duplicidade ou concorrência; 413 corpo grande; 415 tipo de conteúdo; 429 tentativas; 503 indisponibilidade. Corpo JSON: até 3 MB; imagem na interface: até 2 MB. Endpoints sensíveis limitam a 30 tentativas por IP/caminho a cada 15 minutos.

## Excluir a própria avaliação

`DELETE /api/avaliacoes/:id` exige sessão e confere `usuarioId` no registro, comparando-o ao ID da conta autenticada. O corpo da requisição não define autoria. Respostas: 204 ao excluir, 401 sem sessão, 403 para avaliação de outra pessoa e 404 para ID ausente ou já excluído. Não há exceção administrativa nessa operação.

A remoção é persistida no banco. A média comunitária e a contagem passam a considerar apenas as avaliações restantes; sem avaliações, mantém-se a regra existente de nota original do espaço, quando houver. Após excluir, a conta pode publicar uma nova avaliação para o mesmo local.
