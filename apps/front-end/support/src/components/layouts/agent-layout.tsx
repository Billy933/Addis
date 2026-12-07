import { Link, Outlet } from '@tanstack/react-router';
import { useSession } from '../../hooks/use-session';
import { Guard } from '../common';

const nav = [
  ['/internal', 'Overview'],
  ['/internal/tickets', 'Ticket inbox'],
  ['/internal/chats', 'Live chat'],
  ['/internal/knowledge', 'Knowledge base'],
  ['/internal/cms', 'Website CMS'],
  ['/internal/status', 'Status & incidents'],
  ['/internal/team', 'Team'],
  ['/internal/reports', 'Reports'],
  ['/internal/settings', 'Support policies'],
  ['/internal/notifications', 'Delivery queue'],
  ['/internal/audit', 'Audit history'],
  ['/internal/account', 'Account security'],
];

export function AgentLayout() {
  const { actor } = useSession();
  return (
    <Guard staff>
      <div className="agent-layout">
        <aside className="agent-sidebar">
          <p className="eyebrow">SUPPORT WORKSPACE</p>
          {nav
            .filter(([path]) =>
              actor?.staffRole === 'editor'
                ? [
                    '/internal/knowledge',
                    '/internal/cms',
                    '/internal/account',
                  ].includes(path)
                : ['agent'].includes(actor?.staffRole || '')
                  ? ![
                      '/internal/settings',
                      '/internal/reports',
                      '/internal/notifications',
                      '/internal/audit',
                      '/internal/cms',
                    ].includes(path)
                  : true,
            )
            .map(([path, label]) => (
              <Link
                key={path}
                to={path}
                activeOptions={{ exact: path === '/internal' }}
              >
                {label}
              </Link>
            ))}
          <small>
            Signed in as {actor?.name}
            <br />
            {actor?.staffRole}
          </small>
        </aside>
        <div className="agent-content">
          <Outlet />
        </div>
      </div>
    </Guard>
  );
}
