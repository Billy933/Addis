import { Button, Card } from '@mesob/ui/components';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorBox, formatTime, Guard, Heading } from '../../components/common';
import { api } from '../../lib/api-client';

export function Audit() {
  const [page, setPage] = useState(1);
  const result = useQuery({
    queryKey: ['audit', page],
    queryFn: () =>
      api<
        {
          id: number;
          action: string;
          actor_id: string | null;
          tenant_id: string | null;
          entity_id: string | null;
          created_at: string;
        }[]
      >(`/agent/audit?page=${page}`),
  });
  return (
    <Guard staff roles={['admin']}>
      <Heading
        eyebrow="ADMINISTRATIVE HISTORY"
        title="A record you can follow."
      />
      <ErrorBox error={result.error} />
      {result.data?.map((event) => (
        <Card className="panel gap-0" key={event.id}>
          <h3>{event.action.replaceAll('_', ' ')}</h3>
          <p className="meta">
            {formatTime(event.created_at)} · {event.tenant_id || 'System'}
          </p>
          <small>
            Actor: {event.actor_id || 'System'} · Record: {event.entity_id}
          </small>
        </Card>
      ))}
      <div className="pager">
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          variant="outline"
          disabled={(result.data?.length || 0) < 50}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </Guard>
  );
}
