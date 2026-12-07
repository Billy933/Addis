import { Button, Input } from '@mesob/ui/components';
import { useMutation } from '@tanstack/react-query';
import { ErrorBox, Field, Heading } from '../../components/common';
import { useSession } from '../../hooks/use-session';
import { send } from '../../lib/api-client';

export function Account() {
  const { actor, choice } = useSession();
  const mutation = useMutation({
    mutationFn: (form: FormData) =>
      send(`/auth/${choice.mode}/${choice.tenant}/change-password`, {
        currentPassword: form.get('current'),
        newPassword: form.get('next'),
      }),
  });
  return (
    <div className="content narrow">
      <Heading eyebrow="YOUR ACCOUNT" title="Account security">
        {actor?.name} · {actor?.email}
      </Heading>
      <form
        className="panel"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(new FormData(event.currentTarget));
        }}
      >
        <Field label="Current password">
          <Input
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <Field label="New password">
          <Input
            name="next"
            type="password"
            minLength={14}
            autoComplete="new-password"
            required
          />
        </Field>
        <ErrorBox error={mutation.error} />
        {mutation.isSuccess && (
          <p className="success-text">Password updated.</p>
        )}
        <Button disabled={mutation.isPending}>Update password</Button>
      </form>
    </div>
  );
}
