import { Card } from '@mesob/ui/components';
import { useQuery } from '@tanstack/react-query';
import { ErrorBox, Guard, Heading, Loading } from '../../components/common';
import { api } from '../../lib/api-client';

export function Reports() {
  const result = useQuery({
    queryKey: ['reports'],
    queryFn: () =>
      api<{
        metrics: Record<string, string | number | null>;
        breaches: { kind: string; total: number }[];
        window: string;
      }>('/agent/reports'),
  });
  return (
    <Guard staff roles={['manager', 'admin']}>
      <Heading eyebrow="SUPPORT PERFORMANCE" title="Understand the experience.">
        Measure response, resolution, and the work still ahead.
      </Heading>
      <ErrorBox error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : (
        <>
          <div className="metric-grid">
            {Object.entries(result.data?.metrics || {}).map(([key, value]) => (
              <div className="metric-card" key={key}>
                <span>{key.replaceAll('_', ' ')}</span>
                <strong>{value ?? '—'}</strong>
              </div>
            ))}
          </div>
          <p className="meta">{result.data?.window}</p>
          <Card className="panel gap-0">
            <h2>SLA breaches</h2>
            {result.data?.breaches.length ? (
              result.data.breaches.map((item) => (
                <p key={item.kind}>
                  {item.kind}: {item.total}
                </p>
              ))
            ) : (
              <p>No breaches recorded in this period.</p>
            )}
          </Card>
        </>
      )}
    </Guard>
  );
}
