import { NextRequest, NextResponse } from "next/server";

interface RateBucket {
  timestamps: number[];
}

declare global {
  // eslint-disable-next-line no-var
  var __adarediRateLimitStore: Map<string, RateBucket> | undefined;
}

const MAX_TRACKED_KEYS = 5_000;

function getRateStore(): Map<string, RateBucket> {
  if (!globalThis.__adarediRateLimitStore) {
    globalThis.__adarediRateLimitStore = new Map<string, RateBucket>();
  }
  return globalThis.__adarediRateLimitStore;
}

export function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "127.0.0.1";
}

/**
 * Sliding-window in-memory rate limiter. Returns a 429 NextResponse if exceeded,
 * or null if the request is allowed.
 */
export function enforceRateLimit(
  req: NextRequest,
  options: {
    bucket: string;
    limit: number;
    windowMs: number;
    keySuffix?: string;
  }
): NextResponse | null {
  const store = getRateStore();
  const now = Date.now();
  const ip = getClientIp(req);
  const key = `${options.bucket}:${ip}${options.keySuffix ? `:${options.keySuffix}` : ""}`;

  // Periodic cleanup to prevent unbounded memory growth
  if (store.size > MAX_TRACKED_KEYS) {
    for (const [k, v] of store.entries()) {
      if (v.timestamps.length === 0 || now - v.timestamps[v.timestamps.length - 1] > options.windowMs) {
        store.delete(k);
      }
      if (store.size <= MAX_TRACKED_KEYS / 2) break;
    }
  }

  const cutoff = now - options.windowMs;
  const entry = store.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= options.limit) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
        },
      }
    );
  }

  entry.timestamps.push(now);
  store.set(key, entry);
  return null;
}

function getAllowedHosts(req?: NextRequest): Set<string> {
  const hosts = new Set<string>(["adaredi.com", "www.adaredi.com"]);

  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      hosts.add(parsed.host.toLowerCase());
      hosts.add(parsed.hostname.toLowerCase());
    } catch {
      // ignore malformed env
    }
  }

  if (process.env.NODE_ENV !== "production" || process.env.ADAREDI_DB_PATH) {
    hosts.add("localhost");
    hosts.add("127.0.0.1");
    if (req) {
      const reqHost = req.headers.get("host")?.trim().toLowerCase();
      if (reqHost && (reqHost.startsWith("localhost:") || reqHost.startsWith("127.0.0.1:"))) {
        hosts.add(reqHost);
      }
    }
  } else if (req) {
    const reqHost = req.headers.get("host")?.trim().toLowerCase();
    if (reqHost === "localhost:3000" || reqHost === "127.0.0.1:3000") {
      hosts.add(reqHost);
      hosts.add("localhost");
      hosts.add("127.0.0.1");
    }
  }

  return hosts;
}

/**
 * Resolves a trusted application origin for payment gateway callbacks and return URLs,
 * preventing Host / Origin header poisoning.
 */
export function resolveSafeAppOrigin(req: NextRequest): string {
  const allowedHosts = getAllowedHosts(req);
  const rawOrigin = req.headers.get("origin")?.trim();

  if (rawOrigin) {
    try {
      const parsed = new URL(rawOrigin);
      if (
        (parsed.protocol === "https:" || parsed.protocol === "http:") &&
        (allowedHosts.has(parsed.host.toLowerCase()) ||
          allowedHosts.has(parsed.hostname.toLowerCase()))
      ) {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // ignore untrusted origin header
    }
  }

  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // ignore malformed NEXT_PUBLIC_APP_URL
    }
  }

  return "http://localhost:3000";
}

/**
 * CSRF defense-in-depth for cookie-authenticated state-changing endpoints.
 * Rejects browser requests whose Origin or Referer comes from an untrusted site.
 */
export function enforceSameOrigin(req: NextRequest): NextResponse | null {
  const origin = req.headers.get("origin")?.trim();
  const referer = req.headers.get("referer")?.trim();
  if (!origin && !referer) {
    // Non-browser / server-side clients (or same-origin requests omitting Origin)
    return null;
  }

  const allowedHosts = getAllowedHosts(req);
  const reqHost = req.headers.get("host")?.trim().toLowerCase();
  if (reqHost) {
    allowedHosts.add(reqHost);
  }

  const candidate = origin || referer || "";
  try {
    const parsed = new URL(candidate);
    if (
      allowedHosts.has(parsed.host.toLowerCase()) ||
      allowedHosts.has(parsed.hostname.toLowerCase())
    ) {
      return null;
    }
  } catch {
    // invalid URL in Origin/Referer -> reject
  }

  return NextResponse.json(
    { error: "Cross-origin request blocked." },
    { status: 403 }
  );
}

/**
 * Validates that an image URL is either a safe site-relative path (`/images/...`, `/api/uploads/...`)
 * or an `https://` URL — blocking `javascript:`, `data:`, and protocol-relative `//` URLs.
 */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return !/[\s<>"'`]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
