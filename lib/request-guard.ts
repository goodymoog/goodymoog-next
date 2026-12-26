import { isIP } from "node:net";
import { checkRateLimit } from "@vercel/firewall";

// Do not infer the application's public origin from forwarded request headers.
export function trustedOrigin(request: Request) {
  const url = new URL(request.url);
  const local =
    process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const hosts = [
    "goodymoog.com",
    "www.goodymoog.com",
    "goodymoog-next.vercel.app",
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  if (!local && (url.protocol !== "https:" || !hosts.includes(url.host))) return null;
  if (
    request.headers.get("origin") !== url.origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return null;
  return url.origin;
}

export function isJson(request: Request) {
  return request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json";
}

// Bound bytes as they arrive, including requests with no Content-Length.
export async function smallJson(request: Request, maximum: number) {
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maximum))
    return { status: 413 } as const;
  if (!request.body) return { status: 400 } as const;
  const reader = request.body.getReader();
  try {
    const bytes = new Uint8Array(maximum);
    let offset = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > maximum - offset) {
        void reader.cancel().catch(() => {});
        return { status: 413 } as const;
      }
      bytes.set(value, offset);
      offset += value.byteLength;
    }
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset)));
    if (!body || typeof body !== "object" || Array.isArray(body)) return { status: 400 } as const;
    return { status: 200, value: body as Record<string, unknown> } as const;
  } catch {
    return { status: 400 } as const;
  } finally {
    reader.releaseLock();
  }
}

type Area = "login" | "checkout";
const policy = {
  login: { max: 5, window: 300_000 },
  checkout: { max: 12, window: 60_000 },
};
const buckets = new Map<string, number[]>();
let firewallUnavailableUntil = 0;

function source(request: Request) {
  // Only trust this address when running behind Vercel. Never use a supplied email.
  if (process.env.VERCEL !== "1") return "local";
  const address =
    request.headers.get("x-vercel-forwarded-for")?.trim() ||
    request.headers.get("x-forwarded-for")?.trim() ||
    "";
  if (isIP(address) === 4) return address;
  if (isIP(address) !== 6) return "unknown";
  // Group IPv6 privacy addresses on a /64. Normalize compressed forms first.
  const normal = new URL("http://[" + address + "]").hostname.slice(1, -1);
  const [prefix, suffix] = normal.split("::");
  const left = prefix ? prefix.split(":") : [];
  const right = suffix ? suffix.split(":") : [];
  return [...left, ...Array(8 - left.length - right.length).fill("0"), ...right].slice(0, 4).join(":");
}

export async function rateLimit(request: Request, area: Area) {
  const { max, window } = policy[area];
  const now = Date.now();
  const key = area + ":" + source(request);
  const recent = (buckets.get(key) || []).filter((time) => time + window > now);
  const deny = (seconds: number) =>
    Response.json(
      { error: "Too many requests. Please wait before trying again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(seconds),
          "Cache-Control": "private, no-store",
          "Referrer-Policy": "no-referrer",
          "X-Robots-Tag": "noindex, nofollow",
        },
      },
    );
  if (recent.length >= max) return deny(Math.ceil((recent[0] + window - now) / 1000));
  // This local backstop is bounded and remains active even during provider outages.
  buckets.delete(key);
  if (buckets.size >= 4096) buckets.delete(buckets.keys().next().value!);
  buckets.set(key, [...recent, now]);

  // The shared Vercel rule is additional to the per-process limiter. Send only
  // an approved host and a network bucket, never the login body or cookies.
  if (
    process.env.VERCEL === "1" &&
    process.env.NODE_ENV === "production" &&
    firewallUnavailableUntil <= now &&
    trustedOrigin(request)
  ) {
    const host = new URL(request.url).host;
    try {
      const result = await checkRateLimit("goodymoog-sensitive", {
        headers: { host },
        rateLimitKey: key,
        timeout: 1500,
      });
      if (result.rateLimited || result.error === "blocked") return deny(60);
      if (result.error === "not-found") firewallUnavailableUntil = now + 60_000;
    } catch {
      firewallUnavailableUntil = now + 15_000;
      console.warn("Shared request limiter unavailable. Local limits remain active.");
    }
  }
  return null;
}
