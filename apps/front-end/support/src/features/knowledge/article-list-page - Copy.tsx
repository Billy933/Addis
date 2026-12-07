import { NativeSelectBase } from '@mesob/ui/components';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  A,
  ErrorBox,
  formatTime,
  Guard,
  Heading,
  Loading,
  Pager,
  Search,
  StatusBadge,
} from '../../components/common';
import { api } from '../../lib/api-client';

export function KnowledgeAdmin() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState('all');
  const result = useQuery({
    queryKey: ['admin-articles', q, kind, page],
    queryFn: () =>
      api<{
        items: {
          id: string;
          title: string;
          locale: string;
          state: string;
          is_faq: boolean;
          updated_at: string;
        }[];
        total: number;
      }>(
        `/agent/articles?q=${encodeURIComponent(q)}&kind=${kind}&page=${page}`,
      ),
  });
  return (
    <Guard staff roles={['editor', 'manager', 'admin']}>
      <Heading
        eyebrow="KNOWLEDGE MANAGEMENT"
        title="Answers that make a difference."
        action={
          <A className="button-link" to="/internal/knowledge/new">
            New article +
          </A>
        }
      >
        Draft, review, and publish guides and FAQs in one place.
      </Heading>
      <Search
        onSearch={(value) => {
          setQ(value);
          setPage(1);
        }}
      />
      <div className="filter-bar">
        <label htmlFor="knowledge-admin-kind">Content type</label>
        <NativeSelectBase
          id="knowledge-admin-kind"
          value={kind}
          onChange={(event) => {
            setKind(event.target.value);
            setPage(1);
          }}
        >
          <option value="all">All content</option>
          <option value="faq">FAQs</option>
          <option value="guide">Guides</option>
        </NativeSelectBase>
      </div>
      <ErrorBox error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : (
        result.data?.items.map((item) => (
          <A
            className="ticket-row"
            key={item.id}
            to={`/internal/knowledge/${item.id}`}
          >
            <div>
              <h3>{item.title}</h3>
              <small>
                {item.is_faq ? 'FAQ' : 'Guide'} · {item.locale} · Updated{' '}
                {formatTime(item.updated_at)}
              </small>
            </div>
            <StatusBadge value={item.state} />
          </A>
        ))
      )}
      {result.data && (
        <Pager total={result.data.total} page={page} onChange={setPage} />
      )}
    </Guard>
  );
}
