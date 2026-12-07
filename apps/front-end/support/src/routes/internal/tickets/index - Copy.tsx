import { createFileRoute } from '@tanstack/react-router';
import { Guard } from '../../../components/common';
import { TicketList } from '../../../features/tickets/ticket-list-page';

function RoutePage() {
  return (
    <Guard staff roles={['agent', 'manager', 'admin']}>
      <TicketList staff />
    </Guard>
  );
}

export const Route = createFileRoute('/internal/tickets/index - Copy')({
  component: RoutePage,
});
