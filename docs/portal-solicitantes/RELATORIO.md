# Evolução do portal dos solicitantes

O portal ganhou uma Home institucional e nove áreas acessíveis pela navegação do solicitante. A interface usa o logotipo, o azul-marinho, os destaques em verde e laranja e a tipografia Inter e Plus Jakarta Sans do BV Creative Hub. A Home trata as operações do dia a dia. O Dashboard concentra os indicadores individuais.

## Auditoria

| Área | Estrutura encontrada |
| --- | --- |
| Aplicação | React, TypeScript, Vite e Tailwind. O aplicativo usa estado local do React para sessão, navegação, filas e modais. A área autenticada é montada em `src/App.tsx`. |
| Interface | Sidebar e cabeçalho compartilhados, temas claro e escuro, tokens em `src/style.css`, componentes Button, Badge, Modal e DateTimePicker, ícones Lucide e gráficos existentes em Recharts. |
| API e produção | Express via `server.ts`, roteador em `backend/routes.ts` e função Vercel em `api/index.ts`. Respostas da API usam `Cache-Control: no-store`. O service worker mantém apenas recursos públicos permitidos. |
| Sessão e permissões | Cookie de sessão HTTP-only, hash do token em PostgreSQL, verificação de conta ativa e papéis solicitante, designer, diretor de arte e admin. O escopo existente verifica proprietário, atribuições válidas e o administrador configurado. |
| Persistência | PostgreSQL com suporte ao transporte Neon já existente. Pedidos em `creative_requests`, histórico em `request_events`, anexos privados em `app_request_files` e avisos por conta em `app_notifications`. O briefing, os comentários, as versões e os pareceres usam o JSONB da solicitação. |
| Fluxo anterior | O solicitante já tinha Dashboard e listagem. A criação e o detalhe usavam modais. A equipe já podia movimentar pedidos e emitir parecer interno. O campo de versão existia, mas o encaminhamento ao solicitante ainda não vinculava um arquivo a uma versão. |

## Matriz funcional

| Módulo | Classificação | Evidência |
| --- | --- | --- |
| Início | Implementado e testado | Login chega à Home, com saudação real, atalhos, resumo, atividades, campanhas e comunicados consultados separadamente. |
| Meu Dashboard | Implementado e testado | Agregação de registros próprios, filtros de período, distribuição por etapa, mês e categoria e contagem de prazos válidos. |
| Nova Solicitação | Implementado e testado | Formulário compartilhado, validação, rascunho por usuário, aviso ao sair, anexos e abertura do detalhe após envio. Criação contextual por campanha verificada no navegador. |
| Minhas Solicitações | Implementado e testado | Busca, categoria, estado, período, ordenação e paginação. Detalhe com briefing, arquivos, comentários e etapas com evidência registrada. |
| Aprovações | Implementado e testado | Handoff com arquivo, orientação e versão. A API local registrou pedido de ajustes para a versão 1 e aprovação para a versão 2. Parecer desatualizado e repetição foram rejeitados. |
| Calendário de Campanhas | Implementado e testado | Vista mensal e lista, intervalo de várias datas, virada de ano, publicação, despublicação e criação de briefing contextualizado. |
| Notificações | Implementado e testado | Avisos por conta, contagem de não lidas, leitura persistida, paginação e navegação ao recurso. A aprovação também ficou disponível para a equipe pelo cabeçalho. |
| Central de Ajuda | Implementado e testado | Busca sem dependência de acentos, categorias, orientações em accordions e atalhos para as áreas relacionadas. Contato vem da configuração existente. |
| Meu Perfil | Implementado e testado | Dados da conta, foto pelo fluxo existente, tema persistido no banco e controle do push do dispositivo. A preferência de tema persistiu após recarregar. |

## Alterações técnicas

- Os caminhos do solicitante usam fragmentos `#portal/inicio`, `#portal/dashboard`, `#portal/nova`, `#portal/solicitacoes`, `#portal/aprovacoes`, `#portal/calendario`, `#portal/notificacoes`, `#portal/ajuda` e `#portal/perfil`. Detalhes têm identificador no fragmento. O roteamento por fragmento mantém a entrada existente na Vercel e os links de acesso e de notificações anteriores.
- `src/components/portal/` reúne Home, calendário, gestão administrativa de conteúdo, módulos de conta e ajuda, estilos e navegação. Os componentes existentes de sidebar, cabeçalho, Dashboard, formulário, listagem, detalhe e histórico foram reaproveitados.
- `backend/portalRoutes.ts` adiciona leitura de publicações e capas em `/api/portal/content`, preferências em `/api/portal/preferences` e gestão autenticada em `/api/admin/portal-content`. A gestão permite criar, editar, publicar, despublicar e arquivar campanhas e comunicados. Campanhas aceitam capa JPEG opcional.
- `backend/requestQueries.ts` adiciona `/api/requests/portal-summary` e `/api/requests/portal-approvals`, além dos filtros, da ordenação e da leitura paginada dos avisos.
- `backend/requestsRoutes.ts` e `backend/requestFilesRoutes.ts` reaproveitam as rotas de criação, mudança de status, parecer e arquivos. A versão encaminhada é vinculada a um anexo da equipe. Um parecer carrega a versão esperada e pode incluir referências do próprio solicitante. A consulta real revelou uma incompatibilidade preexistente na inserção de notificações de participantes. O identificador da demanda agora é tipado como UUID nessa consulta.
- A migração `database/migrations/20261215000000_requester_portal.sql` adiciona publicações, vincula avisos a elas e guarda o tema da conta. O banco e as tabelas de solicitações existentes continuam sendo a fonte dos dados. O projeto mantém as dependências já existentes.

