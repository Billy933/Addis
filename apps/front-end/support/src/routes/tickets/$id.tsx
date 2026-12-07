import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/tickets/$id')({
  beforeLoad: () => {
    throw redirect({ to: '/tickets/new', replace: true });
  },
});
