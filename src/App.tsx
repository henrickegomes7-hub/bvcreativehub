import { calendarDate, monthGrid } from './utils/portal';
import { announceSessionChange } from './utils/sessionChanges';
import { QuickSearch } from './components/layout/QuickSearch';
import { DeadlineAlerts } from './components/dashboard/DeadlineAlerts';
import { pageSize, readRequestRange, requestQuery } from './utils/requestList';
import React, { useState, useEffect } from 'react';
import { 
  DashboardMetrics,
  CreativeRequest, 
  CreativeRequestEditableFields,
  Department, 
  UserProfile, 
  NotificationItem, 
  RequestStatus, 
  CommentInput,
  ApprovalInput,
} from './types';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { ProfilePhotoModal } from './components/layout/ProfilePhoto';
import { Button } from './components/ui/Button';
import { Modal } from './components/ui/Modal';
import { canReview } from './utils/requestRules';
import { MyPendingRequests } from './components/dashboard/MyPendingRequests';
import { AuthView } from './components/auth/AuthView';
import { LandingPage } from './components/LandingPage';
import { apiClient, ApiError, AuthStatus, AuthUser, toUserProfile } from './services/apiClient';
import { disablePushNotifications, enablePushNotifications, getCurrentPushSubscription, pushNotificationsSupported } from './utils/pushNotifications';
import { portalHash, portalRoute, portalTabs, staffTab, type PortalTab } from './components/portal/navigation';
import { PortalError, PortalLoading } from './components/portal/shared';
import type { PortalContent, PortalSummary } from './types/portal';
import './components/portal/portal.css';

const DashboardView = React.lazy(() => import('./components/dashboard/DashboardView').then(module => ({ default: module.DashboardView })));

const RelatoriosView = React.lazy(() => import('./components/relatorios/RelatoriosView').then(module => ({ default: module.RelatoriosView })));
const SolicitacoesView = React.lazy(() => import('./components/solicitacoes/SolicitacoesView').then(module => ({ default: module.SolicitacoesView })));
const KanbanView = React.lazy(() => import('./components/kanban/KanbanView').then(module => ({ default: module.KanbanView })));
const AprovacoesView = React.lazy(() => import('./components/aprovacoes/AprovacoesView').then(module => ({ default: module.AprovacoesView })));
const ConfiguracoesView = React.lazy(() => import('./components/configuracoes/ConfiguracoesView').then(module => ({ default: module.ConfiguracoesView })));
const NovaDemandaModal = React.lazy(() => import('./components/solicitacoes/NovaDemandaModal').then(module => ({ default: module.NovaDemandaModal })));
const DetalheDemandaModal = React.lazy(() => import('./components/solicitacoes/DetalheDemandaModal').then(module => ({ default: module.DetalheDemandaModal })));
const PortalHome = React.lazy(() => import('./components/portal/PortalHome').then(module => ({ default: module.PortalHome })));
const StaffHome = React.lazy(() => import('./components/portal/StaffHome').then(module => ({ default: module.StaffHome })));
const PortalCalendar = React.lazy(() => import('./components/portal/PortalCalendar').then(module => ({ default: module.PortalCalendar })));
const PublicationDetail = React.lazy(() => import('./components/portal/PortalCalendar').then(module => ({ default: module.PublicationDetail })));
const PortalPublishing = React.lazy(() => import('./components/portal/PortalPublishing').then(module => ({ default: module.PortalPublishing })));
const PortalHelp = React.lazy(() => import('./components/portal/PortalAccount').then(module => ({ default: module.PortalHelp })));
const PortalProfile = React.lazy(() => import('./components/portal/PortalAccount').then(module => ({ default: module.PortalProfile })));
const PortalNotifications = React.lazy(() => import('./components/portal/PortalAccount').then(module => ({ default: module.PortalNotifications })));
const PortalApprovals = React.lazy(() => import('./components/portal/PortalAccount').then(module => ({ default: module.PortalApprovals })));
const CollaboratorDashboardView = React.lazy(() => import('./components/dashboard/CollaboratorDashboardView').then(module => ({ default: module.CollaboratorDashboardView })));

interface InstallPromptEvent extends Event {
  prompt:()=>Promise<void>;
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>;
}

