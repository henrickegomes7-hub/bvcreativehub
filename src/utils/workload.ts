import type { CreativeRequest, UserProfile } from '../types';
import { getSlaStatus } from './sla.js';

type Group = { id: string; name: string; items: CreativeRequest[]; atRisk: number };

export function summarizeWorkload(requests: CreativeRequest[], users: UserProfile[], now = new Date()) {
  const groups = new Map<string, Group>();
  const rework: CreativeRequest[] = [];
  let reviewed = 0;
  for (const user of users) {
    if (user.role === 'designer' && user.active !== false) {
      groups.set(user.id, { id: user.id, name: user.name, items: [], atRisk: 0 });
    }
  }
  for (const request of requests) {
    if (request.archived_at) continue;
    const changes = request.had_changes_requested ?? request.approvals.some(item => item.decision === 'changes_requested');
    if (changes || request.has_review || request.approvals.length) reviewed++;
    if (changes) rework.push(request);
    if (request.status === 'approved') continue;
    const id = request.assignee_id || '';
    const group = groups.get(id) ?? {
      id, name: id ? request.assignee_name || 'Responsável sem nome' : 'Sem responsável',
      items: [] as CreativeRequest[], atRisk: 0,
    };
    group.items.push(request);
    const sla = getSlaStatus(request.deadline, false, now);
    if (sla.status === 'critical' || sla.status === 'overdue') group.atRisk++;
    groups.set(id, group);
  }
  const ordered = [...groups.values()].sort((a, b) =>
    b.items.length - a.items.length || b.atRisk - a.atRisk || a.name.localeCompare(b.name, 'pt-BR'));
  const deadline = (item: CreativeRequest) => Date.parse(item.deadline) || Infinity;
  for (const group of ordered) group.items.sort((a, b) => deadline(a) - deadline(b));
  return { groups: ordered, reviewed, rework };
}
