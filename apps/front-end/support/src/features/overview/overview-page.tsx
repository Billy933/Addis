import { Card } from '@mesob/ui/components';
import { useQuery } from '@tanstack/react-query';
import { A, ErrorBox, Heading, Loading } from '../../components/common';
import { api } from '../../lib/api-client';

export function Overview() {
  const result = useQuery({
    queryKey: ['overview'],
    queryFn: () =>
      api<{
        totals: Record<string, number>;
        workload: { agent: string; tickets: number }[];
      }>('/agent/overview'),
    refetchInterval: 30000,
  });
  return (
    <>
      <Heading eyebrow="SUPPORT OVERVIEW" title="A good day starts here.">
        Your queue, your team, and the requests that need attention.
      </Heading>
      <ErrorBox error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : (
        <>
          <div className="metric-grid">
            {Object.entries(result.data?.totals || {}).map(([key, value]) => (
              <div className="metric-card" key={key}>
                <span>{key.replaceAll('_', ' ')}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <Card className="panel gap-0">
            <h2>Team workload</h2>
            {result.data?.workload.map((item) => (
              <div className="workload-row" key={item.agent}>
                <span>{item.agent}</span>
                <strong>{item.tickets} active requests</strong>
              </div>
            ))}
          </Card>
          <A className="button-link" to="/internal/tickets">
            Open support inbox ↗
          </A>
        </>
      )}
    </>
  );
}
