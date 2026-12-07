import { createFileRoute } from '@tanstack/react-router';
import { Policies } from '../../features/policies/policies-page';

export const Route = createFileRoute('/internal/settings')({
  component: Policies,
});
