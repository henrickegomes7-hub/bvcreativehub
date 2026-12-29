import assert from 'node:assert/strict';
import test from 'node:test';
import { allowedPushEndpoint } from '../backend/pushDestination.js';

test('only HTTPS subscriptions at supported browser push providers are eligible for delivery', () => {
  for (const host of ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'wns2-east.notify.windows.com']) {
    assert.equal(allowedPushEndpoint('https://' + host + '/synthetic-id'), true);
  }
  for (const value of [undefined, '', 'https://example.invalid/id', 'http://fcm.googleapis.com/id',
    'https://fcm.googleapis.com:9000/id', 'https://user@fcm.googleapis.com/id']) {
    assert.equal(allowedPushEndpoint(value), false);
  }
});
