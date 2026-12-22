import type { z } from "zod";

const MAX_BODY_BYTES = 8_192;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 40;
const MAX_CLIENTS = 1_000;

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Best effort only: each serverless instance counts separately. Set a spending
// limit with the provider, because this cannot act as a global quota.
const clients = new Map<string, { count: number; resetAt: number }>();
export function isRateLimited(request: Request, now = Date.now()): boolean {
  const forwarded = request.headers.get("x-forwarded-for");
  const client = forwarded?.split(",")[0].trim() || "unknown";
  let entry = clients.get(client);
  if (!entry || entry.resetAt <= now) {
    if (clients.size >= MAX_CLIENTS) clients.clear();
    entry = { count: 0, resetAt: now + WINDOW_MS };
    clients.set(client, entry);
  }
  return ++entry.count > MAX_REQUESTS;
}

/** Browsers always send Origin on POST, so this blocks use by other sites. */
function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  return !URL.canParse(origin) || new URL(origin).host !== host;
}

/** Reads at most MAX_BODY_BYTES, whatever Content-Length claims. */
async function readBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES)
    return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** Runs every check on untrusted input. Returns a Response on rejection. */
export async function parseRequest<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T | Response> {
  if (isCrossOrigin(request)) return json({ error: "forbidden" }, 403);
  if (isRateLimited(request)) return json({ error: "rate_limited" }, 429);
  const body = await readBody(request);
  if (body === null) return json({ error: "payload_too_large" }, 413);
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : json({ error: "invalid_request" }, 400);
}
