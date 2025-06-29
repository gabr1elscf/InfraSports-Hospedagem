# Identidade visual e interface

A proposta atual combina movimento e espaços urbanos com uma apresentação editorial: fundos claros, títulos fortes, destaques verdes e ações em laranja. O símbolo da marca remete à quadra esportiva. A identidade abrange início, mapa, catálogo, avaliações, cadastro, treinos, autenticação e perfil.

## Capturas da implementação

Página inicial e navegação compartilhada, com o cronômetro em Treinos. Captura local de 15/12/2026, sem sessão ou dados pessoais.

![Página inicial e navegação atual](images/inicio.png)

Mapa interativo em funcionamento, com filtros, lista e agrupamento de marcadores. A captura documenta a interface; o recurso da aplicação continua interativo. Cartografia: © colaboradores do OpenStreetMap, com atribuição também no mapa.

![Mapa atual com cartografia e marcadores](images/mapa.png)

## Base visual

| Elemento | Implementação |
| --- | --- |
| Verde principal | `#17362e` |
| Verde profundo | `#102b24` |
| Laranja de destaque | `#e86531` |
| Fundo marfim | `#f5f5ef` |
| Texto e controles | Manrope variável, hospedada localmente |
| Títulos e marca | Space Grotesk variável, hospedada localmente |
| Ícones | Font Awesome 6.7.2 local |
| Treinos no menu | Cronômetro, `fa-stopwatch`, para qualquer modalidade |

Os tokens e estilos comuns estão em `codigo/public/assets/css/common.css`. Cores de categorias do mapa estão em `map-config.js`. Use os tokens existentes ao acrescentar componentes, evitando duplicar botões, cores ou mensagens em estilos isolados.

## Composição e estados

O cabeçalho compartilhado apresenta a navegação e acesso direto ao perfil. Cards, painéis, formulários e áreas vazias usam espaçamento, bordas e cantos consistentes. Treinos combina formulário organizado em etapas com histórico; perfil separa informações pessoais, interesses e segurança. O mapa possui exploração e lista coordenadas com os filtros.

Botões, mensagens e confirmações distinguem carregamento, sucesso, erro e ação destrutiva. A confirmação usa `dialog`, restaura o foco e admite cancelamento. Conteúdo dinâmico é renderizado como texto, sem interpretar HTML enviado pelo usuário.

## Responsividade e teclado

Colunas se reorganizam em telas pequenas, o menu vira um controle expansível e o mapa preserva dimensões úteis. Há foco visível, rótulos, controle de senha, indicação de navegação ativa e tratamento de redução de movimento. Campos inválidos em seções recolhidas são revelados para permitir correção.

Os testes verificam ausência de rolagem horizontal em 320 px e incluem auditoria automatizada de regras selecionadas de acessibilidade. Isso não constitui certificação completa; avaliação com tecnologias assistivas e dispositivos reais continua recomendada antes de publicação ampla.
