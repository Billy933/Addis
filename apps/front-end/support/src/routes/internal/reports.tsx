import { createFileRoute } from '@tanstack/react-router';
import { Reports } from '../../features/reports/reports-page';

export const Route = createFileRoute('/internal/reports')({
  component: Reports,
});
