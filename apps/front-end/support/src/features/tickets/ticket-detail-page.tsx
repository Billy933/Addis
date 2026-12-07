import { allowedTransitions, priorities } from '@hex-support/contracts';
import { Button, Card, NativeSelectBase, Textarea } from '@mesob/ui/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { useState } from 'react';
import {
  A,
  ErrorBox,
  Field,
  formatTime,
  Heading,
  Loading,
  StatusBadge,
} from '../../components/common';
import { useSession } from '../../hooks/use-session';
import { api, send } from '../../lib/api-client';
import { AttachmentPicker } from '../attachments/attachment-picker';
import type { Member } from '../team/types';
import type { TicketDetail } from './types';

export function TicketView({ staff = false }: { staff?: boolean }) {
  const { id } = useParams({ strict: false });
  const { actor, config } = useSession();
  const cache = useQueryClient();
  const [internal, setInternal] = useState(false);
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);
  const ticket = useQuery({
    queryKey: ['ticket', id, staff],
    queryFn: () => api<TicketDetail>(`/tickets/${id}`),
    refetchInterval: 30000,
  });
  const members = useQuery({
    queryKey: ['members'],
    queryFn: () => api<Member[]>('/agent/members'),
    enabled: staff,
  });
  const mutate = useMutation({
    mutationFn: ({ path, payload }: { path: string; payload: unknown }) =>
      send(`/tickets/${id}/${path}`, payload),
    onSuccess: () => {
      cache.invalidateQueries({ queryKey: ['ticket', id, staff] });
      cache.invalidateQueries({ queryKey: ['tickets'] });
    },
  });
  const reply = useMutation({
    mutationFn: () =>
      send(`/tickets/${id}/messages`, {
        body,
        internal,
        attachments:
          ticket.data?.submitted_via === 'public' && !internal
            ? []
            : attachments,
      }),
    onSuccess: () => {
      setBody('');
      setAttachments([]);
      setUploadKey((key) => key + 1);
      cache.invalidateQueries({ queryKey: ['ticket', id, staff] });
    },
  });
  async function download(fileId: string) {
    try {
      const file = await api<{ url: string }>(
        `/attachments/${fileId}/download`,
      );
      location.assign(file.url);
    } catch (error) {
      mutate.reset();
      alert(error instanceof Error ? error.message : 'Download failed');
    }
  }
  if (ticket.isPending) {
    return <Loading />;
  }
  if (ticket.error) {
    return <ErrorBox error={ticket.error} />;
  }
  const item = ticket.data;
  if (!item) {
    return null;
  }
  const transitions = staff
    ? allowedTransitions[item.status]
    : item.status === 'resolved'
      ? (['in_progress'] as const)
      : [];
  return (
    <>
      <A className="text-link" to={staff ? '/internal/tickets' : '/tickets'}>
        ← Back to tickets
      </A>
      <Heading eyebrow={item.reference} title={item.subject}>
        <span>
          {staff
            ? `${item.company_name || item.tenant_id} · ${item.requester_name} · `
            : ''}
          {item.category}
        </span>
      </Heading>
      <div className="ticket-detail-grid">
        <section>
          <div className="conversation-thread">
            {item.messages.map((message) => (
              <article
                className={`message-card ${message.internal ? 'internal' : ''}`}
                key={message.id}
              >
                <div className="row-between">
                  <strong>
                    {message.author_name}
                    {message.author_id === actor?.id ? ' (you)' : ''}
                  </strong>
                  <time>{formatTime(message.created_at)}</time>
                </div>
                {message.internal && <StatusBadge value="internal note" />}
                <p>{message.body}</p>
                {item.attachments
                  .filter((file) => file.message_id === message.id)
                  .map((file) => (
                    <Button
                      key={file.id}
                      variant="outline"
                      size="sm"
                      onClick={() => download(file.id)}
                    >
                      {file.filename} ↗
                    </Button>
                  ))}
              </article>
            ))}
          </div>
          {item.status !== 'closed' ? (
            <form
              className="panel reply-form"
              onSubmit={(event) => {
                event.preventDefault();
                reply.mutate();
              }}
            >
              <div className="row-between">
                <h2>
                  {internal ? 'Internal note' : 'Continue the conversation'}
                </h2>
                {staff && (
                  <label className="inline-check">
                    <input
                      type="checkbox"
                      checked={internal}
                      onChange={(event) => setInternal(event.target.checked)}
                    />
                    Internal note
                  </label>
                )}
              </div>
              {internal && (
                <p className="meta">Only support staff can read this note.</p>
              )}
              {staff && !internal && item.submitted_via === 'public' && (
                <p className="meta">
                  {config?.email
                    ? `Your reply will be emailed to ${item.requester_email}.`
                    : `Email delivery is not configured. Replies are saved here; contact the customer at ${item.requester_email} or using the phone number provided.`}
                </p>
              )}
              <Textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={5}
                required
                maxLength={20000}
                aria-label={internal ? 'Internal note' : 'Your reply'}
              />
              {(item.submitted_via !== 'public' || internal) && (
                <AttachmentPicker
                  key={uploadKey}
                  onChange={(ids, busy) => {
                    setAttachments(ids);
                    setScanning(busy);
                  }}
                />
              )}
              <ErrorBox error={reply.error} />
              <Button
                disabled={
                  reply.isPending ||
                  (scanning && (item.submitted_via !== 'public' || internal))
                }
              >
                {reply.isPending
                  ? 'Sending…'
                  : internal
                    ? 'Save internal note'
                    : 'Send reply'}
              </Button>
            </form>
          ) : (
            <Card className="panel gap-0">
              <p>This ticket is closed.</p>
              <A to="/tickets/new">Create a new request ↗</A>
            </Card>
          )}
        </section>
        <aside>
          {staff && (
            <Card className="panel company-details gap-0">
              <h2>Company & contact</h2>
              <dl>
                <dt>Company</dt>
                <dd>{item.company_name || 'Not provided'}</dd>
                <dt>TIN</dt>
                <dd>{item.company_tin || 'Not provided'}</dd>
                <dt>Address</dt>
                <dd>{item.company_address || 'Not provided'}</dd>
                <dt>Contact</dt>
                <dd>{item.requester_name}</dd>
                <dt>Email</dt>
                <dd>
                  {item.requester_email ? (
                    <a
                      href={`mailto:${encodeURIComponent(item.requester_email)}`}
                    >
                      {item.requester_email}
                    </a>
                  ) : (
                    'Not provided'
                  )}
                </dd>
                <dt>Phone</dt>
                <dd>{item.contact_phone || 'Not provided'}</dd>
              </dl>
            </Card>
          )}
          <Card className="panel gap-0">
            <h2>Request details</h2>
            <div className="badge-row">
              <StatusBadge value={item.status} />
              <StatusBadge value={item.priority} />
            </div>
            <p className="meta">Updated {formatTime(item.updated_at)}</p>
            {item.affected_reference && (
              <p className="meta">Document: {item.affected_reference}</p>
            )}
            {staff && (
              <>
                <Field label="Assigned agent">
                  <NativeSelectBase
                    value={item.assignee_id || ''}
                    disabled={mutate.isPending}
                    onChange={(event) =>
                      mutate.mutate({
                        path: 'assignment',
                        payload: {
                          assigneeId: event.target.value || null,
                          version: item.version,
                        },
                      })
                    }
                  >
                    <option value="">Unassigned</option>
                    {members.data
                      ?.filter(
                        (member) => member.active && member.role !== 'editor',
                      )
                      .map((member) => (
                        <option key={member.user_id} value={member.user_id}>
                          {member.full_name}
                        </option>
                      ))}
                  </NativeSelectBase>
                </Field>
                <Field label="Priority">
                  <NativeSelectBase
                    value={item.priority}
                    disabled={mutate.isPending}
                    onChange={(event) =>
                      mutate.mutate({
                        path: 'assignment',
                        payload: {
                          assigneeId: item.assignee_id,
                          priority: event.target.value,
                          version: item.version,
                        },
                      })
                    }
                  >
                    {priorities.map((priority) => (
                      <option key={priority}>{priority}</option>
                    ))}
                  </NativeSelectBase>
                </Field>
                <p className="meta">
                  First response due: {formatTime(item.first_response_due)}
                  <br />
                  Resolution due: {formatTime(item.resolution_due)}
                </p>
              </>
            )}
            <div className="action-stack">
              {transitions.map((status) => (
                <Button
                  key={status}
                  variant="outline"
                  size="sm"
                  disabled={mutate.isPending}
                  onClick={() =>
                    mutate.mutate({
                      path: 'transition',
                      payload: { status, version: item.version },
                    })
                  }
                >
                  {staff
                    ? `Mark ${status.replaceAll('_', ' ')}`
                    : 'Reopen ticket'}
                </Button>
              ))}
            </div>
            <ErrorBox error={mutate.error} />
          </Card>
          <Card className="panel gap-0">
            <h2>Activity</h2>
            {item.events.map((event) => (
              <div className="activity-item" key={event.id}>
                <strong>
                  {event.kind.replaceAll('_', ' ')}
                  {event.data.status
                    ? `: ${event.data.status.replaceAll('_', ' ')}`
                    : ''}
                </strong>
                <small>
                  {event.actor_name} · {formatTime(event.created_at)}
                </small>
              </div>
            ))}
          </Card>
        </aside>
      </div>
    </>
  );
}
