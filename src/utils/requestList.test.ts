import test from 'node:test';
import assert from 'node:assert/strict';
import { readRequestRange, requestQuery } from './requestList.js';

test('only visible filters affect boards, reports and dashboards', () => {
  const filters = { from: '2026-12-01', archived: 'true', attention: 'critical', category: 'Video', status: 'review', sort: 'oldest' };
  for (const tab of ['kanban', 'relatorios', 'dashboard', 'aprovacoes', 'calendario']) {
    assert.deepEqual(requestQuery(tab, filters, 'briefing', false), { from: filters.from, archived: 'true' });
  }
  assert.deepEqual(requestQuery('dashboard', filters, 'briefing', true), { from: filters.from });
  assert.deepEqual(requestQuery('solicitacoes', filters, ' briefing ', false), { ...filters, q: 'briefing' });
});

test('default selections are omitted without dropping literal searches', () => {
  const filters = { status: 'all', archived: 'false', from: '', department_id: 'all' };
  assert.deepEqual(requestQuery('solicitacoes', filters, '  ', true), {});
  assert.deepEqual(requestQuery('solicitacoes', filters, 'all', false), { q: 'all' });
});

test('refresh preserves the expanded range and returns the next usable cursor', async () => {
  const limits: number[] = [];
  const page = await readRequestRange(async ({ cursor, limit, priority }) => {
    assert.equal(priority, 'high');
    limits.push(Number(limit));
    const start = Number(cursor || 0);
    return { requests: Array.from({ length: Number(limit) }, (_, i) => start + i),
      total: 500, nextCursor: String(start + Number(limit)) };
  }, { priority: 'high' }, 250, new AbortController().signal);
  assert.deepEqual(limits, [200, 50]);
  assert.equal(page.nextCursor, '250');
  assert.deepEqual(page.requests, Array.from({ length: 250 }, (_, i) => i));
});

test('complete views include the last partial page', async () => {
  const page = await readRequestRange(async ({ cursor }) => cursor
    ? { requests: [3], nextCursor: null, total: 3 }
    : { requests: [1, 2], nextCursor: 'next', total: 3 },
    {}, Infinity, new AbortController().signal);
  assert.deepEqual(page.requests, [1, 2, 3]);
  assert.equal(page.nextCursor, null);
});

test('stale and non-advancing responses cannot replace the queue', async () => {
  const controller = new AbortController();
  await assert.rejects(readRequestRange(async () => {
    controller.abort();
    return { requests: [1], nextCursor: null, total: 1 };
  }, {}, 50, controller.signal), { name: 'AbortError' });
  await assert.rejects(readRequestRange(async () => ({
    requests: [1], nextCursor: 'same', total: 2,
  }), {}, Infinity, new AbortController().signal), /paginação/);
});
