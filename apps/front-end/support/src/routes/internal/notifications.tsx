import { createFileRoute } from '@tanstack/react-router';
import { DeliveryQueue } from '../../features/notifications/notification-queue-page';

export const Route = createFileRoute('/internal/notifications')({
  component: DeliveryQueue,
});
