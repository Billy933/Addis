import { createFileRoute } from '@tanstack/react-router';
import { Guard } from '../../components/common';
import { Chat } from '../../features/chat/chat-page';

function RoutePage() {
  return (
    <Guard staff roles={['agent', 'manager', 'admin']}>
      <Chat staff />
    </Guard>
  );
}

export const Route = createFileRoute('/internal/chats')({
  component: RoutePage,
});
