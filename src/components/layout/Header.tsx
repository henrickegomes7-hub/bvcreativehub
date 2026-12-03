import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, Clock, LogOut, Menu, Moon, Plus, Search, Sparkles, Sun } from 'lucide-react';
import { UserProfile, NotificationItem } from '../../types';
import { Button } from '../ui/Button';
import { ProfileAvatar } from './ProfilePhoto';

interface HeaderProps {
  currentUser: UserProfile;
  isAdmin: boolean;
  onLogout: () => void;
  onOpenProfile: () => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onOpenNewRequest: () => void;
  onSelectRequest?: (requestId: string, item: NotificationItem) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  activeTabTitle: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenMenu: () => void;
  menuOpen: boolean;
  requestFormOpen?: boolean;
}

const iconButton = 'grid size-10 shrink-0 place-items-center rounded-lg text-[var(--bv-text-muted)] transition-colors hover:bg-[var(--bv-hover)] hover:text-[var(--bv-text)]';
const roleLabels = {
  admin: 'Admin',
  creative_manager: 'Gestora Criativa',
  art_director: 'Diretor de Arte',
  designer: 'Designer',
  requester: 'Solicitante',
} satisfies Record<UserProfile['role'], string>;

export const Header: React.FC<HeaderProps> = ({
  currentUser, isAdmin, onLogout, onOpenProfile, notifications, onMarkNotificationRead,
  onMarkAllNotificationsRead, onOpenNewRequest, onSelectRequest, searchQuery, onSearchChange,
  activeTabTitle, theme, onToggleTheme, onOpenMenu, menuOpen, requestFormOpen = false,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationArea = useRef<HTMLDivElement>(null);
  const notificationButton = useRef<HTMLButtonElement>(null);
  const unreadCount = notifications.filter(item => !item.read).length;
  const themeLabel = theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro';
  const ThemeIcon = theme === 'dark' ? Sun : Moon;

  useEffect(() => {
    if (!showNotifications) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !notificationArea.current?.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [showNotifications]);

  return (
    <header className={`hub-header z-30 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-2 border-b px-3 py-2.5 sm:gap-x-3 sm:px-6 xl:min-h-[4.5rem] ${!requestFormOpen ? 'xl:grid-cols-[minmax(0,1fr)_minmax(12rem,19rem)_auto]' : ''}`}>
      <div className="flex min-w-0 items-center gap-1 sm:gap-3">
        <button id="hub-mobile-menu-toggle" type="button" onClick={onOpenMenu}
          className={iconButton + ' md:hidden'} aria-label="Abrir menu" aria-expanded={menuOpen} aria-controls="hub-sidebar">
          <Menu aria-hidden="true" className="size-5" />
        </button>
        <h1 className="min-w-0 break-words text-sm font-bold leading-snug text-[var(--bv-text)] sm:text-lg xl:text-xl">
          {activeTabTitle}
        </h1>
      </div>

      {!requestFormOpen && (
        <div className="relative col-span-2 row-start-2 w-full xl:col-span-1 xl:col-start-2 xl:row-start-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--bv-text-muted)]" />
          <input type="search" aria-label="Buscar demandas por código, título ou tag" value={searchQuery}
            onChange={event => onSearchChange(event.target.value)} placeholder="Buscar demandas..."
            className="hub-field w-full border py-2 pl-9 pr-3 text-base sm:text-sm" />
        </div>
      )}

      <div className={`col-start-2 row-start-1 flex items-center justify-end gap-0.5 sm:gap-1.5 ${!requestFormOpen ? 'xl:col-start-3' : ''}`}>
        <button type="button" onClick={onToggleTheme} className={iconButton} aria-label={themeLabel} title={themeLabel}>
          <ThemeIcon aria-hidden="true" className="size-[18px]" />
        </button>

        {currentUser.role === 'requester' && !requestFormOpen && (
          <Button type="button" variant="outline" size="sm" onClick={onOpenNewRequest}
            className="min-h-10 min-w-10 px-2 sm:px-3" aria-label="Nova solicitação">
            <Plus aria-hidden="true" className="size-4 shrink-0" />
            <span className="hidden sm:inline">Nova solicitação</span>
          </Button>
        )}

        {(isAdmin || currentUser.role === 'requester') && (
          <div ref={notificationArea} className="relative" onKeyDown={event => {
            if (event.key !== 'Escape' || !showNotifications) return;
            event.preventDefault();
            setShowNotifications(false);
            notificationButton.current?.focus();
          }}>
            <button ref={notificationButton} type="button" onClick={() => setShowNotifications(open => !open)}
              className={'relative ' + iconButton}
              aria-label={unreadCount ? `Notificações (${unreadCount} não lidas)` : 'Notificações'}
              aria-expanded={showNotifications} aria-controls={showNotifications ? 'hub-notifications' : undefined}>
              <Bell aria-hidden="true" className="size-5" />
              {unreadCount > 0 && (
                <span aria-hidden="true" className="absolute right-0 top-0 grid min-h-4 min-w-4 place-items-center rounded-full bg-[var(--bv-selection)] px-1 text-[10px] font-bold text-[var(--bv-selection-text)]">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <section id="hub-notifications" aria-label="Notificações"
                className="hub-popover fixed inset-x-3 top-[4.5rem] z-50 rounded-xl border md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-96">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[var(--bv-border)] bg-[var(--bv-card-subtle)] px-4 py-2">
                  <h2 className="text-sm font-bold">Notificações</h2>
                  {unreadCount > 0 && (
                    <Button type="button" variant="ghost" size="sm" onClick={onMarkAllNotificationsRead}
                      icon={<CheckCheck aria-hidden="true" className="size-4" />}>
                      Marcar todas como lidas
                    </Button>
                  )}
                </div>

                <div className="max-h-[min(24rem,calc(100dvh-10rem))] divide-y divide-[var(--bv-border-subtle)] overflow-y-auto overscroll-contain rounded-b-xl">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-sm text-[var(--bv-text-muted)]">Nenhuma notificação no momento.</p>
                  ) : notifications.map(item => {
                    const Icon = item.type === 'sla_risk' ? AlertTriangle : item.type === 'approval' ? Sparkles : Clock;
                    const iconColor = item.type === 'sla_risk' ? 'text-[var(--bv-warning)]' : item.type === 'approval' ? 'text-[var(--bv-success)]' : 'text-[var(--bv-link)]';

                    return (
                      <button key={item.id} type="button" onClick={() => {
                        onMarkNotificationRead(item.id);
                        if (item.request_id && onSelectRequest) {
                          onSelectRequest(item.request_id, item);
                          setShowNotifications(false);
                        }
                      }}
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bv-hover)] focus-visible:outline-offset-[-2px] ${!item.read ? 'bg-[var(--bv-selection)]' : ''}`}>
                        <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${iconColor}`} />
                        <span className="min-w-0 flex-1 break-words">
                          <span className={`block text-sm ${!item.read ? 'font-bold' : 'font-medium'}`}>
                            {!item.read && <span className="sr-only">Não lida. </span>}
                            {item.title}
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-[var(--bv-text-muted)]">{item.message}</span>
                          {item.request_code && (
                            <span className="mt-1 inline-block rounded bg-[var(--bv-card-subtle)] px-1.5 py-0.5 font-mono text-xs text-[var(--bv-text-muted)]">
                              {item.request_code}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        <div className="flex items-center gap-0.5 border-l border-[var(--bv-border)] pl-1.5 sm:gap-2 sm:pl-3">
          <button type="button" aria-label="Editar foto de perfil" title="Editar foto de perfil"
            onClick={onOpenProfile} className="grid size-10 shrink-0 place-items-center rounded-full p-0.5">
            <ProfileAvatar name={currentUser.name} url={currentUser.avatar_url} />
          </button>
          <div className="hidden max-w-44 text-left leading-tight 2xl:block">
            <span className="block break-words text-xs font-semibold">{currentUser.name}</span>
            <span className="text-xs text-[var(--bv-text-muted)]">{roleLabels[currentUser.role]}</span>
          </div>
          <button type="button" onClick={onLogout} className={iconButton + ' hover:text-[var(--bv-danger)]'}
            aria-label="Sair da conta" title="Sair da conta">
            <LogOut aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
