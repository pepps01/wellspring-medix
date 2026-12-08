import "server-only";

/**
 * Server-side client for the Wellspring-Medix API. Only Server Components and
 * Server Actions call the API, so the session token never reaches the browser.
 */
const API_URL = (process.env.API_URL ?? "http://127.0.0.1:3001").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorBody = { error?: { code?: string; message?: string; details?: { message?: string }[] } };

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  token?: string | null;
  json?: unknown;
  form?: FormData;
};

export async function api<T>(path: string, { method, token, json, form }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form; // fetch sets the multipart boundary itself
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method: method ?? (body ? "POST" : "GET"), headers, body });
  } catch {
    throw new ApiError(503, "unavailable", "We can't reach the pharmacy right now. Please try again in a moment.");
  }

  const data = (await res.json().catch(() => null)) as (T & ErrorBody) | null;
  if (!res.ok) {
    const err = data?.error;
    // Validation errors carry a per-field message that is more useful than the summary.
    const message =
      res.status >= 500
        ? "Something went wrong on our side. Please try again."
        : (err?.details?.[0]?.message ?? err?.message ?? "Something went wrong. Please try again.");
    throw new ApiError(res.status, err?.code ?? "error", message);
  }
  return data as T;
}

/** Turns any thrown value into a message that is safe to show a patient. */
export function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}
