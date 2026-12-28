export const CHIAVE_ACCESS_TOKEN = 'lumedu_access_token';

const RAW_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function leggiAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(CHIAVE_ACCESS_TOKEN);
  } catch {
    return null;
  }
}

export function salvaAccessToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(CHIAVE_ACCESS_TOKEN, token);
    } else {
      window.localStorage.removeItem(CHIAVE_ACCESS_TOKEN);
    }
  } catch {
    // Ignora eventuali restrizioni storage
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  auth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, auth = true, headers: extraHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(extraHeaders as Record<string, string> | undefined),
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = leggiAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      'Server non raggiungibile. Verifica che il backend FastAPI sia avviato.'
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const isJson = (response.headers.get('content-type') ?? '').includes(
    'application/json'
  );
  const data = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in data
        ? String((data as { detail: unknown }).detail)
        : `Errore richiesta (${response.status}).`;
    throw new ApiError(response.status, detail);
  }

  return data as T;
}
