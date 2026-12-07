import {
  articleSchema,
  assignmentSchema,
  assistantRequestSchema,
  assistantResponseSchema,
  contactSchema,
  faqEntrySchema,
  healthSchema,
  incidentSchema,
  messageSchema,
  publicTicketSchema,
  settingsSchema,
  ticketSchema,
  transitionSchema,
  uploadSchema,
} from '@hex-support/contracts';
import { z } from 'zod';

const definitions: [string, string, string, z.ZodType?][] = [
  [
    'post',
    '/contact',
    'Send an Addissystems sales or support enquiry',
    contactSchema,
  ],
  ['get', '/public/categories', 'Published knowledge categories'],
  ['get', '/public/sitemap', 'Published article URLs for the website sitemap'],
  ['get', '/public/articles', 'Search published articles'],
  ['get', '/public/articles/{slug}', 'Read a published article'],
  [
    'get',
    '/public/faqs',
    'Search published FAQ questions and answers from the knowledge base',
  ],
  [
    'post',
    '/public/assistant/answers',
    'Answer from published guides, with guide fallback',
    assistantRequestSchema,
  ],
  ['get', '/public/status', 'Measured component status'],
  ['get', '/public/incidents', 'Public incidents and maintenance'],
  [
    'post',
    '/public/tickets',
    'Submit a request with company/contact details, without an account; UUID Idempotency-Key required',
    publicTicketSchema,
  ],
  ['post', '/public/monitoring', 'Signed monitoring ingestion', healthSchema],
  ['get', '/session', 'Current authenticated identity'],
  ['get', '/tickets', 'Paginated authorized ticket summaries'],
  [
    'post',
    '/tickets',
    'Create a ticket; Idempotency-Key header required',
    ticketSchema,
  ],
  [
    'get',
    '/tickets/{id}',
    'Authorized ticket, messages, files, and public or staff history',
  ],
  [
    'post',
    '/tickets/{id}/messages',
    'Add a reply or staff-only internal note',
    messageSchema,
  ],
  [
    'post',
    '/tickets/{id}/transition',
    'Change ticket status with optimistic locking',
    transitionSchema,
  ],
  [
    'post',
    '/tickets/{id}/assignment',
    'Assign ticket or update priority',
    assignmentSchema,
  ],
  ['post', '/attachments', 'Initiate a private upload', uploadSchema],
  ['post', '/attachments/{id}/complete', 'Queue scanning'],
  ['get', '/attachments/{id}', 'Attachment scan state'],
  ['get', '/attachments/{id}/download', 'Authorized clean-file download URL'],
  ['get', '/conversations', 'Authorized active conversations'],
  ['get', '/conversations/availability', 'Current agent availability'],
  ['post', '/conversations', 'Start a chat', z.object({ body: z.string() })],
  ['get', '/conversations/{id}', 'Conversation and recent messages'],
  [
    'post',
    '/conversations/{id}/messages',
    'Send chat message',
    z.object({ body: z.string() }),
  ],
  [
    'post',
    '/conversations/{id}/assign',
    'Accept or transfer chat',
    z.object({ assigneeId: z.uuid() }),
  ],
  ['post', '/conversations/{id}/close', 'Close chat'],
  [
    'post',
    '/conversations/{id}/convert',
    'Convert chat to ticket',
    z.object({ subject: z.string(), category: z.string() }),
  ],
  ['get', '/agent/articles', 'Staff article summaries'],
  ['post', '/agent/articles', 'Create article', articleSchema],
  ['get', '/agent/articles/{id}', 'Draft and revision history'],
  ['put', '/agent/articles/{id}', 'Save or publish revision', articleSchema],
  [
    'post',
    '/agent/incidents',
    'Publish an incident or maintenance window',
    incidentSchema,
  ],
  [
    'post',
    '/agent/incidents/{id}/updates',
    'Publish incident update',
    z.object({ state: z.string(), body: z.string() }),
  ],
  ['get', '/agent/overview', 'Support queue metrics'],
  ['get', '/agent/members', 'Support team'],
  [
    'post',
    '/agent/presence',
    'Agent heartbeat',
    z.object({ available: z.boolean() }),
  ],
  [
    'put',
    '/agent/members/{id}',
    'Admin membership update',
    z.object({ tenantId: z.string(), role: z.string(), active: z.boolean() }),
  ],
  ['get', '/agent/settings', 'Business calendar and SLA policies'],
  [
    'put',
    '/agent/settings',
    'Update policies',
    z.object({ value: settingsSchema, version: z.number() }),
  ],
  ['get', '/agent/reports', '30-day support metrics'],
  ['get', '/agent/notifications', 'Notification delivery outcomes'],
  ['post', '/agent/notifications/{id}/retry', 'Retry a failed notification'],
  ['get', '/agent/audit', 'Administrative audit trail'],
  ['get', '/events', 'Authenticated SSE refresh notifications'],
];

