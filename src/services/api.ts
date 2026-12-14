import type {HealthResponse, Note, NotePayload} from '../types/note';

const REQUEST_TIMEOUT_MS = 10000;

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return '/api';
}

export function isConfiguredExternalApi(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL?.trim());
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? {'Content-Type': 'application/json'} : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch (error) {
    window.clearTimeout(timeoutId);
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(
        'Request timed out while waiting for the backend server.',
        0,
        true,
      );
    }
    throw new ApiError(
      'Unable to reach the backend server. Check that the API is running and CORS/VITE_API_BASE_URL are configured.',
      0,
      true,
    );
  }

  window.clearTimeout(timeoutId);

  const contentType = response.headers.get('content-type') ?? '';
  const rawBody = await response.text();

  if (!contentType.toLowerCase().includes('application/json')) {
    const looksLikeHtml =
      rawBody.trimStart().startsWith('<!') || rawBody.trimStart().startsWith('<html');
    if (looksLikeHtml) {
      throw new ApiError(
        'Received an HTML page instead of JSON from the API. Verify VITE_API_BASE_URL points to your Flask backend.',
        response.status,
        true,
      );
    }
    throw new ApiError(
      `Unexpected non-JSON response from server (HTTP ${response.status}).`,
      response.status,
    );
  }

  let parsed: unknown;
  try {
    parsed = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    throw new ApiError(
      'Backend returned malformed JSON data.',
      response.status,
    );
  }

  if (!response.ok) {
    const errRecord =
      parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    const serverMessage =
      typeof errRecord.error === 'string' && errRecord.error.trim()
        ? errRecord.error.trim()
        : `Request failed with status ${response.status}.`;
    throw new ApiError(serverMessage, response.status);
  }

  return parsed as T;
}

export async function checkBackendHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/health', {method: 'GET'});
}

export async function fetchNotes(): Promise<Note[]> {
  const data = await requestJson<{notes: Note[]; total: number}>('/notes', {
    method: 'GET',
  });
  if (!Array.isArray(data.notes)) {
    throw new ApiError('Unexpected response shape: notes list is missing.', 500);
  }
  return data.notes;
}

export async function createNote(payload: NotePayload): Promise<Note> {
  const data = await requestJson<{note: Note; message?: string}>('/notes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!data.note) {
    throw new ApiError('Server did not return the saved note.', 500);
  }
  return data.note;
}

export async function updateNote(id: number, payload: NotePayload): Promise<Note> {
  const data = await requestJson<{note: Note; message?: string}>(`/notes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (!data.note) {
    throw new ApiError('Server did not return the updated note.', 500);
  }
  return data.note;
}

export async function deleteNote(id: number): Promise<number> {
  const data = await requestJson<{deleted_id: number; message?: string}>(
    `/notes/${id}`,
    {
      method: 'DELETE',
    },
  );
  return data.deleted_id ?? id;
}
