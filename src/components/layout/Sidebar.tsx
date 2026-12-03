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
  X,
} from 'lucide-react';

export type NavTab = 
  | 'dashboard'
  | 'solicitacoes'
  | 'kanban'
  | 'aprovacoes'
  | 'calendario'
  | 'relatorios'
  | 'configuracoes';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingApprovalsCount: number;
  totalActiveCount: number;
  isAdmin: boolean;
  isRootAdmin: boolean;
  canApprove: boolean;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  pendingApprovalsCount,
  totalActiveCount,
  isAdmin,
  isRootAdmin,
  canApprove,
  isOpen,
  onClose,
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
      if (!desktop.matches) document.getElementById('hub-mobile-menu-toggle')?.focus();
    };
  }, [isOpen]);

  const handleMenuKey = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'Tab') {
      const buttons = panel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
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
        { id: 'dashboard' as NavTab, label: 'Dashboard', icon: LayoutDashboard },
        { id: 'solicitacoes' as NavTab, label: 'Demandas', icon: Layers, badge: totalActiveCount > 0 ? totalActiveCount : undefined },
        { id: 'kanban' as NavTab, label: 'Kanban Criativo', icon: KanbanSquare },
        ...(canApprove ? [{ id: 'aprovacoes' as NavTab, label: 'Portal de Aprovações', icon: CheckCircle2, badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined }] : []),
        { id: 'calendario' as NavTab, label: 'Calendário Editorial', icon: CalendarDays },
      ],
    },
    {
      title: 'GESTÃO & SISTEMA',
      items: [
        { id: 'relatorios' as NavTab, label: 'Relatórios & Produtividade', icon: BarChart3 },
        ...(isRootAdmin ? [{ id: 'configuracoes' as NavTab, label: 'Configurações & Acessos', icon: Settings }] : []),
      ],
    },
  ];
  const navSections = isAdmin ? adminSections : [
    {
      title: 'MEU ESPAÇO',
      items: [
        { id: 'dashboard' as NavTab, label: 'Meu Dashboard', icon: LayoutDashboard },
        { id: 'solicitacoes' as NavTab, label: 'Minhas Solicitações', icon: Layers },
      ],
    },
  ];

  return (
    <div className={`fixed inset-0 z-40 md:relative md:inset-auto md:z-auto ${isOpen ? 'flex' : 'hidden'} md:flex`}>
      <div
        className="hub-overlay absolute inset-0 md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside id="hub-sidebar" ref={panel} role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen || undefined} aria-label="Menu do BV Creative Hub" onKeyDown={handleMenuKey}
        className="hub-nav relative z-10 flex h-full w-[min(18rem,85vw)] shrink-0 flex-col border-r md:h-dvh md:w-64">
      {/* Brand Header */}
      <div className="flex min-h-[4.5rem] shrink-0 items-center gap-3 border-b border-white/20 px-4 py-3">
        <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white/10 p-1">
          <img
            src="/assets/bv-mark.png"
            alt="Grupo BV"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-base font-bold tracking-tight text-white">Creative Hub</p>
          <p className="text-xs font-medium text-[var(--bv-sidebar-muted)]">Departamento Criativo BV</p>
        </div>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          className="ml-auto grid size-10 shrink-0 place-items-center rounded-lg text-[var(--bv-sidebar-text)] hover:bg-[var(--bv-sidebar-hover)] md:hidden"
          aria-label="Fechar menu"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Navegação principal" className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-5">
        {navSections.map((section) => (
          <div key={section.title}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--bv-sidebar-muted)]">
              {section.title}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`hub-nav-item flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${isActive ? 'font-semibold' : 'font-medium'}`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </div>

                    {item.badge !== undefined && (
                      <span
                        className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-white"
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
      <div className="flex shrink-0 items-center gap-3 border-t border-white/20 px-5 py-4 text-[var(--bv-sidebar-text)]">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-[var(--bv-green)]" />
        <p className="text-xs font-medium">{isAdmin ? 'Área administrativa' : 'Área do funcionário'}</p>
      </div>
      </aside>
    </div>
  );
};
