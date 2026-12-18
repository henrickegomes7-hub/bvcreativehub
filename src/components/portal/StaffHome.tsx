import { BarChart3, CalendarDays, ClipboardCheck, KanbanSquare, Layers, Megaphone, Settings } from 'lucide-react';
import type { NotificationItem, UserProfile } from '../../types';
import type { NavTab } from '../layout/Sidebar';
import { MyPendingRequests } from '../dashboard/MyPendingRequests';
import { Button } from '../ui/Button';
import { PortalQuickAccess, PortalRecentActivity, PortalWelcome } from './PortalHomeSections';

export function StaffHome({ user, navigate, detailOpen, onSelectRequest, notifications, notificationsLoading,
  notificationError, openNotification, retryNotifications }: {
  user: UserProfile;
  navigate: (tab: NavTab) => void;
  detailOpen: boolean;
  onSelectRequest: (id: string, showApproval: boolean) => void;
  notifications: NotificationItem[];
  notificationsLoading: boolean;
  notificationError: string;
  openNotification: (item: NotificationItem) => void;
  retryNotifications: () => void;
}) {
  const isAdmin = user.role === 'admin';
  const canApprove = isAdmin || user.role === 'art_director';
  const actions = [
    { tab: 'kanban', title: 'Kanban Criativo', description: 'Acompanhe as etapas da produção.', icon: KanbanSquare },
    ...(canApprove ? [{ tab: 'aprovacoes', title: 'Portal de Aprovações', description: 'Revise materiais e registre pareceres.', icon: ClipboardCheck }] as const : []),
    { tab: 'calendario', title: 'Calendário Editorial', description: 'Consulte o calendário de entregas.', icon: CalendarDays },
    { tab: 'relatorios', title: 'Relatórios & Produtividade', description: 'Consulte indicadores de produção e prazos.', icon: BarChart3 },
    ...(isAdmin ? [
      { tab: 'publicacoes', title: 'Campanhas e comunicados', description: 'Gerencie as publicações do portal.', icon: Megaphone },
      { tab: 'configuracoes', title: 'Configurações & Acessos', description: 'Gerencie contas e departamentos.', icon: Settings },
    ] as const : []),
  ] as const;

  return (
    <div className="space-y-7 sm:space-y-9">
      <PortalWelcome name={user.name} title="Organize a produção criativa."
        description="Acompanhe as demandas, priorize as pendências e planeje as próximas entregas."
        actions={<>
          <Button className="min-h-11 !bg-[#dbe88b] !text-[#101b32] hover:!bg-[#e7f2a6]" onClick={() => navigate('solicitacoes')}
            icon={<Layers aria-hidden="true" className="size-4" />}>Gerenciar demandas</Button>
          <Button variant="outline" className="min-h-11 !border-white/35 !bg-white/10 !text-white hover:!bg-white/20"
            onClick={() => navigate('dashboard')}>Abrir Dashboard</Button>
        </>}
      />
      <div className="grid items-start gap-4 xl:grid-cols-[1.2fr_.8fr]">
        <MyPendingRequests role={user.role} detailOpen={detailOpen} onSelectRequest={onSelectRequest} />
        <PortalRecentActivity notifications={notifications} loading={notificationsLoading} error={notificationError}
          onRetry={retryNotifications} onOpen={openNotification} />
      </div>
      <PortalQuickAccess actions={actions} onNavigate={navigate} />
    </div>
  );
}
