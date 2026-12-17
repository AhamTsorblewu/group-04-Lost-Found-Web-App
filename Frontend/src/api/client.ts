// The only place that calls fetch. Handles the backend's envelope
// ({ message?, data } / { message, errors?, code? }) and the auth cookie.

const BASE: string = (import.meta.env?.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  code?: string;
  /** field name -> message, from the backend's validation errors */
  fields: Record<string, string>;
  /** validation messages that aren't tied to a field */
  details: string[];

  constructor(status: number, message: string, body: { code?: string; errors?: unknown } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.fields = {};
    this.details = [];
    // Zod errors are [{ field, message }]; Mongoose ones are plain strings
    if (Array.isArray(body.errors)) {
      for (const entry of body.errors) {
        if (typeof entry === "string") this.details.push(entry);
        else if (entry?.field) this.fields[entry.field] ??= entry.message;
      }
    }
  }
}

/** True when the server no longer accepts this session */
export const endsSession = (error: ApiError) =>
  error.status === 401 || error.code === "ACCOUNT_SUSPENDED";

let sessionListener: ((error: ApiError) => void) | null = null;
export const onSessionEnd = (listener: ((error: ApiError) => void) | null) => {
  sessionListener = listener;
};

/**
 * Turns a server-relative file path (a claim proof, a stored photo such as "/uploads/items/x.jpg")
 * into one the browser can load. The backend stores no host name, so the page decides: with a
 * relative API base the path is used as is (same origin), with an absolute one it is resolved
 * against the API's origin. Absolute URLs (Cloudinary) pass through unchanged.
 */
export const resolveFileUrl = (path: string, base: string) =>
  /^https?:/i.test(base) ? new URL(path, base).href : path;

export const fileUrl = (path: string) => resolveFileUrl(path, BASE);

type Query = Record<string, string | number | boolean | undefined | null>;

export type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Query;
  body?: object | FormData;
  signal?: AbortSignal;
};

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", query, body, signal } = options;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const url = `${BASE}${path}${params.size ? `?${params}` : ""}`;

  // Browsers won't add a custom header to a cross-site form post: the server uses it against CSRF
  const headers: Record<string, string> = { "X-Requested-With": "findit-web" };
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body && !isForm) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: "include",
      signal,
      body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    // e.g. an HTML error page from a proxy
  }

  if (!response.ok) {
    const fallback =
      response.status >= 500
        ? "Something went wrong on our side. Please try again."
        : "The request could not be completed.";
    const message =
      response.status >= 500 ? fallback : (payload?.message as string | undefined) || fallback;
    const error = new ApiError(response.status, message, payload ?? {});
    // A wrong password on the login form is not the end of a session
    if (endsSession(error) && path !== "/auth/login") sessionListener?.(error);
    throw error;
  }

  if (!payload || !("data" in payload)) {
    throw new ApiError(response.status, "The server sent an unexpected response.");
  }
  return payload.data as T;
}

/** Appends defined values and files to a FormData body */
export const toFormData = (
  fields: Record<string, string | undefined>,
  files: Record<string, File[]> = {},
) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(key, value);
  }
  for (const [key, list] of Object.entries(files)) {
    for (const file of list) form.append(key, file);
  }
  return form;
};

export const errorMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    const extra = [...error.details, ...Object.values(error.fields)];
    return extra.length ? extra.join(". ") : error.message;
  }
  return "Something went wrong. Please try again.";
};
