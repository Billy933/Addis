import { createFileRoute } from '@tanstack/react-router';
import { SignIn } from '../../features/auth/sign-in-page';

export const Route = createFileRoute('/internal/sign-in')({
  component: SignIn,
});
