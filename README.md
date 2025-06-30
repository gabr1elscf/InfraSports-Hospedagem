# InfraSports

Encontre espaços para se movimentar, descubra a infraestrutura esportiva de Belo Horizonte e organize seus treinos. O InfraSports reúne mapa interativo, espaços da comunidade, avaliações, favoritos e uma conta pessoal com edição de perfil.

## Executar

Requer Node.js 22.9 ou superior e npm. Na raiz deste repositório:

```sh
cd codigo
npm ci
npm start
```

Abra http://localhost:3000. O mesmo servidor entrega as páginas e a API; abrir o HTML diretamente ou usar Live Server não substitui o servidor da aplicação.

## Recursos

- Mapa Leaflet com ciclovias, estações Bike BH, pontos de interesse, quadras, pistas de skate e espaços cadastrados; busca, filtros, agrupamentos e detalhes.
- Catálogo com busca, filtros, fotos, favoritos e avaliações da comunidade.
- Cadastro de espaços com localização, comodidades e acessibilidade; exclusão autorizada pelo servidor.
- Treinos para corrida, ciclismo, skate, calistenia e outras modalidades, incluindo modalidade personalizada, exercícios, séries e métricas opcionais.
- Cadastro, login, recuperação de senha e edição privada do próprio perfil, acessível pelo nome ou ícone da conta em qualquer página.
- Interface responsiva, menu móvel, fontes e bibliotecas locais e estados de carregamento, erro e confirmação.

## Documentação

- [Visão do produto e requisitos](docs/README.md)
- [Instalação, configuração e manutenção](codigo/README.md)
- [Arquitetura](docs/arquitetura.md), [API](docs/api.md) e [dados](docs/dados.md)
- [Guia de uso](docs/guia-de-uso.md) e [identidade visual](docs/identidade-visual.md)
- [Testes e limites da validação](docs/testes.md)
- [Como gerar a documentação em PDF](codigo/README.md#gerar-a-documentação-em-pdf)
- [Materiais históricos](docs/historico/README.md) e [modelos acadêmicos](templates/README.md)

## Equipe e licença

Projeto acadêmico da PUC Minas. Integrantes: Gabriel de Sousa Carvalho Ferreira, João Lucca Alves Setragni, Vinicius Daniel Santos, Ian Marco de Faria Barbosa e João Pedro Bandeira Ribas. Professores responsáveis: Diego Augusto de Faria Barros e Michelle Hanne Soares de Andrade.

Licença [CC BY 4.0](LICENSE). Metadados de citação em [CITATION.cff](CITATION.cff). A data histórica de lançamento nesses metadados não representa a data desta revisão.
