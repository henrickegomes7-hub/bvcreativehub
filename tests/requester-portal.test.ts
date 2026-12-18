import assert from 'node:assert/strict';
import test from 'node:test';
import { readPortalContent } from '../backend/portalRoutes.js';
import { portalHash, portalRoute, staffTab } from '../src/components/portal/navigation.js';
import { belongsToCampaign, groupDeliveries, calendarDate, campaignOnDate, monthGrid, shiftMonth, validCalendarDate } from '../src/utils/portal.js';
import { canReviewOwnMaterial } from '../src/utils/requestRules.js';
import type { CreativeRequest } from '../src/types/index.js';

test('staff navigation restores only destinations permitted for the current role', () => {
  assert.equal(staffTab('#equipe/publicacoes', 'admin'), 'publicacoes');
  assert.equal(staffTab('#equipe/publicacoes', 'art_director'), 'inicio');
  assert.equal(staffTab('#equipe/aprovacoes', 'art_director'), 'aprovacoes');
  assert.equal(staffTab('#equipe/aprovacoes', 'designer'), 'inicio');
  assert.equal(staffTab('#portal/perfil', 'admin'), 'inicio');
  assert.equal(staffTab('#equipe/kanban', 'designer'), 'kanban');
});

test('requester routes allow deep links and preserve unrelated authentication hashes', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  assert.deepEqual(portalRoute(portalHash('nova', id)), { tab: 'nova', id, approval: false });
  assert.deepEqual(portalRoute('#portal/nova/invalid'), { tab: 'nova' });
  assert.deepEqual(portalRoute(portalHash('solicitacoes', id, true)), { tab: 'solicitacoes', id, approval: true });
  assert.deepEqual(portalRoute('#portal/configuracoes'), { tab: 'inicio' });
  assert.deepEqual(portalRoute('#portal/solicitacoes/../anything'), { tab: 'solicitacoes' });
  assert.deepEqual(portalRoute('#invitation=some-token'), { tab: 'inicio' });
});

test('campaign dates handle February, year boundaries and São Paulo civil dates', () => {
  assert.equal(validCalendarDate('2028-02-29'), true);
  assert.equal(validCalendarDate('2027-02-29'), false);
  assert.equal(validCalendarDate('2026-04-31'), false);
  assert.equal(monthGrid('2028-02').end, '2028-02-29');
  assert.equal(monthGrid('2027-02').end, '2027-02-28');
  assert.equal(monthGrid('2026-04').end, '2026-04-30');
  assert.equal(monthGrid('2026-12').end, '2026-12-31');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(calendarDate(new Date('2026-12-16T01:00:00Z')), '2026-12-15');
  const event = { starts_on: '2026-12-31', ends_on: '2027-01-02' };
  assert.equal(campaignOnDate(event, '2027-01-01'), true);
  assert.equal(campaignOnDate(event, '2027-01-03'), false);
});

test('portal content validates campaign range and discards publication state in edit payloads', () => {
  const input = { kind: 'campaign', title: ' Campanha ', description: 'Orientação', category: 'Evento',
    guidance: '', starts_on: '2026-12-20', ends_on: '2026-12-21', featured: true, notify: true };
  assert.deepEqual(readPortalContent({ ...input, state: 'published', id: 'unexpected' }), { ...input, title: 'Campanha' });
  assert.equal(readPortalContent({ ...input, ends_on: '2026-12-19' }), null);
  assert.equal(readPortalContent({ ...input, starts_on: '2026-11-31' }), null);
  assert.deepEqual(readPortalContent({ ...input, kind: 'announcement' }), {
    ...input, kind: 'announcement', title: 'Campanha', starts_on: null, ends_on: null,
  });
});

test('requester approvals require ownership, a linked current version and the correct stage', () => {
  const owner = { id: 'requester-1', role: 'requester' as const };
  const request = { requester_id: owner.id, status: 'client_approval', current_version: 2,
    versions: [{ version_number: 1, file_id: 'old' }, { version_number: 2, file_id: 'current' }] } as CreativeRequest;
  assert.equal(canReviewOwnMaterial(owner, request), true);
  assert.equal(canReviewOwnMaterial({ ...owner, id: 'another-user' }, request), false);
  assert.equal(canReviewOwnMaterial(owner, { ...request, status: 'review' }), false);
  assert.equal(canReviewOwnMaterial(owner, { ...request, current_version: 3 }), false);
  assert.equal(canReviewOwnMaterial(owner, { ...request, archived_at: '2026-12-15T12:00:00Z' }), false);
});

test('editorial calendar groups deadlines by Brasilia date in chronological order', () => {
  const grouped = groupDeliveries([
    { id: 'late', deadline: '2027-01-01T02:59:00Z' },
    { id: 'next', deadline: '2027-01-01T03:00:00Z' },
    { id: 'early', deadline: '2026-12-31T17:00:00Z' },
    { id: 'invalid', deadline: 'missing' },
  ] as CreativeRequest[]);
  assert.equal(grouped.size, 2);
  assert.deepEqual(grouped.get('2026-12-31')?.map(item => item.id), ['early', 'late']);
  assert.equal(grouped.get('2027-01-01')?.[0].id, 'next');
});

test('campaign links survive renaming and fall back to the name only for legacy briefings', () => {
  const campaign = { id: 'one', title: 'Festival BV' };
  assert.equal(belongsToCampaign({ campaign_id: 'one', campaign_name: 'Old' } as CreativeRequest, campaign), true);
  assert.equal(belongsToCampaign({ campaign_id: 'two', campaign_name: campaign.title } as CreativeRequest, campaign), false);
  assert.equal(belongsToCampaign({ briefing: { campaign_name: 'festival bv ' } } as CreativeRequest, campaign), true);
});
