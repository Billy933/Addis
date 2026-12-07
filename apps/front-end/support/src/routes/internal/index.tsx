import { createFileRoute } from '@tanstack/react-router';
import { KnowledgeAdmin } from '../../features/knowledge/article-list-page';
import { Overview } from '../../features/overview/overview-page';
import { useSession } from '../../hooks/use-session';

function OverviewRoute() {
  const { actor } = useSession();
  return actor?.staffRole === 'editor' ? <KnowledgeAdmin /> : <Overview />;
}

export const Route = createFileRoute('/internal/')({
  component: OverviewRoute,
});
