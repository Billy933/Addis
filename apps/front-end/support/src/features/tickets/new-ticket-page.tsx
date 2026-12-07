import { useCms, CmsHeading } from '../cms/website-content';
import { priorities } from '@hex-support/contracts';
import {
  Button,
  Card,
  Input,
  NativeSelectBase,
  Textarea,
} from '@mesob/ui/components';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocation } from '@tanstack/react-router';
import { useRef } from 'react';
import { A, ErrorBox, Field, Heading } from '../../components/common';
import { api, send } from '../../lib/api-client';
import type { Category } from '../knowledge/types';

export function NewTicket() {
  const cms = useCms();
  const search = useLocation().searchStr;
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<Category[]>('/public/categories'),
  });
  const request = useRef({ hash: '', key: '' });
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const payload = {
        companyName: form.get('companyName'),
        companyTin: form.get('companyTin'),
        companyAddress: form.get('companyAddress'),
        contactName: form.get('contactName'),
        contactEmail: form.get('contactEmail'),
        contactPhone: form.get('contactPhone'),
        website: form.get('website'),
        subject: form.get('subject'),
        description: form.get('description'),
        category: form.get('category'),
        priority: form.get('priority'),
        reference: form.get('reference'),
      };
      const hash = JSON.stringify(payload);
      if (request.current.hash !== hash) {
        request.current = { hash, key: crypto.randomUUID() };
      }
      return send<{ reference: string }>('/public/tickets', payload, 'POST', {
        'idempotency-key': request.current.key,
      });
    },
  });
  if (mutation.data) {
    return (
      <div
        className="content narrow request-receipt"
        role="status"
        aria-live="polite"
      >
        <Heading
          eyebrow={cms('new-ticket-page.extra.1.eyebrow', 'REQUEST RECEIVED')}
          title={cms(
            'new-ticket-page.001.title',
            'Your request is with our team.',
          )}
        >
          {cms(
            'new-ticket-page.002.text',
            'Keep this reference for follow-up. We’ll use the contact details you provided to get in touch.',
          )}
        </Heading>
        <Card className="panel gap-0">
          <p className="eyebrow">
            {cms('new-ticket-page.003.text', 'YOUR REQUEST REFERENCE')}
          </p>
          <strong className="request-reference">
            {mutation.data.reference}
          </strong>
          <p>
            {cms(
              'new-ticket-page.004.text',
              'No account or sign-in is needed.',
            )}
          </p>
          <div className="badge-row">
            <Button
              variant="outline"
              onClick={() => {
                request.current = { hash: '', key: '' };
                mutation.reset();
              }}
            >
              {cms('new-ticket-page.005.text', 'Submit another request')}
            </Button>
            <A
              className="text-link"
              to={cms('new-ticket-page.006.to', '/help')}
            >
              {cms('new-ticket-page.007.text', 'Back to help center')}
            </A>
          </div>
        </Card>
      </div>
    );
  }
  return (
    <div className="content narrow">
      <Heading
        eyebrow={cms('new-ticket-page.extra.2.eyebrow', 'CONTACT SUPPORT')}
        cmsHeadingKey="request-main.heading"
        title={cms('new-ticket-page.008.title', 'Tell us what’s happening.')}
      >
        {cms(
          'new-ticket-page.009.text',
          'Share your company and contact details, then tell us what you need. No account or sign-in required.',
        )}
      </Heading>
      <Card className="panel">
        <form
          className="public-request-form"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(new FormData(event.currentTarget));
          }}
        >
          <fieldset>
            <legend>
              {cms('new-ticket-page.010.text', 'Company & contact details')}
            </legend>
            <Field label={cms('new-ticket-page.extra.3.label', 'Company name')}>
              <Input
                name="companyName"
                autoComplete="organization"
                minLength={2}
                maxLength={200}
                required
              />
            </Field>
            <div className="form-row">
              <Field
                label={cms(
                  'new-ticket-page.extra.4.label',
                  'Company TIN (optional)',
                )}
              >
                <Input name="companyTin" maxLength={40} />
              </Field>
              <Field
                label={cms(
                  'new-ticket-page.extra.5.label',
                  'Company address (optional)',
                )}
              >
                <Input
                  name="companyAddress"
                  autoComplete="street-address"
                  maxLength={500}
                />
              </Field>
            </div>
            <div className="form-row">
              <Field
                label={cms('new-ticket-page.extra.6.label', 'Contact person')}
              >
                <Input
                  name="contactName"
                  autoComplete="name"
                  minLength={2}
                  maxLength={150}
                  required
                />
              </Field>
              <Field
                label={cms('new-ticket-page.extra.7.label', 'Contact email')}
              >
                <Input
                  name="contactEmail"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </Field>
            </div>
            <Field
              label={cms(
                'new-ticket-page.extra.8.label',
                'Phone number (optional)',
              )}
            >
              <Input
                name="contactPhone"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                placeholder={cms('new-ticket-page.011.placeholder', '+251 …')}
              />
            </Field>
          </fieldset>
          <fieldset>
            <legend>
              {cms('new-ticket-page.012.text', 'Your support request')}
            </legend>
            <Field label={cms('new-ticket-page.extra.9.label', 'Subject')}>
              <Input
                name="subject"
                defaultValue={
                  new URLSearchParams(search)
                    .get('subject')
                    ?.replace(/\s+/g, ' ')
                    .trim()
                    .slice(0, 200) || ''
                }
                placeholder={cms(
                  'new-ticket-page.013.placeholder',
                  'A short summary of the issue',
                )}
                minLength={3}
                maxLength={200}
                required
              />
            </Field>
            <div className="form-row">
              <Field label={cms('new-ticket-page.extra.10.label', 'Category')}>
                <NativeSelectBase name="category" required>
                  <option value="">
                    {cms('new-ticket-page.014.text', 'Select a category')}
                  </option>
                  {categories.data?.map((category) => (
                    <option value={category.slug} key={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </NativeSelectBase>
              </Field>
              <Field label={cms('new-ticket-page.extra.11.label', 'Priority')}>
                <NativeSelectBase name="priority" defaultValue="normal">
                  {priorities.map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </NativeSelectBase>
              </Field>
            </div>
            <Field
              label={cms(
                'new-ticket-page.extra.12.label',
                'Affected document reference (optional)',
              )}
              hint="Use a reference only. Do not paste financial documents or credentials."
            >
              <Input name="reference" maxLength={150} />
            </Field>
            <Field
              label={cms('new-ticket-page.extra.13.label', 'How can we help?')}
            >
              <Textarea
                name="description"
                rows={7}
                minLength={10}
                maxLength={20000}
                placeholder={cms(
                  'new-ticket-page.015.placeholder',
                  'What were you trying to do? What happened instead?',
                )}
                required
              />
            </Field>
          </fieldset>
          <div className="request-honeypot" aria-hidden="true">
            <label>
              {cms('new-ticket-page.016.text', 'Leave this field empty')}
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <p className="meta">
            {cms(
              'new-ticket-page.017.text',
              'We’ll use these details to respond to your request. Include references where helpful and keep passwords or API keys out of your message.',
            )}
          </p>
          <ErrorBox error={mutation.error || categories.error} />
          <Button
            type="submit"
            disabled={mutation.isPending || !categories.data}
          >
            {mutation.isPending
              ? cms('new-ticket-page.extra.14.text', 'Submitting…')
              : cms('new-ticket-page.extra.15.text', 'Submit support request')}
          </Button>
        </form>
      </Card>
    </div>
  );
}
