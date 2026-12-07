import type { ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import type { AppEnv } from '../types/context';

export const errorHandler: ErrorHandler<AppEnv> = (error, c) => {
  const requestId = c.get('requestId');
  if (error instanceof ZodError) {
    return c.json(
      {
        error: error.issues
          .map(
            (issue) => `${issue.path.join('.') || 'Input'}: ${issue.message}`,
          )
          .join('; '),
        requestId,
      },
      400,
    );
  }
  if (error instanceof HTTPException) {
    return c.json({ error: error.message, requestId }, error.status);
  }
  const code = (error as { code?: string }).code;
  if (code === '23505') {
    return c.json(
      {
        error: 'This record already exists. Refresh and try again.',
        requestId,
      },
      409,
    );
  }
  if (code === '23503') {
    return c.json(
      { error: 'A referenced record is unavailable.', requestId },
      400,
    );
  }
  if (error instanceof SyntaxError) {
    return c.json({ error: 'Invalid JSON request', requestId }, 400);
  }
  console.error(
    JSON.stringify({ event: 'error', requestId, message: error.message }),
  );
  return c.json(
    {
      error:
        'The request could not be completed. Please retry or contact support with the request ID.',
      requestId,
    },
    500,
  );
};
