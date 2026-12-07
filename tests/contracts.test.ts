import assert from 'node:assert/strict';
import test from 'node:test';
import { businessDeadline } from '@hex-support/api/sla';
import {
  type Actor,
  articleSchema,
  canReadTicket,
  canTransition,
  publicTicketSchema,
  settingsSchema,
  ticketSchema,
} from '@hex-support/contracts';

const customer: Actor = {
  id: '11111111-1111-4111-8111-111111111111',
  tenantId: 'tenant-a',
  name: 'Customer',
  email: 'customer@example.test',
  staffRole: null,
};
const staff: Actor = {
  ...customer,
  id: '22222222-2222-4222-8222-222222222222',
  tenantId: 'hex-support',
  staffRole: 'agent',
};
const settings = settingsSchema.parse({
  timezone: 'UTC',
  workdays: [1, 2, 3, 4, 5],
  startHour: 8,
  endHour: 17,
  holidays: [],
  firstResponseMinutes: { low: 480, normal: 240, high: 60, urgent: 30 },
  resolutionMinutes: { low: 2400, normal: 1440, high: 480, urgent: 240 },
  autoCloseDays: 7,
});
test('Ticket authorization requires both tenant and requester, or a support role', () => {
  assert.equal(
    canReadTicket(customer, {
      tenant_id: 'tenant-a',
      requester_id: customer.id,
    }),
    true,
  );
  assert.equal(
    canReadTicket(customer, {
      tenant_id: 'tenant-b',
      requester_id: customer.id,
    }),
    false,
  );
  assert.equal(
    canReadTicket(customer, { tenant_id: 'tenant-a', requester_id: staff.id }),
    false,
  );
  assert.equal(
    canReadTicket(staff, { tenant_id: 'tenant-b', requester_id: customer.id }),
    true,
  );
  assert.equal(
    canReadTicket(
      { ...staff, staffRole: 'editor' },
      { tenant_id: 'tenant-b', requester_id: customer.id },
    ),
    false,
  );
});
test('Customer can reopen resolved tickets, but cannot assign workflow states', () => {
  assert.equal(canTransition(customer, 'resolved', 'in_progress'), true);
  assert.equal(canTransition(customer, 'open', 'resolved'), false);
  assert.equal(canTransition(staff, 'open', 'in_progress'), true);
  assert.equal(canTransition(staff, 'closed', 'in_progress'), false);
});
test('Ticket validation rejects blank content and oversized descriptions', () => {
  assert.equal(
    ticketSchema.safeParse({
      subject: '   ',
      description: 'A valid description',
      category: 'invoices',
    }).success,
    false,
  );
  assert.equal(
    ticketSchema.safeParse({
      subject: 'A subject',
      description: 'x'.repeat(20001),
      category: 'invoices',
    }).success,
    false,
  );
});
test('Public requests require company/contact details and reject private fields and bot submissions', () => {
  const input = {
    subject: 'Invoice assistance',
    description: 'Please help with invoice registration.',
    category: 'invoices',
    companyName: 'Example Trading',
    contactName: 'Test Contact',
    contactEmail: '  PERSON@EXAMPLE.TEST  ',
  };
  assert.equal(
    publicTicketSchema.parse(input).contactEmail,
    'person@example.test',
  );
  for (const change of [
    { companyName: '' },
    { contactEmail: 'invalid' },
    { contactPhone: 'invalid-phone' },
    { status: 'resolved' },
    { tenantId: 'forged' },
    { attachments: [] },
    { website: 'https://spam.example' },
  ]) {
    assert.equal(
      publicTicketSchema.safeParse({ ...input, ...change }).success,
      false,
    );
  }
});
test('Articles reject unsafe video URLs', () => {
  assert.equal(
    articleSchema.safeParse({
      slug: 'valid-guide',
      title: 'Guide',
      summary: 'Summary',
      category: 'invoices',
      body: 'A sufficiently detailed guide.',
      videoUrl: 'javascript:alert(1)',
    }).success,
    false,
  );
});
test('FAQ classification permits concise answers while preserving guide validation', () => {
  const faq = {
    slug: 'example-question',
    title: 'Can I submit without an account?',
    category: 'account',
    body: 'Yes.',
    isFaq: true,
  };
  assert.equal(articleSchema.parse(faq).isFaq, true);
  assert.equal(articleSchema.parse(faq).summary, '');
  assert.equal(
    articleSchema.safeParse({ ...faq, isFaq: false }).success,
    false,
  );
  assert.equal(articleSchema.safeParse({ ...faq, body: ' ' }).success, false);
  assert.equal(
    articleSchema.safeParse({ ...faq, body: 'x'.repeat(10001) }).success,
    false,
  );
  assert.equal(
    articleSchema.safeParse({ ...faq, isFaq: 'true' }).success,
    false,
  );
});
test('SLA counts business hours, skips weekends and holidays', () => {
  assert.equal(
    businessDeadline(
      new Date('2026-11-06T16:00:00Z'),
      120,
      settings,
    ).toISOString(),
    '2026-11-09T09:00:00.000Z',
  );
  assert.equal(
    businessDeadline(new Date('2026-11-06T16:00:00Z'), 120, {
      ...settings,
      holidays: ['2026-11-09'],
    }).toISOString(),
    '2026-11-10T09:00:00.000Z',
  );
});
test('Calendar rejects invalid timezones and empty work weeks', () => {
  assert.equal(
    settingsSchema.safeParse({ ...settings, timezone: 'invalid/timezone' })
      .success,
    false,
  );
  assert.equal(
    settingsSchema.safeParse({ ...settings, workdays: [] }).success,
    false,
  );
});
