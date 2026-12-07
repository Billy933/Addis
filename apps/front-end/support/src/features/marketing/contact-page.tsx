import { useCms, CmsHeading, useCmsData } from '../cms/website-content';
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
import { plans as defaultPlans } from './content';

export function ContactSales() {
  const cms = useCms();
  const plans = useCmsData('plan-data', defaultPlans);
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
        <p className="marketing-kicker">
          {cms('contact-page.001.text', 'Let’s find the right fit')}
        </p>
        <CmsHeading cmsKey="contact-page.002.heading" as="h1">
          {demo
            ? cms('contact-page.extra.1.text', 'See Addissystems in action.')
            : plan
              ? `Let’s talk ${plan.label}.`
              : cms(
                  'contact-page.extra.2.text',
                  'Tell us about your business.',
                )}
        </CmsHeading>
        <p>
          {cms(
            'contact-page.003.text',
            'Share what you need from your invoicing. Our Addis Ababa team can help with a demo, a tailored quote or your next integration.',
          )}
        </p>
        <div className="marketing-contact-details">
          <a
            href={cms('contact-page.004.href', 'mailto:sales@addissystems.et')}
          >
            <IconMail size={21} aria-hidden="true" />
            <span>
              {cms('contact-page.005.text', 'Email our sales team')}
              <strong>
                {cms('contact-page.006.text', 'sales@addissystems.et')}
              </strong>
            </span>
          </a>
          <a href={cms('contact-page.007.href', 'tel:+251970555354')}>
            <IconPhone size={21} aria-hidden="true" />
            <span>
              {cms('contact-page.008.text', 'Talk to our team')}
              <strong>
                {cms('contact-page.009.text', '+251 970 555 354')}
              </strong>
            </span>
          </a>
          <a href={cms('contact-page.010.href', 'tel:8731')}>
            <IconPhone size={21} aria-hidden="true" />
            <span>
              {cms('contact-page.011.text', 'Call our short code')}
              <strong>{cms('contact-page.012.text', '8731')}</strong>
            </span>
          </a>
          <p>
            <IconMapPin size={21} aria-hidden="true" />
            <span>
              {cms('contact-page.013.text', 'Visit our office')}
              <strong>
                {cms(
                  'contact-page.014.text',
                  'Siti Mall, 5th Floor, Megenagna',
                )}
                <br />
                {cms('contact-page.015.text', 'Addis Ababa, Ethiopia')}
              </strong>
            </span>
          </p>
        </div>
        <div className="marketing-contact-help">
          {cms('contact-page.016.text', 'Already using Addissystems?')}{' '}
          <A to={cms('contact-page.017.to', '/tickets/new')}>
            {cms('contact-page.018.text', 'Contact support ')}
            <IconArrowUpRight size={16} aria-hidden="true" />
          </A>
        </div>
      </div>
      <div className="marketing-contact-form">
        {mutation.isSuccess ? (
          <div role="status" className="marketing-contact-success">
            <IconCheck size={32} aria-hidden="true" />
            <CmsHeading cmsKey="contact-page.019.heading" as="h2">
              {cms('contact-page.020.text', 'Your message is with our team.')}
            </CmsHeading>
            <p>
              {cms(
                'contact-page.021.text',
                'We’ll use the contact details you provided to get in touch.',
              )}
            </p>
            <A
              to={cms('contact-page.022.to', '/')}
              className="marketing-button marketing-button-outline"
            >
              {cms('contact-page.023.text', 'Back to the website')}
            </A>
          </div>
        ) : (
          <>
            <CmsHeading cmsKey="contact-page.024.heading" as="h2">
              {demo
                ? cms('contact-page.extra.3.text', 'Request a demo')
                : cms('contact-page.extra.4.text', 'Contact sales')}
            </CmsHeading>
            <p>
              {cms(
                'contact-page.025.text',
                'A few details to get the conversation started.',
              )}
            </p>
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
                  {cms('contact-page.026.text', 'Your name')}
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
                  {cms('contact-page.027.text', 'Company')}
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
                  {cms('contact-page.028.text', 'Work email')}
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
                  {cms('contact-page.029.text', 'Phone (optional)')}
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
                {cms('contact-page.030.text', 'Interested in a plan?')}
                <NativeSelectBase
                  id="sales-plan"
                  name="plan"
                  defaultValue={plan?.name || ''}
                >
                  <option value="">
                    {cms('contact-page.031.text', 'Help me choose')}
                  </option>
                  {plans.map((entry) => (
                    <option value={entry.name} key={entry.name}>
                      {entry.label}
                    </option>
                  ))}
                </NativeSelectBase>
              </label>
              <label htmlFor="sales-message">
                {cms('contact-page.032.text', 'How can we help?')}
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
                  {cms('contact-page.033.text', 'Leave this field empty')}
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
                  ? cms('contact-page.extra.5.text', 'Sending your message…')
                  : demo
                    ? cms('contact-page.extra.6.text', 'Request a demo')
                    : cms('contact-page.extra.7.text', 'Send your message')}
                <IconArrowUpRight size={18} aria-hidden="true" />
              </Button>
              <p className="marketing-form-note">
                {cms(
                  'contact-page.034.text',
                  'We’ll use these details to respond to your enquiry.',
                )}
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
