import { z } from 'zod';
export * from './cms';

export const contactSchema = z
  .object({
    team: z.enum(['sales', 'support']).default('sales'),
    name: z.string().trim().min(1).max(100),
    email: z.email().trim().max(254),
    phone: z.string().trim().max(40).default(''),
    business: z.string().trim().max(140).default(''),
    plan: z
      .enum(['STARTER', 'BUSINESS', 'PROFESSIONAL', 'ENTERPRISE'])
      .optional(),
    message: z.string().trim().min(3).max(4000),
    website: z.string().max(0).optional(),
  })
  .strict();
export type ContactRequest = z.infer<typeof contactSchema>;
export const statuses = [
  'open',
  'in_progress',
  'waiting_customer',
  'waiting_internal',
  'resolved',
  'closed',
] as const;
export const priorities = ['low', 'normal', 'high', 'urgent'] as const;
export const staffRoles = ['agent', 'manager', 'editor', 'admin'] as const;
export type StaffRole = (typeof staffRoles)[number];
export type Actor = {
  id: string;
  tenantId: string;
  name: string;
  email: string | null;
  staffRole: StaffRole | null;
};
export const pageSchema = z.object({
  q: z.string().max(200).default(''),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: z.enum(statuses).optional(),
  priority: z.enum(priorities).optional(),
  assigned: z.enum(['me', 'unassigned', 'all']).default('all'),
  category: z.string().max(80).optional(),
});
export const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(20000),
  category: z.string().trim().min(1).max(80),
  priority: z.enum(priorities).default('normal'),
  reference: z.string().trim().max(150).default(''),
  attachments: z.array(z.uuid()).max(5).default([]),
});
export const publicTicketSchema = ticketSchema
  .omit({ attachments: true })
  .extend({
    companyName: z.string().trim().min(2).max(200),
    companyTin: z.string().trim().max(40).default(''),
    companyAddress: z.string().trim().max(500).default(''),
    contactName: z.string().trim().min(2).max(150),
    contactEmail: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    contactPhone: z
      .string()
      .trim()
      .max(40)
      .refine(
        (value) =>
          value === '' ||
          (/^[+()\d\s.#x-]+$/i.test(value) &&
            (value.match(/\d/g)?.length ?? 0) >= 7),
        'Enter a valid phone number',
      )
      .default(''),
    website: z.literal('').default(''),
  })
  .strict();
export type PublicTicketInput = z.infer<typeof publicTicketSchema>;
export const messageSchema = z.object({
  body: z.string().trim().min(1).max(20000),
  internal: z.boolean().default(false),
  attachments: z.array(z.uuid()).max(5).default([]),
});
export const transitionSchema = z.object({
  status: z.enum(statuses),
  version: z.number().int().nonnegative(),
});
export const assignmentSchema = z.object({
  assigneeId: z.uuid().nullable(),
  priority: z.enum(priorities).optional(),
  version: z.number().int().nonnegative(),
});
export const articleFieldsSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(160),
  title: z.string().trim().min(3).max(200),
  summary: z.string().max(500).default(''),
  category: z.string().min(1).max(80),
  locale: z.enum(['en', 'am']).default('en'),
  body: z.string().trim().min(1).max(100000),
  isFaq: z.boolean().default(false),
  videoUrl: z
    .union([
      z.literal(''),
      z.url().refine((url) => url.startsWith('https://'), 'Use HTTPS'),
    ])
    .default(''),
  state: z.enum(['draft', 'published', 'archived']).default('draft'),
  version: z.number().int().nonnegative().optional(),
});
export function validateArticleContent(
  input: { body: string; isFaq: boolean },
  context: z.RefinementCtx,
) {
  if (!input.isFaq && input.body.length < 20) {
    context.addIssue({
      code: 'custom',
      path: ['body'],
      message: 'Guide content must contain at least 20 characters',
    });
  }
  if (input.isFaq && input.body.length > 10000) {
    context.addIssue({
      code: 'custom',
      path: ['body'],
      message: 'FAQ answers must contain at most 10000 characters',
    });
  }
}
export const articleSchema = articleFieldsSchema.superRefine(
  validateArticleContent,
);
export const faqQuerySchema = pageSchema
  .pick({ q: true, category: true, page: true })
  .extend({
    locale: z.enum(['en', 'am']).default('en'),
    limit: z.coerce.number().int().min(1).max(20).default(20),
  });
