import { Button, Card, NativeSelectBase } from '@mesob/ui/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ErrorBox,
  Heading,
  Loading,
  StatusBadge,
} from '../../components/common';
import { useSession } from '../../hooks/use-session';
import { api, send } from '../../lib/api-client';
import type { Member } from './types';

export function Team() {
  const { actor } = useSession();
  const cache = useQueryClient();
  const result = useQuery({
    queryKey: ['members'],
    queryFn: () => api<Member[]>('/agent/members'),
  });
  const mutation = useMutation({
    mutationFn: ({
      member,
      role,
      active,
    }: {
      member: Member;
      role: string;
      active: boolean;
    }) =>
      send(
        `/agent/members/${member.user_id}`,
        { tenantId: member.tenant_id, role, active },
        'PUT',
      ),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['members'] }),
  });
  return (
    <>
      <Heading eyebrow="THE PEOPLE BEHIND SUPPORT" title="Your support team.">
        Memberships control access to customer support information. New staff
        identities are provisioned by an authorized administrator.
      </Heading>
      <ErrorBox error={result.error || mutation.error} />
      {result.isPending ? (
        <Loading />
      ) : (
        result.data?.map((member) => (
          <Card
            className="panel row-between gap-0"
            key={`${member.tenant_id}-${member.user_id}`}
          >
            <div>
              <h3>{member.full_name}</h3>
              <p className="meta">
                {member.tenant_id} ·{' '}
                {member.available_until &&
                new Date(member.available_until) > new Date()
                  ? 'Available'
                  : 'Offline'}
              </p>
            </div>
            {actor?.staffRole === 'admin' ? (
              <div className="team-controls">
                <NativeSelectBase
                  value={member.role}
                  disabled={mutation.isPending}
                  aria-label={`Role for ${member.full_name}`}
                  onChange={(event) =>
                    mutation.mutate({
                      member,
                      role: event.target.value,
                      active: member.active,
                    })
                  }
                >
                  {['agent', 'manager', 'editor', 'admin'].map((role) => (
                    <option key={role}>{role}</option>
                  ))}
                </NativeSelectBase>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({
                      member,
                      role: member.role,
                      active: !member.active,
                    })
                  }
                >
                  {member.active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            ) : (
              <StatusBadge value={member.role} />
            )}
          </Card>
        ))
      )}
    </>
  );
}
