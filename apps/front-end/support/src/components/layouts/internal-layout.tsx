import { Button } from '@mesob/ui/components';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { useSession } from '../../hooks/use-session';
import { send } from '../../lib/api-client';
import { Brand } from '../brand';
import { A, ErrorBox } from '../common';
import { ThemeToggle } from '../theme-toggle';
import { AgentLayout } from './agent-layout';
import './internal.css';

export function InternalLayout() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const { actor, choice } = useSession();
  const cache = useQueryClient();
  const signIn = path.replace(/\/$/, '') === '/internal/sign-in';
  const signOut = useMutation({
    mutationFn: () => send(`/auth/${choice.mode}/${choice.tenant}/sign-out`),
    onSuccess: () => {
      cache.clear();
      location.assign('/internal/sign-in');
    },
  });

  return (
    <div className="internal-shell">
      <a className="skip-link" href="#internal-main">
        Skip to content
      </a>
      <header className="internal-header">
        <div className="internal-header-brand">
          <Brand to="/internal" />
          <span className="internal-label">Internal workspace</span>
        </div>
        <div className="internal-header-actions">
          <A to="/" className="internal-website-link">
            View website
          </A>
          <ThemeToggle />
          {actor && (
            <>
              {actor.staffRole && (
                <A to="/internal/account" className="internal-account-link">
                  {actor.name}
                </A>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={signOut.isPending}
                onClick={() => signOut.mutate()}
              >
                {signOut.isPending ? 'Signing out…' : 'Sign out'}
              </Button>
            </>
          )}
        </div>
      </header>
      <main
        id="internal-main"
        className={signIn ? 'internal-auth-main' : 'internal-workspace-main'}
      >
        <ErrorBox error={signOut.error} />
        {signIn ? <Outlet /> : <AgentLayout />}
      </main>
    </div>
  );
}