export const faqEntrySchema = z.object({
  slug: z.string(),
  locale: z.enum(['en', 'am']),
  question: z.string(),
  answer: z.string().max(10000),
  category: z.string(),
  videoUrl: z.string(),
});
export type FaqEntry = z.infer<typeof faqEntrySchema>;
export const assistantRequestSchema = z
  .object({
    question: z.string().trim().min(3).max(200),
    locale: z.enum(['en', 'am']).default('en'),
    history: z.array(z.string().trim().min(3).max(200)).max(4).default([]),
  })
  .strict();
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;

export const assistantSourceSchema = z.object({
  id: z.uuid(),
  slug: z.string().max(160),
  locale: z.enum(['en', 'am']),
  title: z.string().max(200),
  summary: z.string().max(500),
});
export type AssistantSource = z.infer<typeof assistantSourceSchema>;

export const assistantResponseSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('answered'),
    answer: z.string().trim().min(1).max(4000),
    sources: z.array(assistantSourceSchema).min(1).max(3),
  }),
  z.object({
    status: z.literal('guides'),
    answer: z.null(),
    sources: z.array(assistantSourceSchema).min(1).max(3),
    reason: z.enum(['not_configured', 'unavailable', 'limited', 'no_answer']),
  }),
  z.object({
    status: z.literal('empty'),
    answer: z.null(),
    sources: z.array(assistantSourceSchema).max(0),
  }),
]);
export type AssistantResponse = z.infer<typeof assistantResponseSchema>;

export const incidentSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    body: z.string().trim().min(10).max(10000),
    severity: z.enum(['minor', 'major', 'maintenance']),
    state: z.enum([
      'investigating',
      'identified',
      'monitoring',
      'resolved',
      'scheduled',
      'in_progress',
    ]),
    componentIds: z.array(z.uuid()).min(1).max(20),
    startsAt: z.iso.datetime({ offset: true }).optional(),
    endsAt: z.iso.datetime({ offset: true }).optional(),
  })
  .refine(
    (value) =>
      value.severity !== 'maintenance' ||
      (value.startsAt &&
        value.endsAt &&
        new Date(value.endsAt) > new Date(value.startsAt)),
    { message: 'Maintenance needs an end time after its start time' },
  );
export const uploadSchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.enum([
    'image/png',
    'image/jpeg',
    'application/pdf',
    'text/plain',
  ]),
  size: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
});
export const healthSchema = z.object({
  eventId: z.uuid(),
  componentId: z.uuid(),
  status: z.enum(['operational', 'degraded', 'outage']),
  observedAt: z.iso.datetime({ offset: true }),
  latencyMs: z.number().int().nonnegative().max(300000).optional(),
});
export const settingsSchema = z
  .object({
    timezone: z.string().refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }),
    workdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    startHour: z.number().int().min(0).max(23),
    endHour: z.number().int().min(1).max(24),
    holidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(366),
    firstResponseMinutes: z.object({
      low: z.number().int().positive(),
      normal: z.number().int().positive(),
      high: z.number().int().positive(),
      urgent: z.number().int().positive(),
    }),
    resolutionMinutes: z.object({
      low: z.number().int().positive(),
      normal: z.number().int().positive(),
      high: z.number().int().positive(),
      urgent: z.number().int().positive(),
    }),
    autoCloseDays: z.number().int().min(1).max(365),
  })
  .refine((value) => value.endHour > value.startHour, {
    message: 'End hour must be after start hour',
  });
export type Settings = z.infer<typeof settingsSchema>;
export type TicketInput = z.infer<typeof ticketSchema>;
export const allowedTransitions: Record<
  (typeof statuses)[number],
  readonly (typeof statuses)[number][]
> = {
  open: ['in_progress', 'resolved'],
  in_progress: ['waiting_customer', 'waiting_internal', 'resolved'],
  waiting_customer: ['in_progress', 'resolved'],
  waiting_internal: ['in_progress', 'waiting_customer', 'resolved'],
  resolved: ['in_progress', 'closed'],
  closed: [],
};
export function canTransition(
  actor: Actor,
  from: (typeof statuses)[number],
  to: (typeof statuses)[number],
) {
  return actor.staffRole
    ? allowedTransitions[from].includes(to)
    : from === 'resolved' && to === 'in_progress';
}
export function canReadTicket(
  actor: Actor,
  ticket: { tenant_id: string; requester_id: string },
) {
  return Boolean(
    actor.staffRole === 'agent' ||
      actor.staffRole === 'manager' ||
      actor.staffRole === 'admin' ||
      (actor.tenantId === ticket.tenant_id && actor.id === ticket.requester_id),
  );
}
