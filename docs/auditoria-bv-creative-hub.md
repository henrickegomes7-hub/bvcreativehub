# Auditoria do BV Creative Hub

**Finalidade:** briefing factual para preparar uma apresentação executiva e apoiar a avaliação de um projeto-piloto.
**Escopo:** inspeção somente de leitura do código, documentação, configurações e build disponível. Nenhuma migration foi executada, nenhum dado do banco foi consultado e nenhum arquivo de configuração de ambiente foi aberto.
**Data da auditoria:** 16/11/2026.

## 1. Síntese executiva

O BV Creative Hub é uma aplicação web full-stack destinada a organizar solicitações de trabalho criativo, seu acompanhamento e algumas etapas de revisão e aprovação. O código contém uma interface React, uma API Express, endpoints de autenticação e de gestão de solicitações, além de uma conexão PostgreSQL por `pg`.

O fluxo pretendido é: colaborador registra uma demanda; a equipe criativa acompanha e atualiza seu andamento; um responsável pode atribuir a demanda, registrar comentários e decisões de aprovação; colaboradores consultam suas próprias solicitações. A interface também inclui visões de dashboard, Kanban, calendário e relatórios.

**Limite importante:** a presença de telas e endpoints não comprova que a aplicação publicada, o banco conectado e todos os fluxos estejam operacionais. Os testes disponíveis cobrem validações e autenticação, mas não testes ponta a ponta dos fluxos de demanda e aprovação. Na pré-visualização local do build estático, a tela de login apareceu, mas uma chamada de API recebeu HTML em vez de JSON. Isso é compatível com a ausência do backend/API nessa pré-visualização; não é evidência suficiente para afirmar que a produção está quebrada ou funcionando.

### Situação verificada

- `npm run check`: TypeScript aprovado e 16 testes aprovados.
- `npm run build`: build do frontend concluído.
- O build emitiu aviso de bundle principal acima de 500 kB (aprox. 771 kB minificado) e aviso do Vite sobre uso de `__dirname` na configuração.
- Não foram feitos login, cadastro, alteração ou leitura de dados reais; não foram executadas migrations nem testes de integração contra serviços externos.
- Nenhuma captura foi salva em arquivo. A tela de login da pré-visualização local mostrou um erro de API e não deve ser apresentada como evidência de funcionamento da produção.

## 2. Objetivo, problema e público

### Objetivo pretendido

A documentação do projeto descreve uma plataforma para centralizar e acompanhar o ciclo de solicitações criativas, desde o briefing até produção, revisão, aprovação e conclusão. O formulário inclui informações estruturadas da demanda, como departamento, prazo, prioridade e especificações.

### Problema operacional que busca resolver

O sistema parece endereçar solicitações dispersas, falta de visibilidade do andamento, briefing incompleto e dificuldade de acompanhar prioridades e aprovações. Essa é uma interpretação do propósito e das funcionalidades implementadas; **não houve entrevista com funcionários ou gestores** para confirmar como o processo atual da empresa funciona ou quais são suas principais dores.

### Usuários e permissões identificados

- **Requester/solicitante:** registra e acompanha suas próprias solicitações; pode editar, excluir e comentar nas próprias demandas conforme as verificações da API.
- **Admin/administrador:** pode consultar solicitações de todos, alterar status, atribuir responsáveis, registrar decisões de aprovação, visualizar usuários e criar departamentos. O acesso administrativo também é condicionado ao e-mail configurado como administrador.
- **Designer, diretor de arte e gerente criativo:** aparecem em tipos e regras da interface, mas não estão confirmados como perfis reais de autenticação. O cliente mapeia usuários autenticados não-admin para `requester`; as permissões efetivas destes papéis adicionais precisam ser esclarecidas antes de apresentá-los como perfis disponíveis.

Referências: [backend/auth.ts](../backend/auth.ts), [backend/authRoutes.ts](../backend/authRoutes.ts), [backend/requestsRoutes.ts](../backend/requestsRoutes.ts), [backend/usersRoutes.ts](../backend/usersRoutes.ts), [backend/departmentsRoutes.ts](../backend/departmentsRoutes.ts), [src/services/apiClient.ts](../src/services/apiClient.ts), [src/types/index.ts](../src/types/index.ts), [src/components/layout/Sidebar.tsx](../src/components/layout/Sidebar.tsx).