const paths: Record<string, Record<string, unknown>> = {};

for (const [method, path, summary, schema] of definitions) {
  const parameters = [...path.matchAll(/\{(\w+)\}/g)].map((match) => ({
    name: match[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  if (method === 'post' && ['/public/tickets', '/tickets'].includes(path)) {
    parameters.push({
      name: 'Idempotency-Key',
      in: 'header',
      required: true,
      schema: { type: 'string' },
    });
  }
  const operation: Record<string, unknown> = {
    summary,
    parameters,
    security:
      path === '/contact' || path.startsWith('/public/')
        ? []
        : [{ session: [] }],
    responses: {
      '200': {
        description:
          'Success. JSON response envelope; list resources include pagination.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['data'],
              properties: { data: {} },
            },
          },
        },
      },
      '400': { description: 'Invalid request' },
      '401': { description: 'Authentication required' },
      '403': { description: 'Not permitted' },
      '404': { description: 'Resource unavailable' },
      '409': { description: 'Conflicting state or duplicate request' },
      '429': { description: 'Rate limited' },
      '503': { description: 'Required integration unavailable' },
    },
  };
  if (path === '/contact') {
    const responses = operation.responses as Record<string, unknown>;
    responses['202'] = responses['200'];
    delete responses['200'];
    responses['502'] = {
      description: 'SMTP delivery failed; no success confirmation is returned',
    };
  }
  if (path === '/public/faqs') {
    operation.parameters = [
      { name: 'q', in: 'query', schema: { type: 'string', maxLength: 200 } },
      {
        name: 'category',
        in: 'query',
        schema: { type: 'string', maxLength: 80 },
      },
      {
        name: 'locale',
        in: 'query',
        schema: { type: 'string', enum: ['en', 'am'], default: 'en' },
      },
      {
        name: 'page',
        in: 'query',
        schema: { type: 'integer', minimum: 1, maximum: 10000, default: 1 },
      },
      {
        name: 'limit',
        in: 'query',
        schema: { type: 'integer', minimum: 1, maximum: 20, default: 20 },
      },
    ];
    (operation.responses as Record<string, unknown>)['200'] = {
      description:
        'Published FAQs only; drafts, private revisions and archived entries are excluded.',
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['data'],
            properties: {
              data: {
                type: 'object',
                required: ['items', 'total', 'page', 'pageSize'],
                properties: {
                  items: {
                    type: 'array',
                    items: z.toJSONSchema(faqEntrySchema),
                  },
                  total: { type: 'integer', minimum: 0 },
                  page: { type: 'integer', minimum: 1 },
                  pageSize: { type: 'integer', minimum: 1, maximum: 20 },
                },
              },
            },
          },
        },
      },
    };
  }
  if (schema) {
    operation.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: z.toJSONSchema(schema, { unrepresentable: 'any' }),
        },
      },
    };
  }
  if (
    method === 'post' &&
    [
      '/tickets',
      '/public/tickets',
      '/attachments',
      '/conversations',
      '/agent/articles',
      '/agent/incidents',
    ].includes(path)
  ) {
    (operation.responses as Record<string, unknown>)['201'] = {
      description: 'Created; JSON data envelope',
    };
  }
  if (path === '/public/assistant/answers') {
    operation.responses = {
      '200': {
        description: 'Grounded answer, matching guides, or no public matches',
        content: {
          'application/json': {
            schema: z.toJSONSchema(z.object({ data: assistantResponseSchema })),
          },
        },
      },
      ...Object.fromEntries(
        [
          ['400', 'Invalid request'],
          ['403', 'Origin not allowed'],
          ['413', 'Request too large'],
          ['415', 'Use application/json'],
          ['429', 'Rate limited'],
          ['500', 'Request could not be completed'],
        ].map(([status, description]) => [
          status,
          {
            description,
            content: {
              'application/json': {
                schema: z.toJSONSchema(
                  z.object({
                    error: z.string(),
                    requestId: z.string().optional(),
                  }),
                ),
              },
            },
          },
        ]),
      ),
    };
  }
  paths[path] ??= {};
  paths[path][method] = operation;
}

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Hex Support API',
    version: '1.0.0',
    description:
      'Same-origin cookie sessions. Private routes use X-Support-Mode and X-Support-Tenant; these select an authentication context, never grant access. Unsafe browser calls require the configured Origin and application/json. Monitoring uses timestamped HMAC headers.',
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: {
      session: {
        type: 'apiKey',
        in: 'cookie',
        name: 'hexs_<mode>_<tenant>_session_token',
      },
    },
  },
  paths,
};
