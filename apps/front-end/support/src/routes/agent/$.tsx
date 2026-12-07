import { createFileRoute, redirect } from '@tanstack/react-router';
import { legacyStaffDestination } from '../../lib/legacy-staff-route';

export const Route = createFileRoute('/agent/$')({
  beforeLoad: ({ location }) => {
    throw redirect({ href: legacyStaffDestination(location), replace: true });
  },
});
