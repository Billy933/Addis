import type { Actor } from '@hex-support/contracts';
import type { HttpBindings } from '@hono/node-server';

export type AppEnv = {
  Bindings: Partial<HttpBindings>;
  Variables: { actor: Actor; requestId: string };
};
