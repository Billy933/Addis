import type { Actor } from '@hex-support/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import {
  ApiError,
  type AuthChoice,
  api,
  type Config,
  getAuthChoice,
  setAuthChoice,
} from '../lib/api-client';
import { SessionContext } from './session-context';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState(getAuthChoice);
  const cache = useQueryClient();
  const config = useQuery({
    queryKey: ['config'],
    queryFn: () => api<Config>('/config'),
    staleTime: Infinity,
  });
  useEffect(() => {
    if (config.data && current.tenant !== config.data.staffTenant) {
      const value = {
        ...current,
        tenant: config.data.staffTenant,
      };
      setAuthChoice(value);
      setCurrent(value);
    }
  }, [config.data, current]);
  const session = useQuery({
    queryKey: ['session', current.mode, current.tenant],
    enabled: Boolean(config.data && current.tenant === config.data.staffTenant),
    queryFn: async () => {
      try {
        return await api<Actor>('/session');
      } catch (error) {
        if (error instanceof ApiError && [401, 403].includes(error.status)) {
          return null;
        }
        throw error;
      }
    },
    refetchInterval: 60000,
  });
  const actor = session.data ?? null;
  function setChoice(value: AuthChoice) {
    setAuthChoice(value);
    setCurrent(value);
    localStorage.setItem('hex-support-tenant', value.tenant);
    cache.removeQueries({
      predicate: (query) => query.queryKey[0] !== 'config',
    });
  }
  useEffect(() => {
    if (!actor) {
      return;
    }
    const stream = new EventSource(
      `/api/events?mode=${current.mode}&tenant=${encodeURIComponent(current.tenant)}`,
    );
    stream.addEventListener('refresh', () => {
      cache.invalidateQueries({
        predicate: (query) =>
          !['config', 'session'].includes(String(query.queryKey[0])),
      });
    });
    return () => stream.close();
  }, [actor?.id, current.mode, current.tenant, cache, actor]);
  return (
    <SessionContext.Provider
      value={{
        actor,
        loading: config.isPending || session.isLoading,
        error: config.error || session.error,
        choice: current,
        setChoice,
        config: config.data,
        refresh: session.refetch,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}
