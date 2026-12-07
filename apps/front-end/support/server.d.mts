import type { Server } from 'node:http';

export function createFrontendServer(options?: {
  directory?: string;
  upstreamUrl?: string;
  siteUrl?: string;
  indexing?: boolean;
  renderer?: typeof import('./src/entry-server');
}): Promise<Server>;
