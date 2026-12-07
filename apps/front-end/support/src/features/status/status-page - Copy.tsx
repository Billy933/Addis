import { useQuery } from '@tanstack/react-query';
import {
  Empty,
  ErrorBox,
  formatTime,
  Heading,
  Loading,
  StatusBadge,
} from '../../components/common';
import { api } from '../../lib/api-client';
import type { ComponentStatus, Incident } from './types';

export function Status() {
  const status = useQuery({
    queryKey: ['status'],
    queryFn: () =>
      api<{
        components: ComponentStatus[];
        measurement: string;
        history: {
          component_id: string;
          day: string;
          samples: number;
          operational: number;
        }[];
      }>('/public/status'),
    refetchInterval: 60000,
  });
  const incidents = useQuery({
    queryKey: ['incidents'],
    queryFn: () => api<Incident[]>('/public/incidents'),
    refetchInterval: 60000,
  });
  const allOperational =
    status.data?.components.length &&
    status.data.components.every((item) => item.status === 'operational');
  return (
    <div className="content">
      <Heading eyebrow="SERVICE HEALTH" title="A clearer picture of your day.">
        Service availability, known issues, and scheduled maintenance.
      </Heading>
      <ErrorBox error={status.error || incidents.error} />
      {status.isPending ? (
        <Loading />
      ) : (
        <>
          <div className={`status-summary ${allOperational ? 'healthy' : ''}`}>
            <span className="status-dot" />
            <div>
              <h2>
                {allOperational
                  ? 'All monitored services are operational'
                  : status.data?.components.some((item) =>
                        ['outage', 'degraded'].includes(item.status),
                      )
                    ? 'Some services need attention'
                    : 'Waiting for current monitoring data'}
              </h2>
              <p>Stale and missing checks are shown as unknown.</p>
            </div>
          </div>
          {status.data?.components.map((component) => (
            <section className="service-card" key={component.id}>
              <div>
                <strong>{component.name}</strong>
                <StatusBadge value={component.status} />
              </div>
              <p className="meta">
                Last observation: {formatTime(component.observed_at)}
              </p>
              <div
                className="history-bars"
                role="img"
                aria-label="Daily received monitoring checks"
              >
                {Array.from({ length: 30 }, (_, day) => {
                  const date = new Date();
                  date.setUTCHours(0, 0, 0, 0);
                  date.setUTCDate(date.getUTCDate() - 29 + day);
                  const sample = status.data.history.find(
                    (item) =>
                      item.component_id === component.id &&
                      new Date(item.day).toISOString().slice(0, 10) ===
                        date.toISOString().slice(0, 10),
                  );
                  return (
                    <span
                      key={date.toISOString()}
                      className={
                        sample
                          ? sample.operational === sample.samples
                            ? 'operational'
                            : 'degraded'
                          : 'unknown'
                      }
                      title={`${date.toLocaleDateString()}: ${sample ? `${sample.operational}/${sample.samples} operational checks` : 'No checks received'}`}
                    />
                  );
                })}
              </div>
              <div className="service-footer">
                <span>30 days ago</span>
                <span>
                  {component.samples
                    ? `${component.operational_percentage}% of ${component.samples} received checks operational`
                    : 'No observations yet'}
                </span>
                <span>Today</span>
              </div>
            </section>
          ))}
          <p className="meta">{status.data?.measurement}</p>
        </>
      )}
      <Heading eyebrow="OPERATIONAL UPDATES" title="Incidents & maintenance" />
      {incidents.data?.length
        ? incidents.data.map((item) => (
            <section className="panel" key={item.id}>
              <div className="row-between">
                <h2>{item.title}</h2>
                <StatusBadge value={item.state} />
              </div>
              {item.severity === 'maintenance' && (
                <p className="meta">
                  {formatTime(item.starts_at)} to {formatTime(item.ends_at)} ·
                  Times shown in your device timezone
                </p>
              )}
              {item.updates.map((update) => (
                <div className="incident-update" key={update.id}>
                  <StatusBadge value={update.state} />
                  <time>{formatTime(update.created_at)}</time>
                  <p>{update.body}</p>
                </div>
              ))}
            </section>
          ))
        : !incidents.isPending && (
            <Empty title="No incidents or maintenance announcements." />
          )}
    </div>
  );
}
