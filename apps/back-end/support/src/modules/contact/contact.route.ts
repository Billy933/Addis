import { contactSchema } from '@hex-support/contracts';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import nodemailer from 'nodemailer';
import { env } from '../../config/env';
import type { AppEnv } from '../../types/context';

export const contactRoutes = new Hono<AppEnv>();

contactRoutes.post('/contact', bodyLimit({ maxSize: 10 * 1024 }), async (c) => {
  const input = contactSchema.parse(await c.req.json());
  const sales = input.team === 'sales';
  const user = sales ? env.SALES_SMTP_USER : env.SUPPORT_SMTP_USER;
  const pass = sales ? env.SALES_SMTP_PASS : env.SUPPORT_SMTP_PASS;
  const from = sales ? env.SALES_MAIL_FROM : env.SUPPORT_MAIL_FROM;
  if (!env.SMTP_HOST || !user || !pass || !from) {
    throw new HTTPException(503, {
      message:
        'Email delivery is unavailable. Please contact us by email or phone.',
    });
  }
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE === 'true',
    requireTLS: true,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  try {
    await transport.sendMail({
      from,
      to: sales ? env.SALES_EMAIL : env.SUPPORT_EMAIL,
      replyTo: { name: input.name, address: input.email },
      subject: `${sales ? 'Sales' : 'Support'} enquiry${input.plan ? ` - ${input.plan}` : ''}`,
      text: [
        `Name: ${input.name}`,
        `Business: ${input.business || 'Not provided'}`,
        `Email: ${input.email}`,
        `Phone: ${input.phone || 'Not provided'}`,
        ...(input.plan ? [`Selected plan: ${input.plan}`] : []),
        '',
        'Message:',
        input.message,
      ].join('\n'),
    });
    return c.json({ data: { message: 'Your message has been sent.' } }, 202);
  } catch {
    throw new HTTPException(502, {
      message:
        'We could not deliver your message. Please contact us by email or phone.',
    });
  } finally {
    transport.close();
  }
});
