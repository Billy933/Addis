import { createFileRoute } from '@tanstack/react-router';
import { Guard } from '../../../components/common';
import { TicketView } from '../../../features/tickets/ticket-detail-page';

function RoutePage() {
  return (
    <Guard staff roles={['agent', 'manager', 'admin']}>
      <TicketView staff />
    </Guard>
  );
}

export const Route = createFileRoute('/internal/tickets/$id - Copy')({
  component: RoutePage,
});
