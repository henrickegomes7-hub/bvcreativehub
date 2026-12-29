import { CommentInput, ApprovalInput, CreativeRequest, CreativeRequestEditableFields, NotificationItem, RequestFile, UserProfile } from '../types';
import { Department } from '../types';
import type { PortalApproval, PortalContent, PortalContentInput, PortalContentKind, PortalContentState, PortalSummary, PortalTheme } from '../types/portal';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'requester' | 'designer' | 'art_director' | 'admin';
  active?: boolean;
  avatar_url?: string | null;
}

export interface AuthStatus {
  configured: boolean;
  adminSetupRequired: boolean;
  supportEmail?: string;
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly fields?: Record<string,string>) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: 'same-origin',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string; fields?: Record<string,string> } | null;
    throw new ApiError(response.status, body?.error || `Falha na solicitação (${response.status}).`, body?.fields);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const apiClient = {
  getPortalSummary: (filters: Record<string, string> = {}, signal?: AbortSignal) =>
    request<PortalSummary>('/api/requests/portal-summary?' + new URLSearchParams(filters), { signal }),
  getPortalApprovals: (mode: string, page: number, signal?: AbortSignal) =>
    request<{ items: PortalApproval[]; hasMore: boolean }>('/api/requests/portal-approvals?' +
      new URLSearchParams({ mode, page: String(page) }), { signal }),
  getPortalContent: (kind: PortalContentKind, options: Record<string, string> = {}, signal?: AbortSignal) =>
    request<{ items: PortalContent[] }>('/api/portal/content?' + new URLSearchParams({ kind, ...options }), { signal }),
  getPortalPublication: (id: string, signal?: AbortSignal) =>
    request<{ item: PortalContent }>('/api/portal/content/' + encodeURIComponent(id), { signal }),
  getManagedPublications: (signal?: AbortSignal) =>
    request<{ items: PortalContent[] }>('/api/admin/portal-content', { signal }),
  savePublication: (data: PortalContentInput, id?: string) =>
    request<{ item: PortalContent }>('/api/admin/portal-content' + (id ? '/' + encodeURIComponent(id) : ''),
      { method: 'PUT', body: JSON.stringify(data) }),
  updatePublicationCover: (id: string, file: File | null) =>
    request<void>('/api/admin/portal-content/' + encodeURIComponent(id) + '/cover',
      file ? { method: 'PUT', body: file, headers: { 'Content-Type': 'image/jpeg' } } : { method: 'DELETE' }),
  publishContentState: (id: string, state: PortalContentState) =>
    request<{ item: PortalContent }>('/api/admin/portal-content/' + encodeURIComponent(id) + '/state',
      { method: 'PATCH', body: JSON.stringify({ state }) }),
  getPortalPreferences: (signal?: AbortSignal) =>
    request<{ theme: PortalTheme | null }>('/api/portal/preferences', { signal }),
  savePortalTheme: (theme: PortalTheme) =>
    request<{ theme: PortalTheme }>('/api/portal/preferences', { method: 'PUT', body: JSON.stringify({ theme }) }),
  getAuthStatus: () => request<AuthStatus>('/api/auth/status'),
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  uploadProfilePhoto: (image: Blob) => request<{ avatar_url: string }>('/api/profile/photo', {
    method: 'PUT', body: image, headers: { 'Content-Type': 'image/jpeg' },
  }),
  removeProfilePhoto: () => request<void>('/api/profile/photo', { method: 'DELETE' }),
  login: (email: string, password: string) =>
    request<{ user: AuthUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  requestRegistration: (email: string) =>
    request<{ message: string }>('/api/auth/registration/request', { method: 'POST', body: JSON.stringify({ email }) }),
  register: (name: string, email: string, password: string, tokens: { invitationToken?: string; registrationToken?: string }) =>
    request<{ message: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password, ...tokens }) }),
  bootstrapAdmin: (name: string, email: string, password: string, bootstrapToken: string) =>
    request<{ user: AuthUser }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, bootstrapToken }),
    }),
  requestPasswordReset: (email: string) =>
    request<{ message: string }>('/api/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyPasswordResetCode: (email: string, code: string) =>
    request<{ resetToken: string }>('/api/auth/password-reset/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  completePasswordReset: (resetToken: string, password: string) =>
    request<{ message: string }>('/api/auth/password-reset/complete', {
      method: 'POST',
      body: JSON.stringify({ resetToken, password }),
    }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  possibleDuplicates: (title: string, signal: AbortSignal) =>
    request<{ matches: Pick<CreativeRequest, 'id' | 'code' | 'status' | 'format'>[] }>(
      '/api/requests/possible-duplicates', { method: 'POST', body: JSON.stringify({ title }), signal }),
  deadlineAlerts: (signal: AbortSignal) =>
    request<{ due: number; overdue: number }>('/api/requests/deadline-alerts', { signal }),
  delegate: (id: string, action: 'assignee' | 'approver', personId: string, expected: string | null, signal: AbortSignal) =>
    request<{ request: CreativeRequest }>('/api/requests/' + id + '/' + action, {
      method: 'PATCH', signal, body: JSON.stringify({ [action + 'Id']: personId, expected }),
    }),
  getRequests: (filters: Record<string,string> = {}, signal?: AbortSignal) => request<{ requests: CreativeRequest[]; total: number; nextCursor: string | null }>('/api/requests?'+new URLSearchParams(filters), {signal}),
  getRequest: (id:string, signal?: AbortSignal) => request<{request:CreativeRequest}>('/api/requests/'+id, { signal }),
  getMyPendingRequests: (page: number, signal: AbortSignal, category = 'all') =>
    request<{ requests: CreativeRequest[]; hasMore: boolean; total: number }>(`/api/requests/my-pending?page=${page}&category=${encodeURIComponent(category)}`, { signal }),
  metrics: (filters:Record<string,string> = {}, signal?:AbortSignal) => request<import('../types').DashboardMetrics>('/api/requests/metrics?'+new URLSearchParams(filters),{signal}),
  invite: (email:string,role:string) => request('/api/invitations',{method:'POST',body:JSON.stringify({email,role})}),
  invitations: () => request<{invitations:any[]}>('/api/invitations'),
  revokeInvitation: (id:string) => request('/api/invitations/'+id,{method:'DELETE'}),
  updateUser: (id:string,role:string,active:boolean) => request<{user:AuthUser}>('/api/users/'+id,{method:'PATCH',body:JSON.stringify({role,active})}),
  assignApprover: (id:string, approverId:string|null) => request<{request:CreativeRequest}>('/api/requests/'+id+'/approver',{method:'PATCH',body:JSON.stringify({approverId})}),
  lifecycle: (id:string,action:'reopen'|'archive',reason:string) => request<{request:CreativeRequest}>('/api/requests/'+id+'/'+action,{method:'POST',body:JSON.stringify({reason})}),
  getDepartments: () => request<{ departments: Department[] }>('/api/departments'),
  getRequestFiles: (requestId: string) => request<{ files: RequestFile[] }>(`/api/requests/${encodeURIComponent(requestId)}/files`),
  uploadRequestFile: async (requestId: string, file: File) => {
    const response = await fetch(`/api/requests/${encodeURIComponent(requestId)}/files`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
        'X-File-Type': file.type,
      },
      body: file,
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { error?: string } | null;
      throw new ApiError(response.status, body?.error || `Falha ao enviar o arquivo (${response.status}).`);
    }
    return response.json() as Promise<{ file: RequestFile; history: NonNullable<CreativeRequest['history']> }>;
  },
  getNotifications: (signal?: AbortSignal, page = 0) =>
    request<{ notifications: NotificationItem[]; hasMore: boolean; unreadCount: number }>('/api/requests/notifications?page=' + page, { signal }),
  markNotificationRead: (id: string) => request<void>('/api/requests/notifications/' + encodeURIComponent(id) + '/read', { method: 'POST' }),
  markAllNotificationsRead: () => request<void>('/api/requests/notifications/read-all', { method: 'POST' }),
  getPushPublicKey: () => request<{ publicKey: string | null }>('/api/push/vapid-public-key'),
  subscribePush: (subscription: PushSubscription) =>
    request<{ enabled: boolean }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    }),
  unsubscribePush: (endpoint: string) =>
    request<void>('/api/push/subscribe', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint }),
    }),
  getUsers: () => request<{ users: AuthUser[] }>('/api/users'),
  createDepartment: (department: Pick<Department, 'code' | 'name' | 'manager_name' | 'color'>) =>
    request<{ department: Department }>('/api/departments', {
      method: 'POST',
      body: JSON.stringify(department),
    }),
  createRequest: (data: Omit<CreativeRequest, 'id' | 'code' | 'created_at' | 'updated_at' | 'current_version' | 'versions' | 'comments' | 'approvals'>, key?: string) =>
    request<{ request: CreativeRequest }>('/api/requests', { method: 'POST',
      headers: key ? { 'Idempotency-Key': key } : undefined, body: JSON.stringify(data) }),
  updateRequest: (id: string, data: CreativeRequestEditableFields, expectedUpdatedAt: string) =>
    request<{ request: CreativeRequest }>(`/api/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...data, expected_updated_at: expectedUpdatedAt }),
    }),
  deleteRequest: (id: string) =>
    request<void>(`/api/requests/${id}`, { method: 'DELETE' }),
  updateStatus: (id: string, status: CreativeRequest['status'], delivery?: { fileId: string; guidance: string }) =>
    request<{ request: CreativeRequest }>(`/api/requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...delivery }),
    }),
  assignRequest: (id: string, assigneeId: string | null, expected: string | null) =>
    request<{ request: CreativeRequest }>(`/api/requests/${id}/assignee`, {
      method: 'PATCH',
      body: JSON.stringify({ assigneeId, expected }),
    }),
  addComment: (id: string, comment: CommentInput) =>
    request<{ request: CreativeRequest }>(`/api/requests/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify(comment),
    }),
  submitApproval: (id: string, approval: ApprovalInput) =>
    request<{ request: CreativeRequest }>(`/api/requests/${id}/approvals`, {
      method: 'POST',
      body: JSON.stringify(approval),
    }),
};

export function toUserProfile(user: AuthUser, departmentId: string): UserProfile {
  const isAdmin = user.role === 'admin';
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    department_id: departmentId,
    avatar_url: user.avatar_url ?? '',
    title: ({admin:'Administração',requester:'Solicitante',designer:'Executor',art_director:'Aprovador'})[user.role],
  };
}
