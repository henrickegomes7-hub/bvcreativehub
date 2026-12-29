# Prompt Mestre para o Claude — Apresentação Executiva BV Creative Hub

Copie o conteúdo a seguir para o Claude junto com as capturas reais aprovadas. O prompt separa fatos confirmados, limites de validação e sugestões para evitar que a apresentação prometa capacidades ainda não comprovadas.

---

## PROMPT PARA COPIAR

# Apresentação executiva — BV Creative Hub

## Seu papel e objetivo

Atue como especialista em apresentações executivas, storytelling de negócios, produtos digitais e comunicação visual corporativa. Crie uma apresentação editável em PowerPoint, em proporção 16:9, com aproximadamente 14 a 18 slides, destinada ao dono da empresa, à supervisora e a dois profissionais de cargos estratégicos do Grupo BV.

O objetivo é apresentar o BV Creative Hub como uma solução real construída para organizar demandas criativas e propor que a empresa avalie um projeto-piloto controlado. A apresentação deve explicar o problema operacional antes da solução, mostrar apenas funcionalidades sustentadas pelas informações abaixo e terminar com uma proposta objetiva de validação do piloto.

Entregue:

1. Arquivo PowerPoint editável (`.pptx`).
2. Versão em PDF.
3. Resumo executivo curto da proposta, adequado para compartilhamento interno.
4. Notas do apresentador para cada slide.
5. Lista de pendências e afirmações que dependem de validação.

Não crie uma narrativa de implantação já concluída. A proposta é conquistar a oportunidade de testar o sistema; não afirmar que já está implantado ou que gerou resultados.

## Contexto institucional e do produto

O BV Creative Hub é uma aplicação web voltada à gestão de solicitações de trabalho criativo, com foco em padronizar o briefing e acompanhar demandas ao longo de etapas de produção, revisão e aprovação. O produto combina interface para solicitantes e uma visão administrativa para organizar solicitações.

Problemas que o sistema **busca endereçar** (não afirmar como fatos observados sem validação com a empresa):

- Solicitações que podem chegar por canais diferentes ou com briefing incompleto.
- Falta de visibilidade compartilhada sobre responsável, prioridade, prazo e etapa.
- Dificuldade de acompanhar comentários e decisões de aprovação.
- Necessidade de uma visão mais estruturada da fila de trabalho criativo.

Apresente essas dores como hipóteses para discutir com o público, não como diagnóstico confirmado do Grupo BV. Não alegue que a empresa sofre com cada problema sem confirmação de seus representantes.

## Público e perfis observados

- **Solicitante/colaborador (`requester`):** pode registrar demandas e acompanhar as próprias solicitações; operações de edição, exclusão e comentário são condicionadas à propriedade da demanda nas regras da API.
- **Admin/administrador (`admin`):** pode consultar demandas de todos, alterar status, atribuir responsáveis, registrar decisões de aprovação, consultar usuários e criar departamentos. O acesso de admin também depende do e-mail administrativo configurado.
- **Papéis a confirmar:** a interface e os tipos do frontend mencionam designer, diretor de arte e gerente criativo, mas o modelo de autenticação verificado descreve `requester` e `admin`, e o cliente mapeia usuários não-admin para `requester`. Não os apresente como perfis ativos sem confirmação.

## Funcionalidades e grau de confirmação

Use estas categorias com rigor:

- **Implementado e funcional:** reservado a comportamentos delimitados cobertos por teste/execução. Testes disponíveis cobrem principalmente helpers e autenticação, não toda a plataforma.
- **Implementado parcialmente:** há código, mas a capacidade é limitada ou falta integração/validação.
- **Existente, mas não validado:** interface/endpoint existe, mas o fluxo integrado/deploy não foi provado.
- **Não implementado:** não há implementação operacional confirmada.
- **Futuro/sugestão:** ideia de evolução; não apresentar como recurso disponível.

### Módulos identificados