## 3. Fluxos principais

### 3.1 Colaborador

1. Entra com e-mail e senha ou inicia cadastro.
2. Consulta suas solicitações no dashboard/área de demandas.
3. Cria uma solicitação com briefing e dados como departamento, prioridade e prazo.
4. Acompanha o status e pode abrir os detalhes, comentar e, quando autorizado, editar ou excluir a própria solicitação.
5. Se a demanda chega à etapa de aprovação, registra uma decisão ou feedback na interface disponível.

As telas chamam endpoints same-origin sob `/api`. O fluxo completo não foi validado contra uma instância com banco e credenciais de teste autorizadas.

### 3.2 Administração

1. Acessa a navegação administrativa.
2. Consulta indicadores derivados das solicitações carregadas.
3. Organiza demandas no Kanban, altera status ou atribui usuários.
4. Revisa itens em aprovação e registra decisão/comentário.
5. Consulta usuários e departamentos; a interface permite criar departamento.

A API limita operações administrativas por role e e-mail configurado. A tela de configurações não demonstra edição abrangente de contas, permissões ou funções.

### 3.3 Etapas e regras de demanda

- A API valida o briefing e o departamento, gera um código sequencial e cria a solicitação com status inicial `backlog`.
- A interface apresenta uma sequência de etapas equivalente a **Triagem/Backlog → Em Produção → Revisão Criativa/QA → Aprovação do Solicitante → Concluído e Aprovado**.
- Prioridades apresentadas: baixa, média, alta e urgente/crítica.
- Regras de transição e rótulos existem na camada do cliente. A imposição de todas as transições no servidor não foi confirmada; a API oferece atualização de status administrativa.
- Na aprovação, uma decisão de solicitação de alterações faz a API retornar o status para `in_progress`; as outras decisões registradas são persistidas como `approved`. O comportamento ponta a ponta precisa de teste em ambiente de demonstração.
- Campos de entrega e contato não demonstram entrega de arquivos pela plataforma. A interface indica que a arte é enviada por fora do sistema.

Referências: [src/utils/workflow.ts](../src/utils/workflow.ts), [src/utils/sla.ts](../src/utils/sla.ts), [src/components/solicitacoes/NovaDemandaModal.tsx](../src/components/solicitacoes/NovaDemandaModal.tsx), [src/components/solicitacoes/DetalheDemandaModal.tsx](../src/components/solicitacoes/DetalheDemandaModal.tsx), [src/components/aprovacoes/AprovacoesView.tsx](../src/components/aprovacoes/AprovacoesView.tsx), [backend/requestsRoutes.ts](../backend/requestsRoutes.ts).

## 4. Inventário de funcionalidades

### Como interpretar os status

- **IMPLEMENTADO E FUNCIONAL:** comportamento delimitado verificado por teste automatizado ou execução observável. Não significa que todo o produto esteja implantado.
- **IMPLEMENTADO PARCIALMENTE:** existe lógica ou interface, mas faltam partes, integração ou validação relevantes.
- **EXISTENTE, MAS NÃO VALIDADO:** existe interface/endpoint e há conexão aparente, porém o fluxo completo não foi testado contra serviços em execução.
- **PLANEJADO OU FUTURO:** só usar quando houver evidência de roadmap; não foi encontrado roadmap confirmado nesta auditoria.
- **NÃO IMPLEMENTADO:** não foi encontrada implementação operacional para o recurso descrito no escopo inspecionado.

