import assert from 'node:assert/strict';
import test from 'node:test';
import { notificationMessage } from '../apps/back-end/support/src/lib/notification-message';

test('Customer notifications work without a login or private portal link', () => {
  for (const kind of ['ticket_created', 'ticket_reply', 'ticket_status']) {
    const result = notificationMessage(
      kind,
      {
        reference: 'HEX-2026-00000001',
        ticketId: 'private-id',
        status: 'waiting_customer',
        author: 'Support Agent',
        body: 'Please confirm your invoice reference.',
      },
      'https://support.example.test',
    );
    assert.match(result.text, /HEX-2026-00000001/);
    assert.doesNotMatch(result.text, /sign in|\/tickets\/|private-id/i);
    if (kind === 'ticket_reply')
      assert.match(result.text, /Please confirm your invoice reference\./);
  }
});

test('Staff alerts and password recovery keep their intended destinations', () => {
  const alert = notificationMessage(
    'sla_breach',
    { reference: 'HEX-1', kind: 'first response' },
    'https://support.example.test',
  );
  assert.match(alert.text, /https:\/\/support.example.test\/internal\/tickets/);
  const recovery = notificationMessage(
    'verification',
    { text: 'Recovery code: 123456', subject: 'Recovery' },
    'https://support.example.test',
  );
  assert.equal(recovery.text, 'Recovery code: 123456');
});
