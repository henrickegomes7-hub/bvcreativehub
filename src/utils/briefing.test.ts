import test from 'node:test';
import assert from 'node:assert/strict';
import { draftStorageKey, parseModels, reusableFields } from './briefing.js';

test('draft keys keep older drafts available and isolate campaigns and users', () => {
  assert.equal(draftStorageKey('user'), 'bv_creative_request_draft:user');
  assert.equal(new Set([draftStorageKey('a'), draftStorageKey('b'), draftStorageKey('a', 'x'),
    draftStorageKey('a', 'y'), draftStorageKey('b', 'x')]).size, 5);
});

test('briefing models retain print dimensions but exclude personal and one-off fields on save and restore', () => {
  const reusable = { description: 'Evento', format: 'Cartaz', 'briefing.print_width': '20', 'briefing.print_unit': 'cm' };
  const fields = { ...reusable, title: 'Evento A', deadline: '2026', department_id: 'a', priority: 'high',
    'briefing.delivery_email': 'test@example.org', 'briefing.delivery_whatsapp': '00000000000' };
  assert.deepEqual(reusableFields(fields), reusable);
  assert.deepEqual(parseModels(JSON.stringify([{ name: 'Eventos', fields }])), [{ name: 'Eventos', fields: reusable }]);
});

test('invalid models cannot overwrite the request format', () => {
  assert.deepEqual(parseModels(null), []);
  assert.throws(() => parseModels('[{"name":"Teste","fields":{"format":"invalid"}}]'));
  assert.throws(() => parseModels('null'));
});
