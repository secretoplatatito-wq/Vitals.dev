export class ApiError extends Error {
  status: number;
  details?: string[];
  payload?: Record<string, unknown>;
  constructor(message: string, status: number, details?: string[], payload?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.details = details;
    this.payload = payload;
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'vital.dev');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const resp = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await resp.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  if (!resp.ok) {
    const errMsg = typeof data.error === 'string' ? data.error : `Request failed (${resp.status})`;
    const details = Array.isArray(data.errors)
      ? data.errors.map((e) => String(e))
      : undefined;
    throw new ApiError(errMsg, resp.status, details, data);
  }
  return data as T;
}
