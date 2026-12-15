import { ArrowDownRight, ArrowUpRight, Check, ClipboardList, Layers, MessageSquare, Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MobileWelcomeScreen } from './MobileWelcomeScreen';
import './landing.css';

const steps = [
  {
    id: 'peca-uma-arte', layout: 'brief', icon: ClipboardList, title: 'Peça uma arte',
    description: 'Comece pelo formato da peça. No briefing, explique o objetivo, para quem ela será feita e onde será usada.',
    example: 'Exemplo de briefing',
    details: [['Formato', 'Post para Instagram'], ['Objetivo', 'Divulgar a abertura das inscrições'], ['Público', 'Colaboradores do Grupo BV']],
  },
  {
    id: 'acompanhe-a-criacao', layout: 'production', icon: Layers, title: 'Acompanhe a criação',
    description: 'Abra a demanda para consultar a pessoa responsável, a etapa atual e a previsão de entrega enquanto a peça é produzida.',
    example: 'Exemplo de acompanhamento',
    details: [['Demanda', 'Post de abertura das inscrições'], ['Responsável', 'Equipe de criação'], ['Etapa atual', 'Em produção'], ['Prazo', 'Sexta-feira']],
  },
  {
    id: 'revise-a-entrega', layout: 'review', icon: MessageSquare, title: 'Revise a entrega',
    description: 'Confira a peça, registre os ajustes necessários e consulte os comentários e pareceres anteriores antes de aprovar a entrega.',
    example: 'Exemplo de revisão',
    details: [['Comentário', 'Podemos destacar a data de encerramento?'], ['Ajuste', 'Data em destaque na arte'], ['Parecer', 'Arte aprovada']],
  },
];

function finishReveals(guide: HTMLElement | null) {
  guide?.querySelectorAll('.bv-reveal').forEach((element) => element.classList.remove('bv-reveal'));
}

