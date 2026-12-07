import { Button, Input } from '@mesob/ui/components';
import { useState } from 'react';
import { ErrorBox, Field } from '../../components/common';
import { useSession } from '../../hooks/use-session';
import { api, send } from '../../lib/api-client';

export function AttachmentPicker({
  onChange,
  disabled = false,
}: {
  onChange: (ids: string[], busy: boolean) => void;
  disabled?: boolean;
}) {
  const { config } = useSession();
  const [files, setFiles] = useState<
    { id: string; name: string; state: string }[]
  >([]);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  async function upload(selected: FileList | null) {
    if (!selected?.length) {
      return;
    }
    if (files.length + selected.length > 5) {
      setError(new Error('Attach up to five files.'));
      return;
    }
    setBusy(true);
    onChange(
      files.map((item) => item.id),
      true,
    );
    setError(undefined);
    let current = [...files];
    try {
      for (const file of Array.from(selected)) {
        const upload = await send<{ id: string; url: string }>('/attachments', {
          filename: file.name,
          contentType: file.type || 'text/plain',
          size: file.size,
        });
        const response = await fetch(upload.url, {
          method: 'PUT',
          headers: { 'content-type': file.type || 'text/plain' },
          body: file,
        });
        if (!response.ok) {
          throw new Error('Upload failed. Please retry.');
        }
        await send(`/attachments/${upload.id}/complete`);
        let clean = false;
        for (let attempt = 0; attempt < 60; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          const item = await api<{ state: string }>(
            `/attachments/${upload.id}`,
          );
          if (item.state === 'clean') {
            clean = true;
            break;
          }
          if (item.state === 'rejected') {
            throw new Error(`${file.name} did not pass file verification.`);
          }
        }
        if (!clean) {
          throw new Error(
            `Scanning ${file.name} is taking longer than expected. Retry the upload later.`,
          );
        }
        current = [
          ...current,
          { id: upload.id, name: file.name, state: 'clean' },
        ];
        setFiles(current);
      }
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
      onChange(
        current.map((item) => item.id),
        false,
      );
    }
  }
  if (!config?.attachments) {
    return (
      <p className="meta">
        File uploads are unavailable until private storage and scanning are
        configured.
      </p>
    );
  }
  return (
    <div className="upload-area">
      <Field
        label="Attachments"
        hint="PNG, JPEG, PDF, or plain text. Up to 5 files, 10 MB each. Files must pass scanning."
      >
        <Input
          type="file"
          multiple
          accept="image/png,image/jpeg,application/pdf,text/plain"
          disabled={disabled || busy}
          onChange={(event) => {
            upload(event.target.files);
            event.target.value = '';
          }}
        />
      </Field>
      {busy && <p role="status">Uploading and scanning your files…</p>}
      {files.map((item) => (
        <div className="row-between" key={item.id}>
          <span>{item.name}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              const next = files.filter((file) => file.id !== item.id);
              setFiles(next);
              onChange(
                next.map((file) => file.id),
                false,
              );
            }}
          >
            Remove
          </Button>
        </div>
      ))}
      <ErrorBox error={error} />
    </div>
  );
}
