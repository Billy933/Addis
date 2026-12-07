import { Button, Card, Input } from '@mesob/ui/components';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { A, ErrorBox, Field } from '../../components/common';
import { useSession } from '../../hooks/use-session';
import { send } from '../../lib/api-client';

export function SignIn() {
  const session = useSession();
  const [step, setStep] = useState<'login' | 'forgot' | 'reset'>('login');
  const [verificationId, setVerificationId] = useState('');
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const selected = session.config?.staffTenant;
      if (!selected) {
        throw new Error('Sign-in is unavailable. Please retry shortly.');
      }
      session.setChoice({ mode: 'staff', tenant: selected });
      const prefix = `/auth/staff/${selected}`;
      if (step === 'forgot') {
        const response = await send<{ verificationId?: string }>(
          `${prefix}/forgot-password`,
          { identifier: form.get('email') },
        );
        if (response?.verificationId) {
          setVerificationId(response.verificationId);
        }
        setStep('reset');
        return;
      }
      if (step === 'reset') {
        await send(`${prefix}/reset-password`, {
          verificationId: form.get('verificationId'),
          code: form.get('code'),
          password: form.get('password'),
        });
        setStep('login');
        return;
      }
      await send(`${prefix}/sign-in`, {
        identifier: form.get('email'),
        password: form.get('password'),
        rememberMe: false,
      });
      location.assign('/internal');
    },
  });
  return (
    <div className="auth-page">
      <p className="eyebrow">ADDISSYSTEMS · INTERNAL WORKSPACE</p>
      <h1>
        {step === 'login'
          ? 'Sign in.'
          : step === 'forgot'
            ? 'Let’s get you back in.'
            : 'Set a new password.'}
      </h1>
      <p className="muted">
        {step === 'login'
          ? 'Sign in to manage support requests and help your customers.'
          : 'We’ll send a recovery code to the email on your staff account.'}
      </p>
      <Card className="panel">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(new FormData(event.currentTarget));
          }}
        >
          {step !== 'reset' && (
            <Field label="Email">
              <Input
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </Field>
          )}
          {step === 'reset' && (
            <>
              <p className="meta">
                If the account exists, enter the recovery code sent to your
                email.
              </p>
              <input
                type="hidden"
                name="verificationId"
                value={verificationId}
              />
              <Field label="Email verification code">
                <Input
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                />
              </Field>
            </>
          )}
          {step !== 'forgot' && (
            <Field label={step === 'reset' ? 'New password' : 'Password'}>
              <Input
                name="password"
                type="password"
                autoComplete={
                  step === 'reset' ? 'new-password' : 'current-password'
                }
                minLength={step === 'reset' ? 14 : 1}
                required
              />
            </Field>
          )}
          <ErrorBox error={mutation.error || session.error} />
          <Button
            type="submit"
            className="w-full"
            disabled={mutation.isPending || !session.config}
          >
            {mutation.isPending
              ? 'Please wait…'
              : step === 'login'
                ? 'Sign in'
                : step === 'forgot'
                  ? 'Send recovery code'
                  : 'Reset password'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setStep(step === 'login' ? 'forgot' : 'login');
              mutation.reset();
            }}
          >
            {step === 'login' ? 'Forgot your password?' : 'Back to sign-in'}
          </Button>
        </form>
      </Card>
      <p className="meta">
        Need help with Hex? <A to="/tickets/new">Submit a support request</A>{' '}
        with your company details. No account required.
      </p>
    </div>
  );
}
