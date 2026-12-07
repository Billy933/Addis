import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { hashPassword } from '@mesob/auth-hono/lib/crypto';
import { Pool } from 'pg';

const rootUrl =
  process.env.TEST_DATABASE_URL ||
  'postgresql://chala@127.0.0.1:55438/postgres';
if (
  !['127.0.0.1', 'localhost'].includes(new URL(rootUrl).hostname) ||
  !['55438'].includes(new URL(rootUrl).port)
) {
  throw new Error(
    'Integration tests only run against the disposable localhost:55438 instance',
  );
}
const root = new Pool({ connectionString: rootUrl });
await root.query(
  "DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='hex_support_test') THEN CREATE ROLE hex_support_test LOGIN; END IF; END $$",
);
await root.query(
  'GRANT USAGE ON SCHEMA support,iam TO hex_support_test; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA support,iam TO hex_support_test; GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA support,iam TO hex_support_test',
);
await root.query(
  'TRUNCATE support.idempotency,support.sla_breaches,support.attachments,support.ticket_messages,support.ticket_events,support.conversation_messages,support.conversations,support.tickets,support.article_feedback,support.article_revisions,support.articles,support.incident_updates,support.incident_components,support.incidents,support.health_samples,support.notification_outbox,support.staff_members,support.audit_events,support.rate_limits CASCADE',
);
const runtimeUrl = new URL(rootUrl);
runtimeUrl.username = 'hex_support_test';
process.env.DATABASE_URL = runtimeUrl.toString();
process.env.AUTH_DATABASE_URL = runtimeUrl.toString();
process.env.AUTH_SECRET = 'integration-secret-only-do-not-deploy-0123456789';
process.env.NODE_ENV = 'test';
process.env.APP_URL = 'http://localhost:4175';
process.env.AUTH_CUSTOMER_TENANTS = 'support-test-a,support-test-b';
process.env.AUTH_STAFF_TENANT = 'support-test-staff';
process.env.MONITORING_SECRET = 'integration-monitoring-secret-not-production';
// Never inherit real delivery/storage credentials from an app-local environment.
process.env.RESEND_API_KEY = '';
process.env.EMAIL_FROM = '';
process.env.S3_BUCKET = '';
process.env.SCAN_URL = '';