export default function App() {
  const [filters,setFilters]=useState<Record<string,string>>({});
  const [metrics,setMetrics]=useState<DashboardMetrics>();
  const [total,setTotal]=useState(0);
  const [nextCursor,setNextCursor]=useState<string|null>(null);
  const [selectedRequest,setSelectedRequest]=useState<CreativeRequest|null>(null);
  const [editingRequest,setEditingRequest]=useState<CreativeRequest|null>(null);
  const [initialApproval,setInitialApproval]=useState(false);
  const [listError,setListError]=useState('');
  const [listLoading,setListLoading]=useState(false);
  const [loadMoreLoading,setLoadMoreLoading]=useState(false);
  const [requests, setRequests] = useState<CreativeRequest[]>([]);
  const requestListRevision = React.useRef(0);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationError, setNotificationError] = useState('');
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationPage, setNotificationPage] = useState(0);
  const [notificationHasMore, setNotificationHasMore] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationReadRevision = React.useRef(0);
  const notificationPageRef = React.useRef(0);
  const [portalSummary, setPortalSummary] = useState<PortalSummary>();
  const [portalSummaryError, setPortalSummaryError] = useState('');
  const [portalRevision, setPortalRevision] = useState(0);
  const [pushSupported,setPushSupported]=useState(pushNotificationsSupported);
  const [pushEnabled,setPushEnabled]=useState(false);
  const [pushLoading,setPushLoading]=useState(false);
  const [installPrompt,setInstallPrompt]=useState<InstallPromptEvent|null>(null);
  const [isOffline,setIsOffline]=useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [createdRequest, setCreatedRequest] = useState<(Pick<CreativeRequest, 'id' | 'code'> & { failedFiles: string[] }) | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number }>();


  // Navigation & Modals
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [showAccessForm] = useState(() => {
    const link = new URLSearchParams(location.hash.slice(1));
    const params = new URLSearchParams(location.search);
    return location.hash.startsWith('#portal/') || location.hash.startsWith('#equipe/') || params.has('acesso') || params.has('request') || link.has('invitation') || link.has('confirmar');
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadedKey, setLoadedKey] = useState('');
  const range = React.useRef({ key: '', size: pageSize });
  const pendingPage = React.useRef('');
  const workspaceRef = React.useRef<HTMLElement>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState('');
  const [detailAttempt, setDetailAttempt] = useState(0);
  const [publicationId, setPublicationId] = useState<string>();
  const [copyId, setCopyId] = useState<string>();
  const [campaign, setCampaign] = useState<PortalContent>();
  const portalLocation = React.useRef('');
  const detailReturnTab = React.useRef<PortalTab>('solicitacoes');
  const formDirty = React.useRef(false);
  const setFormDirty = React.useCallback((dirty: boolean) => { formDirty.current = dirty; }, []);
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);

  // Theme Management (Light / Dark)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bv_creative_hub_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('bv_creative_hub_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const applyPortalRoute = (hash: string) => {
    const route = portalRoute(hash);
    portalLocation.current = hash;
    setActiveTab(route.tab);
    setSelectedRequestId(route.tab === 'solicitacoes' ? route.id ?? null : null);
    setInitialApproval(Boolean(route.approval));
    setPublicationId(['inicio', 'calendario'].includes(route.tab) ? route.id : undefined);
    setCopyId(route.tab === 'nova' ? route.id : undefined);
    setCampaign(undefined);
  };

  const confirmLeavingRequest = () => !formDirty.current || window.confirm('Sair da solicitação? Alterações ainda não salvas e anexos selecionados serão perdidos.');

  const navigatePortal = (tab: PortalTab, id?: string, approval = false, skipGuard = false) => {
    const hash = portalHash(tab, id, approval);
    if (hash === portalLocation.current) return true;
    if (!skipGuard && !confirmLeavingRequest()) return false;
    formDirty.current = false;
    window.history.pushState(null, '', hash);
    applyPortalRoute(hash);
    return true;
  };

  const openWorkspaceRequest = (id: string, approval = false) => {
    if (currentUser?.role === 'requester') {
      if (activeTab !== 'solicitacoes') detailReturnTab.current = activeTab as PortalTab;
      else if (!selectedRequestId) detailReturnTab.current = 'solicitacoes';
      if (navigatePortal('solicitacoes', id, approval) && selectedRequestId === id) setDetailAttempt(value => value + 1);
    } else {
      setInitialApproval(approval);
      setSelectedRequestId(id);
    }
  };

  const navigateStaff = (tab: NavTab) => {
    if (!currentUser || currentUser.role === 'requester') return;
    const destination = staffTab('#equipe/' + tab, currentUser.role);
    const hash = '#equipe/' + destination;
    if (location.hash !== hash) window.history.pushState(null, '', hash);
    setActiveTab(destination);
  };

  useEffect(() => {
    if (!currentUser || currentUser.role === 'requester') return;
    const role = currentUser.role;
    const sync = () => {
      setActiveTab(staffTab(location.hash, role));
      setSelectedRequestId(null);
      setIsMobileMenuOpen(false);
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [currentUser?.role]);

  const openRequesterList = (selection: Record<string, string | undefined>) => {
    if (!navigatePortal('solicitacoes')) return;
    setSearchQuery('');
    setFilters(Object.fromEntries(Object.entries(selection).filter((entry): entry is [string, string] => Boolean(entry[1]))));
  };

  useEffect(() => {
    if (currentUser?.role !== 'requester') return;
    const synchronizeRoute = () => {
      if (location.hash === portalLocation.current) return;
      if (!confirmLeavingRequest()) {
        window.history.pushState(null, '', portalLocation.current);
        return;
      }
      formDirty.current = false;
      applyPortalRoute(location.hash);
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!formDirty.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('hashchange', synchronizeRoute);
    window.addEventListener('popstate', synchronizeRoute);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('hashchange', synchronizeRoute);
      window.removeEventListener('popstate', synchronizeRoute);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [currentUser?.id, currentUser?.role]);

  const loadData = async (user: AuthUser) => {
    notificationReadRevision.current++;
    notificationPageRef.current = 0;
    setNotificationPage(0);
    setNotificationHasMore(false);
    setUnreadCount(0);
    setNotifications([]);
    setNotificationError('');
    range.current = { key: '', size: pageSize };
    setLoadedKey('');
    setFilters({});
    setSearchQuery('');
    if (user.role === 'requester') {
      const initial = location.hash.startsWith('#portal/') ? location.hash : portalHash('inicio');
      window.history.replaceState(null, '', initial);
      applyPortalRoute(initial);
      setRequests([]);
      setMetrics(undefined);
      setPortalSummary(undefined);
      setPortalSummaryError('');
      setDepartments([]);
      const profile = toUserProfile(user, '');
      setUsers([profile]);
      setCurrentUser(profile);
      return;
    }
    const [requestData, departmentData, userData] = await Promise.all([
      apiClient.getRequests(),
      apiClient.getDepartments(),
      user.role === 'admin' ? apiClient.getUsers() : Promise.resolve({ users: [user] }),
    ]);
    const nextDepartments = departmentData.departments;
    const departmentId = nextDepartments[0]?.id || '';
    setRequests(requestData.requests.map(summary));
    setTotal(requestData.total);setNextCursor(requestData.nextCursor);
    setDepartments(nextDepartments);
    setUsers(userData.users.map((item) => toUserProfile(item, departmentId)));
    setCurrentUser(toUserProfile(user, departmentId));
    const destination = staffTab(location.hash, user.role);
    window.history.replaceState(null, '', '#equipe/' + destination);
    setActiveTab(destination);
  };

  useEffect(() => {
    if (currentUser?.role !== 'requester') return;
    const controller = new AbortController();
    void apiClient.getDepartments().then(({ departments }) => {
      if (!controller.signal.aborted) setDepartments(departments);
    }).catch(() => {});
    void apiClient.getPortalPreferences(controller.signal).then(({ theme: saved }) => {
      if (!controller.signal.aborted && saved) setTheme(saved);
    }).catch(() => {});
    return () => controller.abort();
  }, [currentUser?.id, currentUser?.role]);

  const refreshPortalSummary = async (signal?: AbortSignal) => {
    try {
      const result = await apiClient.getPortalSummary({}, signal);
      if (!signal?.aborted) { setPortalSummary(result); setPortalSummaryError(''); }
    } catch (error) {
      if (!signal?.aborted) setPortalSummaryError(error instanceof Error ? error.message : 'Indicadores indisponíveis.');
    }
  };

  useEffect(() => {
    if (currentUser?.role !== 'requester') return;
    const controller = new AbortController();
    const refresh = () => { if (!document.hidden) void refreshPortalSummary(controller.signal); };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [currentUser?.id, currentUser?.role, portalRevision]);

  const refreshNotifications = async (signal?: AbortSignal) => {
    const revision = notificationReadRevision.current;
    setNotificationLoading(true);
    try {
      const result = await apiClient.getNotifications(signal);
      if (!signal?.aborted && revision === notificationReadRevision.current) {
        setNotifications(current => notificationPageRef.current > 0
          ? [...new Map([...result.notifications, ...current.filter(item =>
            (item.type !== 'sla_risk' || (result.hasMore && item.created_at < result.notifications.at(-1)!.created_at)) &&
            !result.notifications.some(fresh => fresh.id === item.id))].map(item => [item.id, item])).values()]
          : result.notifications);
        if (notificationPageRef.current === 0) setNotificationHasMore(result.hasMore);
        setUnreadCount(result.unreadCount);
        setNotificationError('');
      }
    } catch (error) {
      if (!signal?.aborted) setNotificationError(error instanceof Error ? error.message : 'Não foi possível carregar as notificações.');
    } finally {
      if (!signal?.aborted) setNotificationLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    const controller = new AbortController();
    const refresh = () => { if (!document.hidden) void refreshNotifications(controller.signal); };
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [currentUser?.id, currentUser?.role, portalRevision]);

  useEffect(() => {
    if(!currentUser || !['requester','admin'].includes(currentUser.role) || !pushNotificationsSupported()){
      setPushSupported(false);
      setPushEnabled(false);
      return;
    }
    setPushSupported(true);
    void getCurrentPushSubscription().then(async subscription=>{
      if(subscription) await apiClient.subscribePush(subscription);
      setPushEnabled(Boolean(subscription));
    }).catch(()=>setPushEnabled(false));
  }, [currentUser?.id,currentUser?.role]);

  useEffect(() => {
    if (!currentUser) return;
    const requestId = new URLSearchParams(location.search).get('request');
    if (!requestId) return;
    void apiClient.getRequest(requestId).then(({ request }) => {
      openWorkspaceRequest(request.id);
      const url = new URL(location.href);
      url.searchParams.delete('request');
      window.history.replaceState({}, '', url);
    }).catch(() => {
      alert('Não foi possível abrir a demanda vinculada à notificação.');
    });
  }, [currentUser?.id]);

  useEffect(() => {
    const captureInstallPrompt=(event:Event)=>{
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt',captureInstallPrompt);
    return()=>window.removeEventListener('beforeinstallprompt',captureInstallPrompt);
  }, []);

  useEffect(() => {
    const updateConnection = () => setIsOffline(navigator.onLine === false);
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    updateConnection();
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const [statusResult, sessionResult] = await Promise.allSettled([
          apiClient.getAuthStatus(),
          apiClient.me(),
        ]);
        if (!active) return;
        if (statusResult.status === 'rejected') throw statusResult.reason;
        const status = statusResult.value;
        setAuthStatus(status);
        if (!status.configured) return;
        if (sessionResult.status === 'fulfilled') {
          await loadData(sessionResult.value.user);
        } else if (!(sessionResult.reason instanceof ApiError) || sessionResult.reason.status !== 401) {
          throw sessionResult.reason;
        }
      } catch (error) {
        if (active) {
          setAuthStatus((status) => status ?? { configured: true, adminSetupRequired: false });
          setAuthError(error instanceof Error ? error.message : 'Não foi possível iniciar o site.');
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    void initialize();
    return () => { active = false; };
  }, []);

  const query = requestQuery(activeTab, activeTab === 'calendario' && currentUser?.role === 'requester' ? {} : filters, searchQuery, currentUser?.role === 'requester');
  const [calendarMonth, setCalendarMonth] = useState(() => calendarDate(new Date()).slice(0, 7));
  if (activeTab === 'calendario') {
    const { days } = monthGrid(calendarMonth);
    query.calendarFrom = days[0];
    query.calendarTo = days[days.length - 1];
  }
  const queryKey = JSON.stringify([currentUser?.id, activeTab, query]);
  const listController=React.useRef<AbortController>(null);
  const refreshList = async (signal?: AbortSignal) => {
    listController.current?.abort();
    const queryController=new AbortController();
    listController.current=queryController;
    setListLoading(true);
    signal=signal ? AbortSignal.any([signal,queryController.signal]) : queryController.signal;
    const revision = ++requestListRevision.current;
    try {
      if (activeTab === 'relatorios') {
        const report = await apiClient.metrics(query, signal);
        if (revision !== requestListRevision.current || signal.aborted) return;
        setMetrics(report);
        setTotal(report.totalRequests);
        setLoadedKey(queryKey);
        setListError('');
        return;
      }
      const target = ['kanban', 'calendario', 'aprovacoes', 'dashboard'].includes(activeTab)
        ? Infinity : range.current.key === queryKey ? range.current.size : pageSize;
      const staffDashboard = activeTab === 'dashboard' && currentUser?.role !== 'requester';
      const [page, dashboard] = await Promise.all([
        readRequestRange(apiClient.getRequests, staffDashboard ? { ...query, workload: 'true' } : query, target, signal),
        staffDashboard ? apiClient.metrics(query, signal) : undefined,
      ]);
      if (revision !== requestListRevision.current || signal.aborted) return;
      range.current = { key: queryKey, size: Math.max(pageSize, page.requests.length) };
      setLoadedKey(queryKey);
      setRequests(page.requests.map(summary));
      setTotal(dashboard?.totalRequests ?? page.total);
      setNextCursor(page.nextCursor);
      setListError('');
      if (dashboard) setMetrics(dashboard);
      else if (activeTab !== 'calendario' && currentUser?.role !== 'requester') void apiClient.metrics(requestQuery('dashboard', filters, '', false), signal).then(counts=>{
        if(!signal?.aborted && revision===requestListRevision.current) setMetrics(counts);
      }).catch(()=>{});
    } catch(error) {
      if(signal?.aborted || revision!==requestListRevision.current) return;
      if(error instanceof ApiError && error.status===401) setCurrentUser(null);
      else setListError(activeTab === 'relatorios' ? 'Não foi possível atualizar o relatório.' : 'A fila está temporariamente indisponível. Tente novamente.');
    } finally {
      if(!signal?.aborted && revision===requestListRevision.current) setListLoading(false);
    }
  };
  useEffect(()=>{
    if(!currentUser) return;
    if (activeTab === 'inicio') return;
    if (currentUser.role === 'requester' && !['dashboard', 'solicitacoes', 'calendario'].includes(activeTab)) return;
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    let running=false;
    const refresh=async()=>{
      if(running || controller.signal.aborted) return;
      clearTimeout(timer);
      if(document.hidden || pendingPage.current === queryKey){timer=setTimeout(refresh,30000);return;}
      running=true;
      await refreshList(controller.signal);
      running=false;
      if(!controller.signal.aborted) timer=setTimeout(refresh,60000);
    };
    setListError('');
    timer=setTimeout(refresh,250);
    document.addEventListener('visibilitychange',refresh);
    return()=>{controller.abort();listController.current?.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',refresh);requestListRevision.current++;};
  },[queryKey, portalRevision]);
  useEffect(() => {
    workspaceRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, selectedRequestId]);
  useEffect(()=>{
    let active=true;setSelectedRequest(null);setDetailError('');
    if(selectedRequestId) void apiClient.getRequest(selectedRequestId).then(result=>{if(active)setSelectedRequest(result.request);}).catch(error=>{
      if(active) setDetailError(error instanceof Error ? error.message : 'Não foi possível abrir a solicitação.');
    });
    return()=>{active=false;};
  },[selectedRequestId, detailAttempt]);
  useEffect(()=>{
    let active=true;setEditingRequest(null);
    if(editingRequestId) void apiClient.getRequest(editingRequestId).then(result=>{if(active)setEditingRequest(result.request);}).catch(error=>{if(active){setEditingRequestId(null);alert(error.message);}});
    return()=>{active=false;};
  },[editingRequestId]);

  const handleAuth = async (user: AuthUser) => {
    announceSessionChange();
    try {
      await loadData(user);
      setAuthError(null);
      setAuthStatus((status) => status ? { ...status, adminSetupRequired: false } : status);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Não foi possível carregar os dados.');
      throw error;
    }
  };

  const handleLogin = async (email: string, password: string) => {
    const { user } = await apiClient.login(email, password);
    await handleAuth(user);
  };

  const handleRegister = async (name: string, email: string, password: string, tokens: { invitationToken?: string; registrationToken?: string }) => {
    await apiClient.register(name, email, password, tokens);
  };

  const handleBootstrapAdmin = async (name: string, email: string, password: string, token: string) => {
    const { user } = await apiClient.bootstrapAdmin(name, email, password, token);
    await handleAuth(user);
  };

  const handleRequestPasswordReset = async (email: string) => {
    await apiClient.requestPasswordReset(email);
  };

  const handleVerifyPasswordResetCode = async (email: string, code: string) => {
    const { resetToken } = await apiClient.verifyPasswordResetCode(email, code);
    return resetToken;
  };

  const handleCompletePasswordReset = async (resetToken: string, password: string) => {
    await apiClient.completePasswordReset(resetToken, password);
    announceSessionChange();
  };

  const handleLogout = async () => {
    if (currentUser?.role === 'requester' && !confirmLeavingRequest()) return;
    try {
      await apiClient.logout();
      announceSessionChange();
      setCurrentUser(null);
      setRequests([]);
      setUsers([]);
      setNotifications([]);
      setUnreadCount(0);
      setIsProfileOpen(false);
      setSelectedRequestId(null);
      formDirty.current = false;
      setCampaign(undefined);
      setPublicationId(undefined);
      if (/^#(?:portal|equipe)\//.test(location.hash)) window.history.replaceState(null, '', location.pathname + location.search);
      setCreatedRequest(null);
      setEditingRequestId(null);
      setAuthError(null);
      setActiveTab('solicitacoes');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Não foi possível encerrar a sessão.');
    }
  };

  const updateRequest = (request: CreativeRequest) => {
    requestListRevision.current++;
    setSelectedRequest(current => current?.id === request.id
      ? { ...request, history: request.history ?? current.history }
      : current);
    void refreshList();
    setRequests((current) => current.map((item) => item.id === request.id ? request : item));
  };

  const handleCreateRequest = async (newReqData: Omit<CreativeRequest, 'id' | 'code' | 'created_at' | 'updated_at' | 'current_version' | 'versions' | 'comments' | 'approvals'>,
    files: File[], key?: string) => {
    const { request } = await apiClient.createRequest(newReqData, key);
    const failedFiles: string[] = [];
    for (const [index, file] of files.entries()) {
      setUploadProgress({ current: index + 1, total: files.length });
      try { await apiClient.uploadRequestFile(request.id, file); }
      catch { failedFiles.push(file.name); }
    }
    setUploadProgress(undefined);
    requestListRevision.current++;
    setRequests((current) => [request, ...current]);
    detailReturnTab.current = 'solicitacoes';
    navigatePortal('solicitacoes', request.id, false, true);
    setCreatedRequest({ id: request.id, code: request.code, failedFiles });
    setPortalRevision(value => value + 1);
  };

  const handleUpdateRequest = async (id: string, data: CreativeRequestEditableFields, expectedUpdatedAt: string) => {
    const { request } = await apiClient.updateRequest(id, data, expectedUpdatedAt);
    updateRequest(request);
    setEditingRequestId(null);
  };

  const handleEditRequest = (id: string) => {
    setSelectedRequestId(null);
    setEditingRequestId(id);
  };

  const handleDeleteRequest = async (id: string) => {
    const target = requests.find((request) => request.id === id);
    if (!target || !window.confirm(`Deseja excluir a solicitação ${target.code}? Essa ação não poderá ser desfeita.`)) {
      return;
    }
    try {
      await apiClient.deleteRequest(id);
      requestListRevision.current++;
      setRequests((current) => current.filter((request) => request.id !== id));
      setSelectedRequestId((current) => current === id ? null : current);
      setEditingRequestId((current) => current === id ? null : current);
      void refreshList();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Não foi possível excluir a solicitação.');
    }
  };

  const handleOpenNewRequest = () => {
    if (currentUser?.role !== 'requester') return;
    setEditingRequestId(null);
    navigatePortal('nova');
  };

  const handleUpdateStatus = async (id: string, status: RequestStatus, delivery?: { fileId: string; guidance: string }) => {
    if(status==='approved'){setInitialApproval(true);setSelectedRequestId(id);return;}
    if (status === 'client_approval' && !delivery) {
      setInitialApproval(false);
      setSelectedRequestId(id);
      return;
    }
    try {
      const { request } = await apiClient.updateStatus(id, status, delivery);
      updateRequest(request);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Não foi possível atualizar o status.');
    }
  };

  const handleAssignRequest = async (id: string, assigneeId: string | null) => {
    try {
      const { request } = await apiClient.assignRequest(id, assigneeId, selectedRequest?.assignee_id ?? null);
      updateRequest(request);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Não foi possível atualizar o responsável pela execução.');
    }
  };

  const handleAddComment = async (requestId: string, commentData: CommentInput) => {
    const { request } = await apiClient.addComment(requestId, commentData);
    updateRequest(request);
  };

  const handleSubmitApproval = async (requestId: string, approvalData: ApprovalInput) => {
    try {
      const { request } = await apiClient.submitApproval(requestId, approvalData);
      updateRequest(request);
      setPortalRevision(value => value + 1);
      return true;
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Não foi possível registrar o parecer.');
      if (error instanceof ApiError && error.status === 409) {
        setDetailAttempt(value => value + 1);
        setPortalRevision(value => value + 1);
      }
      return false;
    }
  };

  const markNotificationsRead = (ids: string[], markAll = false) => {
    notificationReadRevision.current++;
    const selected = new Set(ids);
    const previousReadState = new Map(notifications.map(item => [item.id, item.read]));
    const changedCount = ids.filter(id => previousReadState.get(id) === false).length;
    setUnreadCount(current => markAll ? 0 : Math.max(0, current - changedCount));
    setNotifications(items => items.map(item => selected.has(item.id) ? { ...item, read: true } : item));
    const save = markAll
      ? apiClient.markAllNotificationsRead()
      : Promise.all(ids.map(id => apiClient.markNotificationRead(id))).then(() => undefined);
    void save.then(() => {
      notificationReadRevision.current++;
      setNotificationError('');
      void refreshNotifications();
    }).catch(error => {
      setNotifications(items => items.map(item => previousReadState.has(item.id)
        ? { ...item, read: previousReadState.get(item.id)! }
        : item));
      const message = error instanceof Error ? error.message : 'Não foi possível atualizar as notificações.';
      setNotificationError(message);
      void refreshNotifications();
    });
  };

  const handleMarkNotificationRead = (id: string) => markNotificationsRead([id]);
  const handleMarkAllNotificationsRead = () => {
    markNotificationsRead(notifications.map(item => item.id), true);
  };

  const loadMoreNotifications = async () => {
    if (notificationLoading || !notificationHasMore) return;
    const nextPage = notificationPage + 1;
    setNotificationLoading(true);
    try {
      const result = await apiClient.getNotifications(undefined, nextPage);
      setNotifications(current => [...current, ...result.notifications.filter(item => !current.some(existing => existing.id === item.id))]);
      notificationPageRef.current = nextPage;
      setNotificationPage(nextPage);
      setNotificationHasMore(result.hasMore);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : 'Não foi possível carregar os avisos anteriores.');
    } finally {
      setNotificationLoading(false);
    }
  };

  const openNotification = (item: NotificationItem) => {
    if (!item.read) handleMarkNotificationRead(item.id);
    if (item.request_id) openWorkspaceRequest(item.request_id, item.type === 'approval');
    else if (item.portal_content_id && currentUser?.role === 'requester') {
      navigatePortal(item.type === 'campaign' ? 'calendario' : 'inicio', item.portal_content_id);
    }
  };

  const handleTogglePushNotifications=async()=>{
    setPushLoading(true);
    try{
      if(pushEnabled){
        await disablePushNotifications();
        setPushEnabled(false);
      }else{
        const result=await enablePushNotifications();
        setPushEnabled(result==='enabled');
        if(result==='denied') alert('Ative as notificações nas configurações do navegador para receber os avisos.');
        if(result==='unsupported') alert('Este navegador não suporta notificações push.');
      }
    }catch(error){
      alert(error instanceof Error?error.message:'Não foi possível ativar as notificações.');
    }finally{
      setPushLoading(false);
    }
  };

  const handleInstallApp=async()=>{
    if(!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleSaveDepartment = async (dept: Department) => {
    const { department } = await apiClient.createDepartment(dept);
    setDepartments((current) => [...current, department]);
  };

  const handleUserUpdated = (user: AuthUser) => {
    setUsers(current => current.map(item => {
      if (item.id !== user.id) return item;
      return {
        ...toUserProfile(user, item.department_id),
        avatar_url: user.avatar_url ?? item.avatar_url,
      };
    }));
  };

  useEffect(() => {
    setQuickOpen(false);
    if (!currentUser) return;
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (document.querySelector('[aria-modal="true"]')) return;
      setIsMobileMenuOpen(false);
      setQuickOpen(true);
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [currentUser?.id]);

  React.useLayoutEffect(() => {
    if (authLoading) return;
    const splash = document.getElementById('bv-splash');
    if (!splash) return;
    splash.classList.add('ready');
    const transitions = splash.getAnimations?.() ?? [];
    void Promise.allSettled(transitions.map(animation => animation.finished)).then(() => splash.remove());
  }, [authLoading]);

  if (authLoading) return null;
  if (!currentUser) {
    if (!showAccessForm) {
      return <LandingPage theme={theme} onToggleTheme={toggleTheme} />;
    }
    return (
      <AuthView
        supportEmail={authStatus?.supportEmail}
        configured={authStatus?.configured ?? false}
        adminSetupRequired={authStatus?.adminSetupRequired ?? false}
        error={authError}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onRequestRegistration={async (email) => { await apiClient.requestRegistration(email); }}
        onBootstrapAdmin={handleBootstrapAdmin}
        onRequestPasswordReset={handleRequestPasswordReset}
        onVerifyPasswordResetCode={handleVerifyPasswordResetCode}
        onCompletePasswordReset={handleCompletePasswordReset}
      />
    );
  }

  const isAdmin = currentUser.role === 'admin';
  const isStaff = currentUser.role !== 'requester';
  const visibleTab: NavTab = activeTab;
  const showRequestList = activeTab === 'solicitacoes' && (isStaff || !selectedRequestId);
  const showQueueFeedback = (isStaff && activeTab !== 'inicio') || showRequestList || activeTab === 'dashboard' || activeTab === 'calendario';
  const requestDetail = selectedRequestId && selectedRequest?.id === selectedRequestId && <DetalheDemandaModal
    inline={!isStaff}
    initialApproval={initialApproval}
    onRefresh={updateRequest}
    key={selectedRequestId + ':' + initialApproval}
    request={selectedRequest}
    isOpen
    onClose={() => isStaff ? setSelectedRequestId(null) : navigatePortal(detailReturnTab.current)}
    currentUser={currentUser}
    isAdmin={isAdmin}
    users={users}
    departments={departments}
    onUpdateStatus={handleUpdateStatus}
    onAssignRequest={handleAssignRequest}
    onAddComment={handleAddComment}
    onSubmitApproval={handleSubmitApproval}
  />;

  const pendingApprovalsCount = requests.filter(
    (r) => r.status === 'client_approval' || r.status === 'review'
  ).length;

  const activeCount = requests.filter((r) => r.status !== 'approved').length;


  const getTabTitle = (tab: NavTab) => {
    if (!isStaff && Object.hasOwn(portalTabs, tab)) return portalTabs[tab as PortalTab];
    switch (tab) {
      case 'inicio': return 'Início';
      case 'dashboard': return 'Dashboard de Criação';
      case 'solicitacoes': return 'Gerenciamento de Demandas';
      case 'kanban': return 'Quadro Kanban de Produção';
      case 'aprovacoes': return 'Portal de Validação & Aprovação';
      case 'calendario': return 'Calendário Editorial de Entregas';
      case 'relatorios': return 'Relatórios de Produtividade & SLA';
      case 'configuracoes': return 'Configurações do Sistema';
      case 'publicacoes': return 'Campanhas e comunicados';
      default: return 'BV Creative Hub';
    }
  };

  return (
    <div className="flex h-dvh bg-[#EEF2F7] dark:bg-[#070c16] text-[var(--bv-text)] dark:text-[#F8FAFC] overflow-hidden transition-colors duration-200">
      {isOffline && (
        <div role="status" className="fixed inset-x-3 top-3 z-[100] rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-900 shadow-lg dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
          Você está offline. Os dados exibidos podem estar desatualizados.
        </div>
      )}
      {quickOpen && <QuickSearch onClose={() => setQuickOpen(false)} onOpen={id => {
        setQuickOpen(false);
        openWorkspaceRequest(id);
      }} />}
      {/* Sidebar Navigation */}
      <Sidebar
        isRootAdmin={isAdmin}
        canApprove={isAdmin || currentUser.role==='art_director'}
        activeTab={visibleTab}
        onSelectTab={(tab) => {
          if (isStaff) navigateStaff(tab);
          else if (!navigatePortal(tab as PortalTab)) return;
          setIsMobileMenuOpen(false);
        }}
        pendingApprovalsCount={isStaff ? metrics?.inReviewRequests ?? pendingApprovalsCount : portalSummary?.pendingApprovals ?? 0}
        unreadCount={unreadCount}
        totalActiveCount={metrics ? metrics.totalRequests-metrics.completedRequests : activeCount}
        isAdmin={isStaff}
        isOpen={isMobileMenuOpen}
        onOpen={() => setIsMobileMenuOpen(true)}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div inert={isMobileMenuOpen} className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header
          onQuickSearch={() => setQuickOpen(true)}
          currentUser={currentUser}
          onLogout={handleLogout}
          onOpenProfile={() => isStaff ? setIsProfileOpen(true) : navigatePortal('perfil')}
          notifications={notifications}
          unreadCount={unreadCount}
          notificationError={notificationError}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          pushSupported={pushSupported}
          pushEnabled={pushEnabled}
          pushLoading={pushLoading}
          onTogglePushNotifications={()=>{void handleTogglePushNotifications();}}
          installSupported={Boolean(installPrompt)}
          onInstallApp={()=>{void handleInstallApp();}}
          onOpenNewRequest={handleOpenNewRequest}
          onOpenNotification={openNotification}
          onViewNotifications={!isStaff ? () => navigatePortal('notificacoes') : undefined}
          searchQuery={activeTab === 'solicitacoes' ? searchQuery : ''}
          onSearchChange={q=>{
            if (!isStaff && !navigatePortal('solicitacoes')) return;
            setSearchQuery(q);
            if (isStaff) navigateStaff('solicitacoes');
          }}
          activeTabTitle={getTabTitle(visibleTab)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        {/* Scrollable View Container */}
        <main ref={workspaceRef} data-view={visibleTab} className="hub-workspace relative isolate min-h-0 flex-1 overflow-y-auto">
          <div className="hub-scroll-progress" aria-hidden="true"><span /></div>
          <div className="p-3 sm:p-5 md:p-8">

          <div key={activeTab} className="hub-enter relative z-10 mx-auto max-w-7xl" aria-busy={showQueueFeedback && listLoading}>
            {isStaff && !['inicio', 'solicitacoes', 'publicacoes'].includes(activeTab) && <div className="hub-panel mb-5 flex flex-wrap items-center gap-3 border border-slate-200 bg-white/90 p-3 text-xs text-slate-600 dark:border-white/10 dark:text-slate-300 sm:text-sm">
              <label>Desde <input aria-label="Desde" type="date" value={filters.from ? new Date(filters.from).toLocaleDateString('sv-SE') : ''} onChange={e=>setFilters({...filters,from:e.target.value?new Date(e.target.value+'T00:00:00').toISOString():''})}/></label>
              <label>Até <input aria-label="Até" type="date" value={filters.to ? new Date(filters.to).toLocaleDateString('sv-SE') : ''} onChange={e=>setFilters({...filters,to:e.target.value?new Date(e.target.value+'T23:59:59.999').toISOString():''})}/></label>
              <label><input type="checkbox" checked={filters.archived==='true'} onChange={e=>setFilters({...filters,archived:e.target.checked?'true':'false'})}/> Incluir arquivadas</label>
              <span role="status">{loadedKey === queryKey ? total + ' demandas encontradas' : listError ? 'Dados indisponíveis' : 'Atualizando…'}</span>
            </div>}
            {showQueueFeedback && activeTab !== 'relatorios' && !showRequestList && listLoading && !requests.length && (
              <div className="hub-skeleton-grid" aria-label="Carregando demandas">
                {[0, 1, 2].map((item) => (
                  <div className="hub-skeleton" key={item}>
                    <span /><span /><span />
                  </div>
                ))}
              </div>
            )}
            {showQueueFeedback && listError && <p className="hub-inline-alert mb-4" role="alert">{listError} <button type="button" onClick={()=>void refreshList()}>Tentar novamente</button></p>}
            {['inicio', 'dashboard'].includes(activeTab) && <DeadlineAlerts key={currentUser.id} onOpen={attention => {
              if (!isStaff) return openRequesterList({ attention });
              setSearchQuery('');
              setFilters({ attention });
              navigateStaff('solicitacoes');
            }} />}
            {activeTab === 'dashboard' && (isAdmin || currentUser.role === 'designer' || currentUser.role === 'art_director') && (
              <MyPendingRequests role={currentUser.role}
                key={currentUser.id}
                detailOpen={Boolean(selectedRequestId)}
                onSelectRequest={(id, showApproval) => {setInitialApproval(showApproval);setSelectedRequestId(id);}}
              />
            )}
            <React.Suspense fallback={<PortalLoading label="Carregando página" />}>
              {isStaff && activeTab === 'inicio' && <StaffHome user={currentUser} navigate={navigateStaff}
                detailOpen={Boolean(selectedRequestId)} onSelectRequest={openWorkspaceRequest}
                notifications={notifications} notificationsLoading={notificationLoading} notificationError={notificationError}
                openNotification={openNotification} retryNotifications={() => void refreshNotifications()} />}
              {!isStaff && activeTab === 'inicio' && <PortalHome user={currentUser} summary={portalSummary} onSelectRequest={openWorkspaceRequest}
                summaryError={portalSummaryError} retrySummary={() => void refreshPortalSummary()} notifications={notifications}
                notificationsLoading={notificationLoading} notificationError={notificationError} retryNotifications={() => void refreshNotifications()}
                openRequests={openRequesterList} navigate={navigatePortal} openNotification={openNotification} />}
              {!isStaff && activeTab === 'nova' && <NovaDemandaModal inline isOpen key={copyId ?? campaign?.id ?? 'briefing'} copyId={copyId}
                onClose={() => navigatePortal('inicio')} currentUser={currentUser} departments={departments} request={null}
                campaignId={campaign?.id} campaignName={campaign?.title} onDirtyChange={setFormDirty} onCreate={handleCreateRequest}
                uploadProgress={uploadProgress} onUpdate={handleUpdateRequest} />}
              {!isStaff && activeTab === 'aprovacoes' && <PortalApprovals revision={portalRevision} onOpen={id => openWorkspaceRequest(id, true)} />}
              {activeTab === 'calendario' && <PortalCalendar month={calendarMonth} setMonth={setCalendarMonth}
                requests={loadedKey === queryKey ? requests : []}
                pending={loadedKey !== queryKey && !listError}
                failed={Boolean(listError)}
                onSelectRequest={openWorkspaceRequest}
                onOpen={isStaff ? undefined : id => navigatePortal('calendario', id)} />}
              {!isStaff && activeTab === 'notificacoes' && <PortalNotifications items={notifications} unreadCount={unreadCount} error={notificationError}
                loading={notificationLoading} retry={() => void refreshNotifications()} hasMore={notificationHasMore}
                loadMore={() => void loadMoreNotifications()} mark={handleMarkNotificationRead} markAll={handleMarkAllNotificationsRead} open={openNotification} />}
              {!isStaff && activeTab === 'ajuda' && <PortalHelp navigate={navigatePortal} supportEmail={authStatus?.supportEmail} />}
              {!isStaff && activeTab === 'perfil' && <PortalProfile user={currentUser} theme={theme}
                onThemeChange={setTheme} onPhoto={() => setIsProfileOpen(true)}
                push={{ supported: pushSupported, enabled: pushEnabled, loading: pushLoading, toggle: () => void handleTogglePushNotifications() }} />}
              {isAdmin && activeTab === 'publicacoes' && <PortalPublishing />}
              {isStaff && activeTab === 'dashboard' && loadedKey !== queryKey && !listError && requests.length > 0 && <PortalLoading label="Atualizando painel" />}
              {isStaff && activeTab === 'dashboard' && loadedKey === queryKey && (
                <DashboardView
                  users={users}
                  metricsOverride={metrics}
                  requests={requests}
                  departments={departments}
                  currentUser={currentUser}
                  onSelectRequest={(id) => {setInitialApproval(false);setSelectedRequestId(id);}}
                  onNavigateToTab={navigateStaff}
                  onOpenAttention={(attention) => {
                    setSearchQuery('');
                    setFilters({ ...query, attention });
                    navigateStaff('solicitacoes');
                  }}
                />
              )}

              {!isStaff && activeTab === 'dashboard' && (
                <CollaboratorDashboardView
                  requests={requests}
                  currentUser={currentUser}
                  filters={filters}
                  onFiltersChange={setFilters}
                  onSelectRequest={openWorkspaceRequest}
                  onNavigateToRequests={openRequesterList}
                  onOpenNewRequest={handleOpenNewRequest}
                />
              )}

              {!isStaff && selectedRequestId && (
                detailError ? <div className="space-y-3">
                  <Button variant="ghost" onClick={() => navigatePortal(detailReturnTab.current)}>Voltar</Button>
                  <PortalError message={detailError} onRetry={() => setDetailAttempt(value => value + 1)} />
                </div> : requestDetail || <PortalLoading label="Carregando solicitação" />
              )}
              {showRequestList && (
                <>
                <SolicitacoesView
                  canCreate={!isStaff}
                  pending={loadedKey !== queryKey || (listLoading && !requests.length)}
                  failed={Boolean(listError)}
                  total={total}
                  filters={filters}
                  onFiltersChange={setFilters}
                  requests={requests}
                  departments={departments}
                  currentUserId={currentUser.id}
                  currentUserRole={currentUser.role}
                  isAdmin={isAdmin}
                  onSelectRequest={openWorkspaceRequest}
                  users={users}
                  onDelegated={() => setPortalRevision(value => value + 1)}
                  onDuplicate={id => navigatePortal('nova', id)}
                  onEditRequest={handleEditRequest}
                  onDeleteRequest={handleDeleteRequest}
                  onOpenNewRequest={handleOpenNewRequest}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                />
                </>
              )}

              {isStaff && activeTab === 'kanban' && (
                <KanbanView
                  requests={requests}
                  departments={departments}
                  currentUser={currentUser}
                  onSelectRequest={(id) => {setInitialApproval(false);setSelectedRequestId(id);}}
                  onUpdateStatus={handleUpdateStatus}
                />
              )}

              {(isAdmin || currentUser.role==='art_director') && activeTab === 'aprovacoes' && (
                <AprovacoesView
                  requests={requests.filter(r=>!r.archived_at && canReview(currentUser,r))}
                  onSubmitApproval={handleSubmitApproval}
                  onSelectRequest={(id) => {setInitialApproval(false);setSelectedRequestId(id);}}
                />
              )}

              {isStaff && activeTab === 'relatorios' && !listError && (
                loadedKey === queryKey && metrics
                  ? <RelatoriosView metrics={metrics} filters={query} />
                  : <PortalLoading label="Atualizando relatório" />
              )}

              {isAdmin && activeTab === 'configuracoes' && (
                <ConfiguracoesView
                  departments={departments}
                  users={users}
                  databaseConfigured={authStatus?.configured ?? false}
                  onSaveDepartment={handleSaveDepartment}
                  onUserUpdated={handleUserUpdated}
                />
              )}
            </React.Suspense>
            {showRequestList && loadedKey === queryKey && nextCursor && !listLoading && (
              <div className="flex justify-center py-5">
                <Button
                  variant="outline"
                  loading={loadMoreLoading}
                  onClick={async()=>{
                    const revision = requestListRevision.current;
                    pendingPage.current = queryKey;
                    setLoadMoreLoading(true);
                    try {
                      const page=await apiClient.getRequests({...query,cursor:nextCursor,limit:String(pageSize)}, listController.current?.signal);
                      if (revision === requestListRevision.current) {
                        range.current.size += page.requests.length;
                        setListError('');
                        setTotal(page.total);
                        setRequests(previous=>[...previous,...page.requests.map(summary)]);
                        setNextCursor(page.nextCursor);
                      }
                    } catch {
                      if (revision === requestListRevision.current) setListError('Não foi possível carregar a próxima página. Tente novamente.');
                    } finally {
                      pendingPage.current = '';
                      setLoadMoreLoading(false);
                    }
                  }}
                >
                  Carregar mais demandas
                </Button>
              </div>
            )}
          </div>
          </div>
        </main>
      </div>

      {createdRequest && <Modal isOpen title="Solicitação enviada" maxWidth="sm" onClose={() => setCreatedRequest(null)}>
        <p className="text-sm">A solicitação <strong className="font-mono">{createdRequest.code}</strong> foi registrada e aguarda triagem da equipe criativa.</p>
        {!!createdRequest.failedFiles.length && <p role="alert" className="hub-inline-alert mt-3 break-words">
          O envio destes anexos falhou: {createdRequest.failedFiles.join(', ')}. Você pode reenviá-los pela aba Arquivos.
        </p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button type="button" data-initial-focus className="min-h-11" onClick={() => setCreatedRequest(null)}>Ver solicitação</Button>
        </div>
      </Modal>}
      {isProfileOpen && <ProfilePhotoModal name={currentUser.name} url={currentUser.avatar_url}
        onClose={() => setIsProfileOpen(false)}
        onChange={avatar_url => setCurrentUser(user => user?.id === currentUser.id ? { ...user, avatar_url } : user)}
      />}
      <React.Suspense fallback={null}>
      {currentUser.role === 'requester' && editingRequest && <NovaDemandaModal
        key={editingRequest.id}
        isOpen
        onClose={() => {
          setEditingRequestId(null);
        }}
        departments={departments}
        currentUser={currentUser}
        request={editingRequest}
        onCreate={handleCreateRequest}
        onUpdate={handleUpdateRequest}
      />}

      {isStaff && requestDetail}
      {isStaff && selectedRequestId && detailError && <Modal isOpen title="Solicitação indisponível" onClose={() => setSelectedRequestId(null)}>
        <PortalError message={detailError} onRetry={() => setDetailAttempt(value => value + 1)} />
      </Modal>}
      {!isStaff && publicationId && <PublicationDetail id={publicationId} onClose={() => navigatePortal(activeTab as PortalTab)}
        onCreateRequest={item => { if (navigatePortal('nova')) setCampaign(item); }} />}
      </React.Suspense>
    </div>
  );
}

function summary(row:CreativeRequest):CreativeRequest {
  return {...row,adjustments_requested:row.adjustments_requested ?? (row.status === 'in_progress' && row.approvals?.at(-1)?.decision === 'changes_requested'),description:'',briefing:{target_audience:'',key_message:'',specs:'',mandatory_elements:[],reference_links:[]},comments:[],versions:[],approvals:[]};
}
