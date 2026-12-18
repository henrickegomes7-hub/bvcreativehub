import { BrandLogo } from '../BrandLogo';
import React, { useState } from 'react';
import { 
  Bell, 
  Search, 
  CheckCheck,
  AlertTriangle,
  Clock,
  Sparkles,
  Sun,
  Moon,
  LogOut,
  Plus,
  Download,
} from 'lucide-react';
import { UserProfile, NotificationItem } from '../../types';
import { Button } from '../ui/Button';
import { ProfileAvatar, profileInitials } from './ProfilePhoto';

interface HeaderProps {
  currentUser: UserProfile;
  onLogout: () => void;
  onOpenProfile: () => void;
  notifications: NotificationItem[];
  unreadCount: number;
  notificationError: string;
  onMarkAllNotificationsRead: () => void;
  pushSupported: boolean;
  pushEnabled: boolean;
  pushLoading: boolean;
  onTogglePushNotifications: () => void;
  installSupported: boolean;
  onInstallApp: () => void;
  onOpenNewRequest: () => void;
  onOpenNotification: (item: NotificationItem) => void;
  onViewNotifications?: () => void;
  onQuickSearch: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  activeTabTitle: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  onLogout,
  onOpenProfile,
  notifications,
  unreadCount,
  notificationError,
  onMarkAllNotificationsRead,
  pushSupported,
  pushEnabled,
  pushLoading,
  onTogglePushNotifications,
  installSupported,
  onInstallApp,
  onOpenNewRequest,
  onOpenNotification,
  onViewNotifications,
  onQuickSearch,
  searchQuery,
  onSearchChange,
  activeTabTitle,
  theme,
  onToggleTheme,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const quickButton = <button type="button" aria-label="Abrir busca rápida" aria-keyshortcuts="Control+k Meta+k"
    onClick={() => { setShowNotifications(false); onQuickSearch(); }}
    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md border border-[var(--bv-border)] px-2 py-1 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900">
    <span className="hidden lg:inline">Ctrl K</span><span className="lg:hidden">Busca rápida</span>
  </button>;
  const profileLabel = currentUser.role === 'requester' ? 'Meu perfil' : 'Editar foto de perfil';


  const getRoleBadge = (role: UserProfile['role']) => {
    switch (role) {
      case 'creative_manager': return { text: 'Gestora Criativa', bg: 'bg-[#172F62]/15 text-[#172F62] dark:text-blue-300' };
      case 'art_director': return { text: 'Diretor de Arte', bg: 'bg-purple-100 dark:bg-purple-950/50 text-purple-800 dark:text-purple-300' };
      case 'designer': return { text: 'Designer', bg: 'bg-[#B4C70E]/20 text-[#627300] dark:text-[#B4C70E]' };
      case 'requester': return { text: 'Colaborador (a) Solicitante', bg: 'bg-[#D26C00]/20 text-[#854215] dark:text-[#ffbb76]' };
      default: return { text: 'Admin', bg: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200' };
    }
  };

  return (
    <header className="hub-header sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-y-2 border-b border-slate-200 bg-white/95 px-3 py-2 transition-colors sm:px-6 lg:h-20 lg:flex-nowrap lg:py-0">
      {/* Title & Search */}
      <div className="order-1 flex min-w-32 flex-1 md:min-w-0 items-center gap-2 sm:gap-6">
        <BrandLogo type="symbol" theme={theme} size="small" className="md:hidden" />
        <div className="min-w-0">
          <h1 className="break-words text-sm min-[360px]:text-base leading-tight font-bold tracking-tight text-slate-900 dark:text-white sm:text-xl">{activeTabTitle}</h1>
        </div>

        {notificationError && (
          <p role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
            {notificationError}
          </p>
        )}

        {/* Global Search Input */}
        {<div className="relative hidden min-w-0 lg:block lg:w-64 xl:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 dark:text-slate-300" />
          <input
            type="text"
            aria-label="Buscar por código, título ou tag"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Código, título ou tag"
            className="hub-field w-full pl-9 pr-16 py-2 text-xs bg-slate-50 dark:bg-[#131F3D] border border-slate-200 dark:border-[#1F3057] rounded-xl text-slate-800 dark:text-slate-100 placeholder-slate-600 dark:placeholder-slate-300 transition-all"
          />
          {quickButton}
        </div>}
      </div>

      {/* Right Actions */}
      <div className="order-2 ml-auto flex shrink-0 items-center min-[360px]:gap-1 sm:gap-2.5">
        {installSupported && (
          <button
            type="button"
            onClick={onInstallApp}
            className="grid size-11 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white"
            aria-label="Instalar BV Creative Hub no celular"
            title="Instalar BV Creative Hub no celular"
          >
            <Download className="h-4 w-4" />
          </button>
        )}

        {/* Dark / Light Mode Switcher */}
        <button
          onClick={onToggleTheme}
          className="p-2 text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors"
          aria-label="Alternar tema escuro e claro"
          title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#F8FAFC]" />
          ) : (
            <Moon className="w-4 h-4 text-[#172F62]" />
          )}
        </button>

