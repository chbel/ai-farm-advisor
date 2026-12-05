// Minimal typed client for the API Gateway (/api/v1). The access token is kept in
// localStorage; any 401 clears it so the app returns to the login screen.

const BASE = "/api/v1";
const TOKEN_KEY = "afa.token";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

/** Turn FastAPI error bodies ({detail: string | [{msg}]}) into one readable message. */
export function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((d) => (d && typeof d === "object" && "msg" in d ? String((d as { msg: unknown }).msg) : ""))
        .filter(Boolean)
        .join(" · ");
    }
  }
  return fallback;
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = tokenStore.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  // Any change (new field, crop, stage...) can alter the cached weather/plan views.
  if ((init.method ?? "GET").toUpperCase() !== "GET") cache.clear();

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "network");
  }

  if (response.status === 401 && token) {
    tokenStore.clear();
    onUnauthorized();
  }
  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, errorMessage(body, `HTTP ${response.status}`));
  return body as T;
}

export const get = <T>(path: string) => request<T>(path);
export const post = <T>(path: string, data?: unknown) =>
  request<T>(path, { method: "POST", body: data instanceof FormData ? data : JSON.stringify(data ?? {}) });
export const patch = <T>(path: string, data: unknown) =>
  request<T>(path, { method: "PATCH", body: JSON.stringify(data) });
export const del = (path: string) => request<void>(path, { method: "DELETE" });

// Short-lived cache for read-only GETs that several widgets on one screen need
// (e.g. the farm's weather and action plan): one request instead of two or three.
const cache = new Map<string, { at: number; value: Promise<unknown> }>();

export function getCached<T>(path: string, ttlMs = 60_000): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = get<T>(path).catch((err) => {
    cache.delete(path); // never keep a failure
    throw err;
  });
  cache.set(path, { at: Date.now(), value });
  return value;
}

export function clearCache() {
  cache.clear();
}