| Recurso | Acesso e finalidade | O que o código apresenta | Status e limite |
|---|---|---|---|
| Login, sessão e controle básico de acesso | Colaboradores e administradores; autenticar e limitar operações | Login, logout, sessão por cookie HttpOnly/SameSite, hash de senha com scrypt, sessão armazenada por hash, expiração de sete dias e verificações de role/e-mail admin. | **IMPLEMENTADO E FUNCIONAL** para helpers/validações cobertos pelos testes; fluxo de produção e integração com banco não foram testados ponta a ponta. |
| Cadastro, bootstrap admin e recuperação de senha | Novo solicitante; bootstrap inicial reservado ao administrador configurado | UI e endpoints para cadastro, bootstrap, solicitação/verificação/conclusão de reset. Envio de e-mail de reset integra Gmail por OAuth. | **EXISTENTE, MAS NÃO VALIDADO** em ambiente integrado. Não afirmar que o e-mail está configurado ou sendo entregue. |
| Dashboard do colaborador | Solicitante; visão das próprias demandas e acesso à criação | Lista/indicadores e entrada para nova demanda. | **EXISTENTE, MAS NÃO VALIDADO** com dados persistidos. |
| Dashboard administrativo | Admin; visão agregada e atalhos para trabalho | Gráficos e métricas calculados na interface com solicitações carregadas; atalhos para Kanban e aprovações. | **EXISTENTE, MAS NÃO VALIDADO** quanto a dados, definições e exatidão dos indicadores. |
| Registro e acompanhamento de demandas | Solicitante; enviar briefing e acompanhar solicitações | Formulário, busca/filtros, detalhes, edição/exclusão próprias; API tem listar/criar/alterar/excluir e código sequencial. | **EXISTENTE, MAS NÃO VALIDADO** ponta a ponta. Os testes não cobrem persistência nem regras completas do workflow. |
| Detalhes, comentários e contatos | Solicitante da demanda e admin | Visualização do briefing, comentários, ações administrativas e links de contato por e-mail/WhatsApp. | **EXISTENTE, MAS NÃO VALIDADO**. Contato via links é ação humana fora do sistema; não é integração automatizada. |
| Kanban Criativo | Interface principalmente administrativa; organizar demandas por status | Cards agrupados por status, filtros por departamento/prioridade e controles de transição. Alterações são enviadas à API. | **EXISTENTE, MAS NÃO VALIDADO** contra backend conectado; regras da interface não comprovam enforcement equivalente na API. |
| Portal de Aprovações | Responsável/admin e solicitante conforme contexto da demanda | Fila de revisão, checklist/feedback e ações aprovar, aprovar com observações ou solicitar alterações. | **EXISTENTE, MAS NÃO VALIDADO**. A transferência da arte permanece fora do sistema; decisões não têm teste E2E. |
| Calendário Editorial | Usuários autenticados, conforme navegação | Calendário mensal construído a partir dos prazos das solicitações. | **IMPLEMENTADO PARCIALMENTE**: código mostra calendário de prazos de demandas; não foi confirmado planejamento editorial com pauta/publicação. |
| Relatórios e indicadores | Interface administrativa | Métricas derivadas no cliente, exportação CSV e impressão pelo navegador. | **IMPLEMENTADO PARCIALMENTE**: cálculo/exportação local existem; não há validação de dados, semântica dos indicadores ou consolidação gerencial. |
| Configurações e departamentos | Admin | Abas de departamentos/usuários/banco; API permite listar/criar departamentos. | **IMPLEMENTADO PARCIALMENTE**: criação de departamento aparece integrada; não há evidência de edição/exclusão, e a aba de banco não comprova configuração operacional. |
| Gerenciamento de usuários/perfis | Admin | Lista de usuários e controles de acesso informativos na interface; API fornece listagem. | **IMPLEMENTADO PARCIALMENTE**: não foi encontrada gestão completa de papéis, edição ou desativação de usuários. Há divergência entre os papéis declarados no frontend e a autenticação efetiva. |
| Notificações internas | Usuários autenticados | Popover, contador e ação local de lido; estado inicia vazio. | **IMPLEMENTADO PARCIALMENTE** como elemento visual/local; não foi encontrada API, persistência ou geração de notificações. Não apresentar como alertas ativos. |
| Upload, biblioteca de arquivos e entrega criativa | Potencialmente solicitantes/equipe criativa | Não há controle de upload no fluxo de demandas nem rota de upload/entrega no backend inspecionado. A interface aponta entrega externa. | **NÃO IMPLEMENTADO** como fluxo de upload/entrega na aplicação auditada. |
| Histórico de atividades para o usuário | Usuários/admin | Há logging/auditoria de eventos de autenticação no servidor, mas não uma timeline de atividade de demandas demonstrada. | **NÃO IMPLEMENTADO** como histórico de atividades consultável na interface. |
| Biblioteca e templates | Potenciais usuários da equipe | Há componentes de biblioteca/templates, mas não são alcançáveis pela navegação principal; callbacks de download não têm integração de app comprovada. | **EXISTENTE, MAS NÃO VALIDADO** e não acessível como fluxo no shell atual. |
| Migrations e bootstrap do banco | Operação/implantação | Script executa migrações sob comando explícito. | **EXISTENTE, MAS NÃO VALIDADO** quanto à execução em qualquer ambiente; nenhuma migration foi executada durante esta auditoria. |