1. **Autenticação e sessão:** login, cadastro, bootstrap inicial admin, logout e redefinição de senha por código. Backend usa scrypt, sessão com token armazenado como hash, cookie HttpOnly/SameSite com expiração e rate limit. Helpers de autenticação têm testes; implantação/autenticação ponta a ponta não foi validada.
2. **Dashboard do colaborador:** apresenta solicitações próprias e entrada para criar demanda. Existência no frontend; depende da API e dos dados reais.
3. **Dashboard administrativo:** cartões/gráficos calculados na interface a partir das solicitações carregadas. Não foi validada a exatidão das métricas.
4. **Solicitações:** formulário de briefing; consulta, busca/filtros, detalhes; API possui operações de listagem/criação/edição/exclusão. Solicitação recebe código sequencial e status inicial de backlog no código. Fluxo com banco não foi testado ponta a ponta.
5. **Kanban Criativo:** cards por etapa, filtros por departamento/prioridade e controles para mudar status. Chamadas à API existem; enforcement e fluxo integrado ainda precisam de validação.
6. **Portal de Aprovações:** fila de itens de revisão, checklist/feedback e ações para aprovar, aprovar com observações ou solicitar alterações. O backend persiste decisões; interface indica que a entrega da arte acontece fora do sistema. Não dizer que a arte é enviada ou armazenada no Hub.
7. **Calendário:** apresenta prazos de solicitações em visão mensal. Chamá-lo de calendário de prazos de demandas; não o vender como calendário editorial completo sem confirmar pauta/publicação.
8. **Relatórios:** métricas derivadas no cliente, exportação CSV e impressão via navegador. Parcial; definições e precisão dos indicadores precisam ser acordadas e testadas.
9. **Configurações/departamentos:** interface administrativa e criação/listagem de departamentos. Não foi confirmada gestão completa de usuários, edição de papéis ou configurações de infraestrutura.
10. **Notificações:** existe um popover com contador/estado visual local, mas não foi encontrada API ou persistência de notificações. Não apresentar notificações automáticas como recurso ativo.
11. **Biblioteca e templates:** componentes existem no código, mas não são alcançáveis pela navegação principal atual e não há fluxo de download integrado confirmado.
12. **Upload/entrega de arquivos e histórico de atividades de demanda:** não foram encontrados como fluxos operacionais confirmados. A entrega da arte é externa; logs de autenticação não equivalem a uma timeline para o usuário.

## Fluxos reais e automações

### Fluxo de demanda (visão do produto)

1. Solicitante registra briefing e dados da solicitação.
2. API valida o briefing/departamento, gera código e cria demanda em backlog.
3. Solicitante acompanha a demanda; admin pode atribuir responsável e mudar status.
4. A equipe trabalha e registra comentários/alterações conforme o fluxo adotado.
5. Na etapa de aprovação, uma pessoa registra uma decisão. A solicitação de alterações retorna o status a `in_progress`; decisões de aprovação são persistidas pela API.
6. A entrega de arte ocorre fora do sistema segundo o texto da interface.

A sequência visual da interface é aproximadamente: **Triagem/Backlog → Em Produção → Revisão Criativa/QA → Aprovação do Solicitante → Concluído e Aprovado**. Apresente como fluxo proposto na interface e ressalve que as transições e permissões completas precisam de validação no piloto.

### O que é automático e o que depende de pessoa

- Criar demanda, atribuir responsável, mudar status no Kanban, comentar e aprovar dependem de ação humana.
- Após uma decisão humana de aprovação, o backend atualiza o status correspondente. Não é aprovação automática.
- Código sequencial é gerado pelo backend durante a criação da demanda.
- Indicadores de SLA (atrasado, crítico em até 12 h, atenção em até 36 h, normal/entregue) são calculados no frontend; não disparam rotina nem mudam status.
- A interface atualiza dados periodicamente (intervalo de 30 s) por chamadas à API; isso é atualização de tela, não job de servidor.
- O envio do e-mail de redefinição ocorre depois de uma solicitação humana de recuperação e usa Gmail API/OAuth. Configuração/entrega de e-mail não foi testada.
- Sessões expiradas são limpas quando nova sessão é criada; não foi identificado cron/job/worker.
- Não afirmar existência de notificações automáticas de demandas, alertas de prazo, automação de entrega ou processos agendados.

## Arquitetura verificada e limites

Descreva em linguagem simples e, se útil, use este diagrama:

```text
Pessoa usuária
  → interface web React/TypeScript (build Vite)
  → chamadas same-origin para /api
  → Express/Node.js
  → PostgreSQL via driver pg e DATABASE_URL

Recuperação de senha
  → endpoint backend
  → Google OAuth / Gmail API
```

Tecnologias e responsabilidades identificadas:

