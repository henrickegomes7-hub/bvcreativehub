import test from 'node:test';
import assert from 'node:assert/strict';
import { readFavorites } from '../src/components/solicitacoes/FavoriteFilters.js';
import { editChanges } from '../src/utils/requestHistory.js';

test('favorites restore searches and filters without importing pagination or invalid dates', () => {
  const query = { q: 'Campanha', status: 'review', attention: 'due', archived: 'true', from: '2026-12-20T00:00:00Z' };
  const stored = [{ name: 'Fila', query: { ...query, to: 'invalid', cursor: 'old', limit: '1', sort: 1 } }];
  assert.deepEqual(readFavorites(JSON.stringify(stored)), [{ name: 'Fila', query }]);
  assert.deepEqual(readFavorites(null), []);
  assert.throws(() => readFavorites('[null]'));
});

test('timeline describes individual changes and omits unchanged data and contact values', () => {
  const result = editChanges({
    before: { title: 'A', priority: 'low', briefing: { target_audience: 'BV', delivery_email: 'a@example.org' } },
    after: { title: 'A', priority: 'high', briefing: { target_audience: 'Grupo', delivery_email: 'b@example.org' } },
  }, []);
  assert.deepEqual(result, [
    { label: 'Prioridade', before: 'Baixa', after: 'Alta' },
    { label: 'Público-alvo', before: 'BV', after: 'Grupo' },
    { label: 'E-mail de entrega', before: '', after: '' },
  ]);
});

test('timeline tolerates older events and equivalent timestamps', () => {
  assert.deepEqual(editChanges({}, []), []);
  assert.deepEqual(editChanges({
    before: { deadline: '2026-12-20T15:00:00Z' },
    after: { deadline: '2026-12-20T12:00:00-03:00' },
  }, []), []);
});
