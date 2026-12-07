import {
  Button,
  Card,
  Input,
  NativeSelectBase,
  Textarea,
} from '@mesob/ui/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ErrorBox,
  Field,
  Guard,
  Heading,
  StatusBadge,
} from '../../components/common';
import { api, send } from '../../lib/api-client';
import type { Incident } from './types';

export function StatusAdmin() {
  const cache = useQueryClient();
  const components = useQuery({
    queryKey: ['status'],
    queryFn: () =>
      api<{ components: { id: string; name: string }[] }>('/public/status'),
  });
  const incidents = useQuery({
    queryKey: ['incidents'],
    queryFn: () => api<Incident[]>('/public/incidents'),
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [maintenance, setMaintenance] = useState(false);
  const create = useMutation({
    mutationFn: (form: FormData) =>
      send('/agent/incidents', {
        title: form.get('title'),
        body: form.get('body'),
        severity: maintenance ? 'maintenance' : form.get('severity'),
        state: maintenance ? 'scheduled' : 'investigating',
        componentIds: selected,
        ...(maintenance
          ? {
              startsAt: new Date(String(form.get('start'))).toISOString(),
              endsAt: new Date(String(form.get('end'))).toISOString(),
            }
          : {}),
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['incidents'] }),
  });
  const update = useMutation({
    mutationFn: ({ id, form }: { id: string; form: FormData }) =>
      send(`/agent/incidents/${id}/updates`, {
        state: form.get('state'),
        body: form.get('body'),
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['incidents'] }),
  });
  return (
    <Guard staff roles={['manager', 'admin']}>
      <Heading
        eyebrow="STATUS COMMUNICATION"
        title="Keep everyone in the loop."
      >
        Publish known issues and scheduled maintenance. Monitoring observations
        arrive through the signed ingestion API.
      </Heading>
      <form
        className="panel"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate(new FormData(event.currentTarget));
        }}
      >
        <h2>New announcement</h2>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={maintenance}
            onChange={(event) => setMaintenance(event.target.checked)}
          />
          Scheduled maintenance
        </label>
        <Field label="Title">
          <Input name="title" required minLength={3} maxLength={200} />
        </Field>
        {!maintenance && (
          <Field label="Severity">
            <NativeSelectBase name="severity">
              <option value="minor">Minor disruption</option>
              <option value="major">Major disruption</option>
            </NativeSelectBase>
          </Field>
        )}
        <fieldset className="field">
          <legend>Affected services</legend>
          {components.data?.components.map((item) => (
            <label className="inline-check" key={item.id}>
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                onChange={(event) =>
                  setSelected((previous) =>
                    event.target.checked
                      ? [...previous, item.id]
                      : previous.filter((id) => id !== item.id),
                  )
                }
              />
              {item.name}
            </label>
          ))}
        </fieldset>
        {maintenance && (
          <div className="form-row">
            <Field label="Start (your local time)">
              <Input name="start" type="datetime-local" required />
            </Field>
            <Field label="End (your local time)">
              <Input name="end" type="datetime-local" required />
            </Field>
          </div>
        )}
        <Field label="Public update">
          <Textarea
            name="body"
            minLength={10}
            maxLength={10000}
            rows={4}
            required
          />
        </Field>
        <ErrorBox error={components.error || create.error} />
        {create.isSuccess && (
          <p className="success-text">Announcement published.</p>
        )}
        <Button
          type="submit"
          disabled={
            create.isPending ||
            components.isPending ||
            components.isError ||
            !selected.length
          }
        >
          {create.isPending ? 'Publishing…' : 'Publish announcement'}
        </Button>
      </form>
      <ErrorBox error={incidents.error || update.error} />
      {incidents.data?.map((item) => (
        <Card className="panel gap-0" key={item.id}>
          <div className="row-between">
            <h2>{item.title}</h2>
            <StatusBadge value={item.state} />
          </div>
          <p>{item.updates[0]?.body}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              update.mutate({
                id: item.id,
                form: new FormData(event.currentTarget),
              });
            }}
          >
            <Field label="New state">
              <NativeSelectBase name="state" defaultValue={item.state}>
                {(item.severity === 'maintenance'
                  ? ['scheduled', 'in_progress', 'resolved']
                  : ['investigating', 'identified', 'monitoring', 'resolved']
                ).map((state) => (
                  <option key={state}>{state}</option>
                ))}
              </NativeSelectBase>
            </Field>
            <Field label="Public progress update">
              <Textarea name="body" minLength={5} maxLength={10000} required />
            </Field>
            <Button type="submit" variant="outline" disabled={update.isPending}>
              {update.isPending ? 'Publishing…' : 'Publish update'}
            </Button>
          </form>
        </Card>
      ))}
    </Guard>
  );
}
