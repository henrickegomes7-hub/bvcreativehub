import test from 'node:test';
import assert from 'node:assert/strict';
import type { CreativeRequest, UserProfile } from '../types';
import { summarizeWorkload } from './workload.js';

const now = new Date('2026-12-18T12:00:00Z');
function item(id: string, overrides: Partial<CreativeRequest> = {}) {
  return { id, status: 'in_progress', deadline: '2026-12-22T12:00:00Z', approvals: [], ...overrides } as CreativeRequest;
}

test('workload groups by ID, sorts deadlines, includes idle designers and excludes completed and archived work', () => {
  const users = ['a', 'b'].map(id => ({ id, name: 'Alex', role: 'designer' } as UserProfile));
  const { groups } = summarizeWorkload([
    item('1', { assignee_id: 'a', status: 'review' }),
    item('2', { assignee_id: 'a', deadline: '2026-12-18T18:00:00Z' }),
    item('3', { deadline: '2026-12-17T12:00:00Z' }),
    item('4', { status: 'approved' }),
    item('5', { archived_at: now.toISOString() }),
  ], users, now);
  assert.deepEqual(groups.map(group => [group.id, group.items.map(row => row.id), group.atRisk]),
    [['a', ['2', '1'], 1], ['', ['3'], 1], ['b', [], 0]]);
});

test('formal requests for changes count once even across multiple rounds and after completion', () => {
  const changes = { decision: 'changes_requested' } as CreativeRequest['approvals'][number];
  const { reviewed, rework } = summarizeWorkload([
    item('1', { status: 'approved', approvals: [changes, changes] }),
    item('2', { has_review: true, had_changes_requested: true }),
    item('3', { has_review: true, current_version: 3, first_time_approved: false }),
    item('4', { current_version: 2 }),
    item('5', { archived_at: now.toISOString(), has_review: true, had_changes_requested: true }),
  ], [], now);
  assert.equal(reviewed, 3);
  assert.deepEqual(rework.map(row => row.id), ['1', '2']);
});