Referências de interface: [src/App.tsx](../src/App.tsx), [src/components/dashboard/DashboardView.tsx](../src/components/dashboard/DashboardView.tsx), [src/components/dashboard/CollaboratorDashboardView.tsx](../src/components/dashboard/CollaboratorDashboardView.tsx), [src/components/solicitacoes/SolicitacoesView.tsx](../src/components/solicitacoes/SolicitacoesView.tsx), [src/components/kanban/KanbanView.tsx](../src/components/kanban/KanbanView.tsx), [src/components/aprovacoes/AprovacoesView.tsx](../src/components/aprovacoes/AprovacoesView.tsx), [src/components/calendario/CalendarioView.tsx](../src/components/calendario/CalendarioView.tsx), [src/components/relatorios/RelatoriosView.tsx](../src/components/relatorios/RelatoriosView.tsx), [src/components/configuracoes/ConfiguracoesView.tsx](../src/components/configuracoes/ConfiguracoesView.tsx), [src/components/layout/Header.tsx](../src/components/layout/Header.tsx).

Referências de API/testes: [backend/routes.ts](../backend/routes.ts), [backend/authRoutes.ts](../backend/authRoutes.ts), [backend/requestsRoutes.ts](../backend/requestsRoutes.ts), [backend/departmentsRoutes.ts](../backend/departmentsRoutes.ts), [backend/usersRoutes.ts](../backend/usersRoutes.ts), [tests/auth.test.ts](../tests/auth.test.ts), [tests/auth-routes.test.ts](../tests/auth-routes.test.ts).

## 5. Automações: o que é e o que não é automático

| Comportamento | Gatilho | Natureza e tecnologia | O que foi confirmado |
|---|---|---|---|
| Código sequencial de solicitação | Envio humano do formulário | Geração no endpoint Express/PostgreSQL durante a criação | Implementado no código; não validado em banco operacional. |
| Alteração de status após decisão de aprovação | Pessoa envia uma decisão no portal | Ação humana que dispara uma atualização automática de campo na API | Regras implementadas no endpoint; teste E2E pendente. Não é aprovação autônoma. |
| Atribuição, avanço no Kanban, comentário e aprovação | Ação de usuário/admin na interface | Operações humanas enviadas via API | Não há evidência de avanço autônomo de status por prazo ou evento externo. |
| Indicadores de SLA | Carregamento/atualização da interface | Cálculo client-side usando prazo; sinaliza atrasado, crítico (até 12 h), atenção (até 36 h), normal ou entregue | Não agenda tarefas nem altera status; não foi validada a correção operacional dos prazos. |
| Atualização periódica da tela | Carregamento inicial e intervalo de 30 segundos | Frontend solicita novamente dados da API | Polling de interface observado no código; não é processamento em segundo plano do servidor. |
| E-mail de redefinição de senha | Usuário solicita recuperação | Endpoint troca token OAuth e chama Gmail API para enviar e-mail; código expira em 15 min e tem limite de tentativas | Implementação presente; configuração/entrega real não foi verificada. |
| Limpeza de sessões expiradas | Criação de uma nova sessão | Backend elimina sessões expiradas nesse fluxo | Código presente; não é rotina agendada nem limpeza contínua. |
| Log de autenticação | Eventos de autenticação | Logger do backend; e-mail é mascarado no log | Helpers de auditoria têm teste de redação; isso não equivale a histórico de atividade do produto. |
| `updated_at` em tabelas do schema Supabase | Atualização de registros do schema correspondente | Triggers PostgreSQL declarados em migrations Supabase | Só se pode afirmar que os triggers estão declarados nesse schema; não há prova de que ele seja o banco ativo. |
| Alertas/notificações gerais | — | Não foi encontrada API, fila ou rotina que gere notificações operacionais | Não confirmar como funcionalidade automática. |
| Rotinas agendadas, filas ou workers | — | Nenhum cron, queue ou worker foi encontrado no escopo | Não há automação em background comprovada. |

