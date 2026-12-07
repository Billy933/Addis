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
          eyebrow="REQUEST RECEIVED"
          title="Your request is with our team."
        >
          Keep this reference for follow-up. We’ll use the contact details you
          provided to get in touch.
        </Heading>
        <Card className="panel gap-0">
          <p className="eyebrow">YOUR REQUEST REFERENCE</p>
          <strong className="request-reference">
            {mutation.data.reference}
          </strong>
          <p>No account or sign-in is needed.</p>
          <div className="badge-row">
            <Button
              variant="outline"
              onClick={() => {
                request.current = { hash: '', key: '' };
                mutation.reset();
              }}
            >
              Submit another request
            </Button>
            <A className="text-link" to="/help">
              Back to help center
            </A>
          </div>
        </Card>
      </div>
    );
  }
  return (
    <div className="content narrow">
      <Heading eyebrow="CONTACT SUPPORT" title="Tell us what’s happening.">
        Share your company and contact details, then tell us what you need. No
        account or sign-in required.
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
            <legend>Company & contact details</legend>
            <Field label="Company name">
              <Input
                name="companyName"
                autoComplete="organization"
                minLength={2}
                maxLength={200}
                required
              />
            </Field>
            <div className="form-row">
              <Field label="Company TIN (optional)">
                <Input name="companyTin" maxLength={40} />
              </Field>
              <Field label="Company address (optional)">
                <Input
                  name="companyAddress"
                  autoComplete="street-address"
                  maxLength={500}
                />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Contact person">
                <Input
                  name="contactName"
                  autoComplete="name"
                  minLength={2}
                  maxLength={150}
                  required
                />
              </Field>
              <Field label="Contact email">
                <Input
                  name="contactEmail"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </Field>
            </div>
            <Field label="Phone number (optional)">
              <Input
                name="contactPhone"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                placeholder="+251 …"
              />
            </Field>
          </fieldset>
          <fieldset>
            <legend>Your support request</legend>
            <Field label="Subject">
              <Input
                name="subject"
                defaultValue={
                  new URLSearchParams(search)
                    .get('subject')
                    ?.replace(/\s+/g, ' ')
                    .trim()
                    .slice(0, 200) || ''
                }
                placeholder="A short summary of the issue"
                minLength={3}
                maxLength={200}
                required
              />
            </Field>
            <div className="form-row">
              <Field label="Category">
                <NativeSelectBase name="category" required>
                  <option value="">Select a category</option>
                  {categories.data?.map((category) => (
                    <option value={category.slug} key={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </NativeSelectBase>
              </Field>
              <Field label="Priority">
                <NativeSelectBase name="priority" defaultValue="normal">
                  {priorities.map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </NativeSelectBase>
              </Field>
            </div>
            <Field
              label="Affected document reference (optional)"
              hint="Use a reference only. Do not paste financial documents or credentials."
            >
              <Input name="reference" maxLength={150} />
            </Field>
            <Field label="How can we help?">
              <Textarea
                name="description"
                rows={7}
                minLength={10}
                maxLength={20000}
                placeholder="What were you trying to do? What happened instead?"
                required
              />
            </Field>
          </fieldset>
          <div className="request-honeypot" aria-hidden="true">
            <label>
              Leave this field empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <p className="meta">
            We’ll use these details to respond to your request. Include
            references where helpful and keep passwords or API keys out of your
            message.
          </p>
          <ErrorBox error={mutation.error || categories.error} />
          <Button
            type="submit"
            disabled={mutation.isPending || !categories.data}
          >
            {mutation.isPending ? 'Submitting…' : 'Submit support request'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
