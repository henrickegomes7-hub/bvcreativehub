import type { ApprovalDecision, RequestStatus } from './index';

export type PortalContentKind = 'campaign' | 'announcement';
export type PortalContentState = 'draft' | 'published' | 'archived';
export interface PortalContentInput {
  kind: PortalContentKind;
  title: string;
  description: string;
  category: string;
  guidance: string;
  starts_on: string | null;
  ends_on: string | null;
  featured: boolean;
  notify: boolean;
}

export interface PortalContent extends PortalContentInput {
  id: string;
  state: PortalContentState;
  published_at: string | null;
  updated_at: string;
  has_cover: boolean;
}

export interface PortalSummary {
  total: number;
  counts: Partial<Record<RequestStatus, number>>;
  overdue: number;
  upcoming: number;
  pendingApprovals: number;
  months: { month: string; count: number }[];
  categories: { format: string; count: number }[];
}

export interface PortalApproval {
  request_id: string;
  title: string;
  code: string;
  version: number;
  date: string;
  decision: 'pending' | ApprovalDecision;
  feedback: string;
  file_name?: string;
}

export type PortalTheme = 'light' | 'dark';