Referências: [backend/requestsRoutes.ts](../backend/requestsRoutes.ts), [backend/authRoutes.ts](../backend/authRoutes.ts), [backend/auth.ts](../backend/auth.ts), [backend/audit.ts](../backend/audit.ts), [src/App.tsx](../src/App.tsx), [src/utils/sla.ts](../src/utils/sla.ts), [supabase/migrations/20260101000000_create_bv_creative_hub_schema.sql](../supabase/migrations/20260101000000_create_bv_creative_hub_schema.sql).

## 6. Arquitetura e integrações

### Diagrama textual

```text
Colaborador / Admin
        │ navegador (React + Vite; chamadas same-origin /api)
        ▼
Vercel (configuração presente; hospedagem publicada não verificada)
        ├── frontend construído em dist/
        └── rewrite /api/* → api/index.ts → aplicação Express
                                      │
                                      ├── PostgreSQL via pg + DATABASE_URL
                                      │   (provedor/host não confirmado)
                                      └── Gmail API via OAuth
                                          (somente reset de senha)

GitHub (repositório privado informado no contexto do projeto)
  └── código-fonte e histórico; vínculo automático com Vercel não verificado
```

### Componentes identificados

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4 e componentes de interface. O shell principal gerencia abas em estado, sem roteamento por URL identificado.
- **API/backend:** Node.js e Express 4 com TypeScript, roteadores de autenticação, usuários, departamentos e solicitações. A API fica sob `/api`.
- **Banco:** driver `pg` e conexão PostgreSQL baseada em `DATABASE_URL`. As tabelas do backend standalone incluem `app_users`, `app_sessions`, `app_password_resets`, `creative_requests` e `app_departments`. Versões, comentários e aprovações da demanda são guardados no campo JSONB `data` da solicitação.
- **Autenticação:** senha com scrypt; token aleatório de sessão, armazenado no banco como hash SHA-256 e entregue em cookie HttpOnly/SameSite. Expiração de sete dias e rate limit nas rotas sensíveis.
- **E-mail:** integração com Google OAuth/Gmail API para e-mail de redefinição de senha, condicionada às variáveis do ambiente.
- **Arquivos:** não foi confirmada integração de armazenamento/upload de arquivos no fluxo atual.
- **Deploy:** [vercel.json](../vercel.json) contém `buildCommand`, `outputDirectory` e rewrites para API e SPA. Isso demonstra configuração no repositório, não comprova que o projeto esteja publicado, que o rewrite esteja operacional ou que a API esteja conectada.
- **GitHub:** o repositório é indicado como privado no contexto desta sessão. A existência de integração automática GitHub→Vercel e de pipelines de deploy não foi verificada.
- **Neon:** não se pode confirmar Neon como provedor ativo a partir do código inspecionado; a aplicação usa PostgreSQL com `DATABASE_URL`, sem confirmação do hostname/provedor. Credenciais/arquivos `.env` não foram lidos.
- **Supabase:** o repositório contém SDK/dependência e migrations com um schema mais amplo, incluindo notificações, assets e versões. O backend ativo inspecionado usa `pg` e não estabelece uso do Supabase como runtime. Não confundir o schema/migrations Supabase com as tabelas efetivamente usadas pela API.

### Entidades de dados atuais segundo backend/migration standalone

- `app_users`: contas, e-mail, hash de senha e role.
- `app_sessions`: hash de sessão e expiração.
- `app_password_resets`: códigos/tokens e expiração/limite de tentativas de recuperação.
- `app_departments`: departamentos disponíveis para solicitações.
- `creative_requests`: solicitante, departamento, status/prioridade, prazo e dados complementares JSONB; o JSONB também carrega versões, comentários e aprovações.

O schema Supabase separado descreve entidades e capacidades adicionais. A auditoria não confirma que esse modelo alternativo foi aplicado ou está em uso no deploy.

Referências: [server.ts](../server.ts), [api/index.ts](../api/index.ts), [backend/database.ts](../backend/database.ts), [backend/routes.ts](../backend/routes.ts), [database/migrations/20261105000000_create_standalone_auth.sql](../database/migrations/20261105000000_create_standalone_auth.sql), [supabase/migrations/20260101000000_create_bv_creative_hub_schema.sql](../supabase/migrations/20260101000000_create_bv_creative_hub_schema.sql), [package.json](../package.json), [docs/ARCHITECTURE.md](./ARCHITECTURE.md).