## Segurança e escolhas de escopo

- O servidor verifica sessão, papel e vínculo com a solicitação. Testes locais confirmaram rejeição de acesso administrativo por solicitante e bloqueio de detalhes, arquivos e leitura de notificação de outra conta.
- O encaminhamento, a versão e o parecer usam a transação e o bloqueio da linha da solicitação. Testes cobriram reenvio da criação por chave de idempotência, parecer repetido, versão desatualizada e deduplicação na republicação de campanhas.
- A visibilidade editorial usa o papel de solicitante já existente. O esquema auditado não associa a conta a uma unidade institucional, então o portal apresenta dados de perfil comprovados e publica o conteúdo a todos os solicitantes. Rascunhos e publicações arquivadas ficam indisponíveis para os solicitantes.
- A prévia e a ampliação no navegador estão disponíveis para JPEG, PNG e WebP. PDFs e ZIPs são oferecidos para download autorizado. O upload de vídeos, notificações programadas por aproximação do prazo e segmentação por unidade ficaram fora desta implementação.
- O limite de 10 anexos é aplicado a cada grupo. As referências do solicitante e os arquivos de produção da equipe têm cotas próprias por demanda, para que o envio do briefing preserve espaço para as versões de aprovação.
- O histórico anterior continua disponível. Solicitações antigas em aprovação sem uma versão vinculada ainda podem ser atendidas pela equipe. Para iniciar o novo fluxo de parecer do solicitante, a equipe encaminha uma versão com um arquivo de produção.

## Como validar localmente

Defina `DATABASE_URL` para um banco PostgreSQL de teste e use a conta admin configurada por `ADMIN_EMAIL`. `SUPPORT_EMAIL` é opcional e habilita o contato da Central de Ajuda. Para executar a aplicação no PowerShell:

```powershell
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run dev
```

Abra `http://localhost:3000/?acesso` com um solicitante. Cadastre uma solicitação com anexo, confirme a abertura do detalhe e verifique o Dashboard. Em outra sessão, abra o pedido como admin, mova-o até Revisão Criativa, anexe um arquivo de produção e encaminhe-o para aprovação. Registre um pedido de alteração como solicitante, encaminhe uma segunda versão como admin e aprove a nova versão.

Em **Campanhas e comunicados**, crie um rascunho como admin e publique-o. Confirme a campanha no mês correspondente, o comunicado na Home e o aviso para uma conta solicitante. Marque o aviso como lido e recarregue. Na Central de Ajuda, pesquise “briefing”. No Perfil, altere o tema e recarregue.

Para uma base que já usa as migrações anteriores, o arquivo incremental pode ser aplicado isoladamente com `psql -v ON_ERROR_STOP=1 -f database/migrations/20261215000000_requester_portal.sql` no banco autorizado. Verifique as colunas `app_users.portal_theme` e `app_notifications.portal_content_id` e a tabela `app_portal_content`.

## Antes de publicar

A migração, os fluxos e as capturas foram executados em uma base local descartável com PostgreSQL em PGlite e Chrome, sem dados de produção. Na Vercel, a função leva a migração versionada e a aplica uma vez, sob o bloqueio do inicializador do banco. Após publicar, verifique `/api/auth/status`. A entrega de push em um dispositivo real requer validação separada.

## Resultados da validação

- `npm.cmd run check` passou na verificação de tipos e nos 53 testes automatizados. A suíte ganhou cinco testes de rotas, autorização, datas, validação editorial e regras de aprovação.
- `npm.cmd run build` concluiu o build de produção. Em gzip, o JavaScript principal passou de cerca de 103,5 KB para 101,3 KB. O CSS passou de cerca de 20,0 KB para 21,1 KB. As novas áreas são carregadas sob demanda.
- A integração HTTP local verificou criação idempotente, vínculo de campanha, escopo por conta, mudança de etapa, comentários, arquivos autorizados, pareceres vinculados a duas versões, notificação de publicação, leitura persistida e indicadores reais. A migração foi aplicada e reaplicada na base de teste.
- O Chrome verificou login e logout, navegação nas nove páginas, busca de ajuda, criação contextual com upload, abertura automática do detalhe, preferência persistida e publicação administrativa. As nove páginas passaram pela medição de largura em 1920 × 1080, 1440 × 900, 1366 × 768, 1024 × 768, 768 × 1024, 390 × 844 e 360 × 800, sem overflow horizontal involuntário nessas verificações. O teste móvel também verificou o fechamento do menu com Escape e o retorno do foco.
- O fluxo de parecer foi executado no navegador com duas versões, prévia de imagem, vínculo de um anexo de referência aos ajustes e aprovação da versão seguinte.
- A varredura automatizada do axe-core nas nove páginas, em 1440 × 900 e 390 × 844, terminou sem violações nas regras WCAG 2.x A e AA executadas. A conferência manual incluiu o foco e o fechamento do menu móvel com Escape.
- A API local também validou envio, restrição em rascunho, leitura autenticada, remoção da capa de campanha e resposta sem cache.
- As capturas das nove áreas estão em [evidencias](./evidencias), com prefixos `desktop-` e `mobile-`. Há também capturas do menu móvel, da vista mensal no celular e do formulário de parecer.