const password = 'Integration-Only-Password-372!';
const hash = await hashPassword(password);
const ids: Record<string, string> = {};
for (const [key, email, tenant, type] of [
  ['alice', 'alice@example.test', 'support-test-a', 'user'],
  ['bob', 'bob@example.test', 'support-test-a', 'user'],
  ['carol', 'carol@example.test', 'support-test-b', 'user'],
  ['agent', 'agent@example.test', 'support-test-staff', 'admin'],
  ['editor', 'editor@example.test', 'support-test-staff', 'admin'],
  ['basic', 'basic@example.test', 'support-test-staff', 'admin'],
]) {
  await root.query(
    'INSERT INTO iam.tenants(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING',
    [tenant, JSON.stringify({ en: tenant })],
  );
  const existing = await root.query(
    'SELECT id FROM iam.users WHERE tenant_id=$1 AND email=$2',
    [tenant, email],
  );
  const id =
    existing.rows[0]?.id ||
    (
      await root.query(
        'INSERT INTO iam.users(tenant_id,full_name,email,normalized_email,handle,user_type) VALUES($1,$2,$3,$3,$4,$5) RETURNING id',
        [tenant, key, email, `${key}-integration`, [type]],
      )
    ).rows[0].id;
  ids[key] = id;
  await root.query(
    "INSERT INTO iam.accounts(tenant_id,user_id,provider,provider_account_id,password) VALUES($1,$2,'credentials',$3,$4) ON CONFLICT(tenant_id,provider,provider_account_id) DO UPDATE SET password=excluded.password",
    [tenant, id, email, hash],
  );
  if (type === 'admin') {
    await root.query(
      'INSERT INTO support.staff_members(user_id,tenant_id,full_name,email,role) VALUES($1,$2,$3,$4,$5)',
      [
        id,
        tenant,
        key,
        email,
        key === 'editor' ? 'editor' : key === 'basic' ? 'agent' : 'admin',
      ],
    );
  }
}
const { app } = await import('@hex-support/api/app');
const { pool, transaction, rows } = await import('@hex-support/api/db');
// biome-ignore lint/suspicious/noExplicitAny: HTTP responses are intentionally checked at runtime by the integration assertions.
type Result = { status: number; body: any; cookie: string };
async function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    staff?: boolean;
    tenant?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<Result> {
  const response = await app.request(`http://localhost:4180/api${path}`, {
    method: options.method || 'GET',
    headers: {
      origin: 'http://localhost:4175',
      'content-type': 'application/json',
      'x-support-mode': options.staff ? 'staff' : 'customer',
      'x-support-tenant': options.tenant || 'support-test-a',
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...options.headers,
    },
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
  return {
    status: response.status,
    body: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0] || '',
  };
}
async function sitemapIncludes(slug: string) {
  const result = await request('/public/sitemap');
  assert.equal(result.status, 200);
  assert.ok(
    result.body.data.every(
      (entry: Record<string, unknown>) =>
        Object.keys(entry).sort().join(',') === 'locale,published_at,slug',
    ),
  );
  return result.body.data.some(
    (entry: { slug: string }) => entry.slug === slug,
  );
}

async function login(email: string, staff = false, tenant = 'support-test-a') {
  const result = await request(
    `/auth/${staff ? 'staff' : 'customer'}/${tenant}/sign-in`,
    {
      method: 'POST',
      body: { identifier: email, password, rememberMe: false },
      staff,
      tenant,
    },
  );
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.ok(result.cookie);
  return result.cookie;
}
test('Production support workflows and isolation', async (t) => {
  const alice = await login('alice@example.test');
  const bob = await login('bob@example.test');
  const carol = await login('carol@example.test', false, 'support-test-b');
  const agent = await login('agent@example.test', true, 'support-test-staff');
  const editor = await login('editor@example.test', true, 'support-test-staff');
  const basic = await login('basic@example.test', true, 'support-test-staff');
  let id = '';
  let articleId = '';
  let conversationId = '';
  const ticketInput = {
    subject: 'Invoice registration pending',
    description: 'The invoice registration is pending. Please investigate.',
    category: 'invoices',
    priority: 'high',
  };
  await t.test('unauthenticated tickets are rejected', async () => {
    assert.equal((await request('/tickets')).status, 401);
  });
  await t.test('create request and notification atomically', async () => {
    const result = await request('/tickets', {
      method: 'POST',
      cookie: alice,
      body: ticketInput,
      headers: { 'idempotency-key': 'integration-ticket-001' },
    });
    assert.equal(result.status, 201, JSON.stringify(result.body));
    id = result.body.data.id;
    assert.match(result.body.data.reference, /^HEX-\d{4}-\d{8}$/);
    assert.equal(
      (
        await root.query(
          "SELECT count(*)::int AS n FROM support.notification_outbox WHERE kind='ticket_created'",
        )
      ).rows[0].n,
      1,
    );
  });
  await t.test(
    'identical retry reuses ticket; changed retry conflicts',
    async () => {
      const retry = await request('/tickets', {
        method: 'POST',
        cookie: alice,
        body: ticketInput,
        headers: { 'idempotency-key': 'integration-ticket-001' },
      });
      assert.equal(retry.body.data.id, id);
      const changed = await request('/tickets', {
        method: 'POST',
        cookie: alice,
        body: { ...ticketInput, subject: 'Different request' },
        headers: { 'idempotency-key': 'integration-ticket-001' },
      });
      assert.equal(changed.status, 409);
    },
  );
  await t.test(
    'other requester and other tenant cannot read ticket',
    async () => {
      assert.equal(
        (await request(`/tickets/${id}`, { cookie: bob })).status,
        404,
      );
      assert.equal(
        (
          await request(`/tickets/${id}`, {
            cookie: carol,
            tenant: 'support-test-b',
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await request(`/tickets/${id}`, {
            cookie: alice,
            tenant: 'support-test-b',
          })
        ).status,
        401,
      );
    },
  );
  await t.test(
    'staff identity cannot be selected with a customer cookie',
    async () => {
      assert.equal(
        (await request('/agent/overview', { cookie: alice, staff: true }))
          .status,
        401,
      );
    },
  );
  await t.test(
    'internal notes stay private and customer cannot create them',
    async () => {
      assert.equal(
        (
          await request(`/tickets/${id}/messages`, {
            cookie: agent,
            staff: true,
            method: 'POST',
            body: { body: 'Private escalation note', internal: true },
          })
        ).status,
        201,
      );
      const detail = await request(`/tickets/${id}`, { cookie: alice });
      assert.equal(
        detail.body.data.messages.some(
          (message: { internal: boolean }) => message.internal,
        ),
        false,
      );
      assert.equal(
        (
          await request(`/tickets/${id}/messages`, {
            cookie: alice,
            method: 'POST',
            body: { body: 'Forged internal note', internal: true },
          })
        ).status,
        403,
      );
    },
  );
  await t.test(
    'row security hides internal notes using the actual runtime role',
    async () => {
      const visible = await transaction(
        (db) =>
          rows(
            db,
            'SELECT internal FROM support.ticket_messages WHERE ticket_id=$1',
            [id],
          ),
        {
          id: ids.alice,
          tenantId: 'support-test-a',
          name: 'alice',
          email: null,
          staffRole: null,
        },
      );
      assert.equal(visible.length, 1);
      assert.equal(visible[0].internal, false);
    },
  );
  await t.test('optimistic version rejects stale status update', async () => {
    let detail = await request(`/tickets/${id}`, {
      cookie: agent,
      staff: true,
    });
    const version = detail.body.data.version;
    assert.equal(
      (
        await request(`/tickets/${id}/transition`, {
          cookie: agent,
          staff: true,
          method: 'POST',
          body: { status: 'in_progress', version },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await request(`/tickets/${id}/transition`, {
          cookie: agent,
          staff: true,
          method: 'POST',
          body: { status: 'resolved', version },
        })
      ).status,
      409,
    );
    detail = await request(`/tickets/${id}`, { cookie: agent, staff: true });
    assert.equal(detail.body.data.status, 'in_progress');
  });
  await t.test('public staff reply records first response', async () => {
    assert.equal(
      (
        await request(`/tickets/${id}/messages`, {
          cookie: agent,
          staff: true,
          method: 'POST',
          body: { body: 'We are investigating your invoice.' },
        })
      ).status,
      201,
    );
    const detail = await request(`/tickets/${id}`, { cookie: alice });
    assert.ok(detail.body.data.first_response_at);
    assert.equal(detail.body.data.messages.length, 2);
  });
  await t.test('customer cannot close ticket', async () => {
    const detail = await request(`/tickets/${id}`, { cookie: alice });
    assert.equal(
      (
        await request(`/tickets/${id}/transition`, {
          cookie: alice,
          method: 'POST',
          body: { status: 'resolved', version: detail.body.data.version },
        })
      ).status,
      409,
    );
  });
  await t.test('editor cannot read customer tickets', async () => {
    assert.equal(
      (await request('/tickets', { cookie: editor, staff: true })).status,
      403,
    );
    assert.equal(
      (await request(`/tickets/${id}`, { cookie: editor, staff: true })).status,
      404,
    );
  });
  await t.test(
    'draft articles are private; publishing exposes only published revision',
    async () => {
      const content = {
        slug: 'integration-guide',
        title: 'Invoice guide',
        summary: 'Useful support guidance',
        category: 'invoices',
        body: 'This is the reviewed guide for invoice support.',
        state: 'draft',
      };
      const draft = await request('/agent/articles', {
        cookie: editor,
        staff: true,
        method: 'POST',
        body: content,
      });
      assert.equal(draft.status, 201, JSON.stringify(draft.body));
      articleId = draft.body.data.id;
      assert.equal(await sitemapIncludes(content.slug), false);
      assert.equal(
        (await request('/public/articles/integration-guide')).status,
        404,
      );
      assert.equal(
        (
          await request(`/agent/articles/${articleId}`, {
            cookie: editor,
            staff: true,
            method: 'PUT',
            body: { ...content, state: 'published', version: 0 },
          })
        ).status,
        200,
      );
      assert.equal(
        (await request('/public/articles/integration-guide')).status,
        200,
      );
      assert.equal(await sitemapIncludes(content.slug), true);
      await request(`/agent/articles/${articleId}`, {
        cookie: editor,
        staff: true,
        method: 'PUT',
        body: {
          ...content,
          body: 'This newer text is private and not approved.',
          state: 'draft',
          version: 1,
        },
      });
      assert.equal(
        (await request('/public/articles/integration-guide')).body.data.content
          .body,
        content.body,
      );
      assert.equal(await sitemapIncludes(content.slug), true);
    },
  );
  await t.test(
    'FAQs reuse article publishing and protect draft revisions',
    async (t) => {
      const input = {
        slug: 'faq-sign-in',
        title: 'Do I need an account to submit a request?',
        summary: '',
        category: 'account',
        body: 'No.',
        isFaq: true,
        state: 'draft',
      };
      let faqId = '';
      await t.test('only authorized editors can create FAQs', async () => {
        assert.equal(
          (await request('/agent/articles', { method: 'POST', body: input }))
            .status,
          401,
        );
        assert.equal(
          (
            await request('/agent/articles', {
              method: 'POST',
              body: input,
              cookie: basic,
              staff: true,
            })
          ).status,
          403,
        );
        const result = await request('/agent/articles', {
          method: 'POST',
          body: input,
          cookie: editor,
          staff: true,
        });
        assert.equal(result.status, 201, JSON.stringify(result.body));
        faqId = result.body.data.id;
        assert.equal(
          (
            await request(`/agent/articles/${faqId}`, {
              cookie: editor,
              staff: true,
            })
          ).body.data.is_faq,
          true,
        );
        assert.equal((await request('/public/faqs')).body.data.total, 0);
      });
      const update = (body: unknown) =>
        request(`/agent/articles/${faqId}`, {
          method: 'PUT',
          cookie: editor,
          staff: true,
          body,
        });
      await t.test(
        'publishing exposes only the question and published answer',
        async () => {
          assert.equal(
            (await update({ ...input, state: 'published', version: 0 })).status,
            200,
          );
          const result = await request('/public/faqs');
          assert.equal(result.status, 200);
          assert.equal(result.body.data.total, 1);
          assert.equal(result.body.data.items[0].question, input.title);
          assert.equal(result.body.data.items[0].answer, 'No.');
          assert.deepEqual(Object.keys(result.body.data.items[0]).sort(), [
            'answer',
            'category',
            'locale',
            'question',
            'slug',
            'videoUrl',
          ]);
          assert.equal(
            (await request('/public/articles/faq-sign-in')).body.data.content
              .isFaq,
            true,
          );
          const { findPublishedGuides } = await import(
            '../apps/back-end/support/src/modules/assistant/retrieval'
          );
          const { answerFromGuides } = await import(
            '../apps/back-end/support/src/modules/assistant/assistant.service'
          );
          const question = {
            question: input.title,
            locale: 'en' as const,
            history: [],
          };
          const sources = await findPublishedGuides(root, question);
          assert.ok(sources.some((source) => source.id === faqId));
          const generated = await answerFromGuides(question, sources, {
            apiKey: 'fixture-key',
            model: 'fixture-model',
            timeoutMs: 1000,
            maxTokens: 100,
            reserveRequest: async () => true,
            fetcher: async () =>
              Response.json({
                choices: [
                  {
                    finish_reason: 'stop',
                    message: {
                      content: JSON.stringify({
                        supported: true,
                        answer: 'No.',
                        sourceIds: [faqId],
                      }),
                    },
                  },
                ],
              }),
          });
          assert.equal(generated.result.status, 'answered');
          assert.ok(
            generated.result.sources.some((source) => source.id === faqId),
          );
          const staff = await request('/agent/articles?kind=faq', {
            cookie: editor,
            staff: true,
          });
          assert.ok(
            staff.body.data.items.some(
              (item: { id: string; is_faq: boolean }) =>
                item.id === faqId && item.is_faq,
            ),
          );
          const guides = await request('/agent/articles?kind=guide', {
            cookie: editor,
            staff: true,
          });
          assert.equal(
            guides.body.data.items.some(
              (item: { id: string }) => item.id === faqId,
            ),
            false,
          );
        },
      );
      await t.test(
        'FAQ search, category, language and pagination are bounded',
        async () => {
          const second = await request('/agent/articles', {
            method: 'POST',
            cookie: editor,
            staff: true,
            body: {
              ...input,
              slug: 'faq-second',
              title: 'Where do I send a request?',
              body: 'Use the support request form.',
              state: 'published',
            },
          });
          assert.equal(second.status, 201);
          const amharic = await request('/agent/articles', {
            method: 'POST',
            cookie: editor,
            staff: true,
            body: {
              ...input,
              slug: 'faq-amharic',
              title: 'የድጋፍ ጥያቄ እንዴት ላቅርብ?',
              body: 'የድጋፍ ቅጹን ይጠቀሙ።',
              locale: 'am',
              state: 'published',
            },
          });
          assert.equal(amharic.status, 201);
          assert.equal(
            (await request('/public/faqs?locale=am')).body.data.total,
            1,
          );
          assert.equal(
            (await request('/public/faqs?category=payments')).body.data.total,
            0,
          );
          assert.equal(
            (await request('/public/faqs?q=support%20request%20form')).body.data
              .items[0].slug,
            'faq-second',
          );
          const first = (await request('/public/faqs?limit=1')).body.data;
          const next = (await request('/public/faqs?limit=1&page=2')).body.data;
          assert.equal(first.total, 2);
          assert.equal(first.pageSize, 1);
          assert.notEqual(first.items[0].slug, next.items[0].slug);
          for (const query of [
            'limit=0',
            'limit=21',
            'locale=invalid',
            'page=0',
          ])
            assert.equal((await request(`/public/faqs?${query}`)).status, 400);
        },
      );
      await t.test(
        'draft edits to the answer, category and FAQ flag never leak publicly',
        async () => {
          assert.equal(
            (
              await update({
                ...input,
                title: 'Private draft question',
                body: 'Private draft answer for internal review.',
                category: 'payments',
                isFaq: false,
                state: 'draft',
                version: 1,
              })
            ).status,
            200,
          );
          const publicFaq = (
            await request('/public/faqs?category=account')
          ).body.data.items.find(
            (item: { slug: string }) => item.slug === input.slug,
          );
          assert.equal(publicFaq.question, input.title);
          assert.equal(publicFaq.answer, 'No.');
          assert.equal(
            (await request('/public/faqs?q=Private%20draft')).body.data.total,
            0,
          );
          const { findPublishedGuides } = await import(
            '../apps/back-end/support/src/modules/assistant/retrieval'
          );
          const sources = await findPublishedGuides(root, {
            question: input.title,
            locale: 'en',
            history: [],
          });
          assert.equal(
            sources.find((source) => source.id === faqId)?.body,
            'No.',
          );
          const categories = (await request('/public/categories')).body.data;
          assert.equal(
            categories.find(
              (item: { slug: string }) => item.slug === 'payments',
            ).articles,
            0,
          );
          assert.equal(
            (await update({ ...input, state: 'published', version: 0 })).status,
            409,
          );
        },
      );
      await t.test(
        'republishing classification and archiving change FAQ visibility',
        async () => {
          assert.equal(
            (await update({ ...input, state: 'published', version: 2 })).status,
            200,
          );
          assert.equal(
            (
              await update({
                ...input,
                isFaq: false,
                body: 'This is now an ordinary published guide.',
                state: 'published',
                version: 3,
              })
            ).status,
            200,
          );
          assert.equal(
            (await request('/public/faqs')).body.data.items.some(
              (item: { slug: string }) => item.slug === input.slug,
            ),
            false,
          );
          assert.equal(
            (await request('/public/articles/faq-sign-in')).body.data.content
              .isFaq,
            false,
          );
          assert.equal(
            (await update({ ...input, state: 'published', version: 4 })).status,
            200,
          );
          assert.equal(
            (await update({ ...input, state: 'archived', version: 5 })).status,
            200,
          );
          assert.equal(
            (await request('/public/faqs')).body.data.items.some(
              (item: { slug: string }) => item.slug === input.slug,
            ),
            false,
          );
          assert.equal(
            (await request('/public/articles/faq-sign-in')).status,
            404,
          );
          assert.equal(await sitemapIncludes(input.slug), false);
          const { findPublishedGuides } = await import(
            '../apps/back-end/support/src/modules/assistant/retrieval'
          );
          const sources = await findPublishedGuides(root, {
            question: input.title,
            locale: 'en',
            history: [],
          });
          assert.equal(
            sources.some((source) => source.id === faqId),
            false,
          );
          const revisions = (
            await request(`/agent/articles/${faqId}`, {
              cookie: editor,
              staff: true,
            })
          ).body.data.revisions;
          assert.ok(
            revisions.some(
              (revision: { content: { isFaq: boolean } }) =>
                revision.content.isFaq,
            ),
          );
        },
      );
    },
  );
  await t.test('status is unknown before observations arrive', async () => {
    const status = await request('/public/status');
    assert.ok(
      status.body.data.components.every(
        (component: { status: string }) => component.status === 'unknown',
      ),
    );
  });
  await t.test('unsigned monitoring cannot modify status', async () => {
    assert.equal(
      (await request('/public/monitoring', { method: 'POST', body: {} }))
        .status,
      401,
    );
  });
  await t.test('offline chat rejects new conversations', async () => {
    assert.equal(
      (
        await request('/conversations', {
          method: 'POST',
          cookie: alice,
          body: { body: 'Hello support' },
        })
      ).status,
      409,
    );
  });
  await t.test(
    'agent availability permits live conversation and replies',
    async () => {
      await request('/agent/presence', {
        method: 'POST',
        cookie: agent,
        staff: true,
        body: { available: true },
      });
      const started = await request('/conversations', {
        method: 'POST',
        cookie: alice,
        body: { body: 'Hello support' },
      });
      assert.equal(started.status, 201, JSON.stringify(started.body));
      conversationId = started.body.data.id;
      assert.equal(
        (await request(`/conversations/${conversationId}`, { cookie: bob }))
          .status,
        404,
      );
      assert.equal(
        (
          await request(`/conversations/${conversationId}/assign`, {
            method: 'POST',
            cookie: agent,
            staff: true,
            body: { assigneeId: ids.agent },
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await request(`/conversations/${conversationId}/messages`, {
            method: 'POST',
            cookie: agent,
            staff: true,
            body: { body: 'How can I help?' },
          })
        ).status,
        201,
      );
      assert.equal(
        (await request(`/conversations/${conversationId}`, { cookie: alice }))
          .body.data.messages.length,
        2,
      );
    },
  );
  await t.test(
    'chat conversion creates a durable ticket and is repeatable',
    async () => {
      const converted = await request(
        `/conversations/${conversationId}/convert`,
        {
          method: 'POST',
          cookie: agent,
          staff: true,
          body: {
            subject: 'Follow up from live chat',
            category: 'troubleshooting',
          },
        },
      );
      assert.equal(converted.status, 200, JSON.stringify(converted.body));
      assert.ok(converted.body.data.id);
      assert.equal(
        (await request(`/tickets/${converted.body.data.id}`, { cookie: alice }))
          .status,
        200,
      );
      const again = await request(`/conversations/${conversationId}/convert`, {
        method: 'POST',
        cookie: agent,
        staff: true,
        body: {
          subject: 'Follow up from live chat',
          category: 'troubleshooting',
        },
      });
      assert.equal(again.body.data.id, converted.body.data.id);
    },
  );
  await t.test('storage fails closed until configured', async () => {
    assert.equal(
      (
        await request('/attachments', {
          method: 'POST',
          cookie: alice,
          body: {
            filename: 'test.pdf',
            contentType: 'application/pdf',
            size: 100,
          },
        })
      ).status,
      503,
    );
  });
  await t.test('cross-origin mutations are rejected', async () => {
    assert.equal(
      (
        await request('/tickets', {
          method: 'POST',
          cookie: alice,
          body: ticketInput,
          headers: { origin: 'https://untrusted.example' },
        })
      ).status,
      403,
    );
  });
  await t.test('last support admin cannot be removed', async () => {
    assert.equal(
      (
        await request(`/agent/members/${ids.agent}`, {
          cookie: agent,
          staff: true,
          method: 'PUT',
          body: { tenantId: 'support-test-staff', role: 'agent', active: true },
        })
      ).status,
      409,
    );
  });
  await t.test('staff reports and audit are available', async () => {
    assert.equal(
      (await request('/agent/reports', { cookie: agent, staff: true })).status,
      200,
    );
    assert.equal(
      (await request('/agent/audit', { cookie: agent, staff: true })).status,
      200,
    );
  });
  await t.test(
    'agent can use the queue without knowledge publishing privileges',
    async () => {
      assert.equal(
        (await request('/agent/overview', { cookie: basic, staff: true }))
          .status,
        200,
      );
      assert.equal(
        (await request('/tickets', { cookie: basic, staff: true })).status,
        200,
      );
      assert.equal(
        (await request('/agent/articles', { cookie: basic, staff: true }))
          .status,
        403,
      );
      assert.equal(
        (await request('/agent/settings', { cookie: basic, staff: true }))
          .status,
        403,
      );
    },
  );
  await t.test(
    'signed monitoring updates status and stale signatures fail',
    async () => {
      const { createHmac, randomUUID } = await import('node:crypto');
      const component = (await request('/public/status')).body.data
        .components[0];
      const body = {
        eventId: randomUUID(),
        componentId: component.id,
        status: 'operational',
        observedAt: new Date().toISOString(),
      };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = createHmac(
        'sha256',
        process.env.MONITORING_SECRET as string,
      )
        .update(`${timestamp}.${JSON.stringify(body)}`)
        .digest('hex');
      const response = await request('/public/monitoring', {
        method: 'POST',
        body,
        headers: {
          'x-monitor-timestamp': timestamp,
          'x-monitor-signature': signature,
        },
      });
      assert.equal(response.status, 202, JSON.stringify(response.body));
      assert.equal(
        (await request('/public/status')).body.data.components.find(
          (item: { id: string }) => item.id === component.id,
        ).status,
        'operational',
      );
      assert.equal(
        (
          await request('/public/monitoring', {
            method: 'POST',
            body,
            headers: {
              'x-monitor-timestamp': '1000000000',
              'x-monitor-signature': signature,
            },
          })
        ).status,
        401,
      );
    },
  );
  await t.test(
    'waiting-customer pauses the business budget and a reply resumes it',
    async () => {
      let detail = await request(`/tickets/${id}`, {
        cookie: agent,
        staff: true,
      });
      assert.equal(
        (
          await request(`/tickets/${id}/transition`, {
            cookie: agent,
            staff: true,
            method: 'POST',
            body: {
              status: 'waiting_customer',
              version: detail.body.data.version,
            },
          })
        ).status,
        200,
      );
      detail = await request(`/tickets/${id}`, { cookie: alice });
      assert.ok(detail.body.data.paused_at);
      assert.ok(detail.body.data.resolution_remaining_minutes >= 0);
      assert.equal(
        (
          await request(`/tickets/${id}/messages`, {
            cookie: alice,
            method: 'POST',
            body: { body: 'Here are the requested details.' },
          })
        ).status,
        201,
      );
      detail = await request(`/tickets/${id}`, { cookie: alice });
      assert.equal(detail.body.data.status, 'in_progress');
      assert.equal(detail.body.data.paused_at, null);
    },
  );
  await t.test(
    'background jobs record durable delivery failures and SLA escalations',
    async () => {
      const { processOutbox, maintenance } = await import(
        '@hex-support/api/jobs'
      );
      await processOutbox();
      const failed = await root.query(
        'SELECT count(*)::int AS n FROM support.notification_outbox WHERE attempts=1 AND sent_at IS NULL AND last_error IS NOT NULL AND locked_until IS NULL',
      );
      assert.ok(failed.rows[0].n > 0);
      await root.query(
        "UPDATE support.tickets SET first_response_at=NULL,first_response_due=now()-interval '1 hour' WHERE id=$1",
        [id],
      );
      await maintenance();
      await maintenance();
      assert.equal(
        (
          await root.query(
            "SELECT count(*)::int AS n FROM support.sla_breaches WHERE ticket_id=$1 AND kind='first response'",
            [id],
          )
        ).rows[0].n,
        1,
      );
    },
  );
  await t.test(
    'background database access does not leak privileges into customer requests',
    async () => {
      assert.equal(
        (await request(`/tickets/${id}`, { cookie: bob })).status,
        404,
      );
      const own = await request(`/tickets/${id}`, { cookie: alice });
      assert.equal(own.status, 200);
      assert.equal(
        own.body.data.messages.some(
          (message: { internal: boolean }) => message.internal,
        ),
        false,
      );
    },
  );
  await t.test(
    'Public company requests without customer accounts',
    async (t) => {
      const companyInput = {
        ...ticketInput,
        companyName: 'Public Example Trading',
        companyTin: '0012345678',
        companyAddress: 'Addis Ababa',
        contactName: 'Public Contact',
        contactEmail: 'contact@example.test',
        contactPhone: '+251 911 123 456',
      };
      const key = randomUUID();
      let publicId = '';
      let reference = '';
      const initialUsers = (
        await root.query('SELECT count(*)::int AS n FROM iam.users')
      ).rows[0].n;
      const resetIpLimit = () =>
        root.query(
          "DELETE FROM support.rate_limits WHERE expires_at < now()+interval '2 minutes'",
        );
      const submit = (body: unknown, requestKey = randomUUID()) =>
        request('/public/tickets', {
          method: 'POST',
          body,
          headers: { 'idempotency-key': requestKey },
        });
      await resetIpLimit();
      await t.test(
        'anonymous submission stores company details and returns only a reference',
        async () => {
          const created = await submit(companyInput, key);
          assert.equal(created.status, 201, JSON.stringify(created.body));
          assert.deepEqual(Object.keys(created.body.data), ['reference']);
          reference = created.body.data.reference;
          assert.match(reference, /^HEX-\d{4}-\d{8}$/);
          const record = (
            await root.query(
              'SELECT * FROM support.tickets WHERE reference=$1',
              [reference],
            )
          ).rows[0];
          publicId = record.id;
          assert.equal(record.company_name, companyInput.companyName);
          assert.equal(record.company_tin, companyInput.companyTin);
          assert.equal(record.company_address, companyInput.companyAddress);
          assert.equal(record.requester_email, companyInput.contactEmail);
          assert.equal(record.contact_phone, companyInput.contactPhone);
          assert.equal(record.submitted_via, 'public');
          assert.equal(record.status, 'open');
          assert.equal(record.tenant_id, 'support-test-staff');
          assert.equal(
            (await root.query('SELECT count(*)::int AS n FROM iam.users'))
              .rows[0].n,
            initialUsers,
          );
        },
      );
      await t.test(
        'retries reuse the receipt and changed content conflicts',
        async () => {
          assert.deepEqual((await submit(companyInput, key)).body.data, {
            reference,
          });
          assert.equal(
            (
              await submit(
                { ...companyInput, companyName: 'Different Company' },
                key,
              )
            ).status,
            409,
          );
          assert.equal(
            (
              await root.query(
                'SELECT count(*)::int AS n FROM support.tickets WHERE reference=$1',
                [reference],
              )
            ).rows[0].n,
            1,
          );
        },
      );
      await t.test(
        'no anonymous reads, forged staff headers, or customer cookies grant ticket access',
        async () => {
          assert.equal((await request(`/tickets/${publicId}`)).status, 401);
          assert.equal(
            (
              await request(`/tickets/${publicId}`, {
                staff: true,
                headers: { 'idempotency-key': key },
              })
            ).status,
            401,
          );
          assert.equal(
            (await request(`/tickets/${publicId}`, { cookie: alice })).status,
            404,
          );
          assert.equal(
            (
              await request(`/tickets/${publicId}`, {
                cookie: editor,
                staff: true,
              })
            ).status,
            404,
          );
          const visible = await transaction(
            (db) =>
              rows(db, 'SELECT id FROM support.tickets WHERE id=$1', [
                publicId,
              ]),
            {
              id: ids.alice,
              tenantId: 'support-test-staff',
              name: 'alice',
              email: null,
              staffRole: null,
            },
          );
          assert.equal(visible.length, 0);
        },
      );
      await t.test(
        'staff can search by company and see the contact details',
        async () => {
          const queue = await request('/tickets?q=Public%20Example', {
            cookie: agent,
            staff: true,
          });
          assert.equal(queue.status, 200);
          assert.ok(
            queue.body.data.items.some(
              (item: { id: string; company_name: string }) =>
                item.id === publicId &&
                item.company_name === companyInput.companyName,
            ),
          );
          const detail = await request(`/tickets/${publicId}`, {
            cookie: agent,
            staff: true,
          });
          assert.equal(detail.status, 200);
          assert.equal(
            detail.body.data.requester_email,
            companyInput.contactEmail,
          );
          assert.equal(
            detail.body.data.contact_phone,
            companyInput.contactPhone,
          );
        },
      );
      await t.test(
        'staff replies queue actual text for email; internal notes stay private',
        async () => {
          const count = (
            await root.query(
              "SELECT count(*)::int AS n FROM support.notification_outbox WHERE payload->>'ticketId'=$1",
              [publicId],
            )
          ).rows[0].n;
          assert.equal(
            (
              await request(`/tickets/${publicId}/messages`, {
                cookie: agent,
                staff: true,
                method: 'POST',
                body: { body: 'Private investigation note', internal: true },
              })
            ).status,
            201,
          );
          assert.equal(
            (
              await root.query(
                "SELECT count(*)::int AS n FROM support.notification_outbox WHERE payload->>'ticketId'=$1",
                [publicId],
              )
            ).rows[0].n,
            count,
          );
          assert.equal(
            (
              await request(`/tickets/${publicId}/messages`, {
                cookie: agent,
                staff: true,
                method: 'POST',
                body: { body: 'Please provide the document reference.' },
              })
            ).status,
            201,
          );
          const job = (
            await root.query(
              "SELECT payload FROM support.notification_outbox WHERE kind='ticket_reply' AND payload->>'ticketId'=$1",
              [publicId],
            )
          ).rows[0].payload;
          assert.equal(job.to, companyInput.contactEmail);
          assert.equal(job.body, 'Please provide the document reference.');
          assert.equal(job.author, 'agent');
          assert.doesNotMatch(
            JSON.stringify(job),
            /Private investigation note/,
          );
        },
      );
      await resetIpLimit();
      await t.test(
        'public validation blocks missing company, forged fields, attachments and honeypot content',
        async () => {
          for (const change of [
            { companyName: '' },
            { status: 'resolved' },
            { attachments: [randomUUID()] },
            { website: 'spam' },
          ]) {
            assert.equal(
              (await submit({ ...companyInput, ...change })).status,
              400,
            );
          }
          assert.equal(
            (
              await request('/public/tickets', {
                method: 'POST',
                body: companyInput,
              })
            ).status,
            400,
          );
        },
      );
      await resetIpLimit();
      await t.test(
        'anonymous intake rejects cross-origin submissions',
        async () => {
          assert.equal(
            (
              await request('/public/tickets', {
                method: 'POST',
                body: companyInput,
                headers: {
                  origin: 'https://untrusted.example',
                  'idempotency-key': randomUUID(),
                },
              })
            ).status,
            403,
          );
        },
      );
      await t.test(
        'email quota is enforced across different request keys',
        async () => {
          const input = { ...companyInput, contactEmail: 'quota@example.test' };
          for (let index = 0; index < 5; index++) {
            await resetIpLimit();
            assert.equal((await submit(input)).status, 201);
          }
          await resetIpLimit();
          assert.equal((await submit(input)).status, 429);
        },
      );
      await resetIpLimit();
      await t.test('IP rate limit bounds invalid submissions too', async () => {
        for (let index = 0; index < 6; index++)
          assert.equal((await submit({})).status, 400);
        assert.equal((await submit({})).status, 429);
      });
      await resetIpLimit();
      assert.equal(
        (await root.query('SELECT count(*)::int AS n FROM iam.users')).rows[0]
          .n,
        initialUsers,
      );
    },
  );
  await t.test(
    'CMS enforces staff access, private drafts, version conflicts, publication, recovery and unpublishing',
    async () => {
      await root.query('DELETE FROM support.rate_limits');
      const options = {
        cookie: editor,
        staff: true,
        tenant: 'support-test-staff',
      };
      assert.equal((await request('/agent/cms/documents')).status, 401);
      assert.equal(
        (
          await request('/agent/cms/documents', {
            cookie: basic,
            staff: true,
            tenant: 'support-test-staff',
          })
        ).status,
        403,
      );
      const documentId = randomUUID();
      const content = {
        slug: `cms-post-${randomUUID()}`,
        locale: 'en',
        title: 'Private draft title',
        summary: 'First blog post',
        author: 'Addissystems',
        category: 'News',
        cover: '',
        coverAlt: '',
        blocks: [{ id: 'p1', type: 'paragraph', text: 'Original public body' }],
        seo: {},
      };
      const save = async (version: number, action: string, draft = content) =>
        request(`/agent/cms/documents/${documentId}`, {
          ...options,
          method: 'POST',
          body: { kind: 'blog', version, action, content: draft },
        });
      let saved = await save(0, 'save');
      assert.equal(saved.status, 200, JSON.stringify(saved.body));
      assert.equal((await request(`/public/blog/${content.slug}`)).status, 404);
      assert.equal((await save(0, 'publish')).status, 409);
      saved = await save(1, 'publish');
      assert.equal(saved.status, 200, JSON.stringify(saved.body));
      let publicPost = await request(`/public/blog/${content.slug}`);
      assert.equal(publicPost.status, 200);
      assert.equal(publicPost.body.data.content.title, content.title);
      assert.equal(publicPost.body.data.draft, undefined);
      const changed = { ...content, title: 'Unpublished title change' };
      saved = await save(2, 'save', changed);
      assert.equal(saved.status, 200);
      publicPost = await request(`/public/blog/${content.slug}`);
      assert.equal(publicPost.body.data.content.title, content.title);
      const history = await request(
        `/agent/cms/documents/${documentId}`,
        options,
      );
      assert.equal(history.body.data.revisions.length, 3);
      const original = await request(
        `/agent/cms/documents/${documentId}/revisions/${history.body.data.revisions.at(-1).id}`,
        options,
      );
      assert.equal(original.body.data.title, content.title);
      const sitemap = await request('/public/blog-sitemap');
      assert.ok(
        sitemap.body.data.some(
          (p: { slug: string }) => p.slug === content.slug,
        ),
      );
      const list = await request('/public/blog');
      assert.ok(
        list.body.data.items.some(
          (p: { slug: string }) => p.slug === content.slug,
        ),
      );
      saved = await save(3, 'unpublish', changed);
      assert.equal(saved.status, 200);
      assert.equal((await request(`/public/blog/${content.slug}`)).status, 404);
      assert.ok(
        !(await request('/public/blog-sitemap')).body.data.some(
          (p: { slug: string }) => p.slug === content.slug,
        ),
      );
      const invalidImage = await request('/agent/cms/media', {
        ...options,
        method: 'POST',
        body: {
          name: 'fake.png',
          alt: 'Fake',
          base64: Buffer.from('<script>alert(1)</script>').toString('base64'),
        },
      });
      assert.equal(invalidImage.status, 400);
      const png =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
      const uploaded = await request('/agent/cms/media', {
        ...options,
        method: 'POST',
        body: { name: 'one-pixel.png', alt: 'Test image', base64: png },
      });
      assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
      const image = await app.request(
        `http://localhost:4180${uploaded.body.data.url}`,
      );
      assert.equal(image.status, 200);
      assert.equal(image.headers.get('content-type'), 'image/png');
      assert.equal(
        Buffer.from(await image.arrayBuffer()).toString('base64'),
        png,
      );
    },
  );
  await pool.end();
  await root.end();
});
