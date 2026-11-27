import type { ApiEnvelope } from "../../shared/types";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers,
  });

  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !payload || !payload.ok) {
    const code = payload && !payload.ok ? payload.error.code : `HTTP_${res.status}`;
    const message =
      payload && !payload.ok
        ? payload.error.message
        : `Request failed (${res.status})`;
    const details = payload && !payload.ok ? payload.error.details : undefined;
    throw new ApiClientError(res.status, code, message, details);
  }

  return payload.data;
}
