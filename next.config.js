// Public pages are statically generated and Next emits inline boot scripts.
// Keep those pages static and reserve per-request nonces for the private archive.
const publicPolicy = [
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self' https://buttondown.com https://*.buttondown.com",
  "frame-src 'self' https://goodymoog.github.io https://www.youtube.com https://www.youtube-nocookie.com",
  "script-src-attr 'none'",
  "script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com" +
    (process.env.NODE_ENV === "development" ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""),
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async redirects() {
    // Existing Stripe sessions and old bookmarks may still use this address.
    return [{ source: "/merch", destination: "/goods", permanent: true }];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        // Keep the interactive Graphite player embeddable on our own site.
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Harmonics records audio on this origin with the user's permission.
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
      ],
    }, {
      // Standalone games and the embedded player have separate script runtimes.
      // The archive gets its own, stricter response headers from proxy.ts.
      source: "/((?!memos(?:/|$)|api(?:/|$)|_next(?:/|$)|balladur(?:/|$)|game(?:/|$)|graphite-player(?:/|$)).*)",
      headers: [{ key: "Content-Security-Policy", value: publicPolicy }],
    }];
  },
};

module.exports = nextConfig;
