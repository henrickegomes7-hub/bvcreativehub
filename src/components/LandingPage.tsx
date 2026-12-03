import { ArrowDownRight, ArrowUpRight, Check, ClipboardList, Layers, MessageSquare, Moon, Sun } from 'lucide-react';
import './landing.css';

const steps = [
  {
    id: 'peca-uma-arte', icon: ClipboardList, title: 'Peça uma arte',
    description: 'Comece pelo formato da peça. No briefing, explique o objetivo, para quem ela será feita e onde será usada.',
    example: 'Exemplo de briefing',
    details: [['Formato', 'Post para Instagram'], ['Objetivo', 'Divulgar a abertura das inscrições'], ['Público', 'Colaboradores do Grupo BV']],
  },
  {
    id: 'acompanhe-a-criacao', icon: Layers, title: 'Acompanhe a criação',
    description: 'Abra a demanda para consultar a pessoa responsável, a etapa atual e a previsão de entrega enquanto a peça é produzida.',
    example: 'Exemplo de acompanhamento',
    details: [['Demanda', 'Post de abertura das inscrições'], ['Responsável', 'Equipe de criação'], ['Etapa atual', 'Em produção'], ['Prazo', 'Sexta-feira']],
  },
  {
    id: 'revise-a-entrega', icon: MessageSquare, title: 'Revise a entrega',
    description: 'Confira a peça, registre os ajustes necessários e consulte os comentários e pareceres anteriores antes de aprovar a entrega.',
    example: 'Exemplo de revisão',
    details: [['Comentário', 'Podemos destacar a data de encerramento?'], ['Ajuste', 'Data em destaque na arte'], ['Parecer', 'Arte aprovada']],
  },
];

export function LandingPage({ theme, onToggleTheme }: { theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const light = theme === 'light';

  return <div className="bv-landing" id="inicio">
      <header className="bv-nav">
        <a href="#inicio" className="bv-brand"><img src="/assets/bv-mark.png" alt="BV" />Creative Hub</a>
        <nav aria-label="Navegação principal">
          <a className="bv-nav-guide" href="#como-funciona">Como funciona</a>
          <button type="button" onClick={onToggleTheme} aria-label={light ? 'Ativar modo escuro' : 'Ativar modo claro'}>{light ? <Moon size={19}/> : <Sun size={19}/>}</button>
          <a className="bv-enter" href="?acesso=1">Entrar</a>
          <a className="bv-register" href="?acesso=cadastro">Cadastre-se</a>
        </nav>
      </header>
      <main>
        <section className="bv-hero">
          <div className="bv-intro">
            <h1>Do briefing<br/>à <em>arte aprovada.</em></h1>
            <p>O espaço criativo do Grupo BV para transformar pedidos em peças, acompanhar a produção e revisar cada entrega.</p>
            <div className="bv-intro-actions">
              <a className="bv-cta" href="?acesso=1">Acessar o Hub <ArrowUpRight size={18} aria-hidden="true"/></a>
              <a className="bv-stage-next" href="#como-funciona">Como funciona <ArrowDownRight size={17} aria-hidden="true"/></a>
            </div>
          </div>
          <div className="bv-portrait">
            <img src="/assets/bv-estudio.png" fetchPriority="high" alt="" />
          </div>
        </section>
        <div id="como-funciona">
          {steps.map(({ id, icon: Icon, title, description, example, details }, index) => (
            <section key={id} id={id} className="bv-stage" aria-labelledby={`${id}-titulo`}>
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
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>
                          {id === 'revise-a-entrega' && detailIndex === 2 && <Check size={18} aria-hidden="true"/>}
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </section>
          ))}
        </div>
        <section className="bv-closing" id="comece-a-criar" aria-labelledby="bv-closing-title">
          <div className="bv-closing-copy">
            <h2 id="bv-closing-title">Toda ideia merece <em>ganhar forma.</em></h2>
            <p>Reúna pedidos, produção e aprovações no espaço criativo do Grupo BV.</p>
            <a className="bv-cta" href="?acesso=1">Acessar o Hub <ArrowUpRight size={20} aria-hidden="true"/></a>
          </div>
        </section>
      </main>
      <footer><span>Grupo BV · Creative Hub</span><div><a href="/politica-de-privacidade">Privacidade</a><a href="/termos-de-servico">Termos de serviço</a></div></footer>
  </div>;
}
