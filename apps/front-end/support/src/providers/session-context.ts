import type { Actor } from '@hex-support/contracts';
import { createContext } from 'react';
import type { AuthChoice, Config } from '../lib/api-client';

export type SessionContextValue = {
  actor: Actor | null;
  loading: boolean;
  error: Error | null;
  choice: AuthChoice;
  setChoice: (value: AuthChoice) => void;
  config: Config | undefined;
  refresh: () => Promise<unknown>;
};

export const SessionContext = createContext<SessionContextValue | null>(null);
