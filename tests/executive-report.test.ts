import assert from 'node:assert/strict';
import test from 'node:test';
import type { CreativeRequest } from '../src/types/index.js';
import { approvalDuration, calculateProductivityMetrics } from '../src/utils/workflow.js';
import { executiveCsv, executiveReport } from '../src/utils/executiveReport.js';
import { restoreSections } from '../src/components/dashboard/DashboardSections.js';

function delivery(minutes: number, decision = 'approved', version = 2) {
  const sent = Date.parse('2026-12-01T15:00:00Z');
  return {
    status: 'approved', current_version: 2, department_id: 'a',
    versions: [{ version_number: 1, created_at: '2026-11-01T15:00:00Z' },
      { version_number: 2, created_at: new Date(sent).toISOString() }],
    approvals: [{ version_number: 1, decision: 'changes_requested' },
      { version_number: version, decision, created_at: new Date(sent + minutes * 60000).toISOString() }],
  } as CreativeRequest;
}

test('approval time uses final-version timestamps and excludes rejected, incomplete and mismatched pairs', () => {
  const requests = [
    delivery(30), delivery(140, 'approved_with_notes'), delivery(100, 'changes_requested'),
    delivery(-1), delivery(500, 'approved', 1), { ...delivery(300), versions: [] },
    { ...delivery(10), status: 'in_progress' as const },
  ];
  const metrics = calculateProductivityMetrics(requests, []);
  assert.equal(metrics.measuredApprovals, 2);
  assert.equal(metrics.avgApprovalMinutes, 85);
  assert.equal(approvalDuration(metrics.avgApprovalMinutes), '1 h 25 min');
  assert.equal(approvalDuration(calculateProductivityMetrics([], []).avgApprovalMinutes), 'Sem dados');
  assert.equal(approvalDuration(calculateProductivityMetrics([delivery(0)], []).avgApprovalMinutes), '0 min');
});

test('department rank includes unknown departments, counts deliveries and orders ties by name', () => {
  const metrics = calculateProductivityMetrics([
    delivery(80), { ...delivery(10), status: 'in_progress' }, { ...delivery(0), department_id: 'missing' },
    { ...delivery(0), department_id: 'b' },
  ], [{ id: 'b', name: 'Eventos', color: '' }, { id: 'a', name: 'Vendas', color: '' }]);
  const report = executiveReport(metrics, { archived: 'true' });
  assert.deepEqual(report.ranking.map(r => [r.department, r.count, r.completed, r.share]), [
    ['Vendas', 2, 1, '50%'], ['Eventos', 1, 1, '25%'], ['Sem departamento identificado', 1, 1, '25%'],
  ]);
  assert.match(report.scope, /Inclui arquivadas/);
});

test('executive export includes the selected scope and escapes spreadsheet formulas', () => {
  const metrics = calculateProductivityMetrics([delivery(75)], [{ id: 'a', name: '=1+2', color: '' }]);
  const csv = executiveCsv(executiveReport(metrics, { from: '2026-12-02T12:00:00' }));
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /Desde 02\/12\/2026/);
  assert.ok(csv.includes("'=1+2"));
  assert.ok(csv.includes('1 h 15 min'));
  assert.ok(!csv.includes('2026-11-01T'));
});

test('dashboard restores order and visibility, adds new sections and prevents an empty panel', () => {
  const ids = ['summary', 'deadlines', 'workload'];
  const raw = JSON.stringify([{ id: 'deadlines', hidden: true }, { id: 'obsolete' }, { id: 'deadlines' }]);
  assert.deepEqual(restoreSections(ids, raw), [
    { id: 'deadlines', hidden: true }, { id: 'summary', hidden: false }, { id: 'workload', hidden: false },
  ]);
  assert.deepEqual(restoreSections(ids, 'broken'), restoreSections(ids, null));
  assert.deepEqual(restoreSections(['a'], '[{"id":"a","hidden":true}]'), [{ id: 'a', hidden: false }]);
});
