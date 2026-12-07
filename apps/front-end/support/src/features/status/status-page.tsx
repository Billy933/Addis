import { useCms, CmsHeading } from '../cms/website-content';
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
  const cms = useCms();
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
      <Heading
        cmsHeadingKey="status-main.heading"
        eyebrow={cms('status-page.extra.1.eyebrow', 'SERVICE HEALTH')}
        title={cms('status-page.001.title', 'A clearer picture of your day.')}
      >
        {cms(
          'status-page.002.text',
          'Service availability, known issues, and scheduled maintenance.',
        )}
      </Heading>
      <ErrorBox error={status.error || incidents.error} />
      {status.isPending ? (
        <Loading />
      ) : (
        <>
          <div className={`status-summary ${allOperational ? 'healthy' : ''}`}>
            <span className="status-dot" />
            <div>
              <CmsHeading cmsKey="status-page.003.heading" as="h2">
                {allOperational
                  ? cms(
                      'status-page.extra.2.text',
                      'All monitored services are operational',
                    )
                  : status.data?.components.some((item) =>
                        ['outage', 'degraded'].includes(item.status),
                      )
                    ? cms(
                        'status-page.extra.3.text',
                        'Some services need attention',
                      )
                    : cms(
                        'status-page.extra.4.text',
                        'Waiting for current monitoring data',
                      )}
              </CmsHeading>
              <p>
                {cms(
                  'status-page.004.text',
                  'Stale and missing checks are shown as unknown.',
                )}
              </p>
            </div>
          </div>
          {status.data?.components.map((component) => (
            <section className="service-card" key={component.id}>
              <div>
                <strong>{component.name}</strong>
                <StatusBadge value={component.status} />
              </div>
              <p className="meta">
                {cms('status-page.005.text', 'Last observation: ')}
                {formatTime(component.observed_at)}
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
                <span>{cms('status-page.006.text', '30 days ago')}</span>
                <span>
                  {component.samples
                    ? `${component.operational_percentage}% of ${component.samples} received checks operational`
                    : cms('status-page.extra.5.text', 'No observations yet')}
                </span>
                <span>{cms('status-page.007.text', 'Today')}</span>
              </div>
            </section>
          ))}
          <p className="meta">{status.data?.measurement}</p>
        </>
      )}
      <Heading
        cmsHeadingKey="status-updates.heading"
        headingAs="h2"
        eyebrow={cms('status-page.extra.6.eyebrow', 'OPERATIONAL UPDATES')}
        title={cms('status-page.008.title', 'Incidents & maintenance')}
      />
      {incidents.data?.length
        ? incidents.data.map((item) => (
            <section className="panel" key={item.id}>
              <div className="row-between">
                <CmsHeading cmsKey="status-page.009.heading" as="h2">
                  {item.title}
                </CmsHeading>
                <StatusBadge value={item.state} />
              </div>
              {item.severity === 'maintenance' && (
                <p className="meta">
                  {formatTime(item.starts_at)}
                  {cms('status-page.010.text', 'to ')}
                  {formatTime(item.ends_at)}
                  {cms(
                    'status-page.011.text',
                    '· Times shown in your device timezone',
                  )}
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
            <Empty
              title={cms(
                'status-page.012.title',
                'No incidents or maintenance announcements.',
              )}
            />
          )}
    </div>
  );
}
