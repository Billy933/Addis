import { QueryClient } from '@tanstack/react-query';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, error) =>
          !(
            error instanceof ApiError && [401, 403, 404].includes(error.status)
          ) && count < 2,
        staleTime: 15000,
        refetchOnWindowFocus: true,
      },
    },
  });
}

export const queryClient = createQueryClient();

export type AuthChoice = { mode: 'staff'; tenant: string };

let choice: AuthChoice = {
  mode: 'staff',
  tenant:
    typeof localStorage === 'undefined'
      ? ''
      : localStorage.getItem('hex-support-tenant') || '',
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: {
      'content-type': 'application/json',
      'x-support-mode': choice.mode,
      'x-support-tenant': choice.tenant,
      ...init.headers,
    },
  });
  const payload = await response
    .json()
    .catch(() => {
      throw new ApiError(
        [502, 503, 504].includes(response.status)
          ? 'The backend API is unavailable. Start the support backend and check its database configuration.'
          : 'The API returned an unexpected response. Check the backend connection.',
        response.status,
      );
    });
  if (!response.ok) {
    throw new ApiError(
      `${payload.error || 'Request failed'}${payload.requestId ? ` (reference ${payload.requestId})` : ''}`,
      response.status,
    );
  }
  return (path.startsWith('/auth/') ? payload : payload.data) as T;
}

export function send<T>(
  path: string,
  body: unknown = {},
  method = 'POST',
  headers?: Record<string, string>,
) {
  return api<T>(path, { method, body: JSON.stringify(body), headers });
}

export type Config = {
  customerTenants: string[];
  staffTenant: string;
  attachments: boolean;
  email: boolean;
};

export function getAuthChoice() {
  return choice;
}

export function setAuthChoice(value: AuthChoice) {
  choice = value;
}
