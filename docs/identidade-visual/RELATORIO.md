# BV Creative Hub · Identidade visual

Revisão local de 18/12/2026. Evidências coletadas antes da publicação. As capturas mostram o build de produção executado localmente no Chrome com dados fictícios.

## Matriz de entrega

| Área | Resultado | Evidência |
|---|---|---|
| Favicon | Arquivos verificados | [SVG](../../public/brand/icons/favicon.svg), ICO com 16, 32 e 48 px e três PNGs. A cópia na raiz é idêntica. |
| Ícone PWA | Validado localmente | [Manifesto](../../public/manifest.webmanifest) com PNGs de 192, 512 e 1024 px e versão monocromática. Nome, escopo, início e modo standalone preservados. |
| Ícone Android | Validação parcial | [Maskable 512](../../public/brand/icons/maskable-512x512.png) e 192 px. O símbolo ocupa raio inferior a 38% do lado em ambos. Sem instalação nativa. |
| Ícone iOS | Validação parcial | [Apple Touch Icon](../../public/brand/icons/apple-touch-icon.png) de 180 × 180 e vínculo HTML verificados. Sem instalação no iOS. |
| Splash Screen | Verificada | [Captura](evidencias/390-splash.png). Fundo azul e assinatura branca centralizada no HTML inicial. Entrada em 540 ms, escala de 96% a 100% e opacidade de 0 a 100%. |
| Loading | Verificado | Saída em 220 ms ao concluir a inicialização, sem temporizador de espera. A preferência por movimento reduzido desliga as animações. Abertura exercitada com essa preferência em 360 px. |
| Login | Simulação local | [Celular](evidencias/360-login.png), [notebook](evidencias/1366-login.png), [cadastro](evidencias/430-cadastro.png) e [recuperação](evidencias/360-recuperacao.png). Entrada nas oito larguras e saída nas três maiores com API simulada. |
| Dashboard | Verificado | [Escuro](evidencias/1920-dashboard.png) e [claro](evidencias/1920-tema.png). A assinatura da lateral permanece branca sobre o painel azul. |
| Sidebar | Verificada | [Expandida](evidencias/768-dashboard.png) e [menu móvel](evidencias/390-menu.png). O projeto usa um menu móvel em vez de uma segunda lateral compacta no desktop. |
| Mobile | Verificado no Chrome | [Boas-vindas](evidencias/390-inicio.png), [equipe](evidencias/390-equipe.png), [solicitante](evidencias/390-portal.png) e [cabeçalho compacto](evidencias/320-tema.png). |
| Desktop | Verificado no Chrome | [Landing clara](evidencias/1366-claro.png), [escura](evidencias/1366-inicio.png), [impressão emulada](evidencias/1366-impressao.png) e [404](evidencias/1366-404.png). |
| Metadados | Verificados localmente | [Imagem OG e Twitter](../../public/brand/social/og-image.png) de 1200 × 630. Caminhos verificados no HTML da entrada, páginas legais e 404. |
| Cache | Migração simulada no Chrome | Worker anterior v4 substituído pelo v5 com 14 recursos de marca em pré-cache. Cookie, localStorage, banco IndexedDB e cache independente de teste sobreviveram. Página inicial abriu offline. |
| Marca antiga | Removida da aplicação | Busca de nomes antigos no repositório e varredura de 39 arquivos textuais do build sem ocorrências antes deste inventário. Os 21 arquivos em public/brand responderam HTTP 200. |
| Build | Aprovado | npm run build, node --check public/sw.js e git diff --check. |
| Testes | Aprovados | npm run check executou o lint do projeto (tsc --noEmit) e 83 testes. Todos passaram, incluindo quatro novos testes da marca. |

## Resoluções

As medidas são do viewport em pixels CSS. As capturas em densidade 2× têm o dobro de pixels em cada eixo. O documento não excedeu a largura do viewport nos cenários medidos. O rodapé da landing carrega o monograma ao entrar na área visível, verificado por rolagem.

- [320 × 568 · 1×](evidencias/320-dashboard.png)
- [360 × 800 · 1×](evidencias/360-dashboard.png)
- [390 × 844 · 2×](evidencias/390-dashboard.png)
- [430 × 932 · 1×](evidencias/430-dashboard.png)
- [768 × 1024 · 2×](evidencias/768-dashboard.png)
- [1366 × 768 · 1×](evidencias/1366-dashboard.png)
- [1920 × 1080 · 1×](evidencias/1920-dashboard.png)
- [2560 × 1440 · 1×](evidencias/2560-dashboard.png)

## Origem e aplicação

