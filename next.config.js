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
    }];
  },
};

module.exports = nextConfig;
