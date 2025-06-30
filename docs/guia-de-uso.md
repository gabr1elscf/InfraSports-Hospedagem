# Guia de uso

## Encontrar um local

Abra Mapa no menu. Use busca por nome e filtros de ciclovias, estações Bike BH, pontos de interesse, quadras, pistas de skate e espaços cadastrados. Os agrupamentos abrem os marcadores ao aproximar. Selecione um marcador ou item da lista para consultar informações. Locais sem coordenadas aparecem na lista com indicação, sem posição falsa no mapa.

Em Espaços, pesquise por nome, escolha um tipo e consulte detalhes do card. Fotos e notas ajudam a reconhecer o local. O filtro de favoritos depende de estar conectado. Uma mensagem de falha do mapa permite tentar carregar novamente; verifique também a conexão.

## Conta e perfil

Use Entrar ou Criar conta. O cadastro solicita nome, usuário, e-mail, senha, nascimento, endereço e esporte, com campos complementares conforme o formulário. A senha deve ter entre 8 e 200 caracteres. O sistema impede usuário ou e-mail duplicado.

Após entrar, clique no próprio nome ou ícone no cabeçalho, em qualquer página. No celular, abra o menu para encontrar a conta. O acesso vai diretamente a Meu perfil, sem passar pela página inicial. Os campos vêm preenchidos com os dados existentes.

Edite informações pessoais, telefone, endereço, CEP, interesses, esporte, preferência de vídeos e foto. Para alterar usuário, e-mail ou senha, informe a senha atual. A nova senha é opcional e pede confirmação na interface. Salve e aguarde a confirmação; o cabeçalho passa a mostrar o nome atualizado. Se outra sessão alterou a conta, recarregue os dados antes de editar novamente. A ação de descartar permite abandonar alterações locais mediante confirmação.

A aplicação não permite selecionar a conta de outra pessoa para editar. A permissão é vinculada à sessão no servidor.

## Recuperar acesso

Na tela de entrada, escolha a recuperação e informe o e-mail. A resposta não confirma se existe uma conta com aquele endereço. Use o link recebido e escolha uma nova senha. O link vale por 30 minutos e só pode ser utilizado uma vez. No desenvolvimento sem SMTP, o responsável pelo ambiente encontra a mensagem em `.local/outbox/`; isso não representa envio real de e-mail.

## Cadastrar e avaliar espaços

Entre e abra Cadastrar. Preencha nome, tipo, localização, horário e contato, além de descrição, comodidades, acessibilidade, foto e coordenadas quando disponíveis. As imagens devem ser PNG, JPEG, WebP ou GIF, até 2 MB na interface.

A exclusão aparece quando a conta tem autorização, requer confirmação e remove também avaliações e favoritos associados. O servidor repete a verificação de permissão.

Em Avaliar ou nos detalhes, selecione o local, uma nota entre 1 e 5 e escreva o comentário. Cada conta publica uma avaliação por local; duplicações geram uma mensagem. O favorito pode ser ativado ou desativado nos espaços.

## Planejar qualquer treino

Abra Treinos, identificado pelo cronômetro. Escolha uma modalidade existente ou informe uma personalizada. Registre título, data e hora, tipo de treino, duração e intensidade. Exercícios, séries, repetições e observações permitem detalhar, por exemplo, calistenia ou prática de manobras.

Distância, altimetria e frequência cardíaca são opcionais. Não é preciso informar quilometragem para skate, força ou outra prática. O histórico mostra somente os treinos da própria conta e pode ser filtrado por modalidade. Registros anteriores permanecem disponíveis; os que não possuíam modalidade aparecem como treino geral.

## Navegação e mensagens

O menu móvel abre pelo botão de menu e fecha por Escape ou ao selecionar uma página. Campos de senha possuem controle de visibilidade. Erros de formulário são apresentados junto à operação; aguarde o fim do salvamento antes de repetir. Se a sessão expirar, entre novamente para continuar as ações privadas.

## Excluir uma avaliação sua

Entre na conta que publicou a avaliação. Na página Avaliar ou nos detalhes do espaço, localize sua nota e comentário e clique em **Excluir minha avaliação**. Confirme em **Excluir avaliação** ou use **Cancelar** para manter a publicação. A opção aparece apenas nas suas avaliações, e o servidor também verifica a autoria.

Após confirmar, a avaliação sai da lista e uma mensagem confirma a exclusão. Nos detalhes, a nota do espaço é atualizada. Se ocorrer uma falha de rede ou permissão, a interface informa o erro e mantém a avaliação exibida para nova tentativa. Você pode avaliar novamente o local após a exclusão.
