import { createFileRoute } from '@tanstack/react-router';
import { InternalLayout } from '../../components/layouts/internal-layout';
import { SessionProvider } from '../../providers/session-provider';

function InternalRoot() {
  return (
    <SessionProvider>
      <InternalLayout />
    </SessionProvider>
  );
}

export const Route = createFileRoute('/internal')({ component: InternalRoot });