- Frontend: React 19, TypeScript, Vite 8 e Tailwind CSS 4.
- Backend/API: Node.js, Express 4 e TypeScript, com rotas de autenticação, usuários, departamentos e solicitações.
- Dados: PostgreSQL via `pg`. Tabelas do backend incluem usuários, sessões, redefinições de senha, departamentos e solicitações; detalhes, comentários, versões e aprovações da solicitação são armazenados em JSONB no backend standalone.
- Segurança de autenticação: scrypt para senha; sessão com token aleatório e hash no banco; cookie HttpOnly/SameSite; rate limit nas rotas sensíveis.
- E-mail: Gmail API via OAuth para recuperação de senha, sujeito à configuração de ambiente.
- Deploy: o repositório tem `vercel.json` com build do frontend em `dist/` e rewrite de `/api/*` para `api/index.ts`. Isso é configuração presente, não prova de deploy bem-sucedido ou do estado publicado.
- GitHub: o contexto do projeto identifica um repositório privado que armazena o código e histórico. A ligação automática com Vercel e os pipelines não foram confirmados.
- **Neon:** a aplicação usa PostgreSQL por `DATABASE_URL`, mas o provedor/host não foi verificado no código sem consultar configuração privada. Não afirmar Neon como fato confirmado; usar “PostgreSQL; provedor a confirmar”.
- **Supabase:** existem dependência/schema/migrations Supabase mais amplos no repositório; o backend inspecionado utiliza `pg`. Não afirmar Supabase como banco de produção ativo.
- Nenhum arquivo `.env`, credencial, token, dado de usuário ou segredo foi lido ou deve ser incluído na apresentação.

## Identidade visual

- Logo BV localizado em `public/assets/aistudio/Logo_plano_BV_PNG_f061e8a5.png`.
- Cores encontradas no CSS: azul `#083181`, laranja `#c56a2d`, verde `#a0b900`, amarelo pálido `#e8dda5`, fundo claro `#F5F6F7` e fundo escuro `#070D1E`.
- Tipografia declarada: Inter e Plus Jakarta Sans com fallback de sistema; o HTML do build também referencia JetBrains Mono e Google Fonts.
- Interface tem navegação lateral, cards, indicadores, status coloridos e tema claro/escuro.
- Trate cores e fontes como identidade observada na aplicação, não como manual oficial de marca confirmado. Não invente elementos gráficos ou logos.

## Benefícios a comunicar

### Capacidades atuais do código

- Estruturar a entrada de briefings.
- Dar ao solicitante um local para acompanhar as próprias solicitações.
- Tornar status, prioridade, prazo e responsável visíveis nas telas disponíveis.
- Oferecer à administração uma visão de fila e ações de organização.
- Reunir informações que podem apoiar relatórios no navegador.

### Resultados potenciais (dependem de piloto e adoção)

- Maior visibilidade do trabalho.
- Menos retrabalho por briefing mais padronizado.
- Melhor organização de prioridades e prazos.
- Mais clareza na comunicação de decisões.
- Indicadores operacionais mais acessíveis, após definição e validação.

Apresente os benefícios potenciais como hipóteses a medir, não resultados existentes. **Não invente percentuais, economia, produtividade, redução de prazo, quantidade de usuários ou retorno financeiro.**

## Projeto-piloto: proposta a validar

Proponha um piloto curto e controlado como recomendação, não como plano já aprovado:

1. Escolher uma área/departamento e um pequeno grupo de participantes com aprovação dos responsáveis.
2. Definir etapas, papéis, campos mínimos, prazos e o que fica fora do sistema.
3. Usar ambiente de teste e dados fictícios; não importar dados pessoais/clientes sem autorização e controles adequados.
4. Testar jornadas do solicitante e admin, incluindo solicitação, atribuição, comentário, aprovação e alteração de status.
5. Medir indicadores acordados antes do piloto (por exemplo: completude do briefing, tempo entre etapas, volume por status), sem definir valores ou prometer melhora antecipadamente.
6. Recolher feedback de colaboradores e responsáveis; revisar permissões, operação e integração.
7. Encerrar com decisão de expandir, corrigir ou interromper, conforme resultados observados.

## Estado de validação e limites da auditoria

- `npm run check` passou: TypeScript e 16 testes; testes são focados em autenticação/validações, não no fluxo E2E de solicitações.
- `npm run build` passou, com aviso de bundle acima de 500 kB e aviso Vite relativo a `__dirname`.
- O preview local estático da tela de login recebeu HTML onde esperava JSON da API. Como esse preview não inicia a API, isso não permite concluir que a produção falhe ou funcione.
- Não foram realizadas migrations, consultas a banco, login com conta real, envio de e-mail real nem validação do deploy.
- Capturas autenticadas não estão disponíveis. O único preview observado foi a tela de login local com erro de API e não deve ser usado como demonstração positiva.

## Capturas e materiais

Nenhum arquivo de captura foi salvo durante a auditoria. Solicite ou produza capturas somente em um ambiente de demonstração autorizado, usando dados fictícios. Não reutilize imagens com e-mail, nomes, solicitações ou conteúdo real.

Capturas recomendadas para anexar:

