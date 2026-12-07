import { createFileRoute } from '@tanstack/react-router';
import { Guard } from '../../components/common';
import { Account } from '../../features/auth/account-page';

function AccountPage() {
  return (
    <Guard staff>
      <Account />
    </Guard>
  );
}

export const Route = createFileRoute('/internal/account')({
  component: AccountPage,
});
