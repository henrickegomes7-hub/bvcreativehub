import React, { useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  Layers, 
  KanbanSquare, 
  CheckCircle2, 
  CalendarDays, 
  BarChart3, 
  Settings, 
  ShieldCheck,
  House, PlusCircle, ClipboardCheck, Bell, CircleHelp, UserRound,
} from 'lucide-react';
import { portalTabs, type PortalTab } from '../portal/navigation';
import { MobileLiquidGlassNav } from './MobileLiquidGlassNav';

export type NavTab = PortalTab
  | 'kanban'
  | 'relatorios'
  | 'configuracoes'
  | 'publicacoes';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingApprovalsCount: number;
  totalActiveCount: number;
  unreadCount: number;
  isAdmin: boolean;
  isRootAdmin: boolean;
  canApprove: boolean;
  isOpen: boolean;
  onClose: () => void;
  onOpen: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  pendingApprovalsCount,
  totalActiveCount,
  unreadCount,
  isAdmin,
  isRootAdmin,
  canApprove,
  isOpen,
  onClose,
  onOpen,
}) => {
  const panel = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useRef(onClose);
  closeMenu.current = onClose;
  useEffect(() => {
    if (!isOpen) return;
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => { if (desktop.matches) closeMenu.current(); };
    if (desktop.matches) { closeMenu.current(); return; }
    closeButton.current?.focus();
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      if (!desktop.matches) requestAnimationFrame(() => document.getElementById('hub-mobile-menu-toggle')?.focus());
    };
  }, [isOpen]);

  const handleMenuKey = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'Tab') {
      const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
        .filter(button => button.getClientRects().length > 0);
      const first = buttons?.[0];
      const last = buttons ? buttons[buttons.length - 1] : undefined;
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
  };
  const adminSections = [
    {
      title: 'PRINCIPAL',
      items: [
        { id: 'inicio' as NavTab, label: 'Início', icon: House },
        { id: 'dashboard' as NavTab, label: 'Dashboard', icon: LayoutDashboard },
        { id: 'solicitacoes' as NavTab, label: 'Demandas', icon: Layers, badge: totalActiveCount > 0 ? totalActiveCount : undefined },
        { id: 'kanban' as NavTab, label: 'Kanban Criativo', icon: KanbanSquare },
        ...(canApprove ? [{ id: 'aprovacoes' as NavTab, label: 'Portal de Aprovações', icon: CheckCircle2, badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined, highlight: true }] : []),
        { id: 'calendario' as NavTab, label: 'Calendário Editorial', icon: CalendarDays },
      ],
    },
    {
      title: 'GESTÃO & SISTEMA',
      items: [
        { id: 'relatorios' as NavTab, label: 'Relatórios & Produtividade', icon: BarChart3 },
        ...(isRootAdmin ? [{ id: 'configuracoes' as NavTab, label: 'Configurações & Acessos', icon: Settings }] : []),
        ...(isRootAdmin ? [{ id: 'publicacoes' as NavTab, label: 'Campanhas e comunicados', icon: CalendarDays }] : []),
      ],
    },
  ];
  const navSections = isAdmin ? adminSections : [
    {
      title: 'MEU ESPAÇO',
      items: [
        { id: 'inicio' as const, label: portalTabs.inicio, icon: House },
        { id: 'dashboard' as const, label: portalTabs.dashboard, icon: LayoutDashboard },
        { id: 'nova' as const, label: portalTabs.nova, icon: PlusCircle },
        { id: 'solicitacoes' as const, label: portalTabs.solicitacoes, icon: Layers },
        { id: 'aprovacoes' as const, label: portalTabs.aprovacoes, icon: ClipboardCheck, badge: pendingApprovalsCount || undefined, highlight: true },
      ],
    },
    {
      title: 'PLANEJAMENTO',
      items: [{ id: 'calendario' as const, label: portalTabs.calendario, icon: CalendarDays }],
    },
    {
      title: 'SUPORTE E CONTA',
      items: [
        { id: 'notificacoes' as const, label: portalTabs.notificacoes, icon: Bell, badge: unreadCount || undefined },
        { id: 'ajuda' as const, label: portalTabs.ajuda, icon: CircleHelp },
        { id: 'perfil' as const, label: portalTabs.perfil, icon: UserRound },
      ],
    },
  ];

  const destinations = navSections.flatMap(section => section.items);
  const primaryIds: NavTab[] = isAdmin ? ['inicio', 'solicitacoes', 'kanban', 'calendario'] : ['inicio', 'nova', 'solicitacoes', 'aprovacoes'];
  const shortLabels = { solicitacoes: isAdmin ? 'Demandas' : 'Solicitações', nova: 'Nova', calendario: 'Calendário', kanban: 'Kanban' };
  const primary = primaryIds.flatMap(id => {
    const item = destinations.find(destination => destination.id === id);
    return item ? [{ ...item, label: shortLabels[id as keyof typeof shortLabels] ?? item.label }] : [];
  });
  const overflow = destinations.filter(item => !primaryIds.includes(item.id));

  return <>
    <MobileLiquidGlassNav items={primary} active={activeTab} overflow={overflow} open={isOpen} onNavigate={onSelectTab} onMore={onOpen} />
    <div className={`fixed inset-0 z-40 md:relative md:inset-auto md:z-auto ${isOpen ? 'flex' : 'hidden'} md:flex`}>
      <div
        className="absolute inset-0 bg-slate-950/60 md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside id="hub-sidebar" ref={panel} role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen || undefined} aria-label="Menu do BV Creative Hub" onKeyDown={handleMenuKey}
        className="hub-more-sheet hub-nav relative z-10 flex h-full w-[min(18rem,85vw)] shrink-0 flex-col border-r border-[#082463] text-slate-300 select-none md:h-screen md:w-64">
      {/* Brand Header */}
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-4">
        <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center p-1 shrink-0 overflow-hidden shadow-xs hover:border-white/30 transition-all">
          <img
            src="/assets/bv-mark-hd.png"
            alt="Grupo BV"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="hidden text-sm font-bold text-white tracking-tight md:inline">Creative Hub</span>
            <span className="text-sm font-bold text-white tracking-tight md:hidden">Mais opções</span>
            <span className="h-2 w-2 rounded-full bg-[#B4C70E] shrink-0" title="Grupo BV" />
          </div>
          <p className="text-xs text-slate-300 font-medium truncate">Departamento Criativo BV</p>
        </div>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          className="ml-auto grid size-11 shrink-0 place-items-center rounded-lg text-xl text-slate-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-sky-300 md:hidden"
          aria-label="Fechar menu"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Navegação do portal" className="flex-1 overflow-y-auto py-5 px-3 space-y-5">
        {navSections.map((section) => (
          <div key={section.title} className={`border-t border-white/10 pt-4 first:border-0 first:pt-0 ${section.items.every(item => primaryIds.includes(item.id)) ? 'hidden md:block' : ''}`}>
            <p className="px-3 text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2">
              {section.title}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      if (isOpen) onClose();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`hub-nav-item min-h-11 w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-sky-300 md:text-xs ${
                      isActive
                        ? 'bg-[#172F62] text-white shadow-sm font-semibold border-l-2 border-[#B4C70E]'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    } ${primaryIds.includes(item.id) ? 'hidden md:flex' : 'flex'}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon aria-hidden="true" className={`size-4 shrink-0 ${isActive ? 'text-[#F8FAFC]' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </div>

                    {item.badge !== undefined && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white/20 text-[#F8FAFC]'
                            : item.highlight
                            ? 'bg-[#D26C00] text-[#111820] shadow-xs'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Access scope */}
      <div className="p-3 border-t border-white/10 bg-black/20">
        <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#B4C70E]" />
            <div className="leading-tight">
              <p className="text-[11px] font-medium text-slate-200">
                {isAdmin ? 'Área administrativa' : 'Área do Solicitante'}
              </p>
              <p className="text-xs text-slate-300">{isAdmin ? 'Acesso exclusivo' : 'Somente seus pedidos'}</p>
            </div>
          </div>
          <span className="w-2 h-2 rounded-full bg-[#B4C70E]" />
        </div>
      </div>
      </aside>
    </div>
  </>;
};
