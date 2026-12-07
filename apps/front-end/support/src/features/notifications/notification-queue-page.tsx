import { Button, Card } from '@mesob/ui/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Empty,
  ErrorBox,
  formatTime,
  Guard,
  Heading,
  StatusBadge,
} from '../../components/common';
import { api, send } from '../../lib/api-client';

export function DeliveryQueue() {
  const cache = useQueryClient();
  const result = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      api<
        {
          id: string;
          kind: string;
          attempts: number;
          sent_at: string | null;
          failed_at: string | null;
          last_error: string | null;
          created_at: string;
        }[]
      >('/agent/notifications'),
    refetchInterval: 30000,
  });
  const retry = useMutation({
    mutationFn: (id: string) => send(`/agent/notifications/${id}/retry`),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['notifications'] }),
  });
  return (
    <Guard staff roles={['manager', 'admin']}>
      <Heading
        eyebrow="NOTIFICATION DELIVERY"
        title="Keep the conversation moving."
      >
        Inspect delivery failures and retry failed jobs after resolving the
        cause.
      </Heading>
      <ErrorBox error={result.error || retry.error} />
      {result.data?.length ? (
        result.data.map((job) => (
          <Card className="panel gap-0" key={job.id}>
            <div className="row-between">
              <h3>{job.kind.replaceAll('_', ' ')}</h3>
              <StatusBadge
                value={
                  job.sent_at ? 'sent' : job.failed_at ? 'failed' : 'pending'
                }
              />
            </div>
            <p className="meta">
              {formatTime(job.created_at)} · {job.attempts} attempts
            </p>
            {job.last_error && <p>{job.last_error}</p>}
            {job.failed_at && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => retry.mutate(job.id)}
                disabled={retry.isPending}
              >
                Retry delivery
              </Button>
            )}
          </Card>
        ))
      ) : (
        <Empty title="No delivery jobs yet." />
      )}
    </Guard>
  );
}