## 7. Identidade visual e interface

- **Marca/logotipo:** há um arquivo de logo BV referenciado na navegação e no dashboard: [`public/assets/aistudio/Logo_plano_BV_PNG_f061e8a5.png`](../public/assets/aistudio/Logo_plano_BV_PNG_f061e8a5.png).
- **Cores do tema:** azul BV `#083181`, laranja `#c56a2d`, verde `#a0b900`, amarelo pálido `#e8dda5`; fundo claro `#F5F6F7` e tema escuro `#070D1E`. A interface permite alternar tema e guarda a preferência localmente.
- **Tipografia:** CSS declara Inter e Plus Jakarta Sans com fontes de sistema como fallback; o HTML do build referencia Google Fonts para Plus Jakarta Sans, Inter e JetBrains Mono. Não foram localizados arquivos de fonte oficiais incluídos no bundle.
- **Estilo:** interface de produto SaaS, cards, painéis, navegação lateral, badges de status/prioridade, formulários e tema claro/escuro. Fundos decorativos da tela de autenticação incluem símbolos ligados à marca.
- **Materiais oficiais:** foi localizado o logo citado; não foi identificada uma documentação completa de marca (manual, paleta oficial aprovada ou licenças de fonte). Validar com a empresa antes de afirmar que as cores/fontes são diretrizes institucionais oficiais.

Referências: [src/style.css](../src/style.css), [src/components/layout/Sidebar.tsx](../src/components/layout/Sidebar.tsx), [src/App.tsx](../src/App.tsx), [dist/index.html](../dist/index.html).

## 8. Benefícios empresariais

### Diretamente suportados pelo que existe no código

- Padroniza a entrada de solicitações por formulário e guarda briefing estruturado.
- Dá ao solicitante uma área para consultar suas próprias demandas.
- Apresenta status, filtros, prioridades, prazo e responsável em telas dedicadas.
- Oferece uma visão administrativa para organizar a fila e registrar atribuição/comentários/decisões.
- Reúne dados de demanda que podem alimentar visões e exportações no navegador.

Esses benefícios descrevem capacidades do software; não comprovam adesão, redução de prazo, produtividade, economia ou resultados na operação.

### Benefícios potenciais, dependentes de validação e adoção

- Mais visibilidade para supervisão e gestão, se os dados forem completos e atualizados.
- Menos retrabalho por briefings padronizados, se os campos forem adotados e suficientes.
- Melhor priorização e previsibilidade, se prazos, SLAs e transições forem definidos e respeitados.
- Maior rastreabilidade, se comentários e decisões forem usados sistematicamente.
- Indicadores de operação, se as métricas forem revisadas com responsáveis e comparadas com fontes confiáveis.

Não foram calculadas economias, produtividade, tempos médios nem satisfação; nenhuma métrica de resultado deve ser inventada para a apresentação.

## 9. Segurança, riscos e pendências

### Controles observados no código

- Hash de senha com scrypt.
- Sessões com token aleatório, armazenamento do hash, expiração e cookie HttpOnly/SameSite.
- Rate limit em rotas de cadastro, bootstrap, login e reset.
- Verificações de usuário/admin e mascaramento de e-mail em logs de auditoria.
- Testes automatizados para helpers de autenticação, sessão, autorização e redação de e-mail.

Isso não equivale a uma auditoria de segurança completa nem valida configuração de produção, HTTPS, políticas de banco ou segredos. Nenhuma credencial foi aberta ou incluída neste documento.

### Riscos/limitações funcionais a tratar antes de um piloto

