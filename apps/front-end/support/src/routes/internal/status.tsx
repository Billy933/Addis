import { createFileRoute } from '@tanstack/react-router';
import { StatusAdmin } from '../../features/status/manage-status-page';

export const Route = createFileRoute('/internal/status')({
  component: StatusAdmin,
});
