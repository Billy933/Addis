import { priorities, type Settings } from '@hex-support/contracts';
import { Button, Input, Textarea } from '@mesob/ui/components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ErrorBox,
  Field,
  Guard,
  Heading,
  Loading,
} from '../../components/common';
import { useSession } from '../../hooks/use-session';
import { api, send } from '../../lib/api-client';

export function Policies() {
  const { actor } = useSession();
  const cache = useQueryClient();
  const result = useQuery({
    queryKey: ['settings'],
    queryFn: () => api<{ value: Settings; version: number }>('/agent/settings'),
  });
  const mutation = useMutation({
    mutationFn: (form: FormData) => {
      const input = result.data;
      if (!input) {
        throw new Error('Load settings first');
      }
      return send(
        '/agent/settings',
        {
          version: input.version,
          value: {
            timezone: form.get('timezone'),
            startHour: Number(form.get('start')),
            endHour: Number(form.get('end')),
            workdays: form.getAll('workday').map(Number),
            holidays: String(form.get('holidays')).split(/\s+/).filter(Boolean),
            autoCloseDays: Number(form.get('close')),
            firstResponseMinutes: Object.fromEntries(
              priorities.map((priority) => [
                priority,
                Number(form.get(`response-${priority}`)),
              ]),
            ),
            resolutionMinutes: Object.fromEntries(
              priorities.map((priority) => [
                priority,
                Number(form.get(`resolution-${priority}`)),
              ]),
            ),
          },
        },
        'PUT',
      );
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['settings'] }),
  });
  if (result.isPending) {
    return <Loading />;
  }
  const settings = result.data?.value;
  return (
    <Guard staff roles={['manager', 'admin']}>
      <Heading eyebrow="SUPPORT POLICIES" title="Set clear expectations.">
        Targets use business minutes. Waiting for the customer pauses the
        resolution timer.
      </Heading>
      <ErrorBox error={result.error || mutation.error} />
      {settings && (
        <form
          key={result.data?.version}
          className="panel"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(new FormData(event.currentTarget));
          }}
        >
          <fieldset
            disabled={actor?.staffRole !== 'admin' || mutation.isPending}
          >
            <Field label="Business timezone">
              <Input
                name="timezone"
                defaultValue={settings.timezone}
                required
              />
            </Field>
            <div className="form-row">
              <Field label="Start hour">
                <Input
                  name="start"
                  type="number"
                  min={0}
                  max={23}
                  defaultValue={settings.startHour}
                  required
                />
              </Field>
              <Field label="End hour">
                <Input
                  name="end"
                  type="number"
                  min={1}
                  max={24}
                  defaultValue={settings.endHour}
                  required
                />
              </Field>
            </div>
            <div className="field">
              <span>Working days</span>
              <div className="filter-bar">
                {[
                  'Sunday',
                  'Monday',
                  'Tuesday',
                  'Wednesday',
                  'Thursday',
                  'Friday',
                  'Saturday',
                ].map((day, index) => (
                  <label className="inline-check" key={day}>
                    <input
                      type="checkbox"
                      name="workday"
                      value={index}
                      defaultChecked={settings.workdays.includes(index)}
                    />
                    {day}
                  </label>
                ))}
              </div>
            </div>
            <Field label="Holidays" hint="One YYYY-MM-DD date per line.">
              <Textarea
                name="holidays"
                defaultValue={settings.holidays.join('\n')}
                rows={4}
              />
            </Field>
            <h2>Targets in business minutes</h2>
            {priorities.map((priority) => (
              <div className="policy-row" key={priority}>
                <strong>{priority}</strong>
                <Field label="First response">
                  <Input
                    name={`response-${priority}`}
                    type="number"
                    min={1}
                    max={525600}
                    defaultValue={settings.firstResponseMinutes[priority]}
                    required
                  />
                </Field>
                <Field label="Resolution">
                  <Input
                    name={`resolution-${priority}`}
                    type="number"
                    min={1}
                    max={525600}
                    defaultValue={settings.resolutionMinutes[priority]}
                    required
                  />
                </Field>
              </div>
            ))}
            <Field label="Automatically close resolved tickets after (days)">
              <Input
                name="close"
                type="number"
                min={1}
                max={365}
                defaultValue={settings.autoCloseDays}
                required
              />
            </Field>
            {mutation.isSuccess && (
              <p className="success-text">
                Policies saved. New tickets use these targets; existing
                deadlines are preserved.
              </p>
            )}
            <Button
              disabled={actor?.staffRole !== 'admin' || mutation.isPending}
            >
              Save policies
            </Button>
          </fieldset>
        </form>
      )}
    </Guard>
  );
}