1. **Papéis desalinhados:** tipos/regras visuais mencionam designer, diretor de arte e gerente criativo; autenticação backend descrita só confirma `requester`/`admin`.
2. **Ausência de testes E2E:** os testes não percorrem criação, edição, aprovação, atribuição e persistência de demandas.
3. **Notificações sem backend:** UI não prova alerta real ou persistente.
4. **Entrega e upload fora da plataforma:** não há rota/controle de upload comprovado; entrega é externa.
5. **Métricas no cliente:** validar fórmulas, definições e consistência antes de usar em decisão gerencial.
6. **Provedor do banco não confirmado:** Neon é uma hipótese da descrição fornecida, não um fato atestado pelo código acessível sem inspecionar configuração secreta.
7. **Ambiente estático de preview:** a tela de login tentou obter dados da API e recebeu HTML, mostrando que o preview do build não foi um teste da API.
8. **Scripts de pacote:** `start` usa `tsx`, que está em `devDependencies`; se usado em produção com instalação sem dependências de desenvolvimento, pode falhar. `clean` usa `rm -rf`, incompatível com o shell padrão do Windows. Há duplicação de `@types/express`; revisar também dependências de tipos.
9. **Build:** bundle principal acima do aviso de 500 kB; avaliar divisão de código após entender os fluxos mais usados. Configuração Vite usa `__dirname`, sinalizado pelo build como possível incompatibilidade futura com o carregador nativo.

### Verificações necessárias antes de apresentar como sistema operacional

- Demonstração com ambiente de staging e usuário de teste autorizado, sem dados reais.
- Teste de ponta a ponta da jornada solicitante e da jornada admin.
- Confirmação de implantação e versão do frontend/API.
- Confirmação do provedor PostgreSQL, backups, retenção e políticas de acesso por canal seguro.
- Confirmação de envio e recebimento do e-mail de reset em ambiente de teste.
- Revisão com a supervisão das etapas, papéis, métricas e regras de prazo.
- Definição do que ficará dentro e fora do piloto (especialmente arquivos, entrega e notificações).

## 10. Capturas recomendadas

**Arquivos de captura gerados nesta auditoria: nenhum.** A visualização local somente do build estático mostrou login com erro de resposta de API (`Unexpected token '<'...`), portanto não foi salva nem recomendada como imagem de apresentação. Não foram usadas contas reais ou dados pessoais.

Com um ambiente de demonstração validado e dados fictícios, capturar:

1. Login/identidade visual, sem credenciais preenchidas.
2. Dashboard do colaborador com 2–3 solicitações fictícias.
3. Formulário de nova demanda preenchido com brief fictício, antes do envio.
4. Detalhe da demanda com status, prazo, comentários fictícios e ações.
5. Kanban com solicitações fictícias distribuídas por etapas.
6. Portal de aprovações com um exemplo fictício e decisão disponível.
7. Calendário de prazos (identificar como calendário de demandas, não editorial até validação).
8. Dashboard/relatórios administrativos com indicação de que os números são demonstração.
9. Configurações/departamentos, sem nomes ou e-mails reais.

Salvar capturas aprovadas em `docs/apresentacao/capturas/` ou pasta equivalente, validar que não há dados pessoais e incluir nomes/descrições no pacote da apresentação. Capturas de telas protegidas dependem de credencial de demonstração autorizada.

## 11. Evolução sugerida (não existente confirmada)

Estas são possibilidades, não funcionalidades atuais nem compromissos de roadmap:

- Testes E2E de autenticação, criação, status, atribuição e aprovação.
- Definição e alinhamento formal de papéis/permissões entre frontend e backend.
- Notificações persistentes e preferências, caso priorizadas.
- Upload e fluxo de entrega/revisões com armazenamento e controle de acesso adequados.
- Histórico consultável de alterações em solicitações.
- Relatórios com métricas aprovadas pelo negócio, cálculo reproduzível e filtros.
- Calendário editorial de conteúdo, caso o processo inclua pauta e publicação (além de prazos de solicitações).
- Melhorias de performance do bundle e scripts multiplataforma/produção.
- Observabilidade de API e confirmação de deploy/backup/recuperação.

## 12. Referências de projeto

- [README.md](../README.md) — visão geral e stack declarada.
- [docs/ARCHITECTURE.md](./ARCHITECTURE.md) — arquitetura documentada.
- [docs/SETUP.md](./SETUP.md) — instalação e configuração documentadas (exemplos não devem ser usados como credenciais).
- [package.json](../package.json) — scripts e dependências.
- [vercel.json](../vercel.json) — configuração de build/rewrites.
- [tests/auth.test.ts](../tests/auth.test.ts) e [tests/auth-routes.test.ts](../tests/auth-routes.test.ts) — cobertura de autenticação observada.