export function LandingPage({ theme, onToggleTheme }: { theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const light = theme === 'light';
  const landingRef = useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 700px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 700px)');
    const update = () => setMobile(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const guide = landingRef.current;
    if (!guide || typeof IntersectionObserver === 'undefined') return;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const threshold = 0.12;
    const revealObserver = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < threshold) continue;
        if (!preference.matches) {
          target.classList.add('bv-reveal');
        }
        revealObserver.unobserve(target);
      }
    }, { threshold });

    // Copy and artwork can enter the viewport at different times on stacked layouts.
    guide.querySelectorAll('.bv-intro, .bv-portrait, .bv-stage-copy, .bv-stage-visual, .bv-closing-copy, .bv-closing-art')
      .forEach((element) => revealObserver.observe(element));

    const visible = new Set<HTMLElement>();
    let frame = 0;
    function updateScroll() {
      frame = 0;
      if (preference.matches) return;

      const viewport = window.innerHeight;
      const positions = [...visible].map((section) => {
        const { top, height } = section.getBoundingClientRect();
        const progress = Math.max(0, Math.min(1, (viewport - top) / (viewport + height)));
        return { section, progress };
      });
      for (const { section, progress } of positions) {
        section.style.setProperty('--bv-scroll-progress', String(progress));
        section.style.setProperty('--bv-scroll-offset', String(2 * progress - 1));
      }
    }
    function scheduleScroll() {
      if (!frame && visible.size) frame = window.requestAnimationFrame(updateScroll);
    }
    const sectionObserver = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const section = target as HTMLElement;
        section.classList.toggle('bv-in-view', isIntersecting);
        if (isIntersecting) visible.add(section);
        else visible.delete(section);
      }
      scheduleScroll();
    });
    guide.querySelectorAll('.bv-hero, .bv-stage, .bv-closing')
      .forEach((element) => sectionObserver.observe(element));
    guide.dataset.motionReady = 'true';

    function handlePreferenceChange(event: MediaQueryListEvent) {
      if (event.matches) finishReveals(guide);
      else scheduleScroll();
    }

    preference.addEventListener('change', handlePreferenceChange);
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', scheduleScroll);
    return () => {
      revealObserver.disconnect();
      sectionObserver.disconnect();
      window.cancelAnimationFrame(frame);
      preference.removeEventListener('change', handlePreferenceChange);
      window.removeEventListener('scroll', scheduleScroll);
      window.removeEventListener('resize', scheduleScroll);
    };
  }, [mobile]);

  if (mobile) return <MobileWelcomeScreen theme={theme} onToggleTheme={onToggleTheme} steps={steps} />;
  return <div ref={landingRef} className="bv-landing" data-theme={theme}>
    <div className="bv-sheet">
      <div className="bv-opening" id="inicio">
      <header className="bv-nav">
        <a href="#inicio" className="bv-brand"><picture>
          <source media="(max-width: 700px)" srcSet="/assets/bv-mark-hd.png" />
          <img src={light ? '/assets/bv-mark-navy-transparent.png' : '/assets/bv-mark-hd.png'} alt="BV" />
        </picture>Creative Hub</a>
        <nav aria-label="Navegação principal">
          <a className="bv-nav-guide" href="#como-funciona">Como funciona</a>
          <button type="button" onClick={onToggleTheme} aria-label={light ? 'Ativar modo escuro' : 'Ativar modo claro'}>{light ? <Moon size={19}/> : <Sun size={19}/>}</button>
          <a className="bv-enter" href="?acesso=1">Entrar <ArrowUpRight size={16}/></a>
          <a className="bv-register" href="?acesso=cadastro">Cadastre-se</a>
        </nav>
      </header>
        <section className="bv-hero">
          <div className="bv-intro">
            <h1>Do briefing<br/>à <em>arte aprovada.</em></h1>
            <p>O espaço criativo do Grupo BV para transformar pedidos em peças, acompanhar a produção e revisar cada entrega.</p>
            <a className="bv-cta" href="?acesso=1">Acessar o Hub <ArrowUpRight size={20}/></a>
          </div>
          <div className="bv-portrait">
            <img src="/assets/bv-estudio.png" fetchPriority="high" alt="" />
            <a className="bv-disc" href="#como-funciona">Como<br/>funciona <ArrowDownRight size={27}/></a>
          </div>
          <div className="bv-mobile-actions">
            <a className="bv-mobile-signup" href="?acesso=cadastro">Cadastre-se <ArrowUpRight size={18} aria-hidden="true" /></a>
            <a className="bv-mobile-login" href="?acesso=1">Entrar</a>
            <a className="bv-mobile-guide" href="#como-funciona">Como funciona <ArrowDownRight size={16} aria-hidden="true" /></a>
          </div>
        </section>
      </div>
      <main id="como-funciona" aria-label="Como funciona">
        {steps.map(({ id, layout, icon: Icon, title, description, example, details }, index) => (
          <section key={id} id={id} className={`bv-stage bv-stage--${layout}`} aria-labelledby={`${id}-titulo`}>
            <div className="bv-stage-copy">
              <span className="bv-stage-icon"><Icon size={27} aria-hidden="true"/></span>
              <h2 id={`${id}-titulo`}>{title}</h2>
              <p>{description}</p>
              {index < steps.length - 1
                ? <a className="bv-stage-next" href={`#${steps[index + 1].id}`}>{steps[index + 1].title} <ArrowDownRight size={20} aria-hidden="true"/></a>
                : <a className="bv-stage-next" href="#comece-a-criar">Comece a criar <ArrowDownRight size={20} aria-hidden="true"/></a>}
            </div>
            <div className="bv-stage-visual">
              <div className="bv-stage-example">
                <h3><Icon size={21} aria-hidden="true"/>{example}</h3>
                <dl>
                  {details.map(([label, value], detailIndex) => (
                    <div key={label} tabIndex={layout === 'brief' ? undefined : 0}>
                      <dt>{label}</dt>
                      <dd>
                        {layout === 'review' && detailIndex === 2 && <Check size={18} aria-hidden="true"/>}
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </section>
        ))}
        <section className="bv-closing" id="comece-a-criar" aria-labelledby="bv-closing-title">
          <div className="bv-closing-copy">
            <h2 id="bv-closing-title">Toda ideia merece <em>ganhar forma.</em></h2>
            <p>Reúna pedidos, produção e aprovações no espaço criativo do Grupo BV.</p>
            <a className="bv-cta" href="?acesso=1">Acessar o Hub <ArrowUpRight size={20} aria-hidden="true"/></a>
          </div>
          <div className="bv-closing-art" aria-hidden="true">
            <div className="bv-closing-print"><ArrowUpRight strokeWidth={1.2}/></div>
          </div>
        </section>
      </main>
      <footer><span>Grupo BV · Creative Hub</span><div><a href="/politica-de-privacidade">Privacidade</a><a href="/termos-de-servico">Termos de serviço</a></div></footer>
    </div>
  </div>;
}
