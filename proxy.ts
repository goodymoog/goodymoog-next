import { NextRequest, NextResponse } from "next/server";

// The archive uploads and streams private audio via path-style R2 signed URLs.
// Only the origin is included here, never a URL path or signing credentials.
function storageSource() {
  const endpoint = process.env.R2_ENDPOINT;
  if (!endpoint) return "";
  try {
    const url = new URL(endpoint);
    if (url.protocol === "https:" && url.hostname.endsWith(".r2.cloudflarestorage.com")) {
      return url.origin;
    }
    if (process.env.NODE_ENV !== "production" && url.protocol === "http:" &&
        ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
      return url.origin;
    }
  } catch { /* Missing or invalid configuration must not expand the policy. */ }
  return "";
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const storage = storageSource();
  const policy = [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    // The audio editor uses React style props and an inline stylesheet.
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    `connect-src 'self' blob: ${storage}${dev ? " ws: wss:" : ""}`.trim(),
    `media-src 'self' blob: data: ${storage}`.trim(),
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

  // Next reads this request header and stamps its own scripts during SSR.
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  return response;
}

// Run for every archive document, including requests marked as prefetch.
export const config = { matcher: "/memos" };
