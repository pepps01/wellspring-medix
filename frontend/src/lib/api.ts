import "server-only";

/**
 * Server-side client for the Wellspring-Medix API. Only Server Components and
 * Server Actions call the API, so the session token never reaches the browser.
 */
export const API_URL = (process.env.API_URL ?? "http://127.0.0.1:3001").replace(/\/+$/, "");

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

/** Gateway statuses a host returns while the API is starting up. */
const WAKING_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAYS_MS = [2_000, 5_000, 10_000, 20_000];

type ErrorBody ={ error?: { code?: string; message?: string; details?: { message?: string }[] } };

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

  const verb = method ?? (body ? "POST" : "GET");
  let res: Response;
  // A free Render API sleeps when idle and takes up to about a minute to wake. Reads are
  // safe to repeat, so GETs retry through that window; writes are never retried.
  const delays = verb === "GET" ? RETRY_DELAYS_MS : [];
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`${API_URL}${path}`, { method: verb, headers, body });
      if (!WAKING_STATUSES.has(res.status) || attempt >= delays.length) break;
    } catch {
      if (attempt >= delays.length) {
        throw new ApiError(503, "unavailable", "We can't reach the pharmacy right now. Please try again in a moment.");
      }
    }
    await new Promise((r) => setTimeout(r, delays[attempt]));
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
