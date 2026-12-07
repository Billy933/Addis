import { priorities, statuses } from '@hex-support/contracts';
import { NativeSelectBase } from '@mesob/ui/components';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  A,
  Arrow,
  Empty,
  ErrorBox,
  formatTime,
  Heading,
  Loading,
  Pager,
  Search,
  StatusBadge,
} from '../../components/common';
import { api } from '../../lib/api-client';
import type { Ticket } from './types';

export function TicketList({ staff = false }: { staff?: boolean }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [assigned, setAssigned] = useState('all');
  const [page, setPage] = useState(1);
  const result = useQuery({
    queryKey: ['tickets', staff, q, status, priority, assigned, page],
    queryFn: () =>
      api<{ items: Ticket[]; total: number }>(
        `/tickets?${new URLSearchParams({ q, page: String(page), assigned, ...(status ? { status } : {}), ...(priority ? { priority } : {}) })}`,
      ),
  });
  return (
    <>
      <Heading
        eyebrow={staff ? 'SUPPORT INBOX' : 'YOUR SUPPORT SPACE'}
        title={staff ? 'Every request, in one place.' : 'Let’s get it sorted.'}
        action={
          !staff && (
            <A className="button-link" to="/tickets/new">
              New ticket +
            </A>
          )
        }
      >
        {staff
          ? 'Assign, investigate, and keep customers informed.'
          : 'Follow your requests and continue the conversation.'}
      </Heading>
      <Search
        initial={q}
        onSearch={(value) => {
          setQ(value);
          setPage(1);
        }}
        placeholder="Search ticket number, company, TIN, email or subject…"
      />
      <div className="filter-bar">
        <label htmlFor="ticket-status-filter">
          Status
          <NativeSelectBase
            id="ticket-status-filter"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {item.replaceAll('_', ' ')}
              </option>
            ))}
          </NativeSelectBase>
        </label>
        <label htmlFor="ticket-priority-filter">
          Priority
          <NativeSelectBase
            id="ticket-priority-filter"
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All priorities</option>
            {priorities.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </NativeSelectBase>
        </label>
        {staff && (
          <label htmlFor="ticket-assignment-filter">
            Assignment
            <NativeSelectBase
              id="ticket-assignment-filter"
              value={assigned}
              onChange={(event) => {
                setAssigned(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All tickets</option>
              <option value="me">Assigned to me</option>
              <option value="unassigned">Unassigned</option>
            </NativeSelectBase>
          </label>
        )}
      </div>
      <ErrorBox error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : result.data?.items.length ? (
        <>
          <div className="ticket-table">
            {result.data.items.map((ticket) => (
              <A
                key={ticket.id}
                className="ticket-row"
                to={`${staff ? '/internal' : ''}/tickets/${ticket.id}`}
              >
                <div>
                  <small>
                    {ticket.reference}
                    {staff
                      ? ` · ${ticket.company_name || ticket.tenant_id} · ${ticket.requester_name}`
                      : ''}
                  </small>
                  <h3>{ticket.subject}</h3>
                  <span className="meta">
                    Updated {formatTime(ticket.updated_at)}
                  </span>
                </div>
                <div className="ticket-badges">
                  <StatusBadge value={ticket.status} />
                  <StatusBadge value={ticket.priority} />
                </div>
                <Arrow />
              </A>
            ))}
          </div>
          <Pager total={result.data.total} page={page} onChange={setPage} />
        </>
      ) : (
        <Empty
          title={
            q || status
              ? 'No requests match these filters.'
              : 'No support requests yet.'
          }
        >
          {!staff && (
            <A to="/tickets/new" className="button-link">
              Create your first ticket <Arrow />
            </A>
          )}
        </Empty>
      )}
    </>
  );
}
