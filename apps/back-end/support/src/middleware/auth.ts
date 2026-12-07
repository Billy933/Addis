import type { Actor, StaffRole } from '@hex-support/contracts';
import { createMesobAuth, type MesobAuth } from '@mesob/auth-hono';
import { DEFAULT_PASSWORD_POLICY } from '@mesob/common';
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { Pool } from 'pg';
import { customerTenants, env } from '../config/env';
import { notify, pool, rows } from '../db/client';
import type { AppEnv } from '../types/context';

const cache = new Map<string, MesobAuth>();

const identityPool = new Pool({
  connectionString: env.AUTH_DATABASE_URL || env.DATABASE_URL,
  max: 2,
  allowExitOnIdle: true,
  connectionTimeoutMillis: 10000,
  statement_timeout: 10000,
});

identityPool.on('error', () =>
  console.error(JSON.stringify({ event: 'identity_pool_error' })),
);

export function authFor(mode: 'customer' | 'staff', tenant: string) {
  if (
    (mode === 'staff' && tenant !== env.AUTH_STAFF_TENANT) ||
    (mode === 'customer' && !customerTenants.includes(tenant))
  ) {
    throw new HTTPException(400, { message: 'Invalid tenant' });
  }
  const key = `${mode}:${tenant}`;
  let auth = cache.get(key);
  if (!auth) {
    const connection = new URL(env.AUTH_DATABASE_URL || env.DATABASE_URL);
    if (
      connection.hostname.endsWith('.neon.tech') &&
      connection.hostname.includes('-pooler.')
    ) {
      throw new HTTPException(503, {
        message:
          'Authentication requires a direct Neon connection. Set AUTH_DATABASE_URL with connection pooling disabled.',
      });
    }
    connection.searchParams.set(
      'options',
      `${connection.searchParams.get('options') || ''} -c hex.current_tenant=${tenant}`.trim(),
    );
    auth = createMesobAuth({
      connectionString: connection.toString(),
      userType: mode === 'staff' ? 'admin' : 'user',
      secret: env.AUTH_SECRET,
      prefix: `hexs_${mode}_${tenant}`,
      basePath: '/api/auth',
      tenant: { enabled: true, tenantId: tenant },
      docs: { enabled: false },
      session: {
        expiresIn: `${env.SESSION_HOURS}h`,
        rememberMeExpiresIn: `${env.SESSION_HOURS}h`,
        shortSessionExpiresIn: '1h',
        updateAge: '15m',
        shortSessionUpdateAge: '15m',
        maxPerUser: 5,
      },
      email: {
        enabled: true,
        required: false,
        otpLength: 6,
        expiresIn: '5m',
        maxAttempts: 5,
        sendVerificationOTP: async ({ email, code, type }) => {
          if (!email || !env.RESEND_API_KEY || !env.EMAIL_FROM) {
            throw new Error('Email delivery is not configured');
          }
          await notify(pool, 'verification', {
            to: email,
            subject: 'Hex Support verification',
            text: `Your ${type} verification code is ${code}. It expires in five minutes.`,
          });
        },
      },
      phone: {
        enabled: false,
        required: false,
        otpLength: 6,
        expiresIn: '5m',
        maxAttempts: 5,
      },
      signUp: { enabled: false, emailEnabled: false, phoneEnabled: false },
      signIn: { phoneEnabled: false },
      passwordPolicy: DEFAULT_PASSWORD_POLICY,
      security: { maxLoginAttempts: 5, lockoutDuration: '15m' },
    });
    cache.set(key, auth);
  }
  return auth;
}

export function selectedAuth(c: Context) {
  const eventRequest = c.req.path === '/api/events';
  const mode =
    (c.req.header('x-support-mode') ||
      (eventRequest ? c.req.query('mode') : '')) === 'staff'
      ? 'staff'
      : 'customer';
  const tenant =
    mode === 'staff'
      ? env.AUTH_STAFF_TENANT
      : c.req.header('x-support-tenant') ||
        (eventRequest ? c.req.query('tenant') : '') ||
        customerTenants[0];
  return { mode, tenant, auth: authFor(mode, tenant) };
}

export async function authenticate(c: Context<AppEnv>): Promise<Actor> {
  const { mode, tenant, auth } = selectedAuth(c);
  const { user, session } = await auth.getSession(c);
  if (
    !user ||
    !session ||
    user.tenantId !== tenant ||
    session.tenantId !== tenant
  ) {
    throw new HTTPException(401, { message: 'Sign in to continue' });
  }
  const [activeTenant] = await rows<{ is_active: boolean }>(
    identityPool,
    'SELECT is_active FROM iam.tenants WHERE id=$1',
    [tenant],
  );
  if (!activeTenant?.is_active) {
    throw new HTTPException(403, {
      message: 'This organization is unavailable',
    });
  }
  let staffRole: StaffRole | null = null;
  if (mode === 'staff') {
    const [member] = await rows<{ role: StaffRole }>(
      pool,
      'SELECT role FROM support.staff_members WHERE user_id=$1 AND tenant_id=$2 AND active=true',
      [user.id, tenant],
    );
    if (!member) {
      throw new HTTPException(403, {
        message: 'Support staff access required',
      });
    }
    staffRole = member.role;
  }
  return {
    id: user.id,
    tenantId: tenant,
    name: user.fullName,
    email: user.email,
    staffRole,
  };
}

export function requireStaff(
  actor: Actor,
  roles: StaffRole[] = ['agent', 'manager', 'admin'],
) {
  if (!actor.staffRole || !roles.includes(actor.staffRole)) {
    throw new HTTPException(403, {
      message: 'Insufficient support permissions',
    });
  }
}
