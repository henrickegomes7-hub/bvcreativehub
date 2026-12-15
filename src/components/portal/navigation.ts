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

export function portalRoute(hash: string): { tab: PortalTab; id?: string; approval?: boolean } {
  const [prefix, tab, id, section] = hash.slice(1).split('/');
  if (prefix !== 'portal' || !tab || !Object.hasOwn(portalTabs, tab)) return { tab: 'inicio' };
  if (id && ['solicitacoes', 'calendario', 'inicio'].includes(tab) && /^[a-f0-9-]{36}$/i.test(id)) {
    return { tab: tab as PortalTab, id, approval: section === 'parecer' };
  }
  return { tab: tab as PortalTab };
}

export function portalHash(tab: PortalTab, id?: string, approval?: boolean) {
  return '#portal/' + tab + (id ? '/' + id + (approval ? '/parecer' : '') : '');
}
