export const portalTabs = {
  inicio: 'Início',
  dashboard: 'Meu Dashboard',
  nova: 'Nova Solicitação',
  solicitacoes: 'Minhas Solicitações',
  aprovacoes: 'Aprovações',
  calendario: 'Calendário de Campanhas',
  notificacoes: 'Notificações',
  ajuda: 'Central de Ajuda',
  perfil: 'Meu Perfil',
} as const;

export type PortalTab = keyof typeof portalTabs;

export function staffTab(hash: string, role: string) {
  const tab = hash.startsWith('#equipe/') ? hash.slice('#equipe/'.length) : '';
  if (['inicio', 'dashboard', 'solicitacoes', 'kanban', 'calendario', 'relatorios'].includes(tab)) {
    return tab as 'inicio' | 'dashboard' | 'solicitacoes' | 'kanban' | 'calendario' | 'relatorios';
  }
  if (tab === 'aprovacoes' && ['admin', 'art_director'].includes(role)) return tab;
  if ((tab === 'configuracoes' || tab === 'publicacoes') && role === 'admin') return tab;
  return 'inicio';
}

export function portalRoute(hash: string): { tab: PortalTab; id?: string; approval?: boolean } {
  const [prefix, tab, id, section] = hash.slice(1).split('/');
  if (prefix !== 'portal' || !tab || !Object.hasOwn(portalTabs, tab)) return { tab: 'inicio' };
  if (id && ['solicitacoes', 'calendario', 'inicio', 'nova'].includes(tab) && /^[a-f0-9-]{36}$/i.test(id)) {
    return { tab: tab as PortalTab, id, approval: section === 'parecer' };
  }
  return { tab: tab as PortalTab };
}

export function portalHash(tab: PortalTab, id?: string, approval?: boolean) {
  return '#portal/' + tab + (id ? '/' + id + (approval ? '/parecer' : '') : '');
}
