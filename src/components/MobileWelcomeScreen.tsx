import { BrandLogo } from './BrandLogo';
import { ArrowUpRight, Moon, Shield, Sun } from 'lucide-react';
import { useState } from 'react';
import { Modal } from './ui/Modal';
import './mobile-welcome.css';

export function MobileWelcomeScreen({ theme, onToggleTheme, steps }: {
  theme: 'light' | 'dark'; onToggleTheme: () => void;
  steps: readonly { title: string; description: string }[];
}) {
  const [guideOpen, setGuideOpen] = useState(false);
  return <div className="bv-welcome" data-theme={theme}>
    <header className="bv-welcome-header">
      <a href="/" className="bv-welcome-brand"><BrandLogo variant="white" width="clamp(76px, 22vw, 96px)" priority /></a>
      <button className="bv-welcome-glass bv-welcome-guide" onClick={() => setGuideOpen(true)}>Como funciona <ArrowUpRight aria-hidden="true" /></button>
    </header>
    <main className="bv-welcome-main">
      <div className="bv-welcome-copy">
        <h1>Do briefing<br />à <em>arte<br />aprovada.</em></h1>
        <p>O espaço criativo do Grupo BV para transformar pedidos em peças, acompanhar a produção e revisar cada entrega.</p>
      </div>
      <div className="bv-welcome-art">
        <div className="bv-welcome-seal bv-welcome-glass"><Shield aria-hidden="true" /><span>Ambiente criativo<br />do Grupo BV</span></div>
        <img src="/assets/bv-estudio.png" alt="" fetchPriority="high" />
      </div>
      <div className="bv-welcome-actions">
        <a href="?acesso=cadastro" className="bv-welcome-register">Cadastre-se</a>
        <a href="?acesso=1" className="bv-welcome-glass">Entrar <ArrowUpRight aria-hidden="true" /></a>
      </div>
    </main>
    <button className="bv-welcome-theme" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}>
      {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
    {guideOpen && <Modal isOpen title="Como funciona" onClose={() => setGuideOpen(false)}>
      <ol className="space-y-5">{steps.map(step => <li key={step.title}><h2 className="font-bold">{step.title}</h2><p className="mt-1 text-sm leading-relaxed">{step.description}</p></li>)}</ol>
    </Modal>}
  </div>;
}
