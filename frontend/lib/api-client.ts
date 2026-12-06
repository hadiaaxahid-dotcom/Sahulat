export type ApiResult<T> = {
  success: boolean;
  data: T;
  message?: string;
  pagination?: { page: number; limit: number; total: number; pages: number };
};

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers
    },
    cache: 'no-store',
    signal: init.signal || AbortSignal.timeout(15000)
  });
  const responseText = await response.text();
  let result: ApiResult<T> | null = null;
  try {
    result = JSON.parse(responseText) as ApiResult<T>;
  } catch {
    result = null;
  }
  if (!response.ok || !result?.success) {
    const plainTextError = responseText.trim().startsWith('<') ? '' : responseText.trim().replace(/\s+/g, ' ').slice(0, 160);
    throw new Error(result?.message || plainTextError || `Request failed (${response.status})`);
  }
  return result;
}
