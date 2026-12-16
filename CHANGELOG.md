# Changelog — Frontend

Todas as mudanças relevantes do frontend são documentadas aqui.

## [Não lançado]

### Corrigido

- Página de conexão não mantém mais o estado “Conectado” quando a API fica
  indisponível.
- Sidebar exibe “Backend indisponível” e atualiza o status periodicamente.

## [3.2.0] - 2026-12-14

### Adicionado

- Botão “Analisar regras com IA” e modal com resumo, conflitos, evidências,
  ambiguidades e recomendações.
- Botão “Gerar correção” por problema, com Antes/Depois inline, comparação e
  edição apenas dos campos alterados, aceite, descarte e opção de reanalisar
  as regras.
- Botão “Rejeitar recomendação” com status de revisada e edição dos campos
  sugeridos antes de aceitar a correção.
- Barra de progresso com contagem de correções, rejeições e pendências na
  análise.
- Caixa de explicação para orientar a IA quando não há sugestão automática de
  correção.
- Botão para gerar novamente a sugestão de correção.

## [3.1.0] - 2026-12-13

### Adicionado

- Seletor de cor livre no gerenciamento de categorias, com suporte a
  hexadecimal.
- Busca por nome/número, ordenação por data/nome/número e ações em massa na
  tela de contatos.
- Categorias de regras em accordion, recolhidas por padrão, com contraste
  melhorado.
- Cursores, hover, foco visível e feedback de clique em botões, selects,
  inputs e switches.

## [3.0.0] - 2026-12-12

### Adicionado

- UI kit compartilhado com `Page`, `Card`, `Button`, `Input`, `Textarea`,
  `Select`, `Field`, `Switch`, `Badge`, `EmptyState` e `Modal`.
- Tela `/dev` para configurar os contatos permitidos no modo desenvolvimento.
- Gerenciamento de categorias de regras:
  - criação, edição, exclusão e reordenação;
  - cor, descrição e opção “Sempre incluir na IA”;
  - realocação de regras ao excluir uma categoria.
- Filtro de regras por categoria com select.
- Editor Markdown com barra de ferramentas, atalhos `Ctrl+B`/`Ctrl+I`,
  preview e visualização como padrão.
- Fluxo de recomendação da IA para regras:
  - revisão de título, descrição, conteúdo e categoria;
  - popup antes/depois;
  - opções “Aceitar sugestão” e “Manter meu texto”.
- Toasts globais para criação, edição, exclusão e ativação/desativação.
- Diálogo de confirmação reutilizável, com variante destrutiva.

### Alterado

- Padronização visual de fontes, tema, cards, campos, botões, modais e switches.
- Checkboxes de ativação substituídos por switches deslizantes.
- Configuração de envio de imagem exibida somente quando existe imagem.
- “Cooldown da imagem” renomeado para “Intervalo entre envios da imagem”.
- Regras com imagem passam a iniciar o intervalo em `0`.
- Regras da categoria global não podem ser excluídas pela tela.

### Corrigido

- Restrições numéricas com valor `0` que não podiam ser editadas.
- Feedback ausente após operações de salvar, editar e excluir.
- Exclusão de categorias com regras sem confirmação de realocação.

### Removido

- `window.alert` e `window.confirm` nativos.
- Dependência visual do ID fixo da regra global.
