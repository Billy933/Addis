import { Button, Input, NativeSelectBase } from '@mesob/ui/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  A,
  Empty,
  ErrorBox,
  formatTime,
  Heading,
  StatusBadge,
} from '../../components/common';
import { useSession } from '../../hooks/use-session';
import { api, send } from '../../lib/api-client';
import type { Member } from '../team/types';
import type { Conversation } from './types';

export function Chat({ staff = false }: { staff?: boolean }) {
  const { actor } = useSession();
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [available, setAvailable] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const list = useQuery({
    queryKey: ['conversations', staff],
    queryFn: () => api<Conversation[]>('/conversations'),
    refetchInterval: 10000,
  });
  const availability = useQuery({
    queryKey: ['availability'],
    queryFn: () => api<{ available: boolean }>('/conversations/availability'),
    refetchInterval: 30000,
  });
  const members = useQuery({
    queryKey: ['members'],
    queryFn: () => api<Member[]>('/agent/members'),
    enabled: staff,
  });
  const current = selected || (!staff ? list.data?.[0]?.id : null);
  const detail = useQuery({
    queryKey: ['conversation', current],
    queryFn: () => api<Conversation>(`/conversations/${current}`),
    enabled: Boolean(current),
    refetchInterval: 5000,
  });
  const mutation = useMutation({
    mutationFn: async () => {
      if (current) {
        return send(`/conversations/${current}/messages`, { body });
      }
      return send<Conversation>('/conversations', { body });
    },
    onSuccess: (result) => {
      setBody('');
      if (result && typeof result === 'object' && 'id' in result) {
        setSelected(String(result.id));
      }
      cache.invalidateQueries({ queryKey: ['conversations'] });
      cache.invalidateQueries({ queryKey: ['conversation'] });
    },
  });
  const action = useMutation({
    mutationFn: ({ path, payload }: { path: string; payload?: unknown }) =>
      send<{ id?: string }>(`/conversations/${current}/${path}`, payload || {}),
    onSuccess: (_result, variables) => {
      cache.invalidateQueries({ queryKey: ['conversations'] });
      cache.invalidateQueries({ queryKey: ['conversation'] });
      if (variables.path === 'close') {
        setSelected(null);
      }
    },
  });
  useEffect(() => {
    if (!staff || !available) {
      return;
    }
    const beat = () =>
      send('/agent/presence', { available: true }).catch(() =>
        setAvailable(false),
      );
    beat();
    const interval = setInterval(beat, 30000);
    return () => {
      clearInterval(interval);
      send('/agent/presence', { available: false }).catch(() => undefined);
    };
  }, [staff, available]);
  useEffect(() => {
    if (detail.data?.messages.length) {
      end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [detail.data?.messages.length]);
  const item = detail.data;
  return (
    <>
      <Heading
        eyebrow={staff ? 'LIVE CHAT INBOX' : 'HUMAN HELP, WHEN YOU NEED IT'}
        title={staff ? 'Be there for your customers.' : 'Let’s talk.'}
      >
        {staff
          ? 'Available agents receive new conversations. Availability expires if your heartbeat stops.'
          : 'Chat with a support agent, or create a ticket when the team is offline.'}
      </Heading>
      {staff && (
        <label className="inline-check presence-control">
          <input
            type="checkbox"
            checked={available}
            onChange={(event) => setAvailable(event.target.checked)}
          />
          I’m available for chat
        </label>
      )}
      <ErrorBox
        error={list.error || detail.error || mutation.error || action.error}
      />
      <div className={`chat-workspace ${staff ? 'with-queue' : ''}`}>
        {staff && (
          <aside className="chat-queue">
            {list.data?.length ? (
              list.data.map((conversation) => (
                <button
                  type="button"
                  key={conversation.id}
                  className={current === conversation.id ? 'active' : ''}
                  onClick={() => setSelected(conversation.id)}
                >
                  <strong>{conversation.requester_name}</strong>
                  <small>
                    {conversation.tenant_id} · {conversation.state}
                  </small>
                </button>
              ))
            ) : (
              <Empty title="No waiting conversations." />
            )}
          </aside>
        )}
        <section className="chat-window">
          <div className="chat-title">
            <strong>
              {item
                ? staff
                  ? item.requester_name
                  : 'Hex support'
                : staff
                  ? 'Choose a conversation'
                  : availability.data?.available
                    ? 'An agent is available'
                    : 'Support is currently offline'}
            </strong>
            {item && <StatusBadge value={item.state} />}
          </div>
          {item && staff && (
            <div className="chat-actions">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  action.mutate({
                    path: 'assign',
                    payload: { assigneeId: actor?.id },
                  })
                }
                disabled={action.isPending}
              >
                Accept conversation
              </Button>
              <label htmlFor="chat-transfer-agent">
                <span className="sr-only">Transfer to agent</span>
                <NativeSelectBase
                  id="chat-transfer-agent"
                  value=""
                  onChange={(event) => {
                    if (event.target.value) {
                      action.mutate({
                        path: 'assign',
                        payload: { assigneeId: event.target.value },
                      });
                    }
                  }}
                >
                  <option value="">Transfer to…</option>
                  {members.data
                    ?.filter(
                      (member) =>
                        member.active &&
                        member.available_until &&
                        new Date(member.available_until) > new Date(),
                    )
                    .map((member) => (
                      <option key={member.user_id} value={member.user_id}>
                        {member.full_name}
                      </option>
                    ))}
                </NativeSelectBase>
              </label>
              <Button
                variant="outline"
                size="sm"
                disabled={action.isPending}
                onClick={() => {
                  const subject = prompt('Ticket subject');
                  if (subject) {
                    action.mutate({
                      path: 'convert',
                      payload: { subject, category: 'troubleshooting' },
                    });
                  }
                }}
              >
                Convert to ticket
              </Button>
            </div>
          )}
          <div className="chat-transcript" role="log" aria-live="polite">
            {item?.messages.map((message) => (
              <div
                className={`chat-message ${message.author_id === actor?.id ? 'own' : ''}`}
                key={message.id}
              >
                <strong>{message.author_name}</strong>
                <p>{message.body}</p>
                <time>{formatTime(message.created_at)}</time>
              </div>
            ))}
            {!item && !staff && (
              <Empty
                title={
                  availability.data?.available
                    ? 'What can we help with?'
                    : 'Leave us a support request.'
                }
              >
                <p>
                  {availability.data?.available
                    ? 'Describe your question below to join the queue.'
                    : 'You can still send a ticket and follow every reply in your portal.'}
                </p>
                {!availability.data?.available && (
                  <A className="button-link" to="/tickets/new">
                    Create a support ticket ↗
                  </A>
                )}
              </Empty>
            )}
            <div ref={end} />
          </div>
          {item?.ticket_id && (
            <A
              className="text-link"
              to={`${staff ? '/internal' : ''}/tickets/${item.ticket_id}`}
            >
              Continue in the support ticket ↗
            </A>
          )}
          {(!item || ['active', 'queued'].includes(item.state)) &&
            (!staff || Boolean(current)) && (
              <form
                className="chat-composer"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutation.mutate();
                }}
              >
                <Input
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder="Write your message…"
                  maxLength={5000}
                  aria-label="Chat message"
                  required
                  disabled={!item && !availability.data?.available}
                />
                <Button
                  disabled={
                    mutation.isPending ||
                    (!item && !availability.data?.available) ||
                    (staff && item?.assignee_id !== actor?.id)
                  }
                >
                  Send
                </Button>
              </form>
            )}
          {item && ['queued', 'active'].includes(item.state) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => action.mutate({ path: 'close' })}
            >
              End conversation
            </Button>
          )}
        </section>
      </div>
    </>
  );
}
