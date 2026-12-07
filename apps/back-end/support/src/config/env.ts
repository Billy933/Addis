import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4180),
  APP_URL: z.url().default('http://localhost:4175'),
  DATABASE_URL: z.string().min(1, 'Set DATABASE_URL in .env'),
  AUTH_DATABASE_URL: z.string().optional(),
  MIGRATION_DATABASE_URL: z.string().optional(),
  AUTH_SECRET: z
    .string()
    .min(32, 'AUTH_SECRET must contain at least 32 random characters'),
  AUTH_CUSTOMER_TENANTS: z.string().default('hex-support'),
  AUTH_STAFF_TENANT: z
    .string()
    .regex(/^[a-zA-Z0-9-]{1,30}$/)
    .default('hex-support'),
  SESSION_HOURS: z.coerce.number().int().min(1).max(24).default(8),
  TRUST_PROXY: z.enum(['true', 'false']).default('false'),
  GROQ_API_KEY: z.string().trim().optional(),
  GROQ_MODEL: z.string().trim().min(1).max(100).default('openai/gpt-oss-20b'),
  GROQ_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(20000),
  GROQ_MAX_COMPLETION_TOKENS: z.coerce
    .number()
    .int()
    .min(256)
    .max(4096)
    .default(1536),
  ASSISTANT_REQUESTS_PER_MINUTE: z.coerce
    .number()
    .int()
    .min(1)
    .max(30)
    .default(6),
  ASSISTANT_DAILY_REQUEST_LIMIT: z.coerce
    .number()
    .int()
    .min(0)
    .max(10000)
    .default(200),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  SMTP_HOST: z.string().trim().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: z.enum(['true', 'false']).default('true'),
  SALES_SMTP_USER: z.string().optional(),
  SALES_SMTP_PASS: z.string().optional(),
  SALES_MAIL_FROM: z.string().optional(),
  SALES_EMAIL: z.email().default('sales@addissystems.et'),
  SUPPORT_SMTP_USER: z.string().optional(),
  SUPPORT_SMTP_PASS: z.string().optional(),
  SUPPORT_MAIL_FROM: z.string().optional(),
  SUPPORT_EMAIL: z.email().default('support@addissystems.et'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  SCAN_URL: z.string().optional(),
  SCAN_TOKEN: z.string().optional(),
  CLAMD_HOST: z.string().default('127.0.0.1'),
  CLAMD_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
  MONITORING_SECRET: z.string().optional(),
  HEALTH_STALE_SECONDS: z.coerce.number().int().positive().default(300),
  BACKGROUND_JOBS_ENABLED: z.enum(['true', 'false']).default('true'),
  BACKGROUND_INTERVAL_MS: z.coerce.number().int().min(1000).default(10000),
});

export const env = schema.parse({
  ...process.env,
  BACKGROUND_INTERVAL_MS:
    process.env.BACKGROUND_INTERVAL_MS || process.env.WORKER_INTERVAL_MS,
});

if (env.SCAN_TOKEN && env.SCAN_TOKEN.length < 32) {
  throw new Error('SCAN_TOKEN must contain at least 32 random characters');
}
if (!env.SCAN_URL && env.SCAN_TOKEN) {
  env.SCAN_URL = `http://127.0.0.1:${env.PORT}/internal/scan`;
}
export const customerTenants = env.AUTH_CUSTOMER_TENANTS.split(',')
  .map((tenant) => tenant.trim())
  .filter(Boolean);

if (
  customerTenants.length > 20 ||
  customerTenants.some((tenant) => !/^[a-zA-Z0-9-]{1,30}$/.test(tenant))
) {
  throw new Error('Configure up to 20 valid AUTH_CUSTOMER_TENANTS');
}

if (env.NODE_ENV === 'production' && !env.APP_URL.startsWith('https://')) {
  throw new Error('Production APP_URL must use HTTPS');
}
