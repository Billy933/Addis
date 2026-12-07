import { createFileRoute } from '@tanstack/react-router';
import { NewTicket } from '../../features/tickets/new-ticket-page';

export const Route = createFileRoute('/tickets/new')({ component: NewTicket });