1. Dashboard do colaborador.
2. Formulário de nova demanda (dados fictícios).
3. Detalhe e acompanhamento de uma demanda.
4. Kanban com cards de demonstração.
5. Portal de aprovações com decisão fictícia.
6. Calendário mensal de prazos.
7. Dashboard/relatório admin com aviso “dados demonstrativos”.
8. Configurações/departamentos sem dados pessoais.

Se uma imagem não puder ser fornecida, use um placeholder identificado como **“captura real pendente — requer ambiente de demonstração e acesso autorizado”**. Não desenhe uma tela fictícia como se fosse uma captura do produto.

## Pendências a explicitar no slide final

- Confirmar papéis reais e seus níveis de acesso.
- Validar API e persistência em ambiente de staging.
- Confirmar provedor e operação do PostgreSQL (Neon ou outro) por canal autorizado, sem expor credenciais.
- Confirmar deploy/domínio e integração com GitHub/Vercel.
- Validar e-mail de recuperação e configuração Gmail.
- Definir se notificações, arquivos/entregas e histórico serão necessários no piloto.
- Validar os indicadores, etapas e prazos com supervisão/gestão.

## Direção narrativa e design

Crie uma narrativa com começo, meio e decisão:

1. Contexto: o trabalho criativo precisa de pedidos claros e andamento visível.
2. Hipótese de dor: canais dispersos e falta de visibilidade podem gerar retrabalho — perguntar/validar, não acusar a empresa.
3. Proposta: centralizar briefing e acompanhar cada demanda em um fluxo.
4. Demonstração: mostrar telas reais anexadas, explicar o que cada pessoa faz.
5. Limites: deixar claro o que está implementado, o que depende de validação e o que fica fora do produto.
6. Valor: separar capacidades presentes de benefícios que o piloto pode medir.
7. Convite: propor uma avaliação-piloto de escopo pequeno, com critérios e responsáveis definidos.

Use linguagem executiva, natural, clara e acessível; minimize jargão. Visualmente, use composição corporativa profissional, legível e consistente com a paleta observada. Não invente identidade institucional oficial. Use pouco texto por slide, diagramas simples, capturas reais e chamadas visuais. Inclua notas do apresentador com contexto, transições e ressalvas.

### Sugestão de roteiro (16 slides; adapte sem ultrapassar 18)

1. Capa: BV Creative Hub — proposta de avaliação-piloto.
2. Por que conversar sobre o fluxo de demandas criativas? (hipótese a confirmar).
3. O que a solução busca organizar.
4. Quem usa: solicitante e admin (perfis adicionais a validar).
5. Jornada da solicitação: briefing → fila → produção → revisão → aprovação.
6. Tela do colaborador / dashboard (captura real ou placeholder).
7. Como nasce uma demanda (formulário/captura).
8. Acompanhamento e detalhes de demanda.
9. Kanban e organização por etapas.
10. Aprovação: decisão humana, feedback e limite da entrega externa.
11. Prazos, calendário de demandas e sinais de SLA (cálculos locais; sem automação de status).
12. Visão administrativa e relatórios (métricas demonstrativas; validar fórmulas).
13. Como a arquitetura conecta interface, API e PostgreSQL (provedor a confirmar).
14. Benefícios: atuais vs. potenciais, sem métricas inventadas.
15. O que precisamos validar / riscos e limites.
16. Proposta de piloto, critérios de sucesso a definir e decisão solicitada.

Se escolher 14 ou 18 slides, preserve a distinção entre fatos, hipóteses, validações e sugestões futuras. Reserve notas do apresentador para detalhes técnicos que não devam sobrecarregar os slides.

## Checklist de qualidade antes de entregar

- Cada afirmação de funcionalidade corresponde ao inventário acima ou a uma validação nova explicitamente citada.
- Cada tela mostrada é captura real e sem dados sensíveis; placeholders são rotulados.
- Não chamar o calendário de editorial completo sem validação.
- Não afirmar que notificações, upload, entrega de arte ou histórico de atividades funcionam.
- Não afirmar que Neon, deploy Vercel ou integração contínua estão confirmados sem evidência adicional.
- Não confundir migrations Supabase com backend PostgreSQL ativo.
- Não inventar estatísticas, clientes, adoção, resultados, cronograma aprovado ou ROI.
- Diferenciar claramente: **implementado**, **parcial**, **não validado**, **fora do escopo atual** e **sugestão futura**.
- O PowerPoint é editável, o PDF corresponde à versão final e cada slide tem notas do apresentador.
- O resumo executivo não omite limitações importantes nem transforma a proposta de piloto em implantação aprovada.

---
