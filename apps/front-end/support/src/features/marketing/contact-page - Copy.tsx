import { type ContactRequest, contactSchema } from '@hex-support/contracts';
import {
  Button,
  Input,
  NativeSelectBase,
  Textarea,
} from '@mesob/ui/components';
import {
  IconArrowUpRight,
  IconCheck,
  IconMail,
  IconMapPin,
  IconPhone,
} from '@tabler/icons-react';
import { useMutation } from '@tanstack/react-query';
import { useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import { A, ErrorBox } from '../../components/common';
import { send } from '../../lib/api-client';
import { plans } from './content';

export function ContactSales() {
  const params = new URLSearchParams(useLocation().searchStr);
  const plan = plans.find((entry) => entry.name === params.get('plan'));
  const demo = params.get('intent') === 'demo';
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useMutation({
    mutationFn: (input: ContactRequest) =>
      send<{ message: string }>('/contact', input),
  });
  return (
    <div className="marketing-contact wrap">
      <div className="marketing-contact-copy">
        <p className="marketing-kicker">Let’s find the right fit</p>
        <h1>
          {demo
            ? 'See Addissystems in action.'
            : plan
              ? `Let’s talk ${plan.label}.`
              : 'Tell us about your business.'}
        </h1>
        <p>
          Share what you need from your invoicing. Our Addis Ababa team can help
          with a demo, a tailored quote or your next integration.
        </p>
        <div className="marketing-contact-details">
          <a href="mailto:sales@addissystems.et">
            <IconMail size={21} aria-hidden="true" />
            <span>
              Email our sales team<strong>sales@addissystems.et</strong>
            </span>
          </a>
          <a href="tel:+251970555354">
            <IconPhone size={21} aria-hidden="true" />
            <span>
              Talk to our team<strong>+251 970 555 354</strong>
            </span>
          </a>
          <a href="tel:8731">
            <IconPhone size={21} aria-hidden="true" />
            <span>
              Call our short code<strong>8731</strong>
            </span>
          </a>
          <p>
            <IconMapPin size={21} aria-hidden="true" />
            <span>
              Visit our office
              <strong>
                Siti Mall, 5th Floor, Megenagna
                <br />
                Addis Ababa, Ethiopia
              </strong>
            </span>
          </p>
        </div>
        <div className="marketing-contact-help">
          Already using Addissystems?{' '}
          <A to="/tickets/new">
            Contact support <IconArrowUpRight size={16} aria-hidden="true" />
          </A>
        </div>
      </div>
      <div className="marketing-contact-form">
        {mutation.isSuccess ? (
          <div role="status" className="marketing-contact-success">
            <IconCheck size={32} aria-hidden="true" />
            <h2>Your message is with our team.</h2>
            <p>We’ll use the contact details you provided to get in touch.</p>
            <A to="/" className="marketing-button marketing-button-outline">
              Back to the website
            </A>
          </div>
        ) : (
          <>
            <h2>{demo ? 'Request a demo' : 'Contact sales'}</h2>
            <p>A few details to get the conversation started.</p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = Object.fromEntries(new FormData(form));
                if (!data.plan) delete data.plan;
                const result = contactSchema.safeParse({
                  ...data,
                  team: 'sales',
                });
                if (!result.success) {
                  const next = Object.fromEntries(
                    result.error.issues.map((issue) => [
                      String(issue.path[0]),
                      issue.message,
                    ]),
                  );
                  setErrors(next);
                  const first = form.elements.namedItem(Object.keys(next)[0]);
                  if (first instanceof HTMLElement) first.focus();
                  return;
                }
                setErrors({});
                mutation.mutate(result.data);
              }}
            >
              <div className="form-row">
                <label htmlFor="sales-name">
                  Your name
                  <Input
                    id="sales-name"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    required
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={
                      errors.name ? 'sales-name-error' : undefined
                    }
                  />
                  {errors.name && (
                    <span
                      id="sales-name-error"
                      className="marketing-field-error"
                    >
                      {errors.name}
                    </span>
                  )}
                </label>
                <label htmlFor="sales-business">
                  Company
                  <Input
                    id="sales-business"
                    name="business"
                    autoComplete="organization"
                    maxLength={140}
                  />
                </label>
              </div>
              <div className="form-row">
                <label htmlFor="sales-email">
                  Work email
                  <Input
                    id="sales-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={
                      errors.email ? 'sales-email-error' : undefined
                    }
                  />
                  {errors.email && (
                    <span
                      id="sales-email-error"
                      className="marketing-field-error"
                    >
                      {errors.email}
                    </span>
                  )}
                </label>
                <label htmlFor="sales-phone">
                  Phone (optional)
                  <Input
                    id="sales-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={40}
                  />
                </label>
              </div>
              <label htmlFor="sales-plan">
                Interested in a plan?
                <NativeSelectBase
                  id="sales-plan"
                  name="plan"
                  defaultValue={plan?.name || ''}
                >
                  <option value="">Help me choose</option>
                  {plans.map((entry) => (
                    <option value={entry.name} key={entry.name}>
                      {entry.label}
                    </option>
                  ))}
                </NativeSelectBase>
              </label>
              <label htmlFor="sales-message">
                How can we help?
                <Textarea
                  id="sales-message"
                  name="message"
                  rows={4}
                  minLength={3}
                  maxLength={4000}
                  defaultValue={
                    demo
                      ? 'I would like a demo of the Addissystems e-invoice platform.'
                      : ''
                  }
                  required
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={
                    errors.message ? 'sales-message-error' : undefined
                  }
                />
                {errors.message && (
                  <span
                    id="sales-message-error"
                    className="marketing-field-error"
                  >
                    {errors.message}
                  </span>
                )}
              </label>
              <div className="request-honeypot" aria-hidden="true">
                <label htmlFor="sales-website">
                  Leave this field empty
                  <Input
                    id="sales-website"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </label>
              </div>
              <ErrorBox error={mutation.error} />
              <Button
                type="submit"
                disabled={mutation.isPending}
                className="marketing-button marketing-button-primary"
              >
                {mutation.isPending
                  ? 'Sending your message…'
                  : demo
                    ? 'Request a demo'
                    : 'Send your message'}
                <IconArrowUpRight size={18} aria-hidden="true" />
              </Button>
              <p className="marketing-form-note">
                We’ll use these details to respond to your enquiry.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