        {currentUser.role === 'requester' && <Button
          variant="primary"
          size="sm"
          onClick={onOpenNewRequest}
          className="min-h-11 min-w-11 shadow-sm shadow-[#172F62]/30"
          aria-label="Nova demanda"
        >
          <Plus aria-hidden="true" className="size-5 sm:hidden" />
          <span className="hidden sm:inline">Nova Demanda</span>
        </Button>}

        {/* Notifications Popover */}
        <div className="relative"
          onKeyDown={event => {
            if (event.key === 'Escape' && showNotifications) {
              setShowNotifications(false);
              event.currentTarget.querySelector('button')?.focus();
            }
          }}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
            }}
            className="relative grid size-11 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={unreadCount ? `Notificações, ${unreadCount} não lidas` : 'Notificações'}
            aria-expanded={showNotifications}
            aria-controls="hub-notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#D26C00] text-[10px] font-bold text-[#101b32] shadow-xs">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div id="hub-notifications" className="hub-panel hub-popover fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-[#1F3057] dark:bg-[#0E172E] md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-96">
              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-[#131F3D] border-b border-slate-100 dark:border-[#1F3057]">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800 dark:text-white">Notificações</span>
                  {unreadCount > 0 && (
                    <span className="text-[11px] font-medium bg-[#172F62]/15 text-[#172F62] dark:text-blue-300 px-2 py-0.5 rounded-full">
                      {unreadCount} novas
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={onMarkAllNotificationsRead}
                    className="text-xs text-[#172F62] dark:text-blue-300 hover:underline flex items-center gap-1 font-medium"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Ler todas
                  </button>
                )}
              </div>

              {pushSupported && (
                <div className="border-b border-slate-100 p-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={onTogglePushNotifications}
                    disabled={pushLoading}
                    className="flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>{pushEnabled ? 'Notificações do celular ativadas' : 'Ativar notificações do celular'}</span>
                    <span className={`relative h-5 w-9 rounded-full transition-colors ${pushEnabled ? 'bg-[#B4C70E]' : 'bg-slate-300 dark:bg-slate-600'}`}>
                      <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left,right] ${pushEnabled ? 'right-0.5' : 'left-0.5'}`} />
                    </span>
                  </button>
                </div>
              )}

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Nenhuma notificação no momento.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button type="button"
                      key={item.id}
                      onClick={() => {
                        onOpenNotification(item);
                        setShowNotifications(false);
                      }}
                      className={`block w-full p-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-500 dark:hover:bg-slate-800/60 ${
                        !item.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="shrink-0 mt-0.5">
                          {item.type === 'sla_risk' ? (
                            <AlertTriangle className="w-4 h-4 text-[#D26C00]" />
                          ) : item.type === 'approval' ? (
                            <Sparkles className="w-4 h-4 text-[#B4C70E]" />
                          ) : (
                            <Clock className="w-4 h-4 text-[#172F62] dark:text-blue-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs ${!item.read ? 'font-semibold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-300'}`}>
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {item.message}
                          </p>
                          {item.request_code && (
                            <span className="inline-block mt-1 text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 dark:bg-[#131F3D] text-slate-600 dark:text-slate-300 rounded">
                              {item.request_code}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
              {onViewNotifications && <div className="border-t border-[var(--bv-border)] p-2">
                <Button size="sm" variant="ghost" className="w-full" onClick={() => { setShowNotifications(false); onViewNotifications(); }}>
                  Abrir central de notificações
                </Button>
              </div>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 border-l border-slate-200 dark:border-[#1F3057] pl-1 min-[360px]:gap-2 min-[360px]:pl-3">
          <button type="button" aria-label={profileInitials(currentUser.name) + ' ' + profileLabel} title={profileLabel}
            onClick={onOpenProfile} className="h-9 w-9 shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2">
            <ProfileAvatar name={currentUser.name} url={currentUser.avatar_url} />
          </button>
          <div className="hidden text-right leading-tight xl:block">
            <span className="block text-xs font-semibold text-slate-800 dark:text-white">{currentUser.name}</span>
            <span className={`inline-block text-[10px] px-1.5 py-0.2 rounded font-medium ${getRoleBadge(currentUser.role).bg}`}>
              {getRoleBadge(currentUser.role).text}
            </span>
          </div>
          <button
            onClick={onLogout}
            className="p-2 text-slate-500 dark:text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
            aria-label="Sair da conta"
            title="Sair da conta"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
      {<div className="relative order-3 w-full lg:hidden">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-300" />
        <input
          type="text"
          aria-label="Buscar por código, título ou tag"
            value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar demandas..."
          className="hub-field w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-28 text-xs text-slate-800 placeholder-slate-600 dark:placeholder-slate-300 dark:border-[#1F3057] dark:bg-[#131F3D] dark:text-slate-100"
        />
          {quickButton}
      </div>}
    </header>
  );
};