As referências fornecidas têm dois azuis distintos. A assinatura positiva usa **#053182**. A negativa usa **#FFFFFF** sobre **#082E72**, também usado na abertura e no manifesto. As cores funcionais da interface foram mantidas fora das aplicações institucionais.

O recorte de cada variante preserva sua própria geometria, inclusive a caneta. O símbolo vem das duas letras superiores. Os PNGs transparentes são a referência na interface. Os SVGs têm caminhos extraídos dos contornos dos pixels, sem fontes ou imagens incorporadas. São aproximações vetoriais porque não havia um original vetorial correspondente no projeto.

[BrandLogo](../../src/components/BrandLogo.tsx) controla cor, tema, forma, tamanho, texto alternativo e carregamento. [brandUrl](../../src/constants/brand.ts) centraliza URLs versionadas. HTML estático, manifesto e worker funcionam independentemente do React. A biblioteca usa as novas referências nos itens padrão. Nenhuma migração foi executada nos dados dos usuários.

## Alcance e limitações

- A simulação de sessão sem login devolveu o HTTP 401 esperado. Não foram observadas exceções de página ou erros inesperados de console nos cenários finais de interface. A captura da abertura usou uma resposta de sessão retardada apenas no teste.
- Não houve autenticação real, envio de e-mail, entrega de push, instalação em aparelho físico ou verificação de prévias em redes sociais. O sistema operacional pode demorar para atualizar atalhos já instalados. O teste offline cobriu a página pública inicial.
- As superfícies de autenticação compartilham a mesma assinatura. Não foram percorridos fluxos que exigem tokens reais. Não foram criadas páginas 403, 500 ou de manutenção. O remetente textual de e-mail e conteúdos de terceiros foram preservados.
- Capturas históricas de auditorias anteriores em docs/portal-solicitantes permanecem como registro. A demonstração pública do README foi atualizada. A validação descrita neste relatório é local.

## Inventário

### Criados

Também foram criados este relatório e [25 capturas](evidencias/).

- `public/brand/icons/apple-touch-icon.png`
- `public/brand/icons/favicon-16x16.png`
- `public/brand/icons/favicon-32x32.png`
- `public/brand/icons/favicon-48x48.png`
- `public/brand/icons/favicon.ico`
- `public/brand/icons/favicon.svg`
- `public/brand/icons/icon-1024x1024.png`
- `public/brand/icons/icon-192x192.png`
- `public/brand/icons/icon-512x512.png`
- `public/brand/icons/maskable-192x192.png`
- `public/brand/icons/maskable-512x512.png`
- `public/brand/icons/monochrome-192x192.png`
- `public/brand/logos/bv-creative-hub-blue.png`
- `public/brand/logos/bv-creative-hub-blue.svg`
- `public/brand/logos/bv-creative-hub-white.png`
- `public/brand/logos/bv-creative-hub-white.svg`
- `public/brand/social/og-image.png`
- `public/brand/symbols/bv-symbol-blue.png`
- `public/brand/symbols/bv-symbol-blue.svg`
- `public/brand/symbols/bv-symbol-white.png`
- `public/brand/symbols/bv-symbol-white.svg`
- `public/favicon.ico`
- `src/components/BrandLogo.tsx`
- `src/constants/brand.ts`
- `tests/brand.test.ts`

### Modificados

- `index.html`
- `public/404.html`
- `public/assets/dashboard-demonstracao.webp`
- `public/manifest.webmanifest`
- `public/politica-de-privacidade.html`
- `public/sw.js`
- `public/termos-de-servico.html`
- `src/App.tsx`
- `src/components/LandingPage.tsx`
- `src/components/MobileWelcomeScreen.tsx`
- `src/components/auth/AuthView.tsx`
- `src/components/biblioteca/BibliotecaView.tsx`
- `src/components/dashboard/DashboardView.tsx`
- `src/components/landing.css`
- `src/components/layout/Header.tsx`
- `src/components/layout/Sidebar.tsx`
- `src/components/mobile-welcome.css`
- `src/components/portal/PortalHomeSections.tsx`
- `src/components/relatorios/ExecutiveSummary.tsx`
- `src/services/catalogService.ts`
- `src/services/seedData.ts`
- `src/services/storageService.ts`
- `src/style.css`
- `vercel.json`

### Removidos de public/assets

- `bv-app-192.png`
- `bv-app-512.png`
- `bv-mark-hd.png`
- `bv-mark-navy.png`
- `bv-mark-navy-transparent.png`
- `bv-mark.png`
- `bv-icon.png`
- `dark-mode-dashboard.png`
- `light-mode-dashboard.png`
- `aistudio/Logo_plano_BV_PNG_f061e8a5.png`
- `aistudio/Logo_plano_BV_PNG_f061e8a5-preview.webp`
